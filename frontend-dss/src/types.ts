export type SimulationMode = 'chirpstack' | 'loopback';
export type WaterStatus = 'CUKUP' | 'DEFISIT';
export type DssRule = 'CEA' | 'CEL' | 'MANUAL_OVERRIDE';

export const PHASE_PRESETS: Array<{ name: string; kFase: number }> = [
  { name: 'Pengolahan Lahan (Melasah)', kFase: 1.3 },
  { name: 'Tanam / Vegetatif Awal', kFase: 1.1 },
  { name: 'Generatif / Bunting', kFase: 1.0 },
  { name: 'Pematangan Bulir', kFase: 0.75 },
  { name: 'Bera / Panen', kFase: 0.2 },
];

export interface SystemConfig {
  cCoeff: number;
  bWidth: number;
  gravity: number;
  qBase: number;
  kTektek: number;
  activeRule: DssRule;
}

export interface SubakBlock {
  id: string;
  code: 'A' | 'B' | 'C';
  name: string;
  zone: 'Hulu' | 'Tengah' | 'Hilir';
  areaHa: number;
  phaseName: string;
  kFase: number;
  cumulativeSupply: number;
  officerName: string;
  effectiveDate: string;
}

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

export interface RuleResult {
  rule: 'CEA' | 'CEL';
  beta: number;
  totalAllocatedLs: number;
  totalAllocatedTektek: number;
  basi: number;
  allocations: BlockAllocation[];
}

export interface DssEvaluation {
  status: WaterStatus;
  availableLs: number;
  availableTektek: number;
  totalClaimLs: number;
  totalClaimTektek: number;
  deficitLs: number;
  deficitTektek: number;
  cea: RuleResult;
  cel: RuleResult;
  recommendedRule: 'CEA' | 'CEL';
  recommendationReason: string;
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

export interface ActiveDecision {
  rule: DssRule;
  allocations: BlockAllocation[];
  pekasehName: string;
  notes: string;
  decidedAt: string;
}

export interface TelemetryLogRow {
  id: number;
  createdAt: string;
  heightCm: number;
  heightMm: number;
  qLs: number;
  qM3PerHour: number;
  tektek: number;
  status: WaterStatus;
  source: string;
  rssi: number;
  snr: number;
  frequencyMhz: number;
  payloadHex: string;
  batteryPct: number;
}

export interface PhaseChangeLogRow {
  id: number;
  createdAt: string;
  blockId: string;
  blockName: string;
  oldPhase: string;
  newPhase: string;
  oldKFase: number;
  newKFase: number;
  officerName: string;
  effectiveDate: string;
}

export interface SangkepanDecisionRow {
  id: number;
  createdAt: string;
  availableLs: number;
  availableTektek: number;
  ruleSelected: DssRule;
  allocationsJson: string;
  notes: string;
  pekasehName: string;
}

export interface AwigAwigArticle {
  id: number;
  pasal: string;
  title: string;
  content: string;
  ratifiedDate: string;
  category: string;
}

export interface FullSystemState {
  timestamp: string;
  config: SystemConfig;
  hydraulic: HydraulicResult;
  loraLink: LoraLinkState;
  blocks: SubakBlock[];
  dss: DssEvaluation;
  activeDecision: ActiveDecision;
  recentTelemetry: TelemetryLogRow[];
}
