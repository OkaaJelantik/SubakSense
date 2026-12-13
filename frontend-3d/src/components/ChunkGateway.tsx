import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { HydraulicResult, LoraLinkState } from '../types';

interface ChunkGatewayProps {
  loraLink: LoraLinkState;
  hydraulic: HydraulicResult;
  pulseCount: number;
  active: boolean;
}

export function ChunkGateway({ loraLink, hydraulic, pulseCount, active }: ChunkGatewayProps) {
  const led1Ref = useRef<THREE.MeshStandardMaterial>(null);
  const led2Ref = useRef<THREE.MeshStandardMaterial>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (led1Ref.current) {
      led1Ref.current.emissiveIntensity = 0.8 + Math.sin(t * 8) * 0.6;
    }
    if (led2Ref.current) {
      led2Ref.current.emissiveIntensity = 0.6 + Math.cos(t * 5 + pulseCount) * 0.6;
    }
    if (beaconRef.current) {
      beaconRef.current.rotation.y = t * 1.4;
      const s = 1 + Math.sin(t * 4) * 0.12;
      beaconRef.current.scale.set(s, s, s);
    }
  });

  return (
    <group position={[26, 0, -5]}>
      {/* Ground Platform */}
      <mesh receiveShadow position={[0, -0.25, 0]}>
        <boxGeometry args={[12, 0.5, 11]} />
        <meshStandardMaterial color="#739552" roughness={0.9} />
      </mesh>
      {/* Stone Courtyard */}
      <mesh receiveShadow position={[0, 0.05, 0]}>
        <boxGeometry args={[8.5, 0.15, 7.5]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>

      {/* Balinese Watch Pavilion (Bale Pengawas Subak) */}
      <group position={[0, 0.12, 0]}>
        {/* Raised Foundation */}
        <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
          <boxGeometry args={[5.4, 0.5, 4.4]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.8} />
        </mesh>

        {/* 4 Timber Pillars */}
        {[
          [-2.2, 1.5, -1.7],
          [2.2, 1.5, -1.7],
          [-2.2, 1.5, 1.7],
          [2.2, 1.5, 1.7],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} castShadow position={[x, y, z]}>
            <cylinderGeometry args={[0.12, 0.14, 2.2, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.8} />
          </mesh>
        ))}

        {/* Terracotta Pyramid Roof */}
        <mesh castShadow position={[0, 3.2, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[4.2, 1.7, 4]} />
          <meshStandardMaterial color="#b45309" roughness={0.75} />
        </mesh>

        {/* LoRaWAN Gateway Pole & Omnidirectional Antenna */}
        <group position={[-2.4, 2.2, 1.6]}>
          <mesh castShadow position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 2.8, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.6} />
          </mesh>
          {/* Gateway Enclosure */}
          <mesh castShadow position={[0, 0.4, 0]}>
            <boxGeometry args={[0.45, 0.55, 0.28]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          {/* Omni Antenna */}
          <mesh castShadow position={[0, 2.8, 0]}>
            <cylinderGeometry args={[0.03, 0.04, 1.1, 8]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.3} />
          </mesh>
          {/* Signal Beacon */}
          <mesh ref={beaconRef} position={[0, 3.45, 0]}>
            <octahedronGeometry args={[0.15, 0]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#06b6d4"
              emissiveIntensity={1.2}
            />
          </mesh>
        </group>

        {/* Mini Application & ChirpStack Server Rack */}
        <group position={[0.7, 1.25, -0.4]}>
          <mesh castShadow>
            <boxGeometry args={[1.3, 1.5, 0.9]} />
            <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.5} />
          </mesh>
          {/* Server Rack Blades + LEDs */}
          {[0.42, 0.1, -0.22].map((ly, idx) => (
            <group key={idx} position={[0, ly, 0.46]}>
              <mesh>
                <boxGeometry args={[1.1, 0.2, 0.03]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[-0.38, 0, 0.02]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshStandardMaterial
                  ref={idx === 0 ? led1Ref : led2Ref}
                  color="#10b981"
                  emissive="#10b981"
                  emissiveIntensity={1}
                />
              </mesh>
              <mesh position={[-0.26, 0, 0.02]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Gateway Live Info Label */}
      <Html position={[0, 4.9, 0]} center distanceFactor={active ? 14 : 20}>
        <div className="bg-slate-900/90 backdrop-blur border border-sky-400/50 rounded-xl px-3 py-2 text-xs text-slate-100 shadow-xl min-w-[215px]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-bold text-sky-300">Gateway AS923-2 & Server</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                loraLink.connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {loraLink.connected ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-300">
            <span>Freq: {loraLink.frequencyMhz.toFixed(1)} MHz</span>
            <span>RSSI: {loraLink.rssi} dBm</span>
            <span>SNR: {loraLink.snr.toFixed(1)} dB</span>
            <span>Hex: {loraLink.lastPayloadHex}</span>
          </div>
          <div className="mt-1 pt-1 border-t border-slate-700 text-[11px] text-cyan-300 font-medium">
            Debit Q = {hydraulic.qLs.toFixed(2)} L/s ({hydraulic.tektek.toFixed(2)} tektek)
          </div>
        </div>
      </Html>
    </group>
  );
}
