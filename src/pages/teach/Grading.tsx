import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Download } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, cx } from '@/components/actions';
import { LoadMore } from '@/components/data';
import {
  Alert,
  EmptyState,
  ErrorState,
  PageLoading,
  Skeleton,
  useToast,
} from '@/components/feedback';
import { Field, Input, Textarea } from '@/components/forms';
import { Quill } from '@/components/illustrations';
import { Badge, PageHeader } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { Submission, SubmissionList } from '@/lib/types';

type Item = SubmissionList['items'][number];
type Filter = 'all' | 'todo' | 'graded' | 'missing';

function GradePanel({
  submission,
  onSaved,
}: {
  submission: Item;
  onSaved: (next: boolean) => void;
}) {
  const toast = useToast();
  const zone = useTimeZone();
  const [grade, setGrade] = useState(submission.grade === null ? '' : String(submission.grade));
  const [feedback, setFeedback] = useState(submission.feedback ?? '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(next: boolean, clear = false) {
    const value = clear ? null : Number(grade);
    if (!clear && (grade.trim() === '' || !Number.isInteger(value) || value! < 0 || value! > 100)) {
      setError('Enter a whole number from 0 to 100.');
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await api<Submission>(`/submissions/${submission.id}/grade`, {
        method: 'PUT',
        body: { grade: value, feedback: clear ? null : feedback.trim() || null },
      });
      toast(clear ? 'Grade cleared. The student can resubmit.' : 'Grade saved');
      onSaved(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the grade.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="grade-title"
      className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="grade-title" className="text-h3">
            {submission.student.name}
          </h2>
          <p className="text-small text-muted">
            {submission.fileName} · {formatWhen(submission.submittedAt, zone)}{' '}
            {submission.isLate && '· late'}
          </p>
        </div>
        <Button
          variant="secondary"
          icon={<Download aria-hidden className="size-4" />}
          onClick={async () =>
            window.open(
              (await api<{ url: string }>(`/submissions/${submission.id}/file`)).url,
              '_blank',
              'noopener',
            )
          }
        >
          Download
        </Button>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Grade, out of 100">
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            className="max-w-28"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          />
        )}
      </Field>
      <Field label="Feedback" hint="The student sees this beside the grade.">
        {(p) => (
          <Textarea
            {...p}
            rows={6}
            className="font-serif"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button busy={busy} onClick={() => void save(false)}>
          Save Grade
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => void save(true)}>
          Save and Next
        </Button>
        {submission.grade !== null && (
          <Button variant="quiet" disabled={busy} onClick={() => void save(false, true)}>
            Clear Grade and Reopen
          </Button>
        )}
      </div>
    </section>
  );
}

export function SubmissionsPage() {
  const assignmentId = useParams().assignmentId!;
  const queryClient = useQueryClient();
  const zone = useTimeZone();
  const key = ['submissions', assignmentId];
  const query = useInfiniteQuery({
    queryKey: key,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api<SubmissionList>(
        `/assignments/${assignmentId}/submissions?limit=50${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string>();

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const first = query.data?.pages[0];
  const visible = items.filter((s) =>
    filter === 'todo' ? s.grade === null : filter === 'graded' ? s.grade !== null : true,
  );
  const current =
    items.find((s) => s.id === selected) ?? (filter !== 'missing' ? visible[0] : undefined);

  if (query.isPending) return <PageLoading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const { assignment, missing = [] } = first!;
  const late = items.filter((s) => s.isLate).length;

  const filters: [Filter, string][] = [
    ['all', `All (${items.length})`],
    ['todo', `Needs Grading (${items.filter((s) => s.grade === null).length})`],
    ['graded', `Graded (${items.filter((s) => s.grade !== null).length})`],
    ['missing', `Missing (${missing.length})`],
  ];

  return (
    <>
      <Link
        to={`/teach/courses/${assignment.courseId}/assignments`}
        className="mb-4 inline-flex items-center gap-1 text-ui"
      >
        <ChevronLeft aria-hidden className="size-4" /> Course editor
      </Link>
      <PageHeader title={assignment.title}>
        <p className="text-muted">
          Due {formatWhen(assignment.dueAt, zone)} · {items.length} submitted · {late} late ·{' '}
          {missing.length} missing
        </p>
      </PageHeader>
      <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
        {filters.map(([value, label]) => (
          <Button
            key={value}
            variant={filter === value ? 'primary' : 'secondary'}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {filter === 'missing' ? (
        missing.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
            {missing.map((s) => (
              <li key={s.id} className="px-4 py-3">
                {s.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Every enrolled student has submitted.</p>
        )
      ) : visible.length === 0 ? (
        <EmptyState
          title={filter === 'todo' ? 'All caught up' : 'Nothing submitted yet'}
          image={<Quill />}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <ul className="flex flex-col self-start rounded-card bg-surface shadow-card">
            {visible.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={current?.id === s.id}
                  onClick={() => setSelected(s.id)}
                  className={cx(
                    'flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-raised',
                    current?.id === s.id && 'bg-raised font-semibold',
                  )}
                >
                  <span>{s.student.name}</span>
                  <span className="flex gap-1">
                    {s.isLate && <Badge tone="warning">Late</Badge>}
                    {s.grade !== null && <Badge tone="success">{s.grade}</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {current ? (
            <GradePanel
              key={current.id}
              submission={current}
              onSaved={async (next) => {
                const index = visible.findIndex((s) => s.id === current.id);
                await queryClient.invalidateQueries({ queryKey: key });
                await queryClient.invalidateQueries({ queryKey: ['grading-queue'] });
                if (next) setSelected(visible[index + 1]?.id ?? visible[0]?.id);
              }}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </div>
      )}
      <LoadMore
        hasMore={query.hasNextPage}
        loading={query.isFetchingNextPage}
        onLoad={() => void query.fetchNextPage()}
      />
    </>
  );
}

export interface QueueItem extends Submission {
  student: { id: string; name: string };
  assignment: { id: string; title: string };
  course: { id: string; title: string };
}

export function QueueList({ items }: { items: QueueItem[] }) {
  const zone = useTimeZone();
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <span className="min-w-0 flex-1">
            <span className="font-medium">{s.assignment.title}</span>{' '}
            <span className="text-muted">· {s.student.name}</span>
          </span>
          <span className="text-small text-muted">{formatWhen(s.submittedAt, zone, false)}</span>
          {s.isLate && <Badge tone="warning">Late</Badge>}
          <Link to={`/teach/assignments/${s.assignment.id}`}>Grade</Link>
        </li>
      ))}
    </ul>
  );
}

export function GradingQueue() {
  const queue = usePaged<QueueItem>(['grading-queue'], '/me/grading-queue');
  return (
    <>
      <PageHeader latin="Scriptorium" title="Grading Queue" />
      {queue.isPending ? (
        <Skeleton className="h-40" />
      ) : queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
      ) : queue.items.length === 0 ? (
        <EmptyState title="All caught up" image={<Quill />}>
          New submissions appear here, oldest first.
        </EmptyState>
      ) : (
        <div className="rounded-card bg-surface px-4 shadow-card">
          <QueueList items={queue.items} />
        </div>
      )}
      <LoadMore
        hasMore={queue.hasNextPage}
        loading={queue.isFetchingNextPage}
        onLoad={() => void queue.fetchNextPage()}
      />
    </>
  );
}
