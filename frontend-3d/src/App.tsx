import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { ChunkTembuku } from './components/ChunkTembuku';
import { ChunkGateway } from './components/ChunkGateway';
import { ChunkSubak } from './components/ChunkSubak';
import { HudOverlay } from './components/HudOverlay';
import { ChunkId, FullSystemState } from './types';

const BACKEND_HTTP = 'http://localhost:3001';
const BACKEND_WS = 'ws://localhost:3001/ws';

const CAMERA_PRESETS: Record<
  ChunkId | 'inspect',
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  tembuku: { pos: [10.5, 8.2, 10.5], target: [0, 1.4, -0.5] },
  inspect: { pos: [2.9, 3.6, 1.6], target: [0, 3.05, -1.6] },
  gateway: { pos: [35, 7.5, 4.5], target: [26, 1.8, -5] },
  subak: { pos: [12, 9.8, 39], target: [0, 0.8, 26.5] },
};

function RadioPacketArc({ pulseCount }: { pulseCount: number }) {
  const orbRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(1);
  const prevPulseRef = useRef(pulseCount);

  useFrame((_, delta) => {
    if (pulseCount !== prevPulseRef.current) {
      prevPulseRef.current = pulseCount;
      progressRef.current = 0;
    }

    if (!orbRef.current) return;
    if (progressRef.current < 1) {
      progressRef.current = Math.min(1, progressRef.current + delta * 0.85);
      orbRef.current.visible = true;
      const t = progressRef.current;
      const start = new THREE.Vector3(0.24, 3.8, -1.54);
      const end = new THREE.Vector3(23.6, 5.6, -3.4);
      const pos = new THREE.Vector3().lerpVectors(start, end, t);
      pos.y += Math.sin(t * Math.PI) * 5.2;
      orbRef.current.position.copy(pos);
    } else {
      orbRef.current.visible = false;
    }
  });

  return (
    <mesh ref={orbRef} visible={false}>
      <sphereGeometry args={[0.25, 16, 16]} />
      <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2} />
    </mesh>
  );
}

interface CameraRigProps {
  presetKey: ChunkId | 'inspect';
  zoomTrigger: { delta: number; seq: number };
  resetSeq: number;
}

function CameraRig({ presetKey, zoomTrigger, resetSeq }: CameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(true);
  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.tembuku.pos));
  const desiredTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.tembuku.target));

  useEffect(() => {
    const preset = CAMERA_PRESETS[presetKey];
    desiredPosRef.current.set(...preset.pos);
    desiredTargetRef.current.set(...preset.target);
    animatingRef.current = true;
  }, [presetKey, resetSeq]);

  useEffect(() => {
    if (zoomTrigger.seq === 0 || !controlsRef.current) return;
    const target = controlsRef.current.target;
    const dir = new THREE.Vector3().subVectors(camera.position, target);
    const nextLen = THREE.MathUtils.clamp(dir.length() * (1 + zoomTrigger.delta), 1.8, 48);
    dir.setLength(nextLen);
    camera.position.copy(target).add(dir);
    animatingRef.current = false;
  }, [zoomTrigger, camera]);

  useFrame(() => {
    if (!controlsRef.current || !animatingRef.current) return;
    camera.position.lerp(desiredPosRef.current, 0.08);
    controlsRef.current.target.lerp(desiredTargetRef.current, 0.08);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPosRef.current) < 0.05 &&
      controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.05
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.6}
      maxDistance={52}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

export default function App() {
  const [systemState, setSystemState] = useState<FullSystemState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [sliderHeightCm, setSliderHeightCm] = useState(42.0);
  const [activeChunk, setActiveChunk] = useState<ChunkId>('tembuku');
  const [inspectMode, setInspectMode] = useState(false);
  const [explodedView, setExplodedView] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('solar');
  const [pulseCount, setPulseCount] = useState(0);
  const [dispatching, setDispatching] = useState(false);
  const [zoomTrigger, setZoomTrigger] = useState({ delta: 0, seq: 0 });
  const [resetSeq, setResetSeq] = useState(0);

  const debounceRef = useRef<number | null>(null);
  const userSlidingRef = useRef(false);

  useEffect(() => {
    fetch(`${BACKEND_HTTP}/api/state`)
      .then((res) => res.json())
      .then((data: FullSystemState) => {
        setSystemState(data);
        setSliderHeightCm(data.hydraulic.heightCm);
      })
      .catch(() => {});

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      ws = new WebSocket(BACKEND_WS);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connect, 2500);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string; payload: FullSystemState };
          if (msg.type === 'STATE_UPDATED') {
            setSystemState(msg.payload);
            if (!userSlidingRef.current) {
              setSliderHeightCm(msg.payload.hydraulic.heightCm);
            }
            setPulseCount((c) => c + 1);
            setDispatching(false);
          } else if (msg.type === 'UPLINK_DISPATCHED') {
            setPulseCount((c) => c + 1);
          }
        } catch {
          // ignore malformed ws message
        }
      };
    };

    connect();
    return () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const handleSliderChange = useCallback((nextCm: number) => {
    setSliderHeightCm(nextCm);
    userSlidingRef.current = true;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    debounceRef.current = window.setTimeout(async () => {
      setDispatching(true);
      setPulseCount((c) => c + 1);
      try {
        await fetch(`${BACKEND_HTTP}/api/simulation/water-level`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ height_cm: nextCm }),
        });
      } finally {
        userSlidingRef.current = false;
        window.setTimeout(() => setDispatching(false), 1200);
      }
    }, 260);
  }, []);

  const handleSelectChunk = (chunk: ChunkId) => {
    setActiveChunk(chunk);
    if (chunk !== 'tembuku') {
      setInspectMode(false);
      setExplodedView(false);
    }
  };

  const presetKey: ChunkId | 'inspect' = inspectMode && activeChunk === 'tembuku' ? 'inspect' : activeChunk;

  const fallbackAllocations = systemState?.activeDecision.allocations ?? [
    {
      blockId: 'blok-a',
      code: 'A' as const,
      name: 'Blok A — Subak Anyar (Hulu)',
      zone: 'Hulu' as const,
      areaHa: 12,
      phaseName: 'Pengolahan Lahan (Melasah)',
      kFase: 1.3,
      claimLs: 19.5,
      claimTektek: 1.3,
      allocatedLs: 19.5,
      allocatedM3PerHour: 70.2,
      allocatedTektek: 1.3,
      reductionLs: 0,
      fulfillmentPct: 100,
      bpi: 0.34,
      cumulativeSupply: 1450,
    },
    {
      blockId: 'blok-b',
      code: 'B' as const,
      name: 'Blok B — Subak Sari (Tengah)',
      zone: 'Tengah' as const,
      areaHa: 16,
      phaseName: 'Tanam / Vegetatif Awal',
      kFase: 1.1,
      claimLs: 22.0,
      claimTektek: 1.47,
      allocatedLs: 22.0,
      allocatedM3PerHour: 79.2,
      allocatedTektek: 1.47,
      reductionLs: 0,
      fulfillmentPct: 100,
      bpi: 0.34,
      cumulativeSupply: 1280,
    },
    {
      blockId: 'blok-c',
      code: 'C' as const,
      name: 'Blok C — Subak Merta (Hilir)',
      zone: 'Hilir' as const,
      areaHa: 20,
      phaseName: 'Generatif / Bunting',
      kFase: 1.0,
      claimLs: 25.0,
      claimTektek: 1.67,
      allocatedLs: 25.0,
      allocatedM3PerHour: 90.0,
      allocatedTektek: 1.67,
      reductionLs: 0,
      fulfillmentPct: 100,
      bpi: 0.32,
      cumulativeSupply: 1120,
    },
  ];

  return (
    <div className="relative w-screen h-screen bg-sky-950 overflow-hidden">
      <Canvas shadows camera={{ position: [10.5, 8.2, 10.5], fov: 42 }}>
        <color attach="background" args={['#bae6fd']} />
        <fog attach="fog" args={['#cfeefd', 38, 95]} />
        <Sky sunPosition={[60, 45, 25]} turbidity={3} rayleigh={0.8} />

        <ambientLight intensity={0.75} />
        <directionalLight
          castShadow
          position={[18, 28, 16]}
          intensity={1.5}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-35}
          shadow-camera-right={35}
          shadow-camera-top={35}
          shadow-camera-bottom={-35}
        />

        {/* Continuous Bali Subak Valley Ground */}
        <mesh receiveShadow position={[8, -0.55, 11]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial color="#83a85c" roughness={0.95} />
        </mesh>

        {/* Connecting Main Irrigation Canal (Chunk 1 -> Chunk 3) */}
        <mesh receiveShadow position={[0, -0.05, 13]}>
          <boxGeometry args={[2.8, 0.25, 12]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
        <mesh position={[0, 0.12, 13]}>
          <boxGeometry args={[2.2, 0.14, 12]} />
          <meshPhysicalMaterial color="#0284c7" transparent opacity={0.78} roughness={0.15} />
        </mesh>

        <ChunkTembuku
          heightCm={sliderHeightCm}
          qLs={systemState?.hydraulic.qLs ?? 232}
          pulseCount={pulseCount}
          inspectMode={inspectMode}
          explodedView={explodedView}
          selectedPartId={selectedPartId}
          onSelectPart={(id) => setSelectedPartId(id)}
        />

        <ChunkGateway
          loraLink={
            systemState?.loraLink ?? {
              connected: true,
              mode: 'chirpstack',
              mqttConnected: true,
              lwnConnected: true,
              devEui: '0202020202020202',
              frequencyMhz: 921.6,
              rssi: -60,
              snr: 7.0,
              fCnt: 0,
              lastPayloadHex: '01a45f',
              lastUplinkAt: '',
              batteryPct: 95,
            }
          }
          hydraulic={
            systemState?.hydraulic ?? {
              heightCm: 42,
              heightMm: 420,
              heightM: 0.42,
              qM3PerSec: 0.232,
              qLs: 232.04,
              qM3PerHour: 835.34,
              tektek: 15.47,
            }
          }
          pulseCount={pulseCount}
          active={activeChunk === 'gateway'}
        />

        <ChunkSubak
          activeDecision={
            systemState?.activeDecision ?? {
              rule: 'CEA',
              allocations: fallbackAllocations,
              pekasehName: 'Pekaseh',
              notes: '',
              decidedAt: '',
            }
          }
          status={systemState?.dss.status ?? 'CUKUP'}
          active={activeChunk === 'subak'}
        />

        <RadioPacketArc pulseCount={pulseCount} />
        <CameraRig presetKey={presetKey} zoomTrigger={zoomTrigger} resetSeq={resetSeq} />
      </Canvas>

      <HudOverlay
        state={systemState}
        wsConnected={wsConnected}
        sliderHeightCm={sliderHeightCm}
        onSliderChange={handleSliderChange}
        activeChunk={activeChunk}
        onSelectChunk={handleSelectChunk}
        inspectMode={inspectMode}
        onToggleInspect={() => {
          setInspectMode((prev) => !prev);
          setActiveChunk('tembuku');
        }}
        explodedView={explodedView}
        onToggleExploded={() => setExplodedView((prev) => !prev)}
        selectedPartId={selectedPartId}
        onSelectPart={setSelectedPartId}
        onZoomIn={() => setZoomTrigger((z) => ({ delta: -0.22, seq: z.seq + 1 }))}
        onZoomOut={() => setZoomTrigger((z) => ({ delta: 0.25, seq: z.seq + 1 }))}
        onResetCamera={() => setResetSeq((s) => s + 1)}
        dispatching={dispatching}
      />
    </div>
  );
}
