import { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import {
  BlockAllocation,
  PhaseChangeLogRow,
  SangkepanDecisionRow,
  TelemetryLogRow,
} from '../types';

interface AuditHistoryProps {
  backendUrl: string;
  refreshSignal: string;
}

export function AuditHistory({ backendUrl, refreshSignal }: AuditHistoryProps) {
  const [tab, setTab] = useState<'telemetry' | 'phases' | 'decisions'>('telemetry');
  const [telemetry, setTelemetry] = useState<TelemetryLogRow[]>([]);
  const [phaseChanges, setPhaseChanges] = useState<PhaseChangeLogRow[]>([]);
  const [decisions, setDecisions] = useState<SangkepanDecisionRow[]>([]);

  const loadLogs = () => {
    fetch(`${backendUrl}/api/logs`)
      .then((r) => r.json())
      .then(
        (d: {
          telemetry?: TelemetryLogRow[];
          phaseChanges?: PhaseChangeLogRow[];
          decisions?: SangkepanDecisionRow[];
        }) => {
          setTelemetry(d.telemetry ?? []);
          setPhaseChanges(d.phaseChanges ?? []);
          setDecisions(d.decisions ?? []);
        }
      )
      .catch(() => {});
  };

  useEffect(() => {
    loadLogs();
  }, [backendUrl, refreshSignal]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-600" />
            Riwayat & Audit Log Sistem SubakSense
          </h2>
          <p className="text-xs text-slate-500">
            Rekam jejak telemetri debit air, pembaruan fase tanam nyorog, dan keputusan Sangkepan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {(
              [
                ['telemetry', 'Log Telemetri Debit Air'],
                ['phases', 'Perubahan Fase Tanam'],
                ['decisions', 'Keputusan Sangkepan'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  tab === id ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={loadLogs}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Muat Ulang"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
        {tab === 'telemetry' && (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Waktu</th>
                <th className="py-2.5 px-3 text-right">H (cm)</th>
                <th className="py-2.5 px-3 text-right">Q (L/s)</th>
                <th className="py-2.5 px-3 text-right">Tektek</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Frekuensi / RSSI</th>
                <th className="py-2.5 px-3">Hex</th>
                <th className="py-2.5 px-3">Sumber</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {telemetry.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-600">
                    {new Date(row.createdAt).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{row.heightCm.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-sky-700">{row.qLs.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{row.tektek.toFixed(2)}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        row.status === 'CUKUP'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {row.frequencyMhz.toFixed(1)} MHz / {row.rssi} dBm
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{row.payloadHex}</td>
                  <td className="py-2.5 px-3 text-slate-500">{row.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'phases' && (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Waktu</th>
                <th className="py-2.5 px-3">Blok Subak</th>
                <th className="py-2.5 px-3">Perubahan Fase</th>
                <th className="py-2.5 px-3 text-right">Perubahan K_fase</th>
                <th className="py-2.5 px-3">Berlaku</th>
                <th className="py-2.5 px-3">Penanggung Jawab</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {phaseChanges.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Belum ada riwayat perubahan fase tanam.
                  </td>
                </tr>
              )}
              {phaseChanges.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-600">
                    {new Date(row.createdAt).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{row.blockName}</td>
                  <td className="py-2.5 px-3">
                    <span className="text-slate-500">{row.oldPhase}</span>{' '}
                    <span className="text-emerald-600 font-bold">→</span>{' '}
                    <span className="font-semibold text-slate-900">{row.newPhase}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {row.oldKFase.toFixed(2)} → {row.newKFase.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500">{row.effectiveDate}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{row.officerName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'decisions' && (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Waktu</th>
                <th className="py-2.5 px-3 text-right">Debit Saat Keputusan</th>
                <th className="py-2.5 px-3">Aturan Terpilih</th>
                <th className="py-2.5 px-3">Rincian Alokasi Tektek</th>
                <th className="py-2.5 px-3">Alasan Musyawarah Sangkepan</th>
                <th className="py-2.5 px-3">Pekaseh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {decisions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Belum ada catatan keputusan Sangkepan tersimpan.
                  </td>
                </tr>
              )}
              {decisions.map((row) => {
                let parsed: BlockAllocation[] = [];
                try {
                  parsed = JSON.parse(row.allocationsJson) as BlockAllocation[];
                } catch {
                  parsed = [];
                }
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="font-semibold text-sky-700">{row.availableLs.toFixed(2)} L/s</div>
                      <div className="text-slate-500">{row.availableTektek.toFixed(2)} tektek</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-800">
                        {row.ruleSelected}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {parsed.map((a) => (
                        <div key={a.blockId} className="text-slate-700">
                          Blok {a.code}: <span className="font-bold text-emerald-700">{a.allocatedTektek.toFixed(2)} tektek</span>
                        </div>
                      ))}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 max-w-xs">{row.notes}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {row.pekasehName}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
