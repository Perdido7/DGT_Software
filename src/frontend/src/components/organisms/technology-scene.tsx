import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MinusIcon, PlusIcon, RotateCcwIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import * as THREE from 'three';
import type { Evidence, Technology } from '@portfolio/content';

import { useUi } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { useIsDark } from '@/components/molecules/theme-toggle';
import { useReducedMotion, useVisible } from '@/hooks/use-media';
import { CHARACTER, layoutTechnologies, type District, type TechnologyLayout } from '@/lib/tech-graph';
import { labelTexture, palettes, type Palette } from '@/lib/three-theme';

interface Props {
  items: Technology[];
  domains: { id: string; title: string }[];
  relations: [string, string][];
  visible: Set<string>;
  links: Map<string, Set<string>>;
  selected: string | null;
  onSelect: (id: string | null) => void;
}
type Controls = ComponentRef<typeof OrbitControls>;

const colorOf = (evidence: Evidence, p: Palette) =>
  ({ commercial: p.request, declared: p.dim, 'this-site': p.data, direction: p.event })[evidence];

const HOME: [number, number, number] = [27, 34, 27];
const ZOOM = { min: 0.8, max: 3 };

export default function TechnologyScene(props: Props) {
  const ui = useUi();
  const t = ui.technology;
  const palette = palettes[useIsDark() ? 'dark' : 'light'];
  const [ref, onScreen] = useVisible<HTMLDivElement>();
  const controls = useRef<Controls>(null);
  const [zoom, setZoom] = useState(1);
  const layout = useMemo(() => layoutTechnologies(props.items, props.domains), [props.items, props.domains]);
  const zoomBy = (factor: number) => setZoom((z) => THREE.MathUtils.clamp(z * factor, ZOOM.min, ZOOM.max));

  return (
    <div ref={ref} className="absolute inset-0">
      <Canvas
        orthographic
        dpr={[1, 2]}
        frameloop={onScreen ? 'always' : 'never'}
        camera={{ position: HOME, near: 0.1, far: 160, zoom: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onPointerMissed={() => props.selected && props.onSelect(null)}
        role="img"
        aria-label={t.canvasLabel}
      >
        <ambientLight intensity={palette.ambient} />
        <directionalLight position={[6, 14, -5]} intensity={palette.key} />
        {layout.districts.map((d) => (
          <DistrictPlate key={d.id} district={d} palette={palette} />
        ))}
        <Technologies {...props} layout={layout} palette={palette} />
        <OrbitControls ref={controls} makeDefault enableZoom={false} screenSpacePanning={false} minPolarAngle={0.3} maxPolarAngle={1.15} minAzimuthAngle={0.1} maxAzimuthAngle={1.4} enableDamping dampingFactor={0.08} />
        <CameraRig layout={layout} zoom={zoom} selected={props.selected} controls={controls} />
        {/* The page keeps the scroll wheel. Zoom has its own buttons and works with a pinch gesture. */}
        <PinchZoom onZoom={zoomBy} />
      </Canvas>
      <div className="absolute bottom-3 left-3 flex gap-1.5">
        <Button variant="outline" size="icon-lg" aria-label={t.zoomIn} disabled={zoom >= ZOOM.max} onClick={() => zoomBy(1.35)}>
          <PlusIcon />
        </Button>
        <Button variant="outline" size="icon-lg" aria-label={t.zoomOut} disabled={zoom <= ZOOM.min} onClick={() => zoomBy(1 / 1.35)}>
          <MinusIcon />
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={t.resetView}
          onClick={() => {
            controls.current?.target.set(0, 0, 0);
            controls.current?.object.position.set(...HOME);
            controls.current?.update();
            setZoom(1);
            props.onSelect(null);
          }}
        >
          <RotateCcwIcon />
        </Button>
      </div>
    </div>
  );
}

/** Fits the board to the panel, eases the zoom and brings the selected technology towards the centre. */
function CameraRig({ layout, zoom, selected, controls }: { layout: TechnologyLayout; zoom: number; selected: string | null; controls: RefObject<Controls | null> }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const reduced = useReducedMotion();
  const goal = useRef<THREE.Vector3 | null>(null);
  const diagonal = (layout.width + layout.depth) * Math.SQRT1_2;
  const base = Math.min(size.width / (diagonal + 0.8), size.height / (diagonal * 0.67 + 1));

  useEffect(() => {
    const place = selected && layout.places.get(selected);
    const strength = Math.min(1, 0.35 + (zoom - 1) * 0.6);
    goal.current = place ? new THREE.Vector3(place[0] * strength, 0, place[1] * strength) : zoom <= 1 ? new THREE.Vector3() : null;
  }, [selected, zoom, layout]);
  useEffect(() => {
    const c = controls.current;
    const release = () => (goal.current = null);
    c?.addEventListener('start', release);
    return () => c?.removeEventListener('start', release);
  }, [controls]);

  useFrame((_, delta) => {
    const ease = reduced ? 1 : 1 - Math.exp(-delta * 6);
    const next = camera.zoom + (base * zoom - camera.zoom) * ease;
    if (Math.abs(next - camera.zoom) > 0.001) {
      camera.zoom = next;
      camera.updateProjectionMatrix();
    }
    const c = controls.current;
    if (!c || !goal.current) return;
    const step = goal.current.clone().sub(c.target).multiplyScalar(ease);
    c.target.add(step);
    camera.position.add(step);
    if (step.lengthSq() < 1e-8) goal.current = null;
  });
  return null;
}

function PinchZoom({ onZoom }: { onZoom: (factor: number) => void }) {
  const element = useThree((s) => s.gl.domElement);
  useEffect(() => {
    // Browsers report a trackpad pinch as ctrl + wheel.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      onZoom(Math.exp(-e.deltaY * 0.01));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  });
  return null;
}

function FlatLabel({ text, color, x, y, scale = 1, weight = 600, opacity = 1 }: { text: string; color: string; x: number; y: number; scale?: number; weight?: number; opacity?: number }) {
  const label = useMemo(() => labelTexture(text, color, weight), [text, color, weight]);
  useEffect(() => () => label.texture.dispose(), [label]);
  return (
    <mesh position={[x + (label.width * scale) / 2, 0.03, y]} rotation-x={-Math.PI / 2} renderOrder={2}>
      <planeGeometry args={[label.width * scale, label.height * scale]} />
      <meshBasicMaterial map={label.texture} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function DistrictPlate({ district: d, palette }: { district: District; palette: Palette }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(d.width, 0.16, d.depth)), [d.width, d.depth]);
  return (
    <group>
      <group position={[d.x + d.width / 2, -0.09, d.y + d.depth / 2]}>
        <mesh>
          <boxGeometry args={[d.width, 0.16, d.depth]} />
          <meshStandardMaterial color={palette.platform} roughness={0.9} />
        </mesh>
        <lineSegments geometry={edges}>
          <lineBasicMaterial color={palette.edge} transparent opacity={0.4} />
        </lineSegments>
      </group>
      <FlatLabel text={d.title} color={palette.label} x={d.x + 0.3} y={d.y + 0.6} scale={1.6} weight={650} />
    </group>
  );
}

function Technologies({ items, relations, visible, links, selected, onSelect, layout, palette }: Props & { layout: TechnologyLayout; palette: Palette }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const focus = selected ?? hovered;
  const isLit = (id: string) => visible.has(id) && (!focus || id === focus || Boolean(links.get(focus)?.has(id)));

  return (
    <>
      {items.map((item) => (
        <TechnologyBlock
          key={item.id}
          item={item}
          place={layout.places.get(item.id)!}
          lit={isLit(item.id)}
          active={item.id === focus}
          palette={palette}
          onHover={(on) => {
            setHovered(on ? item.id : null);
            document.body.style.cursor = on ? 'pointer' : '';
          }}
          onSelect={() => onSelect(item.id)}
        />
      ))}
      {relations.map(([a, b]) => {
        const on = focus === a || focus === b;
        const shown = visible.has(a) && visible.has(b);
        return (
          <Line
            key={`${a}>${b}`}
            points={arc(layout.places.get(a)!, layout.places.get(b)!)}
            color={on ? palette.request : palette.edge}
            lineWidth={on ? 2 : 1}
            transparent
            opacity={!shown ? 0.03 : on ? 1 : focus ? 0.08 : 0.34}
            depthWrite={false}
          />
        );
      })}
    </>
  );
}

function arc([ax, ay]: [number, number], [bx, by]: [number, number]) {
  const height = 0.5 + Math.hypot(ax - bx, ay - by) * 0.2;
  return new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax, 0.3, ay), new THREE.Vector3((ax + bx) / 2, height * 2, (ay + by) / 2), new THREE.Vector3(bx, 0.3, by)).getPoints(24);
}

function TechnologyBlock({ item, place: [x, y], lit, active, palette, onHover, onSelect }: { item: Technology; place: [number, number]; lit: boolean; active: boolean; palette: Palette; onHover: (on: boolean) => void; onSelect: () => void }) {
  const width = item.label.length * CHARACTER + 1.1;
  return (
    <group>
      <mesh
        position={[x - 0.35 + width / 2, 0.02, y]}
        rotation-x={-Math.PI / 2}
        onClick={(e) => {
          e.stopPropagation();
          // A drag that rotates the board also ends in a click.
          if (e.delta < 5) onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
      >
        <planeGeometry args={[width, 0.8]} />
        <meshBasicMaterial color={palette.request} transparent opacity={active ? 0.16 : 0} depthWrite={false} />
      </mesh>
      <mesh position={[x, active ? 0.3 : 0.15, y]}>
        <boxGeometry args={[0.36, active ? 0.6 : 0.3, 0.36]} />
        <meshStandardMaterial color={colorOf(item.evidence, palette)} roughness={0.7} transparent opacity={lit ? 1 : 0.2} />
      </mesh>
      <FlatLabel text={item.label} color={palette.text} x={x + 0.34} y={y} scale={1.28} opacity={lit ? 1 : 0.28} />
    </group>
  );
}
