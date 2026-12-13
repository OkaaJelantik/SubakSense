export type SimulationMode = 'chirpstack' | 'loopback';
export type WaterStatus = 'CUKUP' | 'DEFISIT';
export type DssRule = 'CEA' | 'CEL' | 'MANUAL_OVERRIDE';
export type ChunkId = 'tembuku' | 'gateway' | 'subak';

export interface HardwarePartSpec {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  description: string;
  specs: string[];
  color: string;
}

export const HARDWARE_PARTS: HardwarePartSpec[] = [
  {
    id: 'solar',
    number: 1,
    name: 'Panel Surya 6V 10 WP',
    subtitle: 'Catu Daya Mandiri',
    description:
      'Panel fotovoltaik monokristalin untuk mengisi baterai Li-ion secara mandiri di area persawahan tanpa jaringan listrik PLN.',
    specs: ['Tegangan Nominal: 6V DC', 'Daya Puncak: 10 Wp', 'Orientasi: 15° Utara/Selatan'],
    color: '#1d4ed8',
  },
  {
    id: 'casing',
    number: 2,
    name: 'Casing Pelindung Tahan Cuaca (IP65)',
    subtitle: 'Proteksi Lingkungan Tropis',
    description:
      'Enclosure ABS tahan sinar UV, percikan air hujan, dan kelembapan tinggi khas lingkungan irigasi Subak Bali.',
    specs: ['Standar Proteksi: IP65', 'Material: ABS Anti-UV', 'Seal: Gasket Karet'],
    color: '#64748b',
  },
  {
    id: 'esp32',
    number: 3,
    name: 'Mikrokontroler ESP32',
    subtitle: 'Pemroses Lokal & Deep Sleep',
    description:
      'Membaca jarak pantul ultrasonik, memfilter noise permukaan air, mengemas payload 3-byte Big-Endian, dan mengelola siklus deep sleep.',
    specs: ['MCU: Dual-Core Xtensa LX6', 'Mode Hemat: Deep Sleep <150 uA', 'Antarmuka: SPI + GPIO'],
    color: '#0f766e',
  },
  {
    id: 'lora',
    number: 4,
    name: 'Modul Transceiver LoRa AS923-2 (RFM95)',
    subtitle: 'Telemetri Jarak Jauh Sub-GHz',
    description:
      'Mengirimkan paket LoRaWAN OTAA Class A pada pita frekuensi AS923-2 Indonesia (921.4 / 921.6 MHz) ke Gateway Subak.',
    specs: ['Frekuensi: 921.4 – 921.6 MHz', 'Modulasi: LoRa CSS (SF10/DR2)', 'Daya TX: +14 dBm'],
    color: '#0284c7',
  },
  {
    id: 'battery',
    number: 5,
    name: 'Baterai Li-ion 18650',
    subtitle: 'Penyimpanan Daya Cadangan',
    description:
      'Menjaga operasi node sensor tetap stabil pada malam hari maupun saat cuaca mendung berkepanjangan.',
    specs: ['Kapasitas: 2 x 3000 mAh (3.7V)', 'Proteksi: BMS Overcharge/Discharge', 'Otonomi: >7 hari tanpa matahari'],
    color: '#d97706',
  },
  {
    id: 'scc',
    number: 6,
    name: 'Solar Charge Controller',
    subtitle: 'Manajemen Pengisian MPPT/TP4056',
    description:
      'Mengatur arus pengisian dari panel surya ke baterai Li-ion 18650 dan menstabilkan suplai 3.3V menuju ESP32 & RFM95.',
    specs: ['Input Surya: 5V–6.5V', 'Regulasi Output: 3.3V LDO', 'Efisiensi: >88%'],
    color: '#7c3aed',
  },
  {
    id: 'ultrasonic',
    number: 7,
    name: 'Sensor Ultrasonik Nirkontak (JSN-SR04T)',
    subtitle: 'Pengukuran Elevasi Muka Air H',
    description:
      'Terpasang menghadap permukaan air di hulu ambang Tembuku Penyahcah untuk mengukur tinggi muka air H tanpa kontak langsung.',
    specs: ['Probe: Waterproof Sealed 40 kHz', 'Rentang Ukur: 20 cm – 450 cm', 'Resolusi: 1 mm (uint16)'],
    color: '#059669',
  },
];

export interface HydraulicResult {
  heightCm: number;
  heightMm: number;
  heightM: number;
  qM3PerSec: number;
  qLs: number;
  qM3PerHour: number;
  tektek: number;
}

export interface BlockAllocation {
  blockId: string;
  code: 'A' | 'B' | 'C';
  name: string;
  zone: 'Hulu' | 'Tengah' | 'Hilir';
  areaHa: number;
  phaseName: string;
  kFase: number;
  claimLs: number;
  claimTektek: number;
  allocatedLs: number;
  allocatedM3PerHour: number;
  allocatedTektek: number;
  reductionLs: number;
  fulfillmentPct: number;
  bpi: number;
  cumulativeSupply: number;
}

export interface LoraLinkState {
  connected: boolean;
  mode: SimulationMode;
  mqttConnected: boolean;
  lwnConnected: boolean;
  devEui: string;
  frequencyMhz: number;
  rssi: number;
  snr: number;
  fCnt: number;
  lastPayloadHex: string;
  lastUplinkAt: string;
  batteryPct: number;
}

export interface DssEvaluation {
  status: WaterStatus;
  availableLs: number;
  availableTektek: number;
  totalClaimLs: number;
  totalClaimTektek: number;
  deficitLs: number;
  deficitTektek: number;
  recommendedRule: 'CEA' | 'CEL';
}

export interface ActiveDecision {
  rule: DssRule;
  allocations: BlockAllocation[];
  pekasehName: string;
  notes: string;
  decidedAt: string;
}

export interface FullSystemState {
  timestamp: string;
  hydraulic: HydraulicResult;
  loraLink: LoraLinkState;
  dss: DssEvaluation;
  activeDecision: ActiveDecision;
}
