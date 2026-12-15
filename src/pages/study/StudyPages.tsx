import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/auth';
import { ButtonLink, cx } from '@/components/actions';
import { CourseCard, CourseGrid, LoadMore, Panel } from '@/components/data';
import { EmptyState, ErrorState, ProgressBar, Skeleton } from '@/components/feedback';
import { Quill, Shelf } from '@/components/illustrations';
import { PageHeader, Seal } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { Course, Progress, StudentDashboard, Submission } from '@/lib/types';

type MyCourse = Course & { progress: Progress };

/** A seal stamps once, the first time this browser shows a grade newer than the last one seen. */
function useNewGrade(latest: string | undefined) {
  const [stampAfter] = useState(() => localStorage.getItem('grades-seen') ?? '');
  useEffect(() => {
    if (latest && latest > (localStorage.getItem('grades-seen') ?? ''))
      localStorage.setItem('grades-seen', latest);
  }, [latest]);
  return (gradedAt: string) => gradedAt > stampAfter;
}

export function StudyDashboard() {
  const { profile } = useAuth();
  const zone = useTimeZone();
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<StudentDashboard>('/me/dashboard'),
  });
  const courses = usePaged<MyCourse>(['my-courses', 'studying'], '/me/courses');
  const isNew = useNewGrade(dashboard.data?.recentGrades[0]?.gradedAt);
  const next = courses.items.find(
    (c) => c.progress.total > 0 && c.progress.completed < c.progress.total,
  );

  return (
    <>
      <PageHeader title="My Learning">
        <p className="text-muted">Welcome back, {profile?.name}.</p>
      </PageHeader>

      {next && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-card bg-surface p-5 shadow-card">
          <div className="min-w-0 flex-1">
            <p className="text-muted">Continue</p>
            <p className="font-display text-h3">{next.title}</p>
            <ProgressBar
              label={`${next.progress.completed} of ${next.progress.total} lectures`}
              value={next.progress.completed}
              max={next.progress.total}
            />
          </div>
          <ButtonLink to={`/courses/${next.id}`}>Continue</ButtonLink>
        </div>
      )}

      {dashboard.isError ? (
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      ) : (
        <div className="mb-10 grid gap-6 lg:grid-cols-2">
          <Panel title="Due Soon">
            {dashboard.isPending ? (
              <Skeleton className="h-20" />
            ) : dashboard.data.dueAssignments.length ? (
              <ul className="flex flex-col gap-2">
                {dashboard.data.dueAssignments.map((a) => (
                  <li key={a.id} className="flex flex-wrap justify-between gap-2">
                    <Link to={`/courses/${a.course.id}/assignments/${a.id}`}>{a.title}</Link>
                    <span className="text-small text-muted">{formatWhen(a.dueAt, zone)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Nothing due. Enjoy the quiet.</p>
            )}
          </Panel>
          <Panel title="Upcoming Classes">
            {dashboard.isPending ? (
              <Skeleton className="h-20" />
            ) : dashboard.data.upcomingClasses.length ? (
              <ul className="flex flex-col gap-2">
                {dashboard.data.upcomingClasses.map((c) => (
                  <li key={c.id} className="flex flex-wrap justify-between gap-2">
                    <Link to={`/courses/${c.course.id}/live`}>{c.title}</Link>
                    <span className="text-small text-muted">{formatWhen(c.scheduledAt, zone)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">No classes scheduled.</p>
            )}
          </Panel>
        </div>
      )}

      <h2 className="mb-4 text-h2">My Courses</h2>
      {courses.isPending ? (
        <Skeleton className="h-40" />
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : courses.items.length === 0 ? (
        <EmptyState
          title="No courses yet"
          image={<Shelf />}
          action={<ButtonLink to="/courses">Browse Courses</ButtonLink>}
        >
          Find a course in the catalog and enroll.
        </EmptyState>
      ) : (
        <>
          <CourseGrid>
            {courses.items.map((c, i) => (
              <CourseCard
                key={c.id}
                course={c}
                index={i}
                footer={
                  <ProgressBar
                    label={`${c.progress.completed} of ${c.progress.total} lectures`}
                    value={c.progress.completed}
                    max={Math.max(c.progress.total, 1)}
                  />
                }
              />
            ))}
          </CourseGrid>
          <LoadMore
            hasMore={courses.hasNextPage}
            loading={courses.isFetchingNextPage}
            onLoad={() => void courses.fetchNextPage()}
          />
        </>
      )}

      <div className="mt-10 mb-4 flex items-end justify-between">
        <h2 className="text-h2">Recent Grades</h2>
        <Link to="/study/grades">All grades</Link>
      </div>
      {dashboard.data?.recentGrades.length ? (
        <ul className="flex flex-wrap gap-6">
          {dashboard.data.recentGrades.map((g) => (
            <li key={g.submissionId} className="flex items-center gap-3">
              <Seal
                grade={g.grade}
                className={cx(
                  isNew(g.gradedAt) &&
                    'animate-[seal-stamp_400ms_var(--ease-out)] motion-reduce:animate-none',
                )}
              />
              <span>
                <Link to={`/courses/${g.course.id}/assignments/${g.assignment.id}`}>
                  {g.assignment.title}
                </Link>
                <span className="block text-small text-muted">{g.course.title}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{dashboard.isPending ? 'Loading…' : 'No grades yet.'}</p>
      )}
    </>
  );
}

type GradeItem = Submission & {
  assignment: { id: string; title: string };
  course: { id: string; title: string };
};

export function GradesPage() {
  const zone = useTimeZone();
  const grades = usePaged<GradeItem>(['grades'], '/me/grades');
  return (
    <>
      <PageHeader title="All Grades" />
      {grades.isPending ? (
        <Skeleton className="h-40" />
      ) : grades.isError ? (
        <ErrorState error={grades.error} onRetry={() => void grades.refetch()} />
      ) : grades.items.length === 0 ? (
        <EmptyState title="No grades yet" image={<Quill />}>
          Grades and feedback appear here once your instructors mark your work.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-4">
          {grades.items.map((g) => (
            <li key={g.id} className="flex gap-4 rounded-card bg-surface p-4 shadow-card">
              <Seal grade={g.grade!} />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/courses/${g.course.id}/assignments/${g.assignment.id}`}
                  className="font-semibold"
                >
                  {g.assignment.title}
                </Link>
                <p className="text-small text-muted">
                  {g.course.title} · graded {formatWhen(g.gradedAt!, zone, false)}
                </p>
                {g.feedback && <p className="prose-body mt-2 whitespace-pre-line">{g.feedback}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasMore={grades.hasNextPage}
        loading={grades.isFetchingNextPage}
        onLoad={() => void grades.fetchNextPage()}
      />
    </>
  );
}
