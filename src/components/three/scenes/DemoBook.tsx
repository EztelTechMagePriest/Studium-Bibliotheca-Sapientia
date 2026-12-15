// A closed book built from boxes: checks the 3D wrapper in the component gallery. Phase 10 adds the real scenes.
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

export default function DemoBook() {
  const book = useRef<Group>(null);
  useFrame((_, delta) => {
    if (book.current) book.current.rotation.y += delta * 0.4;
  });
  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[2, 3, 3]} intensity={30} color="#ffd9a0" />
      <group ref={book} rotation={[0.25, 0.5, 0]}>
        {/* cover */}
        <mesh>
          <boxGeometry args={[1.4, 1.9, 0.32]} />
          <meshStandardMaterial color="#6b1e23" roughness={0.7} />
        </mesh>
        {/* pages, slightly inset */}
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[1.34, 1.82, 0.26]} />
          <meshStandardMaterial color="#efe3c8" roughness={0.9} />
        </mesh>
      </group>
    </>
  );
}
