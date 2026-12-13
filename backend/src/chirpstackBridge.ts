import mqtt, { MqttClient } from 'mqtt';
import ioClient from 'socket.io-client';
import { SimulationMode } from './types.js';

export interface ParsedChirpStackUplink {
  heightCm: number;
  heightMm: number;
  batteryPct: number;
  rssi: number;
  snr: number;
  frequencyMhz: number;
  fCnt: number;
  devEui: string;
  payloadHex: string;
  receivedAt: string;
}

export interface BridgeConfig {
  mode: SimulationMode;
  mqttUrl: string;
  mqttTopic: string;
  lwnSimUrl: string;
  lwnDeviceId: number;
  lwnDevEui: string;
}

export function encodeWaterLevelHex(heightCm: number, batteryPct = 95): string {
  const clampedCm = Math.max(0, Math.min(80, Number.isFinite(heightCm) ? heightCm : 0));
  const hMm = Math.round(clampedCm * 10);
  const batt = Math.max(0, Math.min(100, Math.round(batteryPct)));

  const hi = ((hMm >> 8) & 0xff).toString(16).padStart(2, '0');
  const lo = (hMm & 0xff).toString(16).padStart(2, '0');
  const batHex = (batt & 0xff).toString(16).padStart(2, '0');
  return `${hi}${lo}${batHex}`;
}

export function parseChirpStackPayload(raw: Record<string, unknown>, fallbackDevEui = '0202020202020202'): ParsedChirpStackUplink | null {
  const obj = (raw.object ?? {}) as Record<string, unknown>;
  const rxInfoArr = Array.isArray(raw.rxInfo) ? (raw.rxInfo as Array<Record<string, unknown>>) : [];
  const rx0 = rxInfoArr[0] ?? {};
  const txInfo = (raw.txInfo ?? {}) as Record<string, unknown>;
  const deviceInfo = (raw.deviceInfo ?? {}) as Record<string, unknown>;

  let payloadHex = '';
  let decodedBytes: Buffer | null = null;
  if (typeof raw.data === 'string' && raw.data.length > 0) {
    try {
      decodedBytes = Buffer.from(raw.data, 'base64');
      payloadHex = decodedBytes.toString('hex');
    } catch {
      payloadHex = '';
    }
  }

  let heightMm: number | null = null;
  if (typeof obj.water_level_mm === 'number') {
    heightMm = obj.water_level_mm;
  } else if (typeof obj.h_mm === 'number') {
    heightMm = obj.h_mm;
  } else if (typeof obj.water_level_cm === 'number') {
    heightMm = Math.round(obj.water_level_cm * 10);
  } else if (typeof obj.h_cm === 'number') {
    heightMm = Math.round(obj.h_cm * 10);
  } else if (decodedBytes && decodedBytes.length >= 2) {
    heightMm = (decodedBytes[0] << 8) | decodedBytes[1];
  }

  if (heightMm === null || !Number.isFinite(heightMm)) {
    return null;
  }

  let batteryPct = 95;
  if (typeof obj.battery_pct === 'number') {
    batteryPct = Math.max(0, Math.min(100, Math.round(obj.battery_pct)));
  } else if (decodedBytes && decodedBytes.length >= 3) {
    batteryPct = Math.max(0, Math.min(100, decodedBytes[2]));
  }

  const freqHz = typeof txInfo.frequency === 'number' ? txInfo.frequency : 921400000;
  const rssi = typeof rx0.rssi === 'number' ? rx0.rssi : -60;
  const snr = typeof rx0.snr === 'number' ? rx0.snr : 7.0;
  const fCnt = typeof raw.fCnt === 'number' ? raw.fCnt : 0;
  const devEui = typeof deviceInfo.devEui === 'string' ? deviceInfo.devEui : fallbackDevEui;
  const receivedAt = typeof raw.time === 'string' ? raw.time : new Date().toISOString();

  return {
    heightCm: Math.round((heightMm / 10) * 10) / 10,
    heightMm: Math.round(heightMm),
    batteryPct,
    rssi,
    snr,
    frequencyMhz: Math.round((freqHz / 1_000_000) * 100) / 100,
    fCnt,
    devEui,
    payloadHex: payloadHex || encodeWaterLevelHex(heightMm / 10, batteryPct),
    receivedAt,
  };
}

export class ChirpStackBridge {
  private cfg: BridgeConfig;
  private mqttClient: MqttClient | null = null;
  private lwnSocket: ReturnType<typeof ioClient> | null = null;
  private onUplinkCallback: (uplink: ParsedChirpStackUplink, source: string) => void;
  private onStatusChangeCallback: () => void;

  public mqttConnected = false;
  public lwnConnected = false;

  constructor(
    cfg: BridgeConfig,
    onUplink: (uplink: ParsedChirpStackUplink, source: string) => void,
    onStatusChange: () => void
  ) {
    this.cfg = cfg;
    this.onUplinkCallback = onUplink;
    this.onStatusChangeCallback = onStatusChange;
  }

  start(): void {
    if (this.cfg.mode !== 'chirpstack') {
      return;
    }

    this.connectMqtt();
    this.connectLwnSocket();
  }

  private connectMqtt(): void {
    this.mqttClient = mqtt.connect(this.cfg.mqttUrl, {
      reconnectPeriod: 3000,
      connectTimeout: 5000,
    });

    this.mqttClient.on('connect', () => {
      this.mqttConnected = true;
      this.mqttClient?.subscribe(this.cfg.mqttTopic, (err) => {
        if (err) {
          console.error('[MQTT] Subscribe error:', err.message);
        } else {
          console.log(`[MQTT] Connected and subscribed to ${this.cfg.mqttTopic}`);
        }
      });
      this.onStatusChangeCallback();
    });

    this.mqttClient.on('close', () => {
      this.mqttConnected = false;
      this.onStatusChangeCallback();
    });

    this.mqttClient.on('error', (err) => {
      console.warn('[MQTT] Connection warning:', err.message);
    });

    this.mqttClient.on('message', (_topic, message) => {
      try {
        const parsedJson = JSON.parse(message.toString('utf-8')) as Record<string, unknown>;
        const uplink = parseChirpStackPayload(parsedJson, this.cfg.lwnDevEui);
        if (uplink) {
          this.onUplinkCallback(uplink, 'chirpstack-mqtt');
        }
      } catch (err) {
        console.warn('[MQTT] Failed to parse uplink JSON:', (err as Error).message);
      }
    });
  }

  private connectLwnSocket(): void {
    const ioFactory = (ioClient as unknown as { default?: typeof ioClient }).default ?? ioClient;
    this.lwnSocket = ioFactory(this.cfg.lwnSimUrl, {
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 3000,
    });

    this.lwnSocket.on('connect', () => {
      this.lwnConnected = true;
      console.log(`[LWN-SIM] Connected via Socket.IO to ${this.cfg.lwnSimUrl}`);
      this.onStatusChangeCallback();
    });

    this.lwnSocket.on('disconnect', () => {
      this.lwnConnected = false;
      this.onStatusChangeCallback();
    });

    this.lwnSocket.on('connect_error', (err: Error) => {
      this.lwnConnected = false;
      console.warn('[LWN-SIM] Socket.IO connect error:', err.message);
    });
  }

  async ensureSimulatorRunning(): Promise<void> {
    try {
      const statusRes = await fetch(`${this.cfg.lwnSimUrl}/api/status`);
      if (statusRes.ok) {
        const running = (await statusRes.json()) as boolean;
        if (!running) {
          await fetch(`${this.cfg.lwnSimUrl}/api/start`);
        }
      }
    } catch (err) {
      console.warn('[LWN-SIM] Could not verify simulator status:', (err as Error).message);
    }
  }

  async pushWaterLevelToLwn(heightCm: number, batteryPct = 95): Promise<{ hex: string; dispatched: boolean }> {
    const hex = encodeWaterLevelHex(heightCm, batteryPct);
    if (this.cfg.mode !== 'chirpstack') {
      return { hex, dispatched: false };
    }

    await this.ensureSimulatorRunning();

    if (!this.lwnSocket || !this.lwnConnected) {
      throw new Error('LWN-Simulator Socket.IO belum terhubung');
    }

    const payloadMsg = {
      id: this.cfg.lwnDeviceId,
      mtype: 'UnConfirmedDataUp',
      payload: `hex:${hex}`,
    };

    await new Promise<void>((resolve) => {
      this.lwnSocket!.emit('change-payload', payloadMsg, () => {
        resolve();
      });
      setTimeout(resolve, 600);
    });

    this.lwnSocket.emit('send-uplink', payloadMsg);
    return { hex, dispatched: true };
  }

  stop(): void {
    this.mqttClient?.end(true);
    this.lwnSocket?.close();
  }
}
