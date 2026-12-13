import { FormEvent, useEffect, useState } from 'react';
import { Award, CheckCircle2, Scale, ShieldAlert } from 'lucide-react';
import { DssRule, FullSystemState } from '../types';

interface AllocationDssProps {
  state: FullSystemState;
  backendUrl: string;
}

export function AllocationDss({ state, backendUrl }: AllocationDssProps) {
  const { dss, activeDecision } = state;
  const [selectedRule, setSelectedRule] = useState<DssRule>(dss.recommendedRule);
  const [pekasehName, setPekasehName] = useState(activeDecision.pekasehName || 'I Wayan Raka (Pekaseh)');
  const [notes, setNotes] = useState('');
  const [manualTektek, setManualTektek] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    const initial: Record<string, number> = {};
    dss.cea.allocations.forEach((a) => {
      initial[a.blockId] = Number(a.allocatedTektek.toFixed(2));
    });
    setManualTektek(initial);
  }, [dss.availableLs, dss.cea.allocations]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`${backendUrl}/api/dss/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rule: selectedRule,
          pekaseh_name: pekasehName,
          notes,
          manual_allocations_tektek: selectedRule === 'MANUAL_OVERRIDE' ? manualTektek : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error ?? 'Gagal menyimpan keputusan Sangkepan' });
      } else {
        setNotes('');
        setFeedback({
          ok: true,
          msg: `Keputusan Sangkepan (${selectedRule}) diterapkan ke pembagian pintu air & dicatat ke Audit Log.`,
        });
      }
    } catch {
      setFeedback({ ok: false, msg: 'Gagal menghubungi Backend DSS' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Aggregate Comparison Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-slate-500">Total Klaim Kebutuhan (C_total)</div>
            <div className="text-2xl font-bold text-slate-900">
              {dss.totalClaimLs.toFixed(2)} L/s{' '}
              <span className="text-sm font-semibold text-slate-500">
                ({dss.totalClaimTektek.toFixed(2)} tektek)
              </span>
            </div>
          </div>
          <div className="h-10 w-px bg-slate-200 hidden sm:block" />
          <div>
            <div className="text-xs text-slate-500">Debit Tersedia E(t)</div>
            <div className="text-2xl font-bold text-sky-700">
              {dss.availableLs.toFixed(2)} L/s{' '}
              <span className="text-sm font-semibold text-sky-600">
                ({dss.availableTektek.toFixed(2)} tektek)
              </span>
            </div>
          </div>
          {dss.status === 'DEFISIT' && (
            <>
              <div className="h-10 w-px bg-slate-200 hidden sm:block" />
              <div>
                <div className="text-xs text-amber-700">Selisih Defisit</div>
                <div className="text-xl font-bold text-amber-700">
                  -{dss.deficitLs.toFixed(2)} L/s (-{dss.deficitTektek.toFixed(2)} tektek)
                </div>
              </div>
            </>
          )}
        </div>

        <div
          className={`px-4 py-2 rounded-xl text-sm font-extrabold tracking-wide flex items-center gap-2 ${
            dss.status === 'CUKUP'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : 'bg-amber-100 text-amber-800 border border-amber-300'
          }`}
        >
          {dss.status === 'DEFISIT' && <ShieldAlert className="w-4 h-4" />}
          <span>{dss.status === 'CUKUP' ? 'CUKUP' : 'DEFISIT AIR'}</span>
        </div>
      </div>

      {/* Primary DSS Recommendation Card */}
      <div className="bg-gradient-to-r from-emerald-50 to-sky-50 border border-emerald-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
            <Award className="w-5 h-5 text-emerald-600" />
            <span>Rekomendasi Alokasi (Bankruptcy Rules) — Pilihan Utama Mesin DSS: {dss.recommendedRule}</span>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white text-emerald-700 border border-emerald-200">
            Keputusan Aktif Saat Ini: {activeDecision.rule}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-700 leading-relaxed">{dss.recommendationReason}</p>
      </div>

      {/* Side-by-Side CEA vs CEL Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* CEA Table */}
        <div
          className={`bg-white rounded-2xl border p-5 shadow-sm ${
            dss.recommendedRule === 'CEA' ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-600" />
                Aturan 1: CEA (Constrained Equal Awards)
              </h3>
              <p className="text-xs text-slate-500">Menyamakan batas jatah air diterima tiap blok (β = {dss.cea.beta.toFixed(2)} L/s)</p>
            </div>
            {dss.recommendedRule === 'CEA' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                BASI Terendah
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-y border-slate-200">
                <tr>
                  <th className="py-2 px-2">Blok</th>
                  <th className="py-2 px-2 text-right">Klaim (L/s)</th>
                  <th className="py-2 px-2 text-right">Jatah (L/s)</th>
                  <th className="py-2 px-2 text-right">Jatah (Tektek)</th>
                  <th className="py-2 px-2 text-right">Penuh (%)</th>
                  <th className="py-2 px-2 text-right">BPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dss.cea.allocations.map((row) => (
                  <tr key={row.blockId}>
                    <td className="py-2.5 px-2 font-semibold text-slate-900">Blok {row.code} ({row.zone})</td>
                    <td className="py-2.5 px-2 text-right">{row.claimLs.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-semibold text-sky-700">{row.allocatedLs.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-emerald-700">{row.allocatedTektek.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right">{row.fulfillmentPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-2 text-right font-mono">{row.bpi.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                <tr>
                  <td className="py-2 px-2">Total / BASI</td>
                  <td className="py-2 px-2 text-right">{dss.totalClaimLs.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-sky-700">{dss.cea.totalAllocatedLs.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-emerald-700">{dss.cea.totalAllocatedTektek.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right">—</td>
                  <td className="py-2 px-2 text-right font-mono text-emerald-800">{dss.cea.basi.toFixed(4)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* CEL Table */}
        <div
          className={`bg-white rounded-2xl border p-5 shadow-sm ${
            dss.recommendedRule === 'CEL' ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Scale className="w-4 h-4 text-sky-600" />
                Aturan 2: CEL (Constrained Equal Losses)
              </h3>
              <p className="text-xs text-slate-500">Menyamakan besar pengurangan air tiap blok (β = {dss.cel.beta.toFixed(2)} L/s)</p>
            </div>
            {dss.recommendedRule === 'CEL' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                BASI Terendah
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-y border-slate-200">
                <tr>
                  <th className="py-2 px-2">Blok</th>
                  <th className="py-2 px-2 text-right">Klaim (L/s)</th>
                  <th className="py-2 px-2 text-right">Kurang (L/s)</th>
                  <th className="py-2 px-2 text-right">Jatah (L/s)</th>
                  <th className="py-2 px-2 text-right">Jatah (Tektek)</th>
                  <th className="py-2 px-2 text-right">BPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dss.cel.allocations.map((row) => (
                  <tr key={row.blockId}>
                    <td className="py-2.5 px-2 font-semibold text-slate-900">Blok {row.code} ({row.zone})</td>
                    <td className="py-2.5 px-2 text-right">{row.claimLs.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right text-amber-700">-{row.reductionLs.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-semibold text-sky-700">{row.allocatedLs.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-emerald-700">{row.allocatedTektek.toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-mono">{row.bpi.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                <tr>
                  <td className="py-2 px-2">Total / BASI</td>
                  <td className="py-2 px-2 text-right">{dss.totalClaimLs.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-amber-700">-{dss.deficitLs.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-sky-700">{dss.cel.totalAllocatedLs.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-emerald-700">{dss.cel.totalAllocatedTektek.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right font-mono text-emerald-800">{dss.cel.basi.toFixed(4)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Sangkepan Decision & Override Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900">
          Keputusan Musyawarah Sangkepan & Penyesuaian Manual (Pekaseh)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              ['CEA', 'Gunakan Rekomendasi CEA', 'Melindungi blok dengan klaim kecil agar jatah merata.'],
              ['CEL', 'Gunakan Rekomendasi CEL', 'Membagi pengurangan air secara seimbang pada kondisi defisit.'],
              ['MANUAL_OVERRIDE', 'Penyesuaian Manual / Override', 'Atur manual jatah tektek tiap blok berdasarkan kesepakatan adat.'],
            ] as const
          ).map(([val, title, desc]) => (
            <label
              key={val}
              className={`cursor-pointer rounded-xl border p-3.5 transition ${
                selectedRule === val
                  ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-300'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="dss-rule"
                  value={val}
                  checked={selectedRule === val}
                  onChange={() => setSelectedRule(val)}
                  className="accent-emerald-600"
                />
                <span className="text-sm font-bold text-slate-900">{title}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1 pl-6">{desc}</p>
            </label>
          ))}
        </div>

        {selectedRule === 'MANUAL_OVERRIDE' && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Alokasi Manual per Blok (satuan Tektek)</span>
              <span>Maksimum Total: {dss.availableTektek.toFixed(2)} tektek</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {state.blocks.map((b) => (
                <div key={b.id}>
                  <label className="block text-xs text-slate-600 mb-1">{b.name}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={manualTektek[b.id] ?? 0}
                    onChange={(e) =>
                      setManualTektek((prev) => ({ ...prev, [b.id]: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Catatan Alasan Musyawarah Sangkepan <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Disepakati penerapan aturan CEL karena Blok C sedang masa generatif kritis..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Pekaseh <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={pekasehName}
              onChange={(e) => setPekasehName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={submitting}
              className="mt-3 w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
            >
              {submitting ? 'Menyimpan...' : 'Terapkan & Simpan Keputusan'}
            </button>
          </div>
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
