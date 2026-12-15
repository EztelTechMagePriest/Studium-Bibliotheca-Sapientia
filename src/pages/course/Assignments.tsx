import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Lock } from 'lucide-react';
import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/actions';
import { FilePicker, LoadMore } from '@/components/data';
import {
  Alert,
  EmptyState,
  ErrorState,
  PageLoading,
  Skeleton,
  useToast,
} from '@/components/feedback';
import { Quill } from '@/components/illustrations';
import { Badge, Seal } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, useNow, useTimeZone } from '@/lib/format';
import { stagger } from '@/lib/motion';
import { usePaged } from '@/lib/queries';
import type { Assignment, Submission } from '@/lib/types';
import { useCourse } from '@/pages/course/CourseLayout';

/** Status as words, never color alone (DESIGN.md section 1). */
export function SubmissionStatus({
  submission,
  dueAt,
}: {
  submission?: Submission | null;
  dueAt: string;
}) {
  const now = useNow();
  if (!submission)
    return Date.parse(dueAt) < now ? (
      <Badge tone="danger">Missing</Badge>
    ) : (
      <Badge>Not submitted</Badge>
    );
  if (submission.grade !== null) return <Badge tone="success">Graded {submission.grade}</Badge>;
  return submission.isLate ? (
    <Badge tone="warning">Submitted late</Badge>
  ) : (
    <Badge tone="nature">Submitted</Badge>
  );
}

export function CourseAssignments() {
  const { course, manage } = useCourse();
  const zone = useTimeZone();
  const list = usePaged<Assignment>(
    ['assignments', course.id],
    `/courses/${course.id}/assignments`,
  );

  if (list.isPending) return <Skeleton className="h-40" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (list.items.length === 0) {
    return (
      <EmptyState title="No assignments yet" image={<Quill />}>
        {manage
          ? 'Add assignments in the course editor.'
          : 'When your instructor posts work, it appears here.'}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
        {list.items.map((a, i) => (
          <m.li
            key={a.id}
            {...stagger(i)}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
          >
            <Link
              to={`/courses/${course.id}/assignments/${a.id}`}
              className="min-w-0 flex-1 font-serif text-body"
            >
              {a.title}
            </Link>
            <span className="text-small text-muted">Due {formatWhen(a.dueAt, zone)}</span>
            {!manage && <SubmissionStatus submission={a.mySubmission} dueAt={a.dueAt} />}
            {manage && (
              <Link to={`/teach/assignments/${a.id}`} className="text-small">
                Submissions
              </Link>
            )}
          </m.li>
        ))}
      </ul>
      <LoadMore
        hasMore={list.hasNextPage}
        loading={list.isFetchingNextPage}
        onLoad={() => void list.fetchNextPage()}
      />
    </>
  );
}

function MyWork({ assignment }: { assignment: Assignment }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const zone = useTimeZone();
  const [justSent, setJustSent] = useState(false);
  const mine = useQuery({
    queryKey: ['my-submission', assignment.id],
    // always fresh: a grade may have arrived since the last visit
    staleTime: 0,
    queryFn: () => api<Submission | null>(`/assignments/${assignment.id}/submissions/me`),
  });
  if (mine.isPending) return <Skeleton className="h-32" />;
  if (mine.isError) return <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />;
  const work = mine.data;

  return (
    <section
      className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card"
      aria-labelledby="my-work"
    >
      <h2 id="my-work" className="text-h3">
        Your submission
      </h2>
      {work ? (
        <div className="flex flex-wrap items-center gap-3">
          {justSent && <CheckCircle2 aria-hidden className="size-5 text-success" />}
          <span className="font-medium">{work.fileName}</span>
          <SubmissionStatus submission={work} dueAt={assignment.dueAt} />
          <span className="text-small text-muted">{formatWhen(work.submittedAt, zone)}</span>
          <Button
            variant="quiet"
            icon={<Download aria-hidden className="size-4" />}
            onClick={async () =>
              window.open(
                (await api<{ url: string }>(`/submissions/${work.id}/file`)).url,
                '_blank',
                'noopener',
              )
            }
          >
            Download
          </Button>
        </div>
      ) : (
        <p className="text-muted">Nothing submitted yet.</p>
      )}

      {work?.grade !== null && work?.grade !== undefined ? (
        <div className="flex flex-wrap items-start gap-4 border-t border-line pt-4">
          {/* the seal stamps once when the grade is first shown */}
          <Seal
            grade={work.grade}
            className="animate-[seal-stamp_400ms_var(--ease-out)] motion-reduce:animate-none"
          />
          <div className="flex-1">
            {work.feedback ? (
              <p className="prose-body whitespace-pre-line">{work.feedback}</p>
            ) : (
              <p className="text-muted">No written feedback.</p>
            )}
            <p className="mt-2 inline-flex items-center gap-1 text-small text-muted">
              <Lock aria-hidden className="size-3.5" /> Graded work is locked. Ask your instructor
              if it needs another look.
            </p>
          </div>
        </div>
      ) : (
        <FilePicker
          kind="document"
          uploadUrl={`/assignments/${assignment.id}/submissions/upload-url`}
          label={work ? 'Replace File' : 'Choose File to Submit'}
          onUploaded={async (path, file) => {
            await api(`/assignments/${assignment.id}/submissions/me`, {
              method: 'PUT',
              body: { path, fileName: file.name },
            });
            await queryClient.invalidateQueries({ queryKey: ['my-submission', assignment.id] });
            await queryClient.invalidateQueries({ queryKey: ['assignments', assignment.courseId] });
            setJustSent(true);
            toast(work ? 'Submission replaced' : 'Assignment submitted');
          }}
        />
      )}
    </section>
  );
}

export function AssignmentPage() {
  const { course, manage } = useCourse();
  const assignmentId = useParams().assignmentId!;
  const zone = useTimeZone();
  const list = usePaged<Assignment>(
    ['assignments', course.id],
    `/courses/${course.id}/assignments`,
  );
  // the list holds the assignment (there is no single-assignment endpoint); load further pages if needed
  const assignment = list.items.find((a) => a.id === assignmentId);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (!assignment && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [assignment, hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (list.isPending || (!assignment && list.hasNextPage)) return <PageLoading />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (!assignment) return <Alert tone="warning">This assignment no longer exists.</Alert>;

  return (
    <article className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-h2">{assignment.title}</h2>
          <p className="text-muted">Due {formatWhen(assignment.dueAt, zone)}</p>
        </div>
        {assignment.hasAttachment && (
          <Button
            variant="secondary"
            icon={<Download aria-hidden className="size-4" />}
            onClick={async () =>
              window.open(
                (await api<{ url: string }>(`/assignments/${assignment.id}/attachment`)).url,
                '_blank',
                'noopener',
              )
            }
          >
            Download Attachment
          </Button>
        )}
      </div>
      {assignment.description && (
        <p className="prose-body whitespace-pre-line">{assignment.description}</p>
      )}
      {manage ? (
        <Link to={`/teach/assignments/${assignment.id}`}>See submissions and grade</Link>
      ) : (
        <MyWork assignment={assignment} />
      )}
    </article>
  );
}
