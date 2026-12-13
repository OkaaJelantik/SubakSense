import { FormEvent, useState } from 'react';
import { CheckCircle2, Sprout } from 'lucide-react';
import { FullSystemState, PHASE_PRESETS } from '../types';

interface PlantingPhaseProps {
  state: FullSystemState;
  backendUrl: string;
}

export function PlantingPhase({ state, backendUrl }: PlantingPhaseProps) {
  const [selectedBlockId, setSelectedBlockId] = useState(state.blocks[0]?.id ?? 'blok-a');
  const currentBlock = state.blocks.find((b) => b.id === selectedBlockId) ?? state.blocks[0];

  const [phaseName, setPhaseName] = useState(currentBlock?.phaseName ?? PHASE_PRESETS[0].name);
  const [kFase, setKFase] = useState(currentBlock?.kFase ?? PHASE_PRESETS[0].kFase);
  const [officerName, setOfficerName] = useState(currentBlock?.officerName ?? 'Kelihan Blok');
  const [effectiveDate, setEffectiveDate] = useState(
    currentBlock?.effectiveDate ?? new Date().toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSelectBlock = (id: string) => {
    setSelectedBlockId(id);
    const found = state.blocks.find((b) => b.id === id);
    if (found) {
      setPhaseName(found.phaseName);
      setKFase(found.kFase);
      setOfficerName(found.officerName);
      setEffectiveDate(found.effectiveDate);
    }
    setFeedback(null);
  };

  const handlePresetChange = (nextPhase: string) => {
    setPhaseName(nextPhase);
    const preset = PHASE_PRESETS.find((p) => p.name === nextPhase);
    if (preset) setKFase(preset.kFase);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`${backendUrl}/api/blocks/phase`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          block_id: selectedBlockId,
          phase_name: phaseName,
          k_fase: kFase,
          officer_name: officerName,
          effective_date: effectiveDate,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error ?? 'Gagal memperbarui fase tanam' });
      } else {
        setFeedback({
          ok: true,
          msg: 'Fase tanam tersimpan. Klaim dan kalkulasi DSS langsung diperbarui.',
        });
      }
    } catch {
      setFeedback({ ok: false, msg: 'Koneksi ke Backend DSS terputus' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Parameters Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sprout className="w-4 h-4 text-emerald-600" />
              Parameter Fase Tanam & Klaim Dinamis (Pola Nyorog)
            </h2>
            <p className="text-xs text-slate-500">
              Rumus Klaim: c_i(t) = A_i × q_base ({state.config.qBase} L/s/ha) × K_fase
            </p>
          </div>
          <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
            Total Klaim: {state.dss.totalClaimLs.toFixed(2)} L/s ({state.dss.totalClaimTektek.toFixed(2)} tektek)
          </div>
        </div>

        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-y border-slate-200">
            <tr>
              <th className="py-3 px-3">Blok Subak</th>
              <th className="py-3 px-3 text-right">Luas (ha)</th>
              <th className="py-3 px-3">Fase Tanam Aktif</th>
              <th className="py-3 px-3 text-right">K_fase</th>
              <th className="py-3 px-3 text-right">Klaim (L/s)</th>
              <th className="py-3 px-3 text-right">Klaim (Tektek)</th>
              <th className="py-3 px-3">Berlaku</th>
              <th className="py-3 px-3">Penanggung Jawab</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.blocks.map((block) => {
              const claimLs = block.areaHa * state.config.qBase * block.kFase;
              const claimTektek = claimLs / state.config.kTektek;
              return (
                <tr key={block.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-3 font-semibold text-slate-900">{block.name}</td>
                  <td className="py-3 px-3 text-right">{block.areaHa.toFixed(1)}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-800 border border-sky-200">
                      {block.phaseName}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold">{block.kFase.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-900">{claimLs.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right font-semibold text-emerald-700">{claimTektek.toFixed(2)}</td>
                  <td className="py-3 px-3 text-xs text-slate-500">{block.effectiveDate}</td>
                  <td className="py-3 px-3 text-xs text-slate-700">{block.officerName}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Update Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900">Pembaruan Fase Tanam Blok Subak</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Blok</label>
            <select
              value={selectedBlockId}
              onChange={(e) => handleSelectBlock(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {state.blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Fase Tanam (Pola Nyorog)
            </label>
            <select
              value={phaseName}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {PHASE_PRESETS.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} (K_fase = {p.kFase.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Penanggung Jawab</label>
            <input
              type="text"
              required
              value={officerName}
              onChange={(e) => setOfficerName(e.target.value)}
              placeholder="Nama Kelihan / Petugas"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Berlaku</label>
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500">
            Koefisien K_fase otomatis: <span className="font-bold text-slate-800">{kFase.toFixed(2)}</span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan Fase'}
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium ${
              feedback.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.msg}</span>
          </div>
        )}
      </form>
    </div>
  );
}
