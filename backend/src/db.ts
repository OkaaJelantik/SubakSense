import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  AwigAwigArticle,
  DssRule,
  PhaseChangeLogRow,
  SangkepanDecisionRow,
  SubakBlock,
  SystemConfig,
  TelemetryLogRow,
  WaterStatus,
} from './types.js';

export class SubakDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    const resolved = path.resolve(dbPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    this.db = new DatabaseSync(resolved);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.initSchema();
    this.seedDefaults();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS system_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        c_coeff REAL NOT NULL,
        b_width REAL NOT NULL,
        gravity REAL NOT NULL,
        q_base REAL NOT NULL,
        k_tektek REAL NOT NULL,
        active_rule TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subak_blocks (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        zone TEXT NOT NULL,
        area_ha REAL NOT NULL,
        phase_name TEXT NOT NULL,
        k_fase REAL NOT NULL,
        cumulative_supply REAL NOT NULL,
        officer_name TEXT NOT NULL,
        effective_date TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS telemetry_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        height_cm REAL NOT NULL,
        height_mm INTEGER NOT NULL,
        q_ls REAL NOT NULL,
        q_m3_per_hour REAL NOT NULL,
        tektek REAL NOT NULL,
        status TEXT NOT NULL,
        source TEXT NOT NULL,
        rssi REAL NOT NULL,
        snr REAL NOT NULL,
        frequency_mhz REAL NOT NULL,
        payload_hex TEXT NOT NULL,
        battery_pct INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS phase_change_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        block_id TEXT NOT NULL,
        block_name TEXT NOT NULL,
        old_phase TEXT NOT NULL,
        new_phase TEXT NOT NULL,
        old_k_fase REAL NOT NULL,
        new_k_fase REAL NOT NULL,
        officer_name TEXT NOT NULL,
        effective_date TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sangkepan_decisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        available_ls REAL NOT NULL,
        available_tektek REAL NOT NULL,
        rule_selected TEXT NOT NULL,
        allocations_json TEXT NOT NULL,
        notes TEXT NOT NULL,
        pekaseh_name TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS awig_awig_articles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pasal TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        ratified_date TEXT NOT NULL,
        category TEXT NOT NULL
      );
    `);
  }

  private seedDefaults(): void {
    const configRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM system_config').get() as { cnt: number };
    if (configRow.cnt === 0) {
      this.db
        .prepare(
          `INSERT INTO system_config (id, c_coeff, b_width, gravity, q_base, k_tektek, active_rule)
           VALUES (1, 1.705, 0.50, 9.81, 1.25, 15.0, 'CEA')`
        )
        .run();
    }

    const blockCount = this.db.prepare('SELECT COUNT(*) AS cnt FROM subak_blocks').get() as { cnt: number };
    if (blockCount.cnt === 0) {
      const insertBlock = this.db.prepare(
        `INSERT INTO subak_blocks (id, code, name, zone, area_ha, phase_name, k_fase, cumulative_supply, officer_name, effective_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      insertBlock.run(
        'blok-a',
        'A',
        'Blok A — Subak Anyar (Hulu)',
        'Hulu',
        12.0,
        'Pengolahan Lahan (Melasah)',
        1.3,
        1450.0,
        'I Made Wijaya',
        '2026-11-01'
      );
      insertBlock.run(
        'blok-b',
        'B',
        'Blok B — Subak Sari (Tengah)',
        'Tengah',
        16.0,
        'Tanam / Vegetatif Awal',
        1.1,
        1280.0,
        'I Nyoman Sudarma',
        '2026-11-01'
      );
      insertBlock.run(
        'blok-c',
        'C',
        'Blok C — Subak Merta (Hilir)',
        'Hilir',
        20.0,
        'Generatif / Bunting',
        1.0,
        1120.0,
        'I Ketut Suardana',
        '2026-11-01'
      );
    }

    const awigCount = this.db.prepare('SELECT COUNT(*) AS cnt FROM awig_awig_articles').get() as { cnt: number };
    if (awigCount.cnt === 0) {
      const insertAwig = this.db.prepare(
        `INSERT INTO awig_awig_articles (pasal, title, content, ratified_date, category)
         VALUES (?, ?, ?, ?, ?)`
      );
      insertAwig.run(
        'Pasal 1',
        'Asas Tri Hita Karana dalam Pengelolaan Air Subak',
        'Air irigasi merupakan karunia Ida Sang Hyang Widhi Wasa yang dikelola secara komunal berdasarkan asas Parahyangan, Pawongan, dan Palemahan. Setiap krama Subak berkewajiban menjaga kelestarian saluran tembuku serta mematuhi pembagian air hasil kesepakatan Sangkepan.',
        '2024-03-15',
        'Tata Nilai & Prinsip Umum'
      );
      insertAwig.run(
        'Pasal 4',
        'Satuan Adat Tektek dan Kewajiban Ayahan',
        'Hak perolehan air tiap blok sawah dinyatakan dalam satuan adat Tektek, yang dikonversikan setara 15,0 Liter/detik per 1 Tektek pada bangunan ukur Tembuku Penyahcah. Hak atas Tektek berbanding lurus dengan pemenuhan kewajiban ayahan (kerja bakti pemeliharaan saluran dan upacara Subak).',
        '2024-03-15',
        'Satuan Tektek & Ayahan'
      );
      insertAwig.run(
        'Pasal 7',
        'Pola Giliran Nyorog (Hulu–Tengah–Hilir)',
        'Untuk menghindari puncak kebutuhan air bersamaan, masa tanam diatur menggunakan pola nyorog bergilir antara Blok Hulu (Subak Anyar), Blok Tengah (Subak Sari), dan Blok Hilir (Subak Merta). Perubahan fase tanam wajib dilaporkan oleh Kelihan Blok dan dicatat ke sistem.',
        '2024-03-15',
        'Pola Tanam Nyorog'
      );
      insertAwig.run(
        'Pasal 11',
        'Pembagian Air Saat Musim Kemarau / Kondisi Defisit',
        'Apabila debit aktual pada Tembuku Penyahcah lebih kecil daripada total klaim kebutuhan seluruh blok (E(t) < C_total), maka pembagian air harus dilakukan secara adil dan proporsional tanpa merugikan blok hilir maupun blok dengan luas lahan kecil, menggunakan acuan kuantitatif Constrained Equal Awards (CEA) atau Constrained Equal Losses (CEL).',
        '2024-03-15',
        'Alokasi Defisit & Keadilan'
      );
      insertAwig.run(
        'Pasal 15',
        'Musyawarah Sangkepan dan Kewenangan Pekaseh',
        'Rekomendasi pembagian Tektek dari Sistem Pendukung Keputusan bersifat sebagai bahan pertimbangan objektif. Keputusan akhir pembagian pintu tembuku ditetapkan dalam musyawarah Sangkepan Subak yang dipimpin oleh Pekaseh, dan alasan musyawarah wajib dicatat secara terbuka dalam Buku Riwayat Subak.',
        '2024-03-15',
        'Musyawarah Sangkepan'
      );
    }

    const telCount = this.db.prepare('SELECT COUNT(*) AS cnt FROM telemetry_logs').get() as { cnt: number };
    if (telCount.cnt === 0) {
      this.db
        .prepare(
          `INSERT INTO telemetry_logs (created_at, height_cm, height_mm, q_ls, q_m3_per_hour, tektek, status, source, rssi, snr, frequency_mhz, payload_hex, battery_pct)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          new Date().toISOString(),
          42.0,
          420,
          232.04,
          835.34,
          15.47,
          'CUKUP',
          'seed-init',
          -60,
          7.0,
          921.6,
          '01a45f',
          95
        );
    }
  }

  getConfig(): SystemConfig {
    const row = this.db.prepare('SELECT * FROM system_config WHERE id = 1').get() as Record<string, unknown>;
    return {
      cCoeff: Number(row.c_coeff),
      bWidth: Number(row.b_width),
      gravity: Number(row.gravity),
      qBase: Number(row.q_base),
      kTektek: Number(row.k_tektek),
      activeRule: String(row.active_rule) as DssRule,
    };
  }

  setActiveRule(rule: DssRule): void {
    this.db.prepare('UPDATE system_config SET active_rule = ? WHERE id = 1').run(rule);
  }

  getBlocks(): SubakBlock[] {
    const rows = this.db.prepare('SELECT * FROM subak_blocks ORDER BY code ASC').all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      code: String(row.code) as 'A' | 'B' | 'C',
      name: String(row.name),
      zone: String(row.zone) as 'Hulu' | 'Tengah' | 'Hilir',
      areaHa: Number(row.area_ha),
      phaseName: String(row.phase_name),
      kFase: Number(row.k_fase),
      cumulativeSupply: Number(row.cumulative_supply),
      officerName: String(row.officer_name),
      effectiveDate: String(row.effective_date),
    }));
  }

  updateBlockPhase(params: {
    blockId: string;
    phaseName: string;
    kFase: number;
    officerName: string;
    effectiveDate: string;
  }): SubakBlock {
    const existing = this.getBlocks().find((b) => b.id === params.blockId || b.code === params.blockId);
    if (!existing) {
      throw new Error(`Blok Subak tidak ditemukan: ${params.blockId}`);
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE subak_blocks
         SET phase_name = ?, k_fase = ?, officer_name = ?, effective_date = ?
         WHERE id = ?`
      )
      .run(params.phaseName, params.kFase, params.officerName, params.effectiveDate, existing.id);

    this.db
      .prepare(
        `INSERT INTO phase_change_logs (created_at, block_id, block_name, old_phase, new_phase, old_k_fase, new_k_fase, officer_name, effective_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        now,
        existing.id,
        existing.name,
        existing.phaseName,
        params.phaseName,
        existing.kFase,
        params.kFase,
        params.officerName,
        params.effectiveDate
      );

    return this.getBlocks().find((b) => b.id === existing.id)!;
  }

  addTelemetryLog(entry: {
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
  }): void {
    this.db
      .prepare(
        `INSERT INTO telemetry_logs (created_at, height_cm, height_mm, q_ls, q_m3_per_hour, tektek, status, source, rssi, snr, frequency_mhz, payload_hex, battery_pct)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.createdAt,
        entry.heightCm,
        entry.heightMm,
        entry.qLs,
        entry.qM3PerHour,
        entry.tektek,
        entry.status,
        entry.source,
        entry.rssi,
        entry.snr,
        entry.frequencyMhz,
        entry.payloadHex,
        entry.batteryPct
      );
  }

  getRecentTelemetry(limit = 50): TelemetryLogRow[] {
    const rows = this.db
      .prepare('SELECT * FROM telemetry_logs ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: Number(row.id),
      createdAt: String(row.created_at),
      heightCm: Number(row.height_cm),
      heightMm: Number(row.height_mm),
      qLs: Number(row.q_ls),
      qM3PerHour: Number(row.q_m3_per_hour),
      tektek: Number(row.tektek),
      status: String(row.status) as WaterStatus,
      source: String(row.source),
      rssi: Number(row.rssi),
      snr: Number(row.snr),
      frequencyMhz: Number(row.frequency_mhz),
      payloadHex: String(row.payload_hex),
      batteryPct: Number(row.battery_pct),
    }));
  }

  recordDecision(params: {
    availableLs: number;
    availableTektek: number;
    ruleSelected: DssRule;
    allocations: Array<{ blockId: string; allocatedLs: number }>;
    notes: string;
    pekasehName: string;
  }): SangkepanDecisionRow {
    const now = new Date().toISOString();
    const updateSup = this.db.prepare(
      'UPDATE subak_blocks SET cumulative_supply = cumulative_supply + ? WHERE id = ?'
    );
    for (const alloc of params.allocations) {
      updateSup.run(alloc.allocatedLs, alloc.blockId);
    }

    this.setActiveRule(params.ruleSelected);

    const allocationsJson = JSON.stringify(params.allocations);
    const info = this.db
      .prepare(
        `INSERT INTO sangkepan_decisions (created_at, available_ls, available_tektek, rule_selected, allocations_json, notes, pekaseh_name)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        now,
        params.availableLs,
        params.availableTektek,
        params.ruleSelected,
        allocationsJson,
        params.notes,
        params.pekasehName
      );

    return {
      id: Number(info.lastInsertRowid),
      createdAt: now,
      availableLs: params.availableLs,
      availableTektek: params.availableTektek,
      ruleSelected: params.ruleSelected,
      allocationsJson,
      notes: params.notes,
      pekasehName: params.pekasehName,
    };
  }

  getLatestDecision(): SangkepanDecisionRow | null {
    const row = this.db
      .prepare('SELECT * FROM sangkepan_decisions ORDER BY id DESC LIMIT 1')
      .get() as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: Number(row.id),
      createdAt: String(row.created_at),
      availableLs: Number(row.available_ls),
      availableTektek: Number(row.available_tektek),
      ruleSelected: String(row.rule_selected) as DssRule,
      allocationsJson: String(row.allocations_json),
      notes: String(row.notes),
      pekasehName: String(row.pekaseh_name),
    };
  }

  getPhaseChangeLogs(limit = 100): PhaseChangeLogRow[] {
    const rows = this.db
      .prepare('SELECT * FROM phase_change_logs ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: Number(row.id),
      createdAt: String(row.created_at),
      blockId: String(row.block_id),
      blockName: String(row.block_name),
      oldPhase: String(row.old_phase),
      newPhase: String(row.new_phase),
      oldKFase: Number(row.old_k_fase),
      newKFase: Number(row.new_k_fase),
      officerName: String(row.officer_name),
      effectiveDate: String(row.effective_date),
    }));
  }

  getDecisionLogs(limit = 100): SangkepanDecisionRow[] {
    const rows = this.db
      .prepare('SELECT * FROM sangkepan_decisions ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: Number(row.id),
      createdAt: String(row.created_at),
      availableLs: Number(row.available_ls),
      availableTektek: Number(row.available_tektek),
      ruleSelected: String(row.rule_selected) as DssRule,
      allocationsJson: String(row.allocations_json),
      notes: String(row.notes),
      pekasehName: String(row.pekaseh_name),
    }));
  }

  getAwigAwigArticles(): AwigAwigArticle[] {
    const rows = this.db
      .prepare('SELECT * FROM awig_awig_articles ORDER BY id ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: Number(row.id),
      pasal: String(row.pasal),
      title: String(row.title),
      content: String(row.content),
      ratifiedDate: String(row.ratified_date),
      category: String(row.category),
    }));
  }
}
