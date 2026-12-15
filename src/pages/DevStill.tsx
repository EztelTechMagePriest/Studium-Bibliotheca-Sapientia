// Development only: renders the landing scene frozen, for scripts/render-stills.mjs to save as WebP.
import { Canvas } from '@react-three/fiber';
import { StudyScene } from '@/components/three/scenes/Study';

export function DevStill() {
  return (
    <div className="h-[450px] w-[720px]">
      <Canvas
        id="still"
        dpr={1}
        gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
        camera={{ position: [0, 1.2, 4], fov: 40 }}
        onCreated={() => setTimeout(() => (document.body.dataset.stillReady = 'yes'), 800)}
      >
        <StudyScene still />
      </Canvas>
    </div>
  );
}
