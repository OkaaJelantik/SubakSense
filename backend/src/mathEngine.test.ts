import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBpiBasi,
  computeWeirDischarge,
  evaluateDssScenario,
  solveCEA,
  solveCEL,
} from './mathEngine.js';
import { SubakBlock, SystemConfig } from './types.js';

const DEFAULT_CONFIG: SystemConfig = {
  cCoeff: 1.705,
  bWidth: 0.5,
  gravity: 9.81,
  qBase: 1.25,
  kTektek: 15.0,
  activeRule: 'CEA',
};

const SEED_BLOCKS: SubakBlock[] = [
  {
    id: 'blok-a',
    code: 'A',
    name: 'Blok A — Subak Anyar (Hulu)',
    zone: 'Hulu',
    areaHa: 12,
    phaseName: 'Pengolahan Lahan (Melasah)',
    kFase: 1.3,
    cumulativeSupply: 1450,
    officerName: 'I Made Wijaya',
    effectiveDate: '2026-11-01',
  },
  {
    id: 'blok-b',
    code: 'B',
    name: 'Blok B — Subak Sari (Tengah)',
    zone: 'Tengah',
    areaHa: 16,
    phaseName: 'Tanam / Vegetatif Awal',
    kFase: 1.1,
    cumulativeSupply: 1280,
    officerName: 'I Nyoman Sudarma',
    effectiveDate: '2026-11-01',
  },
  {
    id: 'blok-c',
    code: 'C',
    name: 'Blok C — Subak Merta (Hilir)',
    zone: 'Hilir',
    areaHa: 20,
    phaseName: 'Generatif / Bunting',
    kFase: 1.0,
    cumulativeSupply: 1120,
    officerName: 'I Ketut Suardana',
    effectiveDate: '2026-11-01',
  },
];

test('Broad-Crested Weir discharge at 42 cm and 12 cm', () => {
  const h42 = computeWeirDischarge(42, DEFAULT_CONFIG);
  // Q = 1.705 * 0.5 * (0.42^1.5) * 1000 ≈ 232.04 L/s
  assert.ok(Math.abs(h42.qLs - 232.04) < 0.1, `Expected ~232.04 L/s, got ${h42.qLs}`);
  assert.ok(Math.abs(h42.tektek - 232.04 / 15) < 0.02);

  const h12 = computeWeirDischarge(12, DEFAULT_CONFIG);
  // Q = 1.705 * 0.5 * (0.12^1.5) * 1000 ≈ 35.44 L/s
  assert.ok(Math.abs(h12.qLs - 35.44) < 0.1, `Expected ~35.44 L/s, got ${h12.qLs}`);
  assert.ok(Math.abs(h12.tektek - 35.44 / 15) < 0.02);
});

test('CEA and CEL water-filling conservation & boundary properties', () => {
  const claims = [19.5, 22.0, 25.0];
  const estate = 35.44;

  const cea = solveCEA(estate, claims);
  const ceaSum = cea.allocations.reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(ceaSum - estate) < 1e-6);
  cea.allocations.forEach((x, idx) => {
    assert.ok(x >= 0 && x <= claims[idx] + 1e-9);
  });

  const cel = solveCEL(estate, claims);
  const celSum = cel.allocations.reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(celSum - estate) < 1e-6);
  cel.allocations.forEach((x, idx) => {
    assert.ok(x >= 0 && x <= claims[idx] + 1e-9);
  });
});

test('Zero water and CUKUP edge cases', () => {
  const zeroHyd = computeWeirDischarge(0, DEFAULT_CONFIG);
  assert.equal(zeroHyd.qLs, 0);
  const zeroDss = evaluateDssScenario(zeroHyd, SEED_BLOCKS, DEFAULT_CONFIG);
  assert.equal(zeroDss.status, 'DEFISIT');
  assert.equal(zeroDss.cea.totalAllocatedLs, 0);
  assert.equal(zeroDss.cel.totalAllocatedLs, 0);

  const ampleHyd = computeWeirDischarge(42, DEFAULT_CONFIG);
  const ampleDss = evaluateDssScenario(ampleHyd, SEED_BLOCKS, DEFAULT_CONFIG);
  assert.equal(ampleDss.status, 'CUKUP');
  assert.equal(ampleDss.deficitLs, 0);
  assert.ok(Math.abs(ampleDss.cea.totalAllocatedLs - ampleDss.totalClaimLs) < 1e-3);
});

test('BPI sums to 1 and BASI evaluates lower-variance rule', () => {
  const { bpis, basi } = computeBpiBasi([10, 12, 14], [1450, 1280, 1120]);
  const sumBpi = bpis.reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(sumBpi - 1) < 1e-9);
  assert.ok(basi >= 0);
});
