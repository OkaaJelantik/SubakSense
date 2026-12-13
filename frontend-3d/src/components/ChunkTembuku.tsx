import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

interface ChunkTembukuProps {
  heightCm: number;
  qLs: number;
  pulseCount: number;
  inspectMode: boolean;
  explodedView: boolean;
  selectedPartId: string | null;
  onSelectPart: (partId: string) => void;
}

export function ChunkTembuku({
  heightCm,
  qLs,
  pulseCount,
  inspectMode,
  explodedView,
  selectedPartId,
  onSelectPart,
}: ChunkTembukuProps) {
  const upstreamWaterRef = useRef<THREE.Mesh>(null);
  const cascadeWaterRef = useRef<THREE.Mesh>(null);
  const downstreamWaterRef = useRef<THREE.Mesh>(null);
  const ultraConeRef = useRef<THREE.Mesh>(null);
  const pulseRing1Ref = useRef<THREE.Mesh>(null);
  const pulseRing2Ref = useRef<THREE.Mesh>(null);

  const partRefs = useRef<Record<string, THREE.Group | null>>({});
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const pulseProgressRef = useRef(1);
  const lastPulseCountRef = useRef(pulseCount);

  // Normalized water height: 0..80 cm -> 0.12..1.35 world units above channel floor (y = 0.25)
  const normH = Math.max(0, Math.min(1, heightCm / 80));
  const waterTopY = 0.35 + normH * 1.15;
  const weirCrestY = 0.68;
  const overflowDepth = Math.max(0.03, waterTopY - weirCrestY);
  const sensorBottomY = 2.65;
  const coneHeight = Math.max(0.25, sensorBottomY - waterTopY);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    if (pulseCount !== lastPulseCountRef.current) {
      lastPulseCountRef.current = pulseCount;
      pulseProgressRef.current = 0;
    }

    if (pulseProgressRef.current < 1) {
      pulseProgressRef.current = Math.min(1, pulseProgressRef.current + delta * 0.7);
    }

    // Animate upstream water height & subtle ripple
    if (upstreamWaterRef.current) {
      const targetScaleY = Math.max(0.08, (waterTopY - 0.25) / 1.0);
      upstreamWaterRef.current.scale.y = THREE.MathUtils.lerp(
        upstreamWaterRef.current.scale.y,
        targetScaleY,
        0.12
      );
      upstreamWaterRef.current.position.y =
        0.25 + (upstreamWaterRef.current.scale.y * 1.0) / 2 + Math.sin(t * 2.5) * 0.008;
    }

    // Cascade sheet over broad-crested weir
    if (cascadeWaterRef.current) {
      const flowVisible = heightCm > 2 ? 1 : 0.08;
      const targetScaleY = overflowDepth * flowVisible;
      cascadeWaterRef.current.scale.y = THREE.MathUtils.lerp(
        cascadeWaterRef.current.scale.y,
        Math.max(0.04, targetScaleY),
        0.12
      );
      cascadeWaterRef.current.position.y = weirCrestY + cascadeWaterRef.current.scale.y * 0.45;
    }

    // Downstream channel level proportional to Q
    if (downstreamWaterRef.current) {
      const dsLevel = Math.max(0.08, Math.min(0.55, 0.1 + (qLs / 550) * 0.45));
      downstreamWaterRef.current.scale.y = THREE.MathUtils.lerp(
        downstreamWaterRef.current.scale.y,
        dsLevel,
        0.1
      );
      downstreamWaterRef.current.position.y =
        0.2 + downstreamWaterRef.current.scale.y * 0.5 + Math.sin(t * 4.0) * 0.006;
    }

    // Ultrasonic pulse cone resizing dynamically to water surface
    if (ultraConeRef.current) {
      ultraConeRef.current.scale.y = THREE.MathUtils.lerp(ultraConeRef.current.scale.y, coneHeight, 0.15);
      ultraConeRef.current.position.y = sensorBottomY - ultraConeRef.current.scale.y / 2;
      const mat = ultraConeRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.22 + Math.sin(t * 6) * 0.08;
    }

    // LoRa radio wave rings from antenna
    const rings = [pulseRing1Ref.current, pulseRing2Ref.current];
    rings.forEach((ring, idx) => {
      if (!ring) return;
      const p = (pulseProgressRef.current + idx * 0.35) % 1;
      const active = pulseProgressRef.current < 0.99;
      ring.visible = active;
      if (active) {
        const s = 0.4 + p * 3.8;
        ring.scale.set(s, s, 1);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - p) * 0.75;
      }
    });

    // Exploded view smooth animation for the 7 hardware parts
    const explodeFactor = inspectMode && explodedView ? 1 : 0;
    const targetOffsets: Record<string, [number, number, number]> = {
      solar: [0, 1.35 * explodeFactor, 0],
      casing: [0, 0.75 * explodeFactor, -0.45 * explodeFactor],
      esp32: [-0.7 * explodeFactor, 0.25 * explodeFactor, 0.35 * explodeFactor],
      lora: [0.75 * explodeFactor, 0.35 * explodeFactor, 0.35 * explodeFactor],
      battery: [-0.65 * explodeFactor, -0.25 * explodeFactor, -0.35 * explodeFactor],
      scc: [0.65 * explodeFactor, -0.2 * explodeFactor, -0.35 * explodeFactor],
      ultrasonic: [0, -0.7 * explodeFactor, 0],
    };

    Object.entries(targetOffsets).forEach(([id, offset]) => {
      const grp = partRefs.current[id];
      if (!grp) return;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, offset[0], 0.1);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, offset[1], 0.1);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, offset[2], 0.1);
    });
  });

  const partInteractiveProps = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      if (!inspectMode) return;
      e.stopPropagation();
      onSelectPart(id);
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      if (!inspectMode) return;
      e.stopPropagation();
      setHoveredPart(id);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      setHoveredPart(null);
      document.body.style.cursor = 'default';
    },
  });

  const isHighlighted = (id: string) => selectedPartId === id || hoveredPart === id;

  return (
    <group position={[0, 0, 0]}>
      {/* Terrain Base Slab */}
      <mesh receiveShadow position={[0, -0.25, 0]}>
        <boxGeometry args={[18, 0.5, 16]} />
        <meshStandardMaterial color="#6b8f47" roughness={0.9} />
      </mesh>

      {/* Flanking Terraced Rice Paddies (Left & Right) */}
      <mesh receiveShadow position={[-5.4, 0.15, -1]}>
        <boxGeometry args={[6.4, 0.4, 12]} />
        <meshStandardMaterial color="#4d9e45" roughness={0.85} />
      </mesh>
      <mesh receiveShadow position={[5.4, 0.15, -1]}>
        <boxGeometry args={[6.4, 0.4, 12]} />
        <meshStandardMaterial color="#58a84c" roughness={0.85} />
      </mesh>
      {/* Paddy water sheen */}
      <mesh receiveShadow position={[-5.4, 0.36, -1]}>
        <boxGeometry args={[5.8, 0.03, 11.2]} />
        <meshStandardMaterial color="#67b779" roughness={0.25} metalness={0.1} />
      </mesh>
      <mesh receiveShadow position={[5.4, 0.36, -1]}>
        <boxGeometry args={[5.8, 0.03, 11.2]} />
        <meshStandardMaterial color="#67b779" roughness={0.25} metalness={0.1} />
      </mesh>

      {/* Low-poly Tropical Trees */}
      {[
        [-7.5, 0.35, -5.5],
        [-7.8, 0.35, 3.8],
        [7.4, 0.35, -5.0],
        [7.6, 0.35, 4.5],
      ].map(([tx, ty, tz], i) => (
        <group key={i} position={[tx, ty, tz]}>
          <mesh castShadow position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.14, 0.22, 1.8, 7]} />
            <meshStandardMaterial color="#7c5338" roughness={0.9} />
          </mesh>
          <mesh castShadow position={[0, 2.0, 0]}>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#2e7d32" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Concrete/Stone Irrigation Channel Bed & Walls */}
      <mesh receiveShadow position={[0, 0.12, 0]}>
        <boxGeometry args={[3.4, 0.25, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.9} />
      </mesh>
      {/* Left & Right Stone Retaining Walls */}
      <mesh castShadow receiveShadow position={[-1.55, 0.9, 0]}>
        <boxGeometry args={[0.45, 1.5, 16]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>
      <mesh castShadow receiveShadow position={[1.55, 0.9, 0]}>
        <boxGeometry args={[0.45, 1.5, 16]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>

      {/* Broad-Crested Weir (Ambang Lebar Tembuku Penyahcah, b = 0.50m scaled) */}
      <mesh castShadow receiveShadow position={[0, 0.46, 0.6]}>
        <boxGeometry args={[2.65, 0.44, 1.4]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>

      {/* Upstream Water Body (H varies 0..80 cm) */}
      <mesh ref={upstreamWaterRef} position={[0, 0.7, -3.7]} scale={[1, 0.6, 1]}>
        <boxGeometry args={[2.62, 1.0, 7.6]} />
        <meshPhysicalMaterial
          color="#0ea5e9"
          transparent
          opacity={0.78}
          roughness={0.15}
          metalness={0.05}
        />
      </mesh>

      {/* Weir Crest Overflow Sheet */}
      <mesh ref={cascadeWaterRef} position={[0, 0.72, 0.65]} scale={[1, 0.25, 1]}>
        <boxGeometry args={[2.62, 0.9, 1.5]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.82} roughness={0.12} />
      </mesh>

      {/* Downstream Waterfall & Canal Flow */}
      <mesh position={[0, 0.48, 1.48]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[2.6, 0.45, 0.35]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.75} roughness={0.1} />
      </mesh>
      <mesh ref={downstreamWaterRef} position={[0, 0.35, 4.7]} scale={[1, 0.3, 1]}>
        <boxGeometry args={[2.62, 1.0, 6.4]} />
        <meshPhysicalMaterial color="#0284c7" transparent opacity={0.76} roughness={0.18} />
      </mesh>

      {/* Steel Support Pole & Cantilever Arm */}
      <group position={[1.55, 0, -1.6]}>
        <mesh castShadow position={[0, 2.1, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 2.8, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh castShadow position={[-0.78, 3.35, 0]}>
          <boxGeometry args={[1.65, 0.08, 0.08]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>

      {/* Ultrasonic Beam Cone (JSN-SR04T -> Water Surface) */}
      <mesh ref={ultraConeRef} position={[0, 1.8, -1.6]} scale={[1, coneHeight, 1]}>
        <cylinderGeometry args={[0.08, 0.48, 1, 16, 1, true]} />
        <meshStandardMaterial
          color="#22d3ee"
          transparent
          opacity={0.26}
          side={THREE.DoubleSide}
          emissive="#06b6d4"
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* LoRa Radio Pulse Rings */}
      <group position={[0.25, 3.85, -1.6]}>
        <mesh ref={pulseRing1Ref} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 0.43, 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pulseRing2Ref} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 0.43, 32]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* End-Node IoT Assembly (7 Clickable Explodable Components) */}
      <group position={[0, 3.05, -1.6]}>
        {/* 1. Panel Surya 6V 10 WP */}
        <group
          ref={(el) => {
            partRefs.current.solar = el;
          }}
          {...partInteractiveProps('solar')}
        >
          <mesh castShadow position={[0, 0.44, 0]} rotation={[0.22, 0, 0]}>
            <boxGeometry args={[0.92, 0.05, 0.68]} />
            <meshStandardMaterial
              color={isHighlighted('solar') ? '#60a5fa' : '#1e3a8a'}
              emissive={isHighlighted('solar') ? '#2563eb' : '#000000'}
              emissiveIntensity={0.45}
              metalness={0.4}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.468, 0]} rotation={[0.22, 0, 0]}>
            <boxGeometry args={[0.84, 0.01, 0.6]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.7} roughness={0.15} />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[0.6, 0.5, 0]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('solar')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-blue-600 text-white shadow whitespace-nowrap"
              >
                1. Panel Surya
              </button>
            </Html>
          )}
        </group>

        {/* 2. Casing Pelindung Tahan Cuaca (IP65) */}
        <group
          ref={(el) => {
            partRefs.current.casing = el;
          }}
          {...partInteractiveProps('casing')}
        >
          <mesh castShadow position={[0, 0.05, 0]}>
            <boxGeometry args={[0.72, 0.42, 0.56]} />
            <meshStandardMaterial
              color={isHighlighted('casing') ? '#cbd5e1' : '#94a3b8'}
              emissive={isHighlighted('casing') ? '#475569' : '#000000'}
              emissiveIntensity={0.35}
              transparent={explodedView && inspectMode}
              opacity={explodedView && inspectMode ? 0.62 : 1}
              roughness={0.45}
            />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[-0.62, 0.22, -0.3]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('casing')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-700 text-white shadow whitespace-nowrap"
              >
                2. Casing IP65
              </button>
            </Html>
          )}
        </group>

        {/* 3. Mikrokontroler ESP32 */}
        <group
          ref={(el) => {
            partRefs.current.esp32 = el;
          }}
          {...partInteractiveProps('esp32')}
        >
          <mesh castShadow position={[-0.14, 0.08, 0.06]}>
            <boxGeometry args={[0.24, 0.05, 0.34]} />
            <meshStandardMaterial
              color={isHighlighted('esp32') ? '#2dd4bf' : '#0f766e'}
              emissive={isHighlighted('esp32') ? '#14b8a6' : '#000000'}
              emissiveIntensity={0.45}
            />
          </mesh>
          <mesh position={[-0.14, 0.115, 0.02]}>
            <boxGeometry args={[0.12, 0.03, 0.14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[-0.3, 0.25, 0.25]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('esp32')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-teal-700 text-white shadow whitespace-nowrap"
              >
                3. ESP32
              </button>
            </Html>
          )}
        </group>

        {/* 4. Modul Transceiver LoRa AS923-2 (RFM95) + Antena */}
        <group
          ref={(el) => {
            partRefs.current.lora = el;
          }}
          {...partInteractiveProps('lora')}
        >
          <mesh castShadow position={[0.16, 0.08, 0.06]}>
            <boxGeometry args={[0.22, 0.05, 0.24]} />
            <meshStandardMaterial
              color={isHighlighted('lora') ? '#38bdf8' : '#0284c7'}
              emissive={isHighlighted('lora') ? '#0ea5e9' : '#000000'}
              emissiveIntensity={0.45}
            />
          </mesh>
          {/* Antenna */}
          <mesh castShadow position={[0.24, 0.56, 0.06]}>
            <cylinderGeometry args={[0.02, 0.03, 0.9, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[0.38, 0.26, 0.2]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('lora')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-sky-600 text-white shadow whitespace-nowrap"
              >
                4. LoRa RFM95
              </button>
            </Html>
          )}
        </group>

        {/* 5. Baterai Li-ion 18650 */}
        <group
          ref={(el) => {
            partRefs.current.battery = el;
          }}
          {...partInteractiveProps('battery')}
        >
          <mesh castShadow position={[-0.14, -0.02, -0.1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.075, 0.34, 12]} />
            <meshStandardMaterial
              color={isHighlighted('battery') ? '#fbbf24' : '#d97706'}
              emissive={isHighlighted('battery') ? '#f59e0b' : '#000000'}
              emissiveIntensity={0.4}
            />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[-0.36, -0.1, -0.25]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('battery')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-600 text-white shadow whitespace-nowrap"
              >
                5. Baterai 18650
              </button>
            </Html>
          )}
        </group>

        {/* 6. Solar Charge Controller */}
        <group
          ref={(el) => {
            partRefs.current.scc = el;
          }}
          {...partInteractiveProps('scc')}
        >
          <mesh castShadow position={[0.14, -0.02, -0.1]}>
            <boxGeometry args={[0.2, 0.04, 0.18]} />
            <meshStandardMaterial
              color={isHighlighted('scc') ? '#a78bfa' : '#7c3aed'}
              emissive={isHighlighted('scc') ? '#8b5cf6' : '#000000'}
              emissiveIntensity={0.45}
            />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[0.35, -0.08, -0.24]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('scc')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-violet-600 text-white shadow whitespace-nowrap"
              >
                6. Charge Controller
              </button>
            </Html>
          )}
        </group>

        {/* 7. Sensor Ultrasonik JSN-SR04T */}
        <group
          ref={(el) => {
            partRefs.current.ultrasonic = el;
          }}
          {...partInteractiveProps('ultrasonic')}
        >
          <mesh castShadow position={[0, -0.28, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.24, 14]} />
            <meshStandardMaterial
              color={isHighlighted('ultrasonic') ? '#34d399' : '#059669'}
              emissive={isHighlighted('ultrasonic') ? '#10b981' : '#000000'}
              emissiveIntensity={0.45}
            />
          </mesh>
          <mesh position={[0, -0.41, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.03, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.2} />
          </mesh>
          {inspectMode && explodedView && (
            <Html position={[0.38, -0.32, 0]} center distanceFactor={8}>
              <button
                onClick={() => onSelectPart('ultrasonic')}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-600 text-white shadow whitespace-nowrap"
              >
                7. JSN-SR04T
              </button>
            </Html>
          )}
        </group>
      </group>

      {/* Water Level Ruler Badge */}
      {!inspectMode && (
        <Html position={[-1.85, 1.45, -1.6]} center distanceFactor={14}>
          <div className="bg-slate-900/85 backdrop-blur border border-cyan-400/50 rounded-lg px-2.5 py-1 text-xs text-white shadow-lg whitespace-nowrap">
            <div className="font-bold text-cyan-300">Tembuku Penyahcah</div>
            <div>H = {heightCm.toFixed(1)} cm • Q = {qLs.toFixed(1)} L/s</div>
          </div>
        </Html>
      )}
    </group>
  );
}
