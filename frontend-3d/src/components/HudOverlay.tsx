import {
  Activity,
  Cpu,
  Droplets,
  ExternalLink,
  Layers,
  Maximize2,
  Minimize2,
  Radio,
  RotateCcw,
  Sliders,
  Sprout,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ChunkId, FullSystemState, HARDWARE_PARTS } from '../types';

interface HudOverlayProps {
  state: FullSystemState | null;
  wsConnected: boolean;
  sliderHeightCm: number;
  onSliderChange: (heightCm: number) => void;
  activeChunk: ChunkId;
  onSelectChunk: (chunk: ChunkId) => void;
  inspectMode: boolean;
  onToggleInspect: () => void;
  explodedView: boolean;
  onToggleExploded: () => void;
  selectedPartId: string | null;
  onSelectPart: (id: string | null) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  dispatching: boolean;
}

export function HudOverlay({
  state,
  wsConnected,
  sliderHeightCm,
  onSliderChange,
  activeChunk,
  onSelectChunk,
  inspectMode,
  onToggleInspect,
  explodedView,
  onToggleExploded,
  selectedPartId,
  onSelectPart,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  dispatching,
}: HudOverlayProps) {
  const selectedPart = HARDWARE_PARTS.find((p) => p.id === selectedPartId) ?? HARDWARE_PARTS[0];
  const hMm = Math.round(sliderHeightCm * 10);
  const previewHex = `${((hMm >> 8) & 0xff).toString(16).padStart(2, '0')}${(hMm & 0xff)
    .toString(16)
    .padStart(2, '0')}5f`;

  const hydraulic = state?.hydraulic;
  const dss = state?.dss;
  const lora = state?.loraLink;

  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 z-10">
      {/* Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-2xl px-4 py-2.5 shadow-xl">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow">
            <Droplets className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-white">SubakSense 3D</h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  wsConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {wsConnected ? 'LIVE WS' : 'TERPUTUS'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/20 text-sky-300 uppercase">
                {lora?.mode ?? 'chirpstack'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Simulasi Fisik Tembuku Penyahcah • LoRaWAN AS923-2 • DSS Tektek
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5 bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-2xl px-4 py-2 shadow-xl">
          <div className="text-right pr-3 border-r border-slate-700">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Elevasi H</div>
            <div className="text-sm font-bold text-cyan-300">
              {hydraulic ? `${hydraulic.heightCm.toFixed(1)} cm` : `${sliderHeightCm.toFixed(1)} cm`}
            </div>
          </div>
          <div className="text-right pr-3 border-r border-slate-700">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Debit Q</div>
            <div className="text-sm font-bold text-sky-300">
              {hydraulic ? `${hydraulic.qLs.toFixed(1)} L/s` : '—'}
            </div>
          </div>
          <div className="text-right pr-3 border-r border-slate-700">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Ketersediaan</div>
            <div className="text-sm font-bold text-emerald-300">
              {hydraulic ? `${hydraulic.tektek.toFixed(2)} tektek` : '—'}
            </div>
          </div>
          <div className="pr-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                dss?.status === 'CUKUP'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/25 text-amber-300 border border-amber-500/40'
              }`}
            >
              {dss?.status ?? 'CUKUP'}
            </span>
          </div>
          <a
            href="http://localhost:5174"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition"
          >
            Dashboard DSS
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Middle Contextual Side Panels */}
      <div className="flex items-start justify-between gap-4 my-auto">
        {/* Left Panel: Water Level Control or Chunk Info */}
        {activeChunk === 'tembuku' && (
          <div className="pointer-events-auto w-80 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
                <Sliders className="w-4 h-4" />
                <span>Simulasi Elevasi Muka Air (H)</span>
              </div>
              {dispatching && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 animate-pulse">
                  TX LoRa...
                </span>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400">Tinggi di atas ambang</span>
                <span className="font-bold text-white">{sliderHeightCm.toFixed(1)} cm ({hMm} mm)</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={0.5}
                value={sliderHeightCm}
                onChange={(e) => onSliderChange(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>0 cm (Kering)</span>
                <span>40 cm</span>
                <span>80 cm (Maks)</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => onSliderChange(12)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition"
              >
                Defisit 12 cm
              </button>
              <button
                onClick={() => onSliderChange(28)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 transition"
              >
                Normal 28 cm
              </button>
              <button
                onClick={() => onSliderChange(45)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition"
              >
                Melimpah 45 cm
              </button>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Payload Hex (3B):</span>
                <span className="font-mono text-cyan-300 font-semibold">0x{previewHex}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Terakhir di ChirpStack:</span>
                <span className="font-mono text-emerald-300">0x{lora?.lastPayloadHex ?? '01a45f'}</span>
              </div>
            </div>

            {/* Inspect & Exploded View Controls */}
            <div className="pt-1 border-t border-slate-800 flex flex-col gap-2">
              <button
                onClick={onToggleInspect}
                className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition ${
                  inspectMode
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600'
                }`}
              >
                {inspectMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                <span>{inspectMode ? 'Keluar Mode Inspect' : 'Inspect Perangkat End-Node'}</span>
              </button>

              {inspectMode && (
                <button
                  onClick={onToggleExploded}
                  className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition ${
                    explodedView
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>{explodedView ? 'Satukan Rakitan' : 'Exploded View (7 Komponen)'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {activeChunk === 'gateway' && (
          <div className="pointer-events-auto w-80 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-2xl space-y-2.5">
            <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm">
              <Radio className="w-4 h-4" />
              <span>Diagnostik Link LoRaWAN AS923-2</span>
            </div>
            <div className="text-xs space-y-1.5 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">DevEUI:</span>
                <span className="font-mono text-white">{lora?.devEui ?? '0202020202020202'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Frekuensi TX:</span>
                <span className="font-semibold text-sky-300">{lora?.frequencyMhz.toFixed(1) ?? '921.6'} MHz</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RSSI / SNR:</span>
                <span>
                  {lora?.rssi ?? -60} dBm / {lora?.snr.toFixed(1) ?? '7.0'} dB
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Frame Counter (FCnt):</span>
                <span>#{lora?.fCnt ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Baterai Node:</span>
                <span className="text-emerald-300">{lora?.batteryPct ?? 95}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">MQTT / LWN Bridge:</span>
                <span>
                  {lora?.mqttConnected ? 'MQTT OK' : 'MQTT -'} / {lora?.lwnConnected ? 'LWN OK' : 'LWN -'}
                </span>
              </div>
            </div>
          </div>
        )}

        {activeChunk === 'subak' && (
          <div className="pointer-events-auto w-80 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <Sprout className="w-4 h-4" />
                <span>Alokasi Pintu Air Aktif</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                {state?.activeDecision.rule ?? 'CEA'}
              </span>
            </div>
            <div className="space-y-2">
              {state?.activeDecision.allocations.map((alloc) => (
                <div
                  key={alloc.blockId}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                >
                  <div className="flex justify-between font-semibold text-white">
                    <span>Blok {alloc.code} ({alloc.zone})</span>
                    <span className="text-cyan-300">{alloc.allocatedTektek.toFixed(2)} tektek</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 mt-0.5">
                    <span>{alloc.phaseName}</span>
                    <span>
                      {alloc.allocatedLs.toFixed(1)} L/s ({alloc.fulfillmentPct.toFixed(0)}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Right Panel: 7-Part Hardware Inspector Card (when Inspect Mode is active) */}
        {inspectMode && (
          <div className="pointer-events-auto w-80 bg-slate-900/90 backdrop-blur-md border border-cyan-500/40 rounded-2xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
              <Cpu className="w-4 h-4" />
              <span>Inspeksi Komponen End-Node</span>
            </div>

            <div className="flex flex-wrap gap-1">
              {HARDWARE_PARTS.map((part) => (
                <button
                  key={part.id}
                  onClick={() => onSelectPart(part.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                    selectedPart.id === part.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  #{part.number}
                </button>
              ))}
            </div>

            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="text-xs font-bold text-white">
                {selectedPart.number}. {selectedPart.name}
              </div>
              <div className="text-[11px] font-medium text-cyan-300">{selectedPart.subtitle}</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{selectedPart.description}</p>
              <ul className="space-y-1 pt-1 border-t border-slate-800">
                {selectedPart.specs.map((sp) => (
                  <li key={sp} className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {sp}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Game-Style Chunk Dock & Camera Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl p-1.5 shadow-xl">
          <button
            onClick={() => onSelectChunk('tembuku')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeChunk === 'tembuku'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Chunk 1: Tembuku Penyahcah</span>
          </button>
          <button
            onClick={() => onSelectChunk('gateway')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeChunk === 'gateway'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Chunk 2: Gateway & Server</span>
          </button>
          <button
            onClick={() => onSelectChunk('subak')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeChunk === 'subak'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Sprout className="w-4 h-4" />
            <span>Chunk 3: Blok Subak</span>
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl p-1.5 shadow-xl">
          <button
            onClick={onZoomIn}
            title="Zoom In"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={onZoomOut}
            title="Zoom Out"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={onResetCamera}
            title="Reset Kamera"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
