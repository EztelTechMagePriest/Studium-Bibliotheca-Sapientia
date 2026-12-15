import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, ButtonLink, buttonClass, cx } from '@/components/actions';
import { Alert, ErrorState, PageLoading, Skeleton, useToast } from '@/components/feedback';
import { Petals } from '@/components/illustrations';
import { api } from '@/lib/api';
import { youTubeEmbed } from '@/lib/format';
import type { LectureVideo } from '@/lib/types';
import { useCourseData } from '@/pages/course/CourseLayout';
import { NotFound } from '@/pages/NotFound';

function Video({ lectureId }: { lectureId: string }) {
  const video = useQuery({
    queryKey: ['video', lectureId],
    queryFn: () => api<LectureVideo>(`/lectures/${lectureId}/video`),
    // stored videos come with a 4-hour signed URL; refetch well before it expires
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const frame = 'aspect-video w-full rounded-card bg-black';
  if (video.isPending) return <Skeleton className="aspect-video" />;
  if (video.isError)
    return (
      <Alert tone="warning" title="No video to show">
        {video.error.message}
      </Alert>
    );
  const { type, url } = video.data;
  if (type === 'file') return <video src={url} controls preload="metadata" className={frame} />;
  const embed = type === 'youtube' ? youTubeEmbed(url) : null;
  if (embed) {
    return (
      <iframe
        src={embed}
        title="Lecture video"
        className={frame}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-card bg-surface p-6 text-center">
      <p>This lecture's video is on another website.</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass('primary')}>
        Open the Video <ExternalLink aria-hidden className="size-4" />
      </a>
    </div>
  );
}

export function LecturePlayer() {
  const { courseId, lectureId } = useParams() as { courseId: string; lectureId: string };
  const { course, lectures } = useCourseData(courseId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  if (course.isPending || lectures.isPending) return <PageLoading />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  if (lectures.isError)
    return <ErrorState error={lectures.error} onRetry={() => void lectures.refetch()} />;
  const list = lectures.data.items;
  const index = list.findIndex((l) => l.id === lectureId);
  const lecture = list[index];
  if (!lecture) return <NotFound />;
  const next = list[index + 1];
  const student = course.data.relation === 'enrolled';

  async function toggleComplete() {
    setBusy(true);
    try {
      if (lecture!.completed) {
        await api(`/lectures/${lectureId}/completion`, { method: 'DELETE' });
      } else {
        const { courseCompleted } = await api<{ courseCompleted: boolean }>(
          `/lectures/${lectureId}/completion`,
          { method: 'PUT' },
        );
        // the petals play once per course, the first time it is completed
        const seen = `celebrated:${courseId}`;
        if (courseCompleted && !localStorage.getItem(seen)) {
          localStorage.setItem(seen, '1');
          setCelebrate(true);
          setTimeout(() => setCelebrate(false), 3000);
          toast('Course complete. Well done!');
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['lectures', courseId] });
      await queryClient.invalidateQueries({ queryKey: ['my-courses'] });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not save. Try again.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <title>{`${lecture.title} · ${course.data.title}`}</title>
      {celebrate && <Petals />}
      <Link to={`/courses/${courseId}`} className="mb-4 inline-flex items-center gap-1 text-ui">
        <ChevronLeft aria-hidden className="size-4" /> {course.data.title}
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          <Video key={lecture.id} lectureId={lecture.id} />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 tabIndex={-1} className="text-h1 outline-none">
              {lecture.title}
            </h1>
            <div className="flex flex-wrap gap-3">
              {student && (
                <Button
                  variant={lecture.completed ? 'secondary' : 'primary'}
                  busy={busy}
                  onClick={toggleComplete}
                >
                  {lecture.completed ? 'Completed. Mark as Not Done' : 'Mark as Complete'}
                </Button>
              )}
              {next && (
                <ButtonLink variant="secondary" to={`/courses/${courseId}/lectures/${next.id}`}>
                  Next Lecture
                </ButtonLink>
              )}
            </div>
          </div>
          {lecture.description && (
            <p className="prose-body whitespace-pre-line">{lecture.description}</p>
          )}
        </div>
        <nav aria-label="Lectures" className="self-start rounded-card bg-surface p-4 shadow-card">
          <h2 className="mb-2 text-h3">Lectures</h2>
          <ol className="flex flex-col">
            {list.map((l, i) => (
              <li key={l.id}>
                <Link
                  to={`/courses/${courseId}/lectures/${l.id}`}
                  aria-current={l.id === lectureId ? 'page' : undefined}
                  className={cx(
                    'flex gap-2 rounded-control px-2 py-2 no-underline hover:bg-raised',
                    l.id === lectureId ? 'bg-raised font-semibold text-text' : 'text-text',
                  )}
                >
                  <span className="w-5 text-muted">{i + 1}</span>
                  <span className="flex-1">{l.title}</span>
                  {l.completed && <span className="text-small text-success">Done</span>}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </>
  );
}
