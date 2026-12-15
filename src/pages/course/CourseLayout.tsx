import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router';
import { useAuth } from '@/app/auth';
import { Button, ButtonLink } from '@/components/actions';
import { TabLinks } from '@/components/data';
import { ErrorState, PageLoading, ProgressBar, useToast } from '@/components/feedback';
import { ConfirmDialog } from '@/components/overlays';
import { Badge, BookSpine, spineTone } from '@/components/themed';
import { Scene3D } from '@/components/three/Scene3D';
import { api, ApiError } from '@/lib/api';
import type { CourseDetail, Lecture } from '@/lib/types';
import { NotFound } from '@/pages/NotFound';

export interface CourseContext {
  course: CourseDetail;
  lectures: Lecture[];
  /** enrolled student, owner or admin */
  member: boolean;
  manage: boolean;
}

export const useCourse = () => useOutletContext<CourseContext>();

/** The course and its lectures, shared by the course page and the lecture player. */
export function useCourseData(id: string) {
  const course = useQuery({
    queryKey: ['course', id],
    queryFn: () => api<CourseDetail>(`/courses/${id}`),
  });
  const lectures = useQuery({
    queryKey: ['lectures', id],
    queryFn: () => api<{ items: Lecture[] }>(`/courses/${id}/lectures`),
    enabled: course.isSuccess,
  });
  return { course, lectures };
}

function Enrollment({ course, lectures }: { course: CourseDetail; lectures: Lecture[] }) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['course', course.id] }),
      queryClient.invalidateQueries({ queryKey: ['lectures', course.id] }),
      queryClient.invalidateQueries({ queryKey: ['my-courses'] }),
    ]);

  if (course.relation === 'enrolled') {
    const done = lectures.filter((l) => l.completed).length;
    return (
      <div className="flex flex-col gap-3">
        <ProgressBar
          label={`${done} of ${lectures.length} lectures complete`}
          value={done}
          max={Math.max(lectures.length, 1)}
        />
        <Button variant="quiet" className="self-start" onClick={() => setLeaving(true)}>
          Leave Course
        </Button>
        <ConfirmDialog
          open={leaving}
          onClose={() => setLeaving(false)}
          title="Leave this course?"
          confirmLabel="Leave Course"
          onConfirm={async () => {
            await api(`/courses/${course.id}/enroll`, { method: 'DELETE' });
            await refresh();
            toast('You left the course');
          }}
        >
          <p>
            You lose access to its lectures, assignments and chat. Your submissions and grades are
            kept, and come back if you enroll again.
          </p>
        </ConfirmDialog>
      </div>
    );
  }
  if (course.relation === 'owner' || course.relation === 'admin') {
    return <ButtonLink to={`/teach/courses/${course.id}`}>Edit Course</ButtonLink>;
  }
  if (course.relation === 'guest') {
    return (
      <ButtonLink to={`/login?next=${encodeURIComponent(location.pathname)}`}>
        Sign In to Enroll
      </ButtonLink>
    );
  }
  if (profile?.role !== 'student') return null;
  return (
    <Button
      busy={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api(`/courses/${course.id}/enroll`, { method: 'PUT' });
          await refresh();
          toast('Enrolled. Welcome to the course!');
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Could not enroll. Try again.', 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      Enroll
    </Button>
  );
}

export function CourseLayout() {
  const id = useParams().courseId!;
  const { course, lectures } = useCourseData(id);
  const tone = spineTone(id);
  // one scene module per course color; stable for the page's life
  const bookScene = useCallback(
    () =>
      import('@/components/three/scenes/Book').then((mod) => ({
        default: () => <mod.BookScene tone={tone} />,
      })),
    [tone],
  );

  if (course.isPending || (course.isSuccess && lectures.isPending)) return <PageLoading />;
  if (course.error instanceof ApiError && course.error.status === 404) return <NotFound />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  if (lectures.isError)
    return <ErrorState error={lectures.error} onRetry={() => void lectures.refetch()} />;

  const c = course.data;
  const member = ['enrolled', 'owner', 'admin'].includes(c.relation);
  const base = `/courses/${id}`;

  return (
    <>
      <title>{`${c.title} · Studium`}</title>
      <header className="mb-8 grid gap-8 md:grid-cols-[minmax(0,280px)_1fr]">
        {c.coverUrl ? (
          <img
            src={c.coverUrl}
            alt=""
            className="aspect-[4/3] w-full rounded-card object-cover shadow-card"
          />
        ) : (
          <Scene3D
            className="aspect-[4/3] w-full rounded-card"
            scene={bookScene}
            once
            fallback={<BookSpine id={id} title={c.title} className="h-full rounded-card" />}
          />
        )}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 tabIndex={-1} className="text-h1 outline-none">
              {c.title}
            </h1>
            {c.status === 'draft' && <Badge>Draft</Badge>}
          </div>
          <p className="text-muted">{c.instructor.name}</p>
          {c.description && <p className="prose-body whitespace-pre-line">{c.description}</p>}
          <Enrollment course={c} lectures={lectures.data!.items} />
        </div>
      </header>
      {member && (
        <TabLinks
          label="Course sections"
          links={[
            { to: base, label: 'Lectures', end: true },
            { to: `${base}/assignments`, label: 'Assignments' },
            { to: `${base}/live`, label: 'Live Classes' },
            { to: `${base}/chat`, label: 'Chat' },
          ]}
        />
      )}
      <Outlet
        context={
          {
            course: c,
            lectures: lectures.data!.items,
            member,
            manage: c.relation === 'owner' || c.relation === 'admin',
          } satisfies CourseContext
        }
      />
    </>
  );
}

/** Members-only sections explain themselves instead of failing. */
export function MembersOnly({ children }: { children: React.ReactNode }) {
  const { member, course } = useCourse();
  if (member) return children;
  return (
    <p className="text-muted">
      Enroll in this course to see this section.{' '}
      <Link to={`/courses/${course.id}`}>Back to the course</Link>
    </p>
  );
}
