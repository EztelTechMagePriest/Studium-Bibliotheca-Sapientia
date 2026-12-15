import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { Button, cx, IconButton } from '@/components/actions';
import { duration, ease } from '@/lib/motion';

type Tone = 'info' | 'success' | 'warning' | 'danger';

const toneStyle: Record<Tone, { icon: ReactNode; text: string }> = {
  info: { icon: <Info aria-hidden className="size-5 shrink-0" />, text: 'text-text' },
  success: {
    icon: <CircleCheck aria-hidden className="size-5 shrink-0 text-success" />,
    text: 'text-success',
  },
  warning: {
    icon: <TriangleAlert aria-hidden className="size-5 shrink-0 text-warning" />,
    text: 'text-warning',
  },
  danger: {
    icon: <CircleAlert aria-hidden className="size-5 shrink-0 text-danger" />,
    text: 'text-danger',
  },
};

/** An inline message. Errors are announced at once; other tones politely. */
export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className="flex gap-3 rounded-card border border-line bg-surface p-4"
    >
      {toneStyle[tone].icon}
      <div className="flex flex-col gap-1">
        {title && <p className={cx('font-semibold', toneStyle[tone].text)}>{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cx('animate-pulse rounded-card bg-line/60 motion-reduce:animate-none', className)}
    />
  );
}

/** Whole-page loading: the space is held, and screen readers hear one message. */
export function PageLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col gap-4 py-8">
      <span className="sr-only">{label}…</span>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  image,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** A decorative illustration; the title and text carry the meaning. */
  image?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line p-8 text-center">
      {image}
      <p className="font-display text-h3">{title}</p>
      {children && <div className="max-w-prose text-muted">{children}</div>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <Alert tone="danger" title="This could not be loaded">
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Alert>
  );
}

export function ProgressBar({
  value,
  max = 100,
  label,
}: {
  value: number;
  max?: number;
  label: string;
}) {
  const percent = Math.round((value / max) * 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-small text-muted">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        {/* scales with real progress; this is information, so it moves under reduced motion too */}
        <div
          className="h-full origin-left bg-primary transition-transform duration-150"
          style={{ transform: `scaleX(${value / max})` }}
        />
      </div>
    </div>
  );
}

// Toasts ----------------------------------------------------------------------

interface Toast {
  id: number;
  tone: Tone;
  message: string;
}

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback(
    (id: number) => setToasts((all) => all.filter((t) => t.id !== id)),
    [],
  );
  const show = useCallback(
    (message: string, tone: Tone = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((all) => [...all.slice(-2), { id, tone, message }]);
      setTimeout(() => dismiss(id), 6000);
    },
    [dismiss],
  );
  return (
    <ToastContext value={show}>
      {children}
      {/* always in the page, so new messages are announced */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <m.div
              key={toast.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: duration.base, ease: ease.out },
              }}
              exit={{ opacity: 0, transition: { duration: duration.fast, ease: ease.in } }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-raised p-3 shadow-dialog"
            >
              {toneStyle[toast.tone].icon}
              <p className="flex-1">{toast.message}</p>
              <IconButton
                label="Dismiss"
                icon={<X aria-hidden className="size-4" />}
                onClick={() => dismiss(toast.id)}
              />
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error('useToast needs ToastProvider');
  return show;
}
