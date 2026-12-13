import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocket, WebSocketServer } from 'ws';
import { SubakDatabase } from './db.js';
import {
  computeWeirDischarge,
  evaluateDssScenario,
  PHASE_PRESETS,
  roundTo,
} from './mathEngine.js';
import {
  ChirpStackBridge,
  encodeWaterLevelHex,
  ParsedChirpStackUplink,
  parseChirpStackPayload,
} from './chirpstackBridge.js';
import {
  ActiveDecision,
  BlockAllocation,
  DssRule,
  FullSystemState,
  LoraLinkState,
  SimulationMode,
} from './types.js';

const PORT = Number(process.env.PORT ?? 3001);
const SIMULATION_MODE: SimulationMode =
  process.env.SIMULATION_MODE === 'loopback' ? 'loopback' : 'chirpstack';
const MQTT_URL = process.env.MQTT_URL ?? 'mqtt://127.0.0.1:1883';
const MQTT_TOPIC = process.env.MQTT_TOPIC ?? 'application/+/device/+/event/up';
const LWN_SIM_URL = process.env.LWN_SIM_URL ?? 'http://127.0.0.1:8000';
const LWN_DEVICE_ID = Number(process.env.LWN_DEVICE_ID ?? 0);
const LWN_DEV_EUI = process.env.LWN_DEV_EUI ?? '0202020202020202';
const SQLITE_PATH = process.env.SQLITE_PATH ?? './data/subaksense.db';

const db = new SubakDatabase(SQLITE_PATH);

const latestTel = db.getRecentTelemetry(1)[0];
let currentHeightCm = latestTel?.heightCm ?? 42.0;
let loraLink: LoraLinkState = {
  connected: SIMULATION_MODE === 'loopback',
  mode: SIMULATION_MODE,
  mqttConnected: false,
  lwnConnected: false,
  devEui: LWN_DEV_EUI,
  frequencyMhz: latestTel?.frequencyMhz ?? 921.6,
  rssi: latestTel?.rssi ?? -60,
  snr: latestTel?.snr ?? 7.0,
  fCnt: 0,
  lastPayloadHex: latestTel?.payloadHex ?? '01a45f',
  lastUplinkAt: latestTel?.createdAt ?? new Date().toISOString(),
  batteryPct: latestTel?.batteryPct ?? 95,
};

const latestSavedDecision = db.getLatestDecision();
let manualOverrideAllocations: BlockAllocation[] | null = null;
if (latestSavedDecision?.ruleSelected === 'MANUAL_OVERRIDE') {
  try {
    manualOverrideAllocations = JSON.parse(latestSavedDecision.allocationsJson) as BlockAllocation[];
  } catch {
    manualOverrideAllocations = null;
  }
}

let activeDecisionMeta = {
  pekasehName: latestSavedDecision?.pekasehName ?? 'I Wayan Raka (Pekaseh)',
  notes:
    latestSavedDecision?.notes ??
    'Inisialisasi skenario awal musyawarah Sangkepan Subak Tembuku Penyahcah.',
  decidedAt: latestSavedDecision?.createdAt ?? new Date().toISOString(),
};

function buildFullState(): FullSystemState {
  const config = db.getConfig();
  const blocks = db.getBlocks();
  const hydraulic = computeWeirDischarge(currentHeightCm, config);
  const dss = evaluateDssScenario(hydraulic, blocks, config);

  let selectedAllocations: BlockAllocation[];
  if (dss.status === 'CUKUP' && config.activeRule !== 'MANUAL_OVERRIDE') {
    selectedAllocations = dss.cea.allocations;
  } else if (config.activeRule === 'CEL') {
    selectedAllocations = dss.cel.allocations;
  } else if (config.activeRule === 'MANUAL_OVERRIDE' && manualOverrideAllocations) {
    selectedAllocations = manualOverrideAllocations;
  } else {
    selectedAllocations = dss.cea.allocations;
  }

  const activeDecision: ActiveDecision = {
    rule: config.activeRule,
    allocations: selectedAllocations,
    pekasehName: activeDecisionMeta.pekasehName,
    notes: activeDecisionMeta.notes,
    decidedAt: activeDecisionMeta.decidedAt,
  };

  return {
    timestamp: new Date().toISOString(),
    config,
    hydraulic,
    loraLink: {
      ...loraLink,
      connected:
        SIMULATION_MODE === 'loopback'
          ? true
          : bridge.mqttConnected || bridge.lwnConnected,
      mqttConnected: bridge.mqttConnected,
      lwnConnected: bridge.lwnConnected,
    },
    blocks,
    dss,
    activeDecision,
    recentTelemetry: db.getRecentTelemetry(40).reverse(),
  };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(event: { type: string; payload: unknown }): void {
  const data = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

function broadcastState(): void {
  broadcast({ type: 'STATE_UPDATED', payload: buildFullState() });
}

function ingestTelemetry(uplink: ParsedChirpStackUplink, source: string): FullSystemState {
  currentHeightCm = uplink.heightCm;
  loraLink = {
    ...loraLink,
    connected: true,
    devEui: uplink.devEui,
    frequencyMhz: uplink.frequencyMhz,
    rssi: uplink.rssi,
    snr: uplink.snr,
    fCnt: uplink.fCnt,
    lastPayloadHex: uplink.payloadHex,
    lastUplinkAt: uplink.receivedAt,
    batteryPct: uplink.batteryPct,
  };

  const config = db.getConfig();
  const blocks = db.getBlocks();
  const hydraulic = computeWeirDischarge(currentHeightCm, config);
  const dss = evaluateDssScenario(hydraulic, blocks, config);

  db.addTelemetryLog({
    createdAt: uplink.receivedAt,
    heightCm: hydraulic.heightCm,
    heightMm: hydraulic.heightMm,
    qLs: hydraulic.qLs,
    qM3PerHour: hydraulic.qM3PerHour,
    tektek: hydraulic.tektek,
    status: dss.status,
    source,
    rssi: uplink.rssi,
    snr: uplink.snr,
    frequencyMhz: uplink.frequencyMhz,
    payloadHex: uplink.payloadHex,
    batteryPct: uplink.batteryPct,
  });

  broadcastState();
  return buildFullState();
}

const bridge = new ChirpStackBridge(
  {
    mode: SIMULATION_MODE,
    mqttUrl: MQTT_URL,
    mqttTopic: MQTT_TOPIC,
    lwnSimUrl: LWN_SIM_URL,
    lwnDeviceId: LWN_DEVICE_ID,
    lwnDevEui: LWN_DEV_EUI,
  },
  (uplink, source) => {
    ingestTelemetry(uplink, source);
  },
  () => {
    broadcastState();
  }
);

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'STATE_UPDATED', payload: buildFullState() }));
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: SIMULATION_MODE,
    mqttConnected: bridge.mqttConnected,
    lwnConnected: bridge.lwnConnected,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/state', (_req, res) => {
  res.json(buildFullState());
});

app.post('/api/simulation/water-level', async (req, res) => {
  const heightCm = Number(req.body?.height_cm);
  const batteryPct = req.body?.battery_pct !== undefined ? Number(req.body.battery_pct) : 95;

  if (!Number.isFinite(heightCm) || heightCm < 0 || heightCm > 80) {
    res.status(400).json({ error: 'height_cm harus berupa angka antara 0 dan 80' });
    return;
  }

  const hex = encodeWaterLevelHex(heightCm, batteryPct);

  if (SIMULATION_MODE === 'loopback') {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const state = ingestTelemetry(
      {
        heightCm: roundTo(heightCm, 1),
        heightMm: Math.round(heightCm * 10),
        batteryPct: Math.round(batteryPct),
        rssi: -78,
        snr: 9.5,
        frequencyMhz: 921.4,
        fCnt: loraLink.fCnt + 1,
        devEui: LWN_DEV_EUI,
        payloadHex: hex,
        receivedAt: new Date().toISOString(),
      },
      'loopback'
    );
    res.json({ mode: 'loopback', hex, state });
    return;
  }

  try {
    broadcast({
      type: 'UPLINK_DISPATCHED',
      payload: { targetHeightCm: heightCm, hex, dispatchedAt: new Date().toISOString() },
    });
    const result = await bridge.pushWaterLevelToLwn(heightCm, batteryPct);
    res.json({
      mode: 'chirpstack',
      hex: result.hex,
      dispatched: result.dispatched,
      message: 'Payload dikirim ke LWN-Simulator AS923-2 menuju ChirpStack',
    });
  } catch (err) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.post('/api/telemetry/uplink', (req, res) => {
  const eventType = String(req.query.event ?? 'up');
  if (eventType !== 'up' && !req.body?.object && !req.body?.data) {
    res.json({ ignored: true, event: eventType });
    return;
  }

  const parsed = parseChirpStackPayload(req.body as Record<string, unknown>, LWN_DEV_EUI);
  if (!parsed) {
    res.status(400).json({ error: 'Payload uplink ChirpStack tidak valid' });
    return;
  }

  const state = ingestTelemetry(parsed, 'chirpstack-webhook');
  res.json({ ok: true, state });
});

app.put('/api/blocks/phase', (req, res) => {
  const blockId = String(req.body?.block_id ?? req.body?.blockId ?? '');
  const phaseName = String(req.body?.phase_name ?? req.body?.phaseName ?? '');
  const officerName = String(req.body?.officer_name ?? req.body?.officerName ?? '').trim();
  const effectiveDate =
    String(req.body?.effective_date ?? req.body?.effectiveDate ?? '').trim() ||
    new Date().toISOString().slice(0, 10);

  let kFase = req.body?.k_fase !== undefined ? Number(req.body.k_fase) : undefined;
  if (kFase === undefined && phaseName in PHASE_PRESETS) {
    kFase = PHASE_PRESETS[phaseName];
  }

  if (!blockId || !phaseName || !officerName || kFase === undefined || !Number.isFinite(kFase) || kFase <= 0) {
    res.status(400).json({
      error: 'block_id, phase_name, k_fase (>0), dan officer_name wajib diisi',
    });
    return;
  }

  try {
    db.updateBlockPhase({
      blockId,
      phaseName,
      kFase,
      officerName,
      effectiveDate,
    });
    const state = buildFullState();
    broadcast({ type: 'STATE_UPDATED', payload: state });
    res.json({ ok: true, state });
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

app.post('/api/dss/decision', (req, res) => {
  const rule = String(req.body?.rule ?? '') as DssRule;
  const pekasehName = String(req.body?.pekaseh_name ?? req.body?.pekasehName ?? '').trim();
  const notes = String(req.body?.notes ?? '').trim();

  if (!['CEA', 'CEL', 'MANUAL_OVERRIDE'].includes(rule)) {
    res.status(400).json({ error: 'rule harus CEA, CEL, atau MANUAL_OVERRIDE' });
    return;
  }
  if (!pekasehName || !notes) {
    res.status(400).json({ error: 'pekaseh_name dan catatan musyawarah Sangkepan wajib diisi' });
    return;
  }

  const currentState = buildFullState();
  let chosenAllocations: BlockAllocation[];

  if (rule === 'CEA') {
    chosenAllocations = currentState.dss.cea.allocations;
    manualOverrideAllocations = null;
  } else if (rule === 'CEL') {
    chosenAllocations = currentState.dss.cel.allocations;
    manualOverrideAllocations = null;
  } else {
    const manualTektek = req.body?.manual_allocations_tektek as Record<string, number> | undefined;
    const manualLs = req.body?.manual_allocations_ls as Record<string, number> | undefined;

    chosenAllocations = currentState.dss.cea.allocations.map((base) => {
      let allocLs = base.allocatedLs;
      if (manualLs && typeof manualLs[base.blockId] === 'number') {
        allocLs = Math.max(0, manualLs[base.blockId]);
      } else if (manualTektek && typeof manualTektek[base.blockId] === 'number') {
        allocLs = Math.max(0, manualTektek[base.blockId] * currentState.config.kTektek);
      }
      const allocatedTektek = roundTo(allocLs / currentState.config.kTektek, 4);
      const fulfillmentPct = base.claimLs > 0 ? roundTo((allocLs / base.claimLs) * 100, 2) : 100;
      return {
        ...base,
        allocatedLs: roundTo(allocLs, 4),
        allocatedM3PerHour: roundTo(allocLs * 3.6, 2),
        allocatedTektek,
        reductionLs: roundTo(Math.max(0, base.claimLs - allocLs), 4),
        fulfillmentPct,
      };
    });

    const totalManualLs = chosenAllocations.reduce((s, a) => s + a.allocatedLs, 0);
    if (totalManualLs > currentState.hydraulic.qLs + 0.05) {
      res.status(400).json({
        error: `Total alokasi manual (${totalManualLs.toFixed(2)} L/s) melebihi debit tersedia (${currentState.hydraulic.qLs.toFixed(2)} L/s)`,
      });
      return;
    }

    manualOverrideAllocations = chosenAllocations;
  }

  const saved = db.recordDecision({
    availableLs: currentState.hydraulic.qLs,
    availableTektek: currentState.hydraulic.tektek,
    ruleSelected: rule,
    allocations: chosenAllocations,
    notes,
    pekasehName,
  });

  activeDecisionMeta = {
    pekasehName: saved.pekasehName,
    notes: saved.notes,
    decidedAt: saved.createdAt,
  };

  const nextState = buildFullState();
  broadcast({ type: 'STATE_UPDATED', payload: nextState });
  res.json({ ok: true, decision: saved, state: nextState });
});

app.get('/api/logs', (_req, res) => {
  res.json({
    telemetry: db.getRecentTelemetry(100),
    phaseChanges: db.getPhaseChangeLogs(100),
    decisions: db.getDecisionLogs(100),
  });
});

app.get('/api/awig-awig', (_req, res) => {
  res.json({ articles: db.getAwigAwigArticles() });
});

bridge.start();

server.listen(PORT, () => {
  console.log(`[SubakSense Backend] Listening on http://localhost:${PORT} (mode=${SIMULATION_MODE})`);
});
