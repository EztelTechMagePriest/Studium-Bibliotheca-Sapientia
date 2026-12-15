import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { Button, ButtonLink } from '@/components/actions';
import { FilePicker, TabLinks } from '@/components/data';
import { Alert, ErrorState, PageLoading, useToast } from '@/components/feedback';
import { Field, fieldErrors, focusFirstError, Input, Textarea } from '@/components/forms';
import { ConfirmDialog } from '@/components/overlays';
import { Badge, PageHeader } from '@/components/themed';
import { api, ApiError } from '@/lib/api';
import type { CourseDetail } from '@/lib/types';
import { z } from '@/lib/zod';
import { NotFound } from '@/pages/NotFound';

export const useEditorCourse = () => useOutletContext<CourseDetail>();

/** Refreshes everything that shows this course. */
export function useRefreshCourse(id: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [['course', id], ['lectures', id], ['my-courses'], ['catalog'], ['courses']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

function PublishButton({ course }: { course: CourseDetail }) {
  const toast = useToast();
  const refresh = useRefreshCourse(course.id);
  const [confirm, setConfirm] = useState(false);
  const setStatus = async (status: 'draft' | 'published') => {
    await api(`/courses/${course.id}`, { method: 'PATCH', body: { status } });
    await refresh();
    toast(status === 'published' ? 'Course published' : 'Course returned to draft');
  };
  if (course.status === 'draft') {
    return (
      <Button
        onClick={() => void setStatus('published').catch((e: Error) => toast(e.message, 'danger'))}
      >
        Publish
      </Button>
    );
  }
  return (
    <>
      <Button variant="secondary" onClick={() => setConfirm(true)}>
        Unpublish
      </Button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Return this course to draft?"
        confirmLabel="Unpublish"
        danger={false}
        onConfirm={() => setStatus('draft')}
      >
        <p>
          It leaves the catalog, and enrolled students lose access until you publish it again. Their
          enrollments, submissions and grades are kept.
        </p>
      </ConfirmDialog>
    </>
  );
}

export function CourseEditor() {
  const id = useParams().courseId!;
  const course = useQuery({
    queryKey: ['course', id],
    queryFn: () => api<CourseDetail>(`/courses/${id}`),
  });
  if (course.isPending) return <PageLoading />;
  if (course.error instanceof ApiError && course.error.status === 404) return <NotFound />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  const c = course.data;
  if (c.relation !== 'owner' && c.relation !== 'admin')
    return <Navigate to={`/courses/${id}`} replace />;
  const base = `/teach/courses/${id}`;
  return (
    <>
      <PageHeader latin="Scriptorium" title={c.title}>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={c.status === 'published' ? 'success' : 'neutral'}>
            {c.status === 'published' ? 'Published' : 'Draft'}
          </Badge>
          <ButtonLink variant="secondary" to={`/courses/${id}`}>
            Preview
          </ButtonLink>
          <PublishButton course={c} />
        </div>
      </PageHeader>
      <TabLinks
        label="Course editor sections"
        links={[
          { to: base, label: 'Details', end: true },
          { to: `${base}/lectures`, label: 'Lectures' },
          { to: `${base}/assignments`, label: 'Assignments' },
          { to: `${base}/live`, label: 'Live Classes' },
        ]}
      />
      <Outlet context={c} />
    </>
  );
}

const detailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give the course a title')
    .max(200, 'Use 200 characters or fewer'),
  description: z.string().trim().max(10_000, 'Use 10,000 characters or fewer'),
});

export function EditorDetails() {
  const course = useEditorCourse();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshCourse(course.id);
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({ title: course.title, description: course.description });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const impact = useQuery({
    queryKey: ['impact', course.id],
    queryFn: () =>
      api<{
        lectures: number;
        assignments: number;
        submissions: number;
        liveClasses: number;
        enrollments: number;
      }>(`/courses/${course.id}/impact`),
    enabled: deleting,
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    const parsed = detailsSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      focusFirstError(form.current);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api(`/courses/${course.id}`, { method: 'PATCH', body: parsed.data });
      await refresh();
      toast('Details saved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save. Try again.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  const setCover = async (coverPath: string | null) => {
    await api(`/courses/${course.id}`, { method: 'PATCH', body: { coverPath } });
    await refresh();
    toast(coverPath ? 'Cover updated' : 'Cover removed');
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <form ref={form} noValidate onSubmit={save} className="flex flex-col gap-4">
        <Field label="Title" error={errors.title}>
          {(p) => (
            <Input
              {...p}
              value={values.title}
              onChange={(e) => setValues({ ...values, title: e.target.value })}
            />
          )}
        </Field>
        <Field
          label="Description"
          hint="Shown on the course page and in search."
          error={errors.description}
        >
          {(p) => (
            <Textarea
              {...p}
              rows={8}
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          )}
        </Field>
        <Button type="submit" busy={busy} className="self-start">
          Save Details
        </Button>
      </form>
      <aside className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="text-h3">Cover image</h2>
          {course.coverUrl ? (
            <img
              src={course.coverUrl}
              alt=""
              className="aspect-[4/3] w-full rounded-card object-cover"
            />
          ) : (
            <p className="text-muted">No cover: the course shows a book spine in its own color.</p>
          )}
          <FilePicker
            kind="cover"
            uploadUrl={`/courses/${course.id}/cover/upload-url`}
            label="Upload Cover"
            onUploaded={(path) => setCover(path)}
          />
          {course.coverUrl && (
            <Button variant="quiet" className="self-start" onClick={() => void setCover(null)}>
              Remove Cover
            </Button>
          )}
        </section>
        <section className="flex flex-col gap-3 border-t border-line pt-6">
          <h2 className="text-h3">Delete course</h2>
          <p className="text-muted">
            Removes the course with all its lectures, assignments, submissions, grades and chat.
          </p>
          <Button variant="danger" className="self-start" onClick={() => setDeleting(true)}>
            Delete Course
          </Button>
        </section>
      </aside>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this course?"
        confirmLabel="Delete Course"
        onConfirm={async () => {
          await api(`/courses/${course.id}`, { method: 'DELETE' });
          await refresh();
          toast('Course deleted');
          await navigate('/teach', { replace: true });
        }}
      >
        {impact.data ? (
          <p>
            This permanently removes {impact.data.lectures} lectures, {impact.data.assignments}{' '}
            assignments, {impact.data.submissions} submissions and {impact.data.liveClasses} live
            classes, and unenrolls {impact.data.enrollments} students. It cannot be undone.
          </p>
        ) : impact.isError ? (
          <Alert tone="danger">{impact.error.message}</Alert>
        ) : (
          <p className="text-muted">Counting what will be removed…</p>
        )}
      </ConfirmDialog>
    </div>
  );
}
