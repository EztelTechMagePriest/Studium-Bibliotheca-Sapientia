// Course page header (DESIGN.md section 9): a closed book in the course's color that opens once.
// Rendered on demand: frames are requested only while the cover moves.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { useThemeColors } from '@/components/three/theme';

const ease = (t: number) => 1 - (1 - t) ** 3;

export function BookScene({ tone }: { tone: 'accent' | 'nature' | 'seal' | 'primary' }) {
  const colors = useThemeColors();
  const cover = useRef<Group>(null);
  const start = useRef<number | null>(null);
  const { get, invalidate } = useThree();

  useEffect(() => {
    // three.js objects are changed in place; get() reads the live camera
    const { camera } = get();
    camera.position.set(0.4, 1.6, 2.6);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [get, invalidate]);

  useFrame(({ clock }) => {
    if (!cover.current) return;
    start.current ??= clock.elapsedTime;
    const t = Math.min((clock.elapsedTime - start.current) / 1.6, 1);
    cover.current.rotation.z = -ease(t) * 2.6;
    if (t < 1) invalidate();
  });

  const color = colors[tone];
  return (
    <>
      <ambientLight intensity={colors.dark ? 0.6 : 1.5} />
      <pointLight position={[1, 2, 2]} intensity={colors.dark ? 6 : 4} color="#ffd9a0" />
      <group rotation={[0, -0.5, 0]}>
        {/* back cover and pages */}
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[1.2, 0.04, 1.6]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
        <mesh position={[0.02, 0.03, 0]}>
          <boxGeometry args={[1.12, 0.22, 1.52]} />
          <meshStandardMaterial color="#efe3c8" roughness={0.95} />
        </mesh>
        {/* the front cover hinges on the spine, at the left edge */}
        <group ref={cover} position={[-0.6, 0.16, 0]}>
          <mesh position={[0.6, 0, 0]}>
            <boxGeometry args={[1.2, 0.04, 1.6]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      </group>
    </>
  );
}
