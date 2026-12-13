import { useEffect, useState } from 'react';
import {
  BookOpen,
  Droplets,
  ExternalLink,
  History,
  Scale,
  Sprout,
  Waves,
} from 'lucide-react';
import { FullSystemState } from './types';
import { WaterCondition } from './pages/WaterCondition';
import { PlantingPhase } from './pages/PlantingPhase';
import { AllocationDss } from './pages/AllocationDss';
import { AwigAwigRef } from './pages/AwigAwigRef';
import { AuditHistory } from './pages/AuditHistory';

const BACKEND_HTTP = 'http://localhost:3001';
const BACKEND_WS = 'ws://localhost:3001/ws';

type PageId = 'water' | 'phase' | 'dss' | 'awig' | 'history';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof Droplets }> = [
  { id: 'water', label: '1. Kondisi Air (Telemetri)', icon: Droplets },
  { id: 'phase', label: '2. Fase Tanam (Parameter)', icon: Sprout },
  { id: 'dss', label: '3. Skenario Alokasi (DSS)', icon: Scale },
  { id: 'awig', label: '4. Rujukan Awig-Awig', icon: BookOpen },
  { id: 'history', label: '5. Riwayat (Audit Log)', icon: History },
];

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('water');
  const [state, setState] = useState<FullSystemState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  useEffect(() => {
    fetch(`${BACKEND_HTTP}/api/state`)
      .then((r) => r.json())
      .then((d: FullSystemState) => setState(d))
      .catch(() => {});

    let ws: WebSocket | null = null;
    let timer: number | null = null;

    const connect = () => {
      ws = new WebSocket(BACKEND_WS);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        timer = window.setTimeout(connect, 2500);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string; payload: FullSystemState };
          if (msg.type === 'STATE_UPDATED') {
            setState(msg.payload);
          }
        } catch {
          // ignore
        }
      };
    };

    connect();
    return () => {
      if (timer) window.clearTimeout(timer);
      ws?.close();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Emerald & Water Blue Sidebar */}
      <aside className="lg:w-72 bg-gradient-to-b from-emerald-900 via-emerald-800 to-sky-900 text-white flex flex-col justify-between p-5 shrink-0">
        <div>
          <div className="flex items-center gap-3 pb-5 border-b border-white/15">
            <div className="h-10 w-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Waves className="w-6 h-6 text-cyan-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">SubakSense</h1>
              <p className="text-[11px] text-emerald-200">Sistem Pendukung Keputusan Tektek</p>
            </div>
          </div>

          <nav className="mt-5 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActivePage(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition text-left ${
                    isActive
                      ? 'bg-white text-emerald-900 shadow-md'
                      : 'text-emerald-100 hover:bg-white/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-600' : 'text-cyan-300'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 pt-4 border-t border-white/15 space-y-3 text-xs">
          <div className="bg-white/10 rounded-xl p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-emerald-200">Status Mesin DSS:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  wsConnected ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'
                }`}
              >
                {wsConnected ? 'Live' : 'Terputus'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-emerald-100">
              <span>Mode:</span>
              <span className="font-mono uppercase">{state?.loraLink.mode ?? 'chirpstack'}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-emerald-100">
              <span>Uplink Terakhir:</span>
              <span>
                {state?.loraLink.lastUplinkAt
                  ? new Date(state.loraLink.lastUplinkAt).toLocaleTimeString('id-ID')
                  : '—'}
              </span>
            </div>
          </div>

          <a
            href="http://localhost:5173"
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold transition"
          >
            <span>Buka Simulasi 3D</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 lg:p-8 overflow-y-auto">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {NAV_ITEMS.find((n) => n.id === activePage)?.label}
            </h2>
            <p className="text-xs text-slate-500">
              Tembuku Penyahcah • Subak Anyar (Hulu), Subak Sari (Tengah), Subak Merta (Hilir)
            </p>
          </div>
          {state && (
            <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs shadow-sm">
              <span>
                H = <strong className="text-sky-700">{state.hydraulic.heightCm.toFixed(1)} cm</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span>
                Q = <strong className="text-emerald-700">{state.hydraulic.qLs.toFixed(2)} L/s</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span>
                <strong>{state.hydraulic.tektek.toFixed(2)} tektek</strong>
              </span>
            </div>
          )}
        </header>

        {!state ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Menghubungkan ke Backend SubakSense (http://localhost:3001)...
          </div>
        ) : (
          <>
            {activePage === 'water' && <WaterCondition state={state} />}
            {activePage === 'phase' && <PlantingPhase state={state} backendUrl={BACKEND_HTTP} />}
            {activePage === 'dss' && <AllocationDss state={state} backendUrl={BACKEND_HTTP} />}
            {activePage === 'awig' && <AwigAwigRef backendUrl={BACKEND_HTTP} />}
            {activePage === 'history' && (
              <AuditHistory backendUrl={BACKEND_HTTP} refreshSignal={state.timestamp} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
