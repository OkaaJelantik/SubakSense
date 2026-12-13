import {
  BlockAllocation,
  DssEvaluation,
  HydraulicResult,
  RuleResult,
  SubakBlock,
  SystemConfig,
} from './types.js';

export const PHASE_PRESETS: Record<string, number> = {
  'Pengolahan Lahan (Melasah)': 1.3,
  'Tanam / Vegetatif Awal': 1.1,
  'Generatif / Bunting': 1.0,
  'Pematangan Bulir': 0.75,
  'Bera / Panen': 0.2,
};

export function roundTo(val: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function computeWeirDischarge(
  heightCm: number,
  config: Pick<SystemConfig, 'cCoeff' | 'bWidth' | 'kTektek'>
): HydraulicResult {
  const safeHeightCm = Math.max(0, Number.isFinite(heightCm) ? heightCm : 0);
  const heightMm = Math.round(safeHeightCm * 10);
  const heightM = safeHeightCm / 100;
  const qM3PerSec = config.cCoeff * config.bWidth * Math.pow(heightM, 1.5);
  const qLs = qM3PerSec * 1000;
  const qM3PerHour = qM3PerSec * 3600;
  const tektek = config.kTektek > 0 ? qLs / config.kTektek : 0;

  return {
    heightCm: roundTo(safeHeightCm, 2),
    heightMm,
    heightM: roundTo(heightM, 4),
    qM3PerSec: roundTo(qM3PerSec, 6),
    qLs: roundTo(qLs, 4),
    qM3PerHour: roundTo(qM3PerHour, 2),
    tektek: roundTo(tektek, 4),
  };
}

export function computeBlockClaimLs(block: SubakBlock, qBase: number): number {
  return block.areaHa * qBase * block.kFase;
}

export function solveCEA(estate: number, claims: number[]): { allocations: number[]; beta: number } {
  if (claims.length === 0) return { allocations: [], beta: 0 };
  if (estate <= 0) return { allocations: claims.map(() => 0), beta: 0 };

  const totalClaims = claims.reduce((sum, c) => sum + c, 0);
  if (estate >= totalClaims) {
    const maxClaim = Math.max(...claims);
    return { allocations: [...claims], beta: maxClaim };
  }

  let low = 0;
  let high = Math.max(...claims);
  for (let iter = 0; iter < 100; iter++) {
    const mid = (low + high) / 2;
    const sum = claims.reduce((acc, c) => acc + Math.min(mid, c), 0);
    if (sum < estate) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const beta = (low + high) / 2;
  const allocations = claims.map((c) => Math.min(beta, c));
  return { allocations, beta };
}

export function solveCEL(estate: number, claims: number[]): { allocations: number[]; beta: number } {
  if (claims.length === 0) return { allocations: [], beta: 0 };
  if (estate <= 0) {
    const maxClaim = Math.max(...claims);
    return { allocations: claims.map(() => 0), beta: maxClaim };
  }

  const totalClaims = claims.reduce((sum, c) => sum + c, 0);
  if (estate >= totalClaims) {
    return { allocations: [...claims], beta: 0 };
  }

  let low = 0;
  let high = Math.max(...claims);
  for (let iter = 0; iter < 100; iter++) {
    const mid = (low + high) / 2;
    const sum = claims.reduce((acc, c) => acc + Math.max(0, c - mid), 0);
    if (sum > estate) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const beta = (low + high) / 2;
  const allocations = claims.map((c) => Math.max(0, c - beta));
  return { allocations, beta };
}

export function computeBpiBasi(
  allocations: number[],
  cumulativeSupplies: number[]
): { bpis: number[]; basi: number } {
  const n = allocations.length;
  if (n === 0) return { bpis: [], basi: 0 };

  const weights = allocations.map((v, i) => Math.max(0, cumulativeSupplies[i] ?? 0) * Math.max(0, v));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  if (totalWeight <= 0) {
    return { bpis: allocations.map(() => 0), basi: 0 };
  }

  const bpis = weights.map((w) => w / totalWeight);
  const mean = bpis.reduce((sum, x) => sum + x, 0) / n;
  if (mean <= 0) {
    return { bpis, basi: 0 };
  }
  const variance = bpis.reduce((sum, x) => sum + (x - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  const basi = stdDev / mean;

  return { bpis, basi };
}

function buildRuleResult(
  rule: 'CEA' | 'CEL',
  beta: number,
  rawAllocations: number[],
  claims: number[],
  blocks: SubakBlock[],
  kTektek: number
): RuleResult {
  const supList = blocks.map((b) => b.cumulativeSupply);
  const { bpis, basi } = computeBpiBasi(rawAllocations, supList);

  const allocations: BlockAllocation[] = blocks.map((block, idx) => {
    const claimLs = claims[idx];
    const allocatedLs = rawAllocations[idx];
    const reductionLs = Math.max(0, claimLs - allocatedLs);
    const fulfillmentPct = claimLs > 0 ? (allocatedLs / claimLs) * 100 : 100;

    return {
      blockId: block.id,
      code: block.code,
      name: block.name,
      zone: block.zone,
      areaHa: block.areaHa,
      phaseName: block.phaseName,
      kFase: block.kFase,
      claimLs: roundTo(claimLs, 4),
      claimTektek: roundTo(claimLs / kTektek, 4),
      allocatedLs: roundTo(allocatedLs, 4),
      allocatedM3PerHour: roundTo(allocatedLs * 3.6, 2),
      allocatedTektek: roundTo(allocatedLs / kTektek, 4),
      reductionLs: roundTo(reductionLs, 4),
      fulfillmentPct: roundTo(fulfillmentPct, 2),
      bpi: roundTo(bpis[idx] ?? 0, 4),
      cumulativeSupply: roundTo(block.cumulativeSupply, 2),
    };
  });

  const totalAllocatedLs = rawAllocations.reduce((sum, v) => sum + v, 0);
  return {
    rule,
    beta: roundTo(beta, 6),
    totalAllocatedLs: roundTo(totalAllocatedLs, 4),
    totalAllocatedTektek: roundTo(totalAllocatedLs / kTektek, 4),
    basi: roundTo(basi, 6),
    allocations,
  };
}

export function evaluateDssScenario(
  hydraulic: HydraulicResult,
  blocks: SubakBlock[],
  config: SystemConfig
): DssEvaluation {
  const claims = blocks.map((b) => computeBlockClaimLs(b, config.qBase));
  const totalClaimLs = claims.reduce((sum, c) => sum + c, 0);
  const availableLs = hydraulic.qLs;
  const status = availableLs >= totalClaimLs ? 'CUKUP' : 'DEFISIT';
  const deficitLs = Math.max(0, totalClaimLs - availableLs);

  const ceaRaw = solveCEA(availableLs, claims);
  const celRaw = solveCEL(availableLs, claims);

  const cea = buildRuleResult('CEA', ceaRaw.beta, ceaRaw.allocations, claims, blocks, config.kTektek);
  const cel = buildRuleResult('CEL', celRaw.beta, celRaw.allocations, claims, blocks, config.kTektek);

  const recommendedRule: 'CEA' | 'CEL' = cel.basi < cea.basi ? 'CEL' : 'CEA';
  const recommendationReason =
    status === 'CUKUP'
      ? 'Debit tersedia memenuhi seluruh klaim kebutuhan blok Subak (100% terpenuhi).'
      : recommendedRule === 'CEL'
        ? `Skor BASI CEL (${cel.basi.toFixed(4)}) lebih rendah daripada CEA (${cea.basi.toFixed(4)}), menandakan beban defisit dan stabilitas distribusi historis lebih berimbang.`
        : `Skor BASI CEA (${cea.basi.toFixed(4)}) lebih rendah atau setara dengan CEL (${cel.basi.toFixed(4)}), melindungi jatah minimal blok dengan klaim kecil secara berkelanjutan.`;

  return {
    status,
    availableLs: roundTo(availableLs, 4),
    availableTektek: roundTo(availableLs / config.kTektek, 4),
    totalClaimLs: roundTo(totalClaimLs, 4),
    totalClaimTektek: roundTo(totalClaimLs / config.kTektek, 4),
    deficitLs: roundTo(deficitLs, 4),
    deficitTektek: roundTo(deficitLs / config.kTektek, 4),
    cea,
    cel,
    recommendedRule,
    recommendationReason,
  };
}
