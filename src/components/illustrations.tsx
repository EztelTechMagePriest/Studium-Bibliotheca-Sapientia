// Original line drawings for empty states, the 404 page and the completion celebration.
// Inline SVG in the theme's own colors (one drawing serves both themes); they play once, and
// reduced motion shows the still drawing. Decorative: hidden from screen readers, the text beside
// them carries the meaning.
import { cx } from '@/components/actions';

const base = 'h-28 w-28 text-muted';
const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A shelf filling with books: no courses, no search results. */
export function Shelf({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={cx(base, className)}>
      <path d="M10 92h100M14 92v8M106 92v8" {...stroke} />
      {[
        [22, 48, 'text-accent'],
        [36, 40, 'text-nature'],
        [50, 52, 'text-seal'],
        [64, 44, 'text-primary'],
      ].map(([x, h, color], i) => (
        <rect
          key={i}
          x={x as number}
          y={92 - (h as number)}
          width="12"
          height={h as number}
          rx="1.5"
          className={cx(
            'fill-current animate-[book-in_500ms_var(--ease-out)_both] motion-reduce:animate-none',
            color as string,
          )}
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
      <path d="M80 92l14-40 10 3-14 40" {...stroke} />
    </svg>
  );
}

/** A quill over a page: no assignments, no grades yet. */
export function Quill({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={cx(base, className)}>
      <rect x="18" y="30" width="62" height="78" rx="3" {...stroke} />
      <path d="M28 52h40M28 64h40M28 76h24" {...stroke} className="text-line" />
      <g className="origin-[96px_30px] animate-[quill-write_1600ms_var(--ease-out)_1] motion-reduce:animate-none">
        <path d="M100 12c-18 6-30 22-36 48l4 2c10-22 22-36 36-44z" {...stroke} />
        <path d="M64 60l-4 10" {...stroke} />
      </g>
    </svg>
  );
}

/** A hand bell: no live classes scheduled. */
export function Bell({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={cx(base, className)}>
      <g className="origin-[60px_24px] animate-[bell-ring_1200ms_ease-in-out_1] motion-reduce:animate-none">
        <path d="M60 14v10M36 76c0-26 8-46 24-46s24 20 24 46z" {...stroke} />
        <path d="M30 80h60" {...stroke} />
        <circle cx="60" cy="88" r="5" {...stroke} />
      </g>
      <path d="M54 8h12" {...stroke} />
    </svg>
  );
}

/** A candle in an empty library aisle: the 404 page. */
export function Candle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={cx(base, 'h-36 w-36', className)}>
      <path d="M8 110h104M14 110V30h22v80M84 110V30h22v80" {...stroke} className="text-line" />
      <path d="M52 108h16M56 108V72h8v36" {...stroke} />
      <path
        d="M60 52c6 6 6 14 0 18-6-4-6-12 0-18z"
        className="origin-[60px_70px] fill-current text-warning animate-[flicker_1800ms_ease-in-out_2] motion-reduce:animate-none"
      />
    </svg>
  );
}

/** Petals falling once when a course is completed (under 3 s; nothing under reduced motion). */
export function Petals() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden"
    >
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className={cx(
            'absolute -top-6 block size-3 rounded-[60%_0] animate-[petal-fall_2600ms_var(--ease-in)_forwards]',
            ['bg-accent', 'bg-seal', 'bg-nature'][i % 3],
          )}
          style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 6) * 70}ms` }}
        />
      ))}
    </div>
  );
}
