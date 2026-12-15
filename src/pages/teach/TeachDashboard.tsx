import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/actions';
import { CourseCard, CourseGrid, LoadMore, Panel, Stat } from '@/components/data';
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/feedback';
import { Field, Input, Textarea } from '@/components/forms';
import { Shelf } from '@/components/illustrations';
import { Dialog } from '@/components/overlays';
import { Badge, PageHeader } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { Course, Page, TeachingDashboard } from '@/lib/types';
import { QueueList, type QueueItem } from '@/pages/teach/Grading';

function NewCourseDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Course"
      footer={
        <Button
          busy={busy}
          onClick={async () => {
            if (!title.trim()) return setError('Give the course a title.');
            setBusy(true);
            try {
              const course = await api<Course>('/courses', {
                method: 'POST',
                body: { title: title.trim(), description: description.trim() },
              });
              await queryClient.invalidateQueries({ queryKey: ['my-courses'] });
              await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
              onClose();
              await navigate(`/teach/courses/${course.id}`);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not create the course.');
            } finally {
              setBusy(false);
            }
          }}
        >
          Create Draft
        </Button>
      }
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Title">
        {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Description" hint="You can change this later.">
        {(p) => (
          <Textarea
            {...p}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <p className="text-small text-muted">New courses start as drafts that only you can see.</p>
    </Dialog>
  );
}

export function TeachDashboard() {
  const zone = useTimeZone();
  const [creating, setCreating] = useState(false);
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<TeachingDashboard>('/me/dashboard'),
  });
  const queue = useQuery({
    queryKey: ['grading-queue', 'top'],
    queryFn: () => api<Page<QueueItem>>('/me/grading-queue?limit=5'),
  });
  const courses = usePaged<Course>(['my-courses', 'teaching'], '/me/courses');

  return (
    <>
      <PageHeader latin="Scriptorium" title="Teaching">
        <Button
          className="self-start"
          icon={<Plus aria-hidden className="size-4" />}
          onClick={() => setCreating(true)}
        >
          Create Course
        </Button>
      </PageHeader>
      <NewCourseDialog open={creating} onClose={() => setCreating(false)} />

      {dashboard.isError ? (
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      ) : (
        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <Stat label="Courses" value={dashboard.data?.courses ?? '…'} />
          <Stat label="Waiting to be graded" value={dashboard.data?.toGrade ?? '…'} />
        </div>
      )}

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <Panel title="Needs Grading" action={<Link to="/teach/grading">Grading queue</Link>}>
          {queue.isPending ? (
            <Skeleton className="h-24" />
          ) : queue.isError ? (
            <ErrorState error={queue.error} />
          ) : queue.data.items.length ? (
            <QueueList items={queue.data.items} />
          ) : (
            <p className="text-muted">All caught up.</p>
          )}
        </Panel>
        <Panel title="Upcoming Classes">
          {dashboard.data?.upcomingClasses.length ? (
            <ul className="flex flex-col gap-2">
              {dashboard.data.upcomingClasses.map((c) => (
                <li key={c.id}>
                  <Link to={`/courses/${c.course.id}/live`}>{c.title}</Link>{' '}
                  <span className="text-muted">
                    · {c.course.title} · {formatWhen(c.scheduledAt, zone)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">
              {dashboard.isPending ? 'Loading…' : 'No classes scheduled.'}
            </p>
          )}
        </Panel>
      </div>

      <h2 className="mb-4 text-h2">My Courses</h2>
      {courses.isPending ? (
        <Skeleton className="h-40" />
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : courses.items.length === 0 ? (
        <EmptyState
          title="No courses yet"
          image={<Shelf />}
          action={<Button onClick={() => setCreating(true)}>Create Course</Button>}
        >
          Start with a draft; publish it when it is ready.
        </EmptyState>
      ) : (
        <>
          <CourseGrid>
            {courses.items.map((course, i) => (
              <CourseCard
                key={course.id}
                course={course}
                index={i}
                footer={
                  <div className="flex items-center justify-between">
                    <Badge tone={course.status === 'published' ? 'success' : 'neutral'}>
                      {course.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                    <Link to={`/teach/courses/${course.id}`}>Edit</Link>
                  </div>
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
    </>
  );
}
