import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Button, cx } from '@/components/actions';
import type { CanvasProps } from '@/components/three/Canvas3D';

type Loaded = { Canvas: ComponentType<CanvasProps>; Scene: ComponentType };

/** Whether this device should get 3D at all (DESIGN.md section 9, Fallback). */
export function canUse3D(): boolean {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  if (nav.connection?.saveData) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * A 3D scene in a box of fixed size (no layout shift). The still `fallback` shows first and stays
 * when 3D is unsuitable or too slow. Three.js loads only once the box is in view and the page is
 * idle, and rendering stops when the box is off screen, the tab is hidden, or Pause is pressed.
 */
export function Scene3D({
  scene,
  fallback,
  className,
  pausable = false,
  once = false,
}: {
  scene: () => Promise<{ default: ComponentType }>;
  fallback: ReactNode;
  className: string;
  pausable?: boolean;
  /** The scene animates once and then rests (rendered on demand). */
  once?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [usable] = useState(canUse3D);
  const [loaded, setLoaded] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!usable || !box.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(Boolean(entry?.isIntersecting)),
    );
    observer.observe(box.current);
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [usable]);

  // Three.js is costly to start (about 1.6 s of CPU on a throttled phone). It waits for the
  // visitor's first interaction, so the first paint never pays for it; the still is the same scene.
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    if (!usable || engaged) return;
    const events = [
      'pointermove',
      'pointerdown',
      'keydown',
      'touchstart',
      'wheel',
      'scroll',
    ] as const;
    const engage = () => setEngaged(true);
    for (const e of events) window.addEventListener(e, engage, { once: true, passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, engage);
    };
  }, [usable, engaged]);

  // load once: in view, after the first interaction, when the browser is idle
  useEffect(() => {
    if (!usable || !visible || !engaged || loaded || failed) return;
    const load = () =>
      void Promise.all([import('@/components/three/Canvas3D'), scene()])
        .then(([canvas, mod]) => setLoaded({ Canvas: canvas.default, Scene: mod.default }))
        .catch(() => setFailed(true));
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(load, { timeout: 2000 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(load, 200);
    return () => clearTimeout(handle);
  }, [usable, visible, engaged, loaded, failed, scene]);

  const live = usable && loaded && !failed;
  return (
    <div ref={box} className={cx('relative overflow-hidden', className)}>
      {!live && fallback}
      {live && (
        <loaded.Canvas
          Scene={loaded.Scene}
          running={visible && !hidden && !paused}
          onSlow={() => setFailed(true)}
          once={once}
        />
      )}
      {pausable && live && (
        <Button
          variant="secondary"
          className="absolute right-3 bottom-3"
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? 'Play animation' : 'Pause animation'}
        </Button>
      )}
    </div>
  );
}
