import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ActiveDecision, WaterStatus } from '../types';

interface ChunkSubakProps {
  activeDecision: ActiveDecision;
  status: WaterStatus;
  active: boolean;
}

export function ChunkSubak({ activeDecision, status, active }: ChunkSubakProps) {
  const gateRefs = useRef<Array<THREE.Mesh | null>>([]);
  const canalRefs = useRef<Array<THREE.Mesh | null>>([]);

  const allocations = activeDecision.allocations;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    allocations.forEach((alloc, idx) => {
      const ratio = Math.max(0.05, Math.min(1, alloc.fulfillmentPct / 100));
      const gate = gateRefs.current[idx];
      if (gate) {
        const targetY = 0.55 + ratio * 0.65;
        gate.position.y = THREE.MathUtils.lerp(gate.position.y, targetY, 0.1);
      }

      const canal = canalRefs.current[idx];
      if (canal) {
        const targetScaleY = 0.12 + ratio * 0.88;
        canal.scale.y = THREE.MathUtils.lerp(canal.scale.y, targetScaleY, 0.1);
        canal.position.y = 0.22 + canal.scale.y * 0.15 + Math.sin(t * (2 + ratio * 3) + idx) * 0.005;
      }
    });
  });

  const blockXOffsets = [-5.8, 0, 5.8];

  return (
    <group position={[0, 0, 26]}>
      {/* Terrain Slab */}
      <mesh receiveShadow position={[0, -0.25, 0]}>
        <boxGeometry args={[20, 0.5, 16]} />
        <meshStandardMaterial color="#5d8340" roughness={0.9} />
      </mesh>

      {/* Main Feeder Canal from Chunk 1 */}
      <mesh receiveShadow position={[0, 0.15, -6]}>
        <boxGeometry args={[2.6, 0.3, 4.5]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.33, -6]}>
        <boxGeometry args={[2.0, 0.18, 4.5]} />
        <meshPhysicalMaterial color="#0ea5e9" transparent opacity={0.78} roughness={0.15} />
      </mesh>

      {/* Tembuku Cabang (Central 3-Way Distributor Basin) */}
      <mesh castShadow receiveShadow position={[0, 0.35, -3.5]}>
        <boxGeometry args={[14.2, 0.7, 1.8]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.62, -3.5]}>
        <boxGeometry args={[13.6, 0.25, 1.2]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.8} roughness={0.15} />
      </mesh>

      {/* 3 Subak Blocks: A (Hulu), B (Tengah), C (Hilir) */}
      {allocations.map((alloc, idx) => {
        const bx = blockXOffsets[idx] ?? (idx - 1) * 5.8;
        const pct = Math.max(0, Math.min(100, alloc.fulfillmentPct));
        const paddyColor =
          pct >= 85 ? '#22c55e' : pct >= 55 ? '#84cc16' : '#eab308';

        return (
          <group key={alloc.blockId} position={[bx, 0, 0]}>
            {/* Stone Sluice Frame + Animated Gate */}
            <mesh castShadow position={[-0.75, 0.85, -2.5]}>
              <boxGeometry args={[0.2, 1.3, 0.25]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh castShadow position={[0.75, 0.85, -2.5]}>
              <boxGeometry args={[0.2, 1.3, 0.25]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh
              ref={(el) => {
                gateRefs.current[idx] = el;
              }}
              castShadow
              position={[0, 0.85, -2.5]}
            >
              <boxGeometry args={[1.3, 0.7, 0.12]} />
              <meshStandardMaterial color="#b45309" metalness={0.3} roughness={0.6} />
            </mesh>

            {/* Tertiary Canal Stone + Water */}
            <mesh receiveShadow position={[0, 0.14, 0.2]}>
              <boxGeometry args={[1.6, 0.28, 5.4]} />
              <meshStandardMaterial color="#64748b" />
            </mesh>
            <mesh
              ref={(el) => {
                canalRefs.current[idx] = el;
              }}
              position={[0, 0.3, 0.2]}
            >
              <boxGeometry args={[1.15, 0.3, 5.2]} />
              <meshPhysicalMaterial color="#0ea5e9" transparent opacity={0.8} roughness={0.15} />
            </mesh>

            {/* Terraced Paddy Plots (3 cascading levels) */}
            {[0, 1, 2].map((tier) => (
              <group key={tier} position={[0, 0.22 - tier * 0.1, 3.0 + tier * 1.45]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[4.6, 0.35, 1.3]} />
                  <meshStandardMaterial color="#78563a" roughness={0.9} />
                </mesh>
                <mesh receiveShadow position={[0, 0.19, 0]}>
                  <boxGeometry args={[4.2, 0.06, 1.05]} />
                  <meshStandardMaterial color={paddyColor} roughness={0.7} />
                </mesh>
              </group>
            ))}

            {/* Floating Block Allocation Label */}
            <Html position={[0, 2.15, 2.2]} center distanceFactor={active ? 16 : 24}>
              <div className="bg-slate-900/90 backdrop-blur border border-emerald-400/50 rounded-xl px-3 py-1.5 text-xs text-white shadow-xl whitespace-nowrap">
                <div className="font-bold text-emerald-300">
                  Blok {alloc.code} ({alloc.zone})
                </div>
                <div className="text-[11px] text-slate-300">{alloc.phaseName}</div>
                <div className="mt-1 flex items-center gap-2 font-semibold text-cyan-300">
                  <span>{alloc.allocatedTektek.toFixed(2)} tektek</span>
                  <span className="text-slate-400">|</span>
                  <span>{alloc.allocatedLs.toFixed(1)} L/s</span>
                  <span
                    className={`px-1 rounded text-[10px] ${
                      pct >= 99
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : 'bg-amber-500/25 text-amber-300'
                    }`}
                  >
                    {pct.toFixed(0)}%
                  </span>
                </div>
              </div>
            </Html>
          </group>
        );
      })}

      {/* Chunk 3 Active Rule Banner */}
      <Html position={[0, 3.4, -3.5]} center distanceFactor={active ? 18 : 26}>
        <div className="bg-slate-950/90 border border-slate-700 rounded-lg px-3 py-1 text-xs text-slate-200 shadow-lg whitespace-nowrap">
          Distribusi Pintu Air — Status:{' '}
          <span className={status === 'CUKUP' ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
            {status}
          </span>{' '}
          ({activeDecision.rule})
        </div>
      </Html>
    </group>
  );
}
