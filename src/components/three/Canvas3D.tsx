// Loaded on demand by Scene3D, so Three.js and React Three Fiber stay out of the main bundle.
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, type ComponentType } from 'react';

export interface CanvasProps {
  Scene: ComponentType;
  running: boolean;
  onSlow: () => void;
  /** Renders only when the scene asks (invalidate), for scenes that animate once and then rest. */
  once?: boolean;
}

/** Measures the first 3 seconds of continuous rendering; under 30 frames per second, the still image returns. */
function FrameRateGuard({ onSlow }: { onSlow: () => void }) {
  const state = useRef({ start: 0, last: 0, frames: 0, decided: false });
  useFrame(() => {
    const s = state.current;
    if (s.decided) return;
    const now = performance.now();
    // a pause (hidden tab, off screen) restarts the measurement
    if (now - s.last > 250) {
      s.start = now;
      s.frames = 0;
    }
    s.last = now;
    s.frames++;
    const elapsed = now - s.start;
    if (elapsed > 3000) {
      s.decided = true;
      if ((s.frames * 1000) / elapsed < 30) onSlow();
    }
  });
  return null;
}

export default function Canvas3D({ Scene, running, onSlow, once = false }: CanvasProps) {
  return (
    <Canvas
      aria-hidden
      dpr={[1, 1.5]}
      frameloop={!running ? 'never' : once ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'low-power' }}
      camera={{ position: [0, 1.2, 4], fov: 40 }}
      className="absolute! inset-0"
    >
      <FrameRateGuard onSlow={onSlow} />
      <Scene />
    </Canvas>
  );
}
