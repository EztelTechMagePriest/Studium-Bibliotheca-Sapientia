import { m } from 'motion/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Button, cx } from '@/components/actions';
import { Alert, ProgressBar } from '@/components/feedback';
import { BookSpine, Ribbon } from '@/components/themed';
import { stagger } from '@/lib/motion';
import type { Course } from '@/lib/types';
import { checkFile, fileKinds, uploadFile, type FileKind } from '@/lib/upload';

export function CourseCard({
  course,
  index = 0,
  enrolled = false,
  footer,
}: {
  course: Course;
  index?: number;
  enrolled?: boolean;
  footer?: ReactNode;
}) {
  return (
    <m.article
      {...stagger(index)}
      className="group relative flex flex-col overflow-hidden rounded-card bg-surface shadow-card transition-transform duration-150 hover:-translate-y-[3px] motion-reduce:hover:translate-y-0"
    >
      {course.coverUrl ? (
        <img
          src={course.coverUrl}
          alt=""
          className="aspect-[4/3] w-full object-cover"
          loading="lazy"
        />
      ) : (
        <BookSpine id={course.id} title={course.title} className="aspect-[4/3]" />
      )}
      {enrolled && <Ribbon />}
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="text-h3 leading-tight">
          {/* the whole card is clickable through the title link */}
          <Link
            to={`/courses/${course.id}`}
            className="text-text no-underline after:absolute after:inset-0 hover:underline"
          >
            {course.title}
          </Link>
        </h3>
        <p className="text-muted">{course.instructor.name}</p>
        {footer && <div className="relative mt-auto pt-2">{footer}</div>}
      </div>
    </m.article>
  );
}

export function CourseGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

/** Section navigation that looks like tabs; each tab is its own address. */
export function TabLinks({
  label,
  links,
}: {
  label: string;
  links: { to: string; label: string; end?: boolean }[];
}) {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // on a narrow screen the tabs scroll sideways; keep the current one in view
  useEffect(() => {
    nav.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="mb-6 flex gap-1 overflow-x-auto border-b border-line"
    >
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            cx(
              'border-b-2 px-4 py-2.5 whitespace-nowrap no-underline',
              isActive
                ? 'border-primary font-semibold text-text'
                : 'border-transparent text-muted hover:text-text',
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-card bg-surface p-4 shadow-card">
      <p className="font-display text-h2">{value}</p>
      <p className="text-muted">{label}</p>
    </div>
  );
}

export function LoadMore({
  hasMore,
  loading,
  onLoad,
  label = 'Load More',
}: {
  hasMore: boolean;
  loading: boolean;
  onLoad: () => void;
  label?: string;
}) {
  if (!hasMore) return null;
  return (
    <div className="mt-6 flex justify-center">
      <Button variant="secondary" busy={loading} onClick={onLoad}>
        {label}
      </Button>
    </div>
  );
}

/** A card section with a heading, used on dashboards. */
export function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Picks a file, checks type and size before sending, uploads with real progress, then hands the
 * stored path to `onUploaded`. The visible button opens the hidden native input.
 */
export function FilePicker({
  kind,
  uploadUrl,
  label,
  onUploaded,
}: {
  kind: FileKind;
  uploadUrl: string;
  label: string;
  onUploaded: (path: string, file: File) => Promise<void> | void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [progress, setProgress] = useState<number>();
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<string>();

  async function pick(chosen: File | undefined) {
    if (!chosen) return;
    setError(undefined);
    const problem = checkFile(chosen, kind);
    if (problem) {
      setError(problem);
      return;
    }
    setFile(chosen);
    setProgress(0);
    try {
      const path = await uploadFile(uploadUrl, chosen, setProgress);
      await onUploaded(path, chosen);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The upload did not finish. Try again.');
    } finally {
      setProgress(undefined);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          busy={progress !== undefined}
          onClick={() => input.current?.click()}
          aria-describedby={hintId}
        >
          {label}
        </Button>
        <span id={hintId} className="text-small text-muted">
          {fileKinds[kind].label}
        </span>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={fileKinds[kind].types.join(',')}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {progress !== undefined && file && (
        <ProgressBar label={`Uploading ${file.name}`} value={Math.round(progress * 100)} />
      )}
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  );
}
