import { m } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/actions';
import { EmptyState, ErrorState, Skeleton, useToast } from '@/components/feedback';
import { Bell } from '@/components/illustrations';
import { Badge } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, useNow, useTimeZone } from '@/lib/format';
import { stagger } from '@/lib/motion';
import { usePaged } from '@/lib/queries';
import type { LiveClass } from '@/lib/types';
import { useCourse } from '@/pages/course/CourseLayout';

const platformName = { zoom: 'Zoom', meet: 'Google Meet', teams: 'Teams', other: 'Online' };
const WINDOW_MS = 15 * 60_000;

const endsAt = (c: LiveClass) => Date.parse(c.scheduledAt) + c.durationMin * 60_000;

export function JoinButton({
  liveClass,
  manage,
  now,
}: {
  liveClass: LiveClass;
  manage: boolean;
  now: number;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const open = Date.parse(liveClass.scheduledAt) - WINDOW_MS <= now && now <= endsAt(liveClass);
  if (liveClass.status === 'cancelled' || liveClass.status === 'completed') return null;
  if (!manage && !open)
    return <span className="text-small text-muted">Opens 15 minutes before the start</span>;
  return (
    <Button
      busy={busy}
      onClick={async () => {
        setBusy(true);
        // opened before the request, so pop-up blockers allow it
        const tab = window.open('about:blank', '_blank');
        try {
          const { meetingLink } = await api<{ meetingLink: string }>(
            `/liveclasses/${liveClass.id}/join`,
            { method: 'POST' },
          );
          if (tab) {
            tab.opener = null;
            tab.location.href = meetingLink;
          } else window.location.href = meetingLink;
        } catch (err) {
          tab?.close();
          toast(err instanceof Error ? err.message : 'Could not join. Try again.', 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      Join
    </Button>
  );
}

function ClassRow({
  c,
  index,
  manage,
  now,
}: {
  c: LiveClass;
  index: number;
  manage: boolean;
  now: number;
}) {
  const zone = useTimeZone();
  return (
    <m.li {...stagger(index)} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
      <span className="min-w-0 flex-1 font-serif text-body">{c.title}</span>
      <span className="text-small text-muted">
        {formatWhen(c.scheduledAt, zone)} · {c.durationMin} min · {platformName[c.platform]}
      </span>
      {c.status === 'live' && <Badge tone="accent">Live now</Badge>}
      {c.status === 'cancelled' && <Badge tone="danger">Cancelled</Badge>}
      {c.status === 'completed' && <Badge>Completed</Badge>}
      <JoinButton liveClass={c} manage={manage} now={now} />
    </m.li>
  );
}

export function CourseLiveClasses() {
  const { course, manage } = useCourse();
  const now = useNow();
  const list = usePaged<LiveClass>(['liveclasses', course.id], `/courses/${course.id}/liveclasses`);
  if (list.isPending) return <Skeleton className="h-40" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (list.items.length === 0) {
    return (
      <EmptyState title="No live classes scheduled" image={<Bell />}>
        {manage
          ? 'Schedule one in the course editor.'
          : 'When your instructor schedules a class, it appears here.'}
      </EmptyState>
    );
  }
  const past = (c: LiveClass) =>
    c.status === 'completed' || c.status === 'cancelled' || endsAt(c) < now;
  const upcoming = list.items.filter((c) => !past(c));
  const earlier = list.items.filter(past).reverse();
  return (
    <div className="flex flex-col gap-8">
      {manage && (
        <Link to={`/teach/courses/${course.id}/live`}>Manage live classes and see who joined</Link>
      )}
      <section>
        <h2 className="mb-3 text-h3">Upcoming</h2>
        {upcoming.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
            {upcoming.map((c, i) => (
              <ClassRow key={c.id} c={c} index={i} manage={manage} now={now} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nothing upcoming.</p>
        )}
      </section>
      {earlier.length > 0 && (
        <section>
          <h2 className="mb-3 text-h3">Past</h2>
          <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
            {earlier.map((c, i) => (
              <ClassRow key={c.id} c={c} index={i} manage={manage} now={now} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
