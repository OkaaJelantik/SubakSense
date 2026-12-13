import { useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Droplets,
  Gauge,
  Radio,
  Waves,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FullSystemState } from '../types';

interface WaterConditionProps {
  state: FullSystemState;
}

export function WaterCondition({ state }: WaterConditionProps) {
  const [rangeFilter, setRangeFilter] = useState<'15m' | '1h' | 'all'>('all');

  const chartData = useMemo(() => {
    const now = Date.now();
    const cutoff =
      rangeFilter === '15m'
        ? now - 15 * 60 * 1000
        : rangeFilter === '1h'
          ? now - 60 * 60 * 1000
          : 0;

    return state.recentTelemetry
      .filter((t) => new Date(t.createdAt).getTime() >= cutoff)
      .map((t) => ({
        time: new Date(t.createdAt).toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        heightCm: t.heightCm,
        qLs: Number(t.qLs.toFixed(2)),
      }));
  }, [state.recentTelemetry, rangeFilter]);

  const { hydraulic, loraLink, dss, activeDecision } = state;

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Tinggi Muka Air (H)</span>
            <Waves className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{hydraulic.heightCm.toFixed(1)}</span>
            <span className="text-sm font-semibold text-sky-600">cm</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hydraulic.heightMm} mm ({hydraulic.heightM.toFixed(3)} m) di atas ambang
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Debit Air Saat Ini (Q)</span>
            <Droplets className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{hydraulic.qLs.toFixed(2)}</span>
            <span className="text-sm font-semibold text-cyan-600">L/s</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hydraulic.qM3PerHour.toFixed(2)} m³/jam • Ambang b={state.config.bWidth.toFixed(2)}m
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Ketersediaan Air (Tektek)</span>
            <Gauge className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-700">{hydraulic.tektek.toFixed(2)}</span>
            <span className="text-sm font-semibold text-emerald-600">tektek</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Konversi: 1 tektek = {state.config.kTektek.toFixed(1)} L/s • Klaim: {dss.totalClaimTektek.toFixed(2)} tektek
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Status Mesin DSS & Jaringan LoRa</span>
            <Radio className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                dss.status === 'CUKUP'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {dss.status}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                loraLink.connected ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'
              }`}
            >
              {loraLink.connected ? 'LoRa Normal' : 'Terputus'}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
            <span>{loraLink.frequencyMhz.toFixed(1)} MHz</span>
            <span>RSSI {loraLink.rssi} dBm</span>
            <span className="inline-flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-600" />
              {loraLink.batteryPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Dual-Axis Line Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Grafik Real-Time Elevasi Muka Air (H) vs Debit Air (Q)
            </h2>
            <p className="text-xs text-slate-500">
              Data mengalir dari Node Tembuku Penyahcah melalui LoRaWAN AS923-2 ({loraLink.devEui})
            </p>
          </div>
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(
              [
                ['15m', '15 Menit'],
                ['1h', '1 Jam'],
                ['all', 'Semua'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setRangeFilter(key)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  rangeFilter === key
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} stroke="#64748b" />
              <YAxis
                yAxisId="left"
                stroke="#0284c7"
                tick={{ fontSize: 11 }}
                label={{ value: 'H (cm)', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#059669"
                tick={{ fontSize: 11 }}
                label={{ value: 'Q (L/s)', angle: 90, position: 'insideRight', style: { fontSize: 11 } }}
              />
              <Tooltip />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="heightCm"
                name="Elevasi H (cm)"
                stroke="#0284c7"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="qLs"
                name="Debit Q (L/s)"
                stroke="#059669"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Block Adequacy Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Ringkasan Status Kecukupan Air per Blok Subak
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
            Aturan Aktif: {activeDecision.rule}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activeDecision.allocations.map((alloc) => (
            <div key={alloc.blockId} className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{alloc.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    alloc.fulfillmentPct >= 99
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {alloc.fulfillmentPct.toFixed(1)}%
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Fase: <span className="font-medium text-slate-700">{alloc.phaseName}</span> ({alloc.areaHa} ha)
              </div>
              <div className="mt-3 flex justify-between text-xs">
                <span className="text-slate-500">Klaim: {alloc.claimTektek.toFixed(2)} tektek</span>
                <span className="font-bold text-emerald-700">
                  Jatah: {alloc.allocatedTektek.toFixed(2)} tektek ({alloc.allocatedLs.toFixed(1)} L/s)
                </span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    alloc.fulfillmentPct >= 99 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, alloc.fulfillmentPct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
