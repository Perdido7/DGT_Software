import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

import { useIsDark } from '@/hooks/use-theme';
import { along, heightOf, partsByKind, route, type Point } from '@/lib/iso/geometry';
import { ecosystemBoard, type Ecosystem, type EcosystemNode } from '@/lib/sim/ecosystem';
import { labelTexture, palettes, type Palette } from '@/lib/three-theme';
import { cn } from '@/lib/utils';

interface Props {
  model: Ecosystem;
  labels: Record<EcosystemNode, string>;
  running: boolean;
  title: string;
  onToggle: (id: string) => void;
  onReady: () => void;
  actionLabel: (id: string) => string;
}

const CENTER = new THREE.Vector3(5.8, 0, 3.6);
const place = (x: number, y: number): [number, number, number] => [x - CENTER.x, 0, y - CENTER.z];

export default function EcosystemScene({ model, labels, running, title, onToggle, onReady, actionLabel }: Props) {
  const palette = palettes[useIsDark() ? 'dark' : 'light'];
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, 1.75));
  const [ready, setReady] = useState(false);

  return (
    <div className={cn('absolute inset-0 mask-l-from-85% transition-opacity duration-700', !ready && 'opacity-0')} role="group" aria-label={title}>
      <Canvas
        orthographic
        dpr={dpr}
        frameloop={running ? 'always' : 'demand'}
        camera={{ position: [18, 15.5, 18], near: 0.1, far: 90, zoom: 50 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        aria-hidden="true"
      >
        <FitCamera />
        <FirstFrame
          onReady={() => {
            setReady(true);
            onReady();
          }}
        />
        <Quality onSlow={() => setDpr(1)} active={running && ready} />
        <ambientLight intensity={palette.ambient} />
        <directionalLight position={[6, 14, -5]} intensity={palette.key} />
        <directionalLight position={[-10, 6, 8]} intensity={palette.fill} color={palette.request} />
        <Plane palette={palette} />
        <Traces palette={palette} />
        {ecosystemBoard.nodes.map((n) => (
          <Component key={n.id} model={model} id={n.id as EcosystemNode} label={labels[n.id as EcosystemNode]} palette={palette} onToggle={onToggle} />
        ))}
        <Queue model={model} palette={palette} />
        <Tokens model={model} palette={palette} />
        <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={0.65} maxPolarAngle={1.2} minAzimuthAngle={0.35} maxAzimuthAngle={1.25} enableDamping />
      </Canvas>
      {/* The canvas is invisible to keyboards and screen readers. These controls do the same. */}
      <div className="sr-only bottom-16 left-1/3 flex-wrap gap-1.5 focus-within:not-sr-only focus-within:absolute focus-within:flex">
        {ecosystemBoard.nodes
          .filter((n) => n.id !== 'clients')
          .map((n) => (
            <button key={n.id} type="button" onClick={() => onToggle(n.id)} className="rounded-md border bg-background px-2 py-1 text-xs">
              {actionLabel(n.id)}
            </button>
          ))}
      </div>
    </div>
  );
}

/** The 2D board stays until the scene has drawn. The first frames only compile shaders and can take long, so they do not count. */
function FirstFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    if (frames.current > 3) return;
    frames.current++;
    if (frames.current > 3) requestAnimationFrame(onReady);
    else invalidate();
  });
  return null;
}

/** Keeps the whole board in view for any panel size. */
function FitCamera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width / 16.2, size.height / 10);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  return null;
}

/** Drops the resolution once if the device cannot hold a comfortable frame rate. */
function Quality({ onSlow, active }: { onSlow: () => void; active: boolean }) {
  const stats = useRef({ frames: 0, time: 0, done: false });
  useFrame((_, delta) => {
    const s = stats.current;
    if (!active || s.done || delta > 0.5) return;
    s.frames++;
    s.time += delta;
    if (s.time < 3) return;
    if (s.frames / s.time < 40) onSlow();
    s.done = true;
  });
  return null;
}

function Plane({ palette }: { palette: Palette }) {
  const grid = useMemo(() => {
    const points: number[] = [];
    const [w, d] = [15, 12];
    for (let x = -w; x <= w; x++) points.push(x, 0, -d, x, 0, d);
    for (let z = -d; z <= d; z++) points.push(-w, 0, z, w, 0, z);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }, []);
  return (
    <>
      <lineSegments geometry={grid} position={[0.6 - 0.4, -0.012, 0.4]}>
        <lineBasicMaterial color={palette.grid} transparent opacity={0.75} />
      </lineSegments>
      {/* Platform under the workloads that run in the cluster. */}
      <mesh renderOrder={-1} position={[...place(8.4, 3.8)].map((v, i) => (i === 1 ? -0.07 : v)) as [number, number, number]}>
        <boxGeometry args={[8, 0.1, 9.6]} />
        <meshStandardMaterial color={palette.platform} roughness={0.9} transparent opacity={0.72} />
      </mesh>
    </>
  );
}

const routes = new Map<string, Point[]>(
  ecosystemBoard.edges.map((e) => {
    const find = (id: string) => ecosystemBoard.nodes.find((n) => n.id === id)!;
    return [`${e.from}>${e.to}`, route(find(e.from), find(e.to))];
  }),
);

function Traces({ palette }: { palette: Palette }) {
  return (
    <>
      {ecosystemBoard.edges.map((e) =>
        routes
          .get(`${e.from}>${e.to}`)!
          .slice(1)
          .map((to, i) => {
            const from = routes.get(`${e.from}>${e.to}`)![i]!;
            const [dx, dy] = [Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])];
            const [x, , z] = place((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
            return (
              <mesh key={`${e.from}${e.to}${i}`} position={[x, 0.0, z]}>
                <boxGeometry args={[dx + 0.05, 0.02, dy + 0.05]} />
                <meshBasicMaterial color={palette[e.kind]} transparent opacity={0.5} />
              </mesh>
            );
          }),
      )}
    </>
  );
}

const accentOf: Record<EcosystemNode, 'request' | 'event' | 'data'> = {
  clients: 'request', gateway: 'request', ordersA: 'request', ordersB: 'request', catalog: 'request',
  cache: 'data', broker: 'event', worker: 'event', database: 'data',
};

function Component({ model, id, label, palette, onToggle }: { model: Ecosystem; id: EcosystemNode; label: string; palette: Palette; onToggle: (id: string) => void }) {
  const node = ecosystemBoard.nodes.find((n) => n.id === id)!;
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const parts = partsByKind[node.kind];
  const height = heightOf(node.kind);
  const interactive = id !== 'clients';
  const label3d = useMemo(() => labelTexture(label, palette.text), [label, palette]);
  useEffect(() => () => label3d.texture.dispose(), [label3d]);

  const materials = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: palette.block, roughness: 0.42, metalness: palette.metalness }),
      accent: new THREE.MeshBasicMaterial({ color: palette[accentOf[id]], toneMapped: false }),
      edge: new THREE.LineBasicMaterial({ color: palette.edge, transparent: true, opacity: 0.85 }),
    }),
    [palette, id],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const colors = useMemo(
    () => ({
      up: new THREE.Color(palette[accentOf[id]]),
      down: new THREE.Color(palette.failure),
      edge: new THREE.Color(palette.edge),
      block: new THREE.Color(palette.block),
      off: new THREE.Color(palette.off),
    }),
    [palette, id],
  );

  useFrame((_, delta) => {
    const down = model.isDown(id);
    const ease = 1 - Math.exp(-delta * 9);
    materials.accent.color.lerp(down ? colors.down : colors.up, ease);
    materials.edge.color.lerp(down ? colors.down : colors.edge, ease);
    materials.body.color.lerp(down ? colors.off : colors.block, ease);
    if (group.current) group.current.position.y += ((down ? -0.16 : hovered ? 0.1 : 0) - group.current.position.y) * ease;
    if (halo.current) {
      halo.current.color.copy(materials.accent.color);
      halo.current.opacity += ((down ? 0.3 : hovered ? 0.24 : 0.09) - halo.current.opacity) * ease;
    }
  });

  return (
    <group position={place(node.x, node.y)}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
        <circleGeometry args={[1.12, 48]} />
        <meshBasicMaterial ref={halo} transparent opacity={0.09} depthWrite={false} />
      </mesh>
      <group
        ref={group}
        {...(interactive && {
          onClick: (e: { stopPropagation: () => void; delta: number }) => {
            e.stopPropagation();
            // A drag that rotates the board also ends in a click.
            if (e.delta < 5) onToggle(id);
          },
          onPointerOver: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          },
          onPointerOut: () => {
            setHovered(false);
            document.body.style.cursor = '';
          },
        })}
      >
        {parts.map((part, i) =>
          part.shape === 'box' ? (
            <Solid key={i} position={[part.x, part.z + part.h / 2, part.y]} material={part.accent ? materials.accent : materials.body} edge={part.accent ? null : materials.edge} size={[part.w, part.h, part.d]} />
          ) : (
            <mesh key={i} position-y={part.z + part.h / 2} material={part.accent ? materials.accent : materials.body}>
              <cylinderGeometry args={[part.r, part.r, part.h, 40]} />
            </mesh>
          ),
        )}
        {/* Generous invisible hit area, because the parts themselves are small. */}
        <mesh position-y={height / 2} visible={false}>
          <boxGeometry args={[1.8, height + 0.4, 1.6]} />
        </mesh>
      </group>
      <mesh position={[0, 0.015, 1.02]} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[label3d.width, label3d.height]} />
        <meshBasicMaterial map={label3d.texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Solid({ size, position, material, edge }: { size: [number, number, number]; position: [number, number, number]; material: THREE.Material; edge: THREE.LineBasicMaterial | null }) {
  const [w, h, d] = size;
  const [geometry, edges] = useMemo(() => {
    const box = new THREE.BoxGeometry(w, h, d);
    return [box, new THREE.EdgesGeometry(box)];
  }, [w, h, d]);
  return (
    <group position={position}>
      <mesh geometry={geometry} material={material} />
      {edge && <lineSegments geometry={edges} material={edge} />}
    </group>
  );
}

const MAX_ITEMS = 40;
const matrix = new THREE.Matrix4();

const brokerNode = ecosystemBoard.nodes.find((n) => n.id === 'broker')!;

function Queue({ model, palette }: { model: Ecosystem; palette: Palette }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const [x, , z] = place(brokerNode.x, brokerNode.y);
  useFrame(() => {
    if (!mesh.current) return;
    const count = Math.min(model.queue, MAX_ITEMS);
    for (let i = 0; i < count; i++) {
      const slot = i % 10;
      matrix.setPosition(x - 0.64 + Math.floor(slot / 2) * 0.32, 0.29 + Math.floor(i / 10) * 0.27 - (model.isDown('broker') ? 0.16 : 0), z - 0.18 + (slot % 2) * 0.36);
      mesh.current.setMatrixAt(i, matrix);
    }
    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_ITEMS]} frustumCulled={false}>
      <boxGeometry args={[0.24, 0.22, 0.26]} />
      <meshStandardMaterial color={palette.event} emissive={palette.event} emissiveIntensity={0.35} roughness={0.5} />
    </instancedMesh>
  );
}

function Tokens({ model, palette }: { model: Ecosystem; palette: Palette }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const colors = useMemo(
    () => ({ request: new THREE.Color(palette.request), event: new THREE.Color(palette.event), data: new THREE.Color(palette.data), failure: new THREE.Color(palette.failure) }),
    [palette],
  );
  useFrame(() => {
    if (!mesh.current) return;
    let i = 0;
    for (const token of model.engine.tokens.values()) {
      if (i >= MAX_ITEMS) break;
      const forward = routes.get(`${token.from}>${token.to}`);
      const points = forward ?? routes.get(`${token.to}>${token.from}`);
      if (!points) continue;
      const progress = (model.engine.now - token.start) / (token.end - token.start);
      const [px, py] = along(points, forward ? progress : 1 - progress);
      const [x, , z] = place(px, py);
      matrix.setPosition(x, 0.13, z);
      mesh.current.setMatrixAt(i, matrix);
      mesh.current.setColorAt(i, colors[token.kind]);
      i++;
    }
    mesh.current.count = i;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_ITEMS]} frustumCulled={false}>
      <boxGeometry args={[0.22, 0.22, 0.22]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
