// The landing scene (DESIGN.md section 9): stacked books, an open book with a turning page, a
// candle, an hourglass and a jar of dried flowers; dust in the dark theme; gentle pointer parallax.
// Built from simple shapes: no model files, no downloaded textures, one point light and ambient.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
} from 'three';
import { useThemeColors } from '@/components/three/theme';

/** A soft radial glow drawn at runtime, for the candle flame. */
function useGlowTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,220,150,1)');
    g.addColorStop(0.4, 'rgba(255,170,80,0.45)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new CanvasTexture(canvas);
  }, []);
}

function Book({
  position,
  size,
  color,
  rotation = 0,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      {/* page block, inset on three sides */}
      <mesh position={[0.02, 0, 0]}>
        <boxGeometry args={[size[0] - 0.02, size[1] - 0.04, size[2] - 0.06]} />
        <meshStandardMaterial color="#efe3c8" roughness={0.95} />
      </mesh>
    </group>
  );
}

function OpenBook({ still }: { still: boolean }) {
  const page = useRef<Group>(null);
  useFrame(({ clock }) => {
    // one page turns slowly, rests, and turns back
    if (page.current)
      page.current.rotation.z = still
        ? 1.2
        : Math.PI * 0.5 * (1 - Math.cos(clock.elapsedTime * 0.35));
  });
  const leaf = (x: number, tilt: number) => (
    <mesh position={[x, 0, 0]} rotation={[0, 0, tilt]}>
      <boxGeometry args={[0.62, 0.03, 0.82]} />
      <meshStandardMaterial color="#f1e6cd" roughness={0.95} />
    </mesh>
  );
  return (
    <group position={[0.15, -0.46, 0.55]} rotation={[0, -0.25, 0]}>
      {leaf(-0.31, 0.06)}
      {leaf(0.31, -0.06)}
      {/* the turning page hinges on the spine */}
      <group ref={page}>
        <mesh position={[0.3, 0.02, 0]}>
          <planeGeometry args={[0.6, 0.8]} />
          <meshStandardMaterial color="#f7eedb" side={DoubleSide} roughness={1} />
        </mesh>
      </group>
    </group>
  );
}

function Candle({ still }: { still: boolean }) {
  const glow = useGlowTexture();
  const flame = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (flame.current && !still)
      flame.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 9) * 0.06);
  });
  return (
    <group position={[-1.15, -0.28, 0.2]}>
      <mesh>
        <cylinderGeometry args={[0.1, 0.11, 0.55, 20]} />
        <meshStandardMaterial color="#efe2c4" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.3, 0]}>
        <cylinderGeometry args={[0.22, 0.24, 0.05, 24]} />
        <meshStandardMaterial color="#b08d57" metalness={0.6} roughness={0.35} />
      </mesh>
      {/* glow: an additive sprite, no post-processing */}
      <mesh ref={flame} position={[0, 0.38, 0]}>
        <planeGeometry args={[0.55, 0.55]} />
        <meshBasicMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  );
}

function Hourglass({ color }: { color: string }) {
  // two open glass cones meeting at the waist, sand in the lower one, a cap above and below
  return (
    <group position={[1.25, -0.27, 0.05]} rotation={[0, 0.4, 0]}>
      <mesh position={[0, 0.13, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.16, 0.26, 20, 1, true]} />
        <meshStandardMaterial color="#e8dcc0" transparent opacity={0.4} side={DoubleSide} />
      </mesh>
      <mesh position={[0, -0.13, 0]}>
        <coneGeometry args={[0.16, 0.26, 20, 1, true]} />
        <meshStandardMaterial color="#e8dcc0" transparent opacity={0.4} side={DoubleSide} />
      </mesh>
      <mesh position={[0, -0.21, 0]}>
        <coneGeometry args={[0.11, 0.09, 20]} />
        <meshStandardMaterial color="#d9a441" roughness={1} />
      </mesh>
      {[0.28, -0.28].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.04, 20]} />
          <meshStandardMaterial color={color} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function FlowerJar({ colors }: { colors: string[] }) {
  return (
    <group position={[-0.62, -0.32, -0.35]}>
      <mesh>
        <cylinderGeometry args={[0.16, 0.14, 0.5, 20]} />
        <meshStandardMaterial color="#cfe0d4" transparent opacity={0.35} roughness={0.1} />
      </mesh>
      {colors.map((color, i) => {
        const angle = (i / colors.length) * Math.PI * 2;
        return (
          <group
            key={i}
            position={[Math.cos(angle) * 0.05, 0.25, Math.sin(angle) * 0.05]}
            rotation={[Math.sin(angle) * 0.3, 0, Math.cos(angle) * 0.3]}
          >
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.4, 4]} />
              <meshStandardMaterial color="#6f7d4f" />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <sphereGeometry args={[0.055, 10, 8]} />
              <meshStandardMaterial color={color} roughness={0.9} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Dust() {
  const points = useRef<Group>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    // a fixed scatter, so every render is the same
    const scatter = (i: number) => (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1;
    const positions = new Float32Array(120 * 3).map((_, i) =>
      i % 3 === 1 ? scatter(i) * 2.4 - 0.6 : scatter(i) * 4 - 2,
    );
    g.setAttribute('position', new BufferAttribute(positions, 3));
    return g;
  }, []);
  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.02;
  });
  return (
    <group ref={points}>
      <points geometry={geometry}>
        <pointsMaterial size={0.018} color="#e3c07f" transparent opacity={0.6} depthWrite={false} />
      </points>
    </group>
  );
}

/** `still` freezes everything: used to render the fallback images. */
export function StudyScene({ still = false }: { still?: boolean }) {
  const c = useThemeColors();
  const rig = useRef<Group>(null);
  const { pointer, get } = useThree();
  useEffect(() => {
    // three.js objects are changed in place; get() reads the live camera
    const { camera } = get();
    // the whole desk in view with a margin, so it reads as an object on the page, not a cropped box
    camera.position.set(0, 0.7, 4.1);
    camera.lookAt(0, -0.36, 0);
    if ('fov' in camera) {
      camera.fov = 34;
      camera.updateProjectionMatrix();
    }
  }, [get]);
  useFrame(() => {
    if (!rig.current || still) return;
    // gentle parallax toward the pointer
    rig.current.rotation.y += (pointer.x * 0.12 - rig.current.rotation.y) * 0.04;
    rig.current.rotation.x += (-pointer.y * 0.05 - rig.current.rotation.x) * 0.04;
  });
  return (
    <>
      {/* the budget: one point light (the candle) and ambient, no shadows */}
      <ambientLight intensity={c.dark ? 0.6 : 1.6} />
      <pointLight
        position={[-1.1, 0.6, 0.6]}
        intensity={c.dark ? 7 : 4}
        distance={7}
        color="#ffcf8a"
      />
      <group ref={rig}>
        {/* desk */}
        <mesh position={[0, -0.57, 0]}>
          <boxGeometry args={[3.3, 0.06, 1.6]} />
          <meshStandardMaterial color={c.dark ? '#3a2a1f' : '#d8c3a0'} roughness={0.85} />
        </mesh>
        <Book
          position={[-0.1, -0.44, -0.35]}
          size={[1.0, 0.2, 0.7]}
          color={c.accent}
          rotation={0.1}
        />
        <Book
          position={[-0.05, -0.25, -0.38]}
          size={[0.92, 0.18, 0.64]}
          color={c.nature}
          rotation={-0.08}
        />
        <Book
          position={[-0.12, -0.08, -0.35]}
          size={[0.85, 0.16, 0.6]}
          color={c.seal}
          rotation={0.18}
        />
        <OpenBook still={still} />
        <Candle still={still} />
        <Hourglass color={c.primary} />
        <FlowerJar colors={[c.accent, c.seal, c.warning, c.nature]} />
        {c.dark && !still && <Dust />}
      </group>
    </>
  );
}

export default function Study() {
  return <StudyScene />;
}
