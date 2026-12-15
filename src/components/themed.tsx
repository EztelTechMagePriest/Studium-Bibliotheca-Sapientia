// Themed pieces (DESIGN.md section 4). Ornaments are original SVG and hidden from screen readers.
import type { ReactNode } from 'react';
import { cx } from '@/components/actions';

/** Latin line, plain-English title (focused on route change), one flourish rule. */
export function PageHeader({
  latin,
  title,
  children,
}: {
  latin?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-2">
      <title>{`${title} · Studium`}</title>
      {latin && (
        <p lang="la" className="font-serif text-ui text-muted italic">
          {latin}
        </p>
      )}
      <h1 tabIndex={-1} className="text-h1 outline-none">
        {title}
      </h1>
      {children}
      <FlourishRule />
    </header>
  );
}

export function FlourishRule({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 16"
      className={cx('h-4 w-60 text-line', className)}
      fill="none"
    >
      <path d="M0 8h100M140 8h100" stroke="currentColor" />
      <path d="M120 2l6 6-6 6-6-6z" fill="currentColor" />
      <circle cx="104" cy="8" r="1.5" fill="currentColor" />
      <circle cx="136" cy="8" r="1.5" fill="currentColor" />
    </svg>
  );
}

/** A wax seal holding a grade; the number is always real text. */
export function Seal({ grade, className }: { grade: number; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex size-14 items-center justify-center rounded-full bg-seal font-display text-h3 font-semibold text-on-seal shadow-card',
        className,
      )}
    >
      {grade}
      <span className="sr-only"> out of 100</span>
    </span>
  );
}

/** Marks an enrolled course in the catalog. */
export function Ribbon({ label = 'Enrolled' }: { label?: string }) {
  return (
    <span className="absolute top-3 -right-1 rounded-l-control bg-accent px-3 py-1 text-small font-semibold text-on-accent shadow-card">
      {label}
    </span>
  );
}

// Spine colors are the theme's own fills, so their text stays readable in both themes.
const spineTones = ['accent', 'nature', 'seal', 'primary'] as const;
const spineFills = {
  accent: 'bg-accent text-on-accent',
  nature: 'bg-nature text-on-nature',
  seal: 'bg-seal text-on-seal',
  primary: 'bg-primary text-on-primary',
};

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** The course's color: the same for its spine card and its 3D book. */
export const spineTone = (id: string) => spineTones[hash(id) % spineTones.length]!;

/** Cover for a course without one: color and band pattern come from the course id. */
export function BookSpine({
  id,
  title,
  className,
}: {
  id: string;
  title: string;
  className?: string;
}) {
  const h = hash(id);
  const bands = 2 + (h % 3);
  return (
    <div
      className={cx(
        'relative flex items-center justify-center overflow-hidden',
        spineFills[spineTone(id)],
        className,
      )}
    >
      <div aria-hidden className="absolute inset-x-0 top-4 flex flex-col gap-1.5">
        {Array.from({ length: bands }, (_, i) => (
          <span key={i} className="h-0.5 bg-current opacity-40" />
        ))}
      </div>
      <span className="px-4 text-center font-display text-h3 leading-tight">{title}</span>
      <div aria-hidden className="absolute inset-x-0 bottom-4 flex flex-col gap-1.5">
        {Array.from({ length: bands }, (_, i) => (
          <span key={i} className="h-0.5 bg-current opacity-40" />
        ))}
      </div>
    </div>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'accent' | 'nature' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}) {
  const tones = {
    neutral: 'border border-control text-text',
    accent: 'bg-accent text-on-accent',
    nature: 'bg-nature text-on-nature',
    success: 'border border-success text-success',
    warning: 'border border-warning text-warning',
    danger: 'border border-danger text-danger',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-small font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Avatars are initials only: Google photos would need another allowed image host. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex size-9 items-center justify-center rounded-full bg-nature text-small font-semibold text-on-nature',
        className,
      )}
    >
      {initials || '?'}
    </span>
  );
}
