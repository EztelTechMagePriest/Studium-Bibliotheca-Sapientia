import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/actions';
import { FilePicker } from '@/components/data';
import { Alert, EmptyState, ErrorState, Skeleton, useToast } from '@/components/feedback';
import { Field, Input, RadioCards, Textarea } from '@/components/forms';
import { ConfirmDialog, Dialog } from '@/components/overlays';
import { api } from '@/lib/api';
import { formatDuration } from '@/lib/format';
import type { Lecture, LectureVideo } from '@/lib/types';
import { useEditorCourse } from '@/pages/teach/CourseEditor';

type Source = 'keep' | 'link' | 'upload';

function LectureForm({
  courseId,
  lecture,
  onDone,
}: {
  courseId: string;
  lecture?: Lecture;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState(lecture?.title ?? '');
  const [description, setDescription] = useState(lecture?.description ?? '');
  const [minutes, setMinutes] = useState(
    lecture?.durationSec ? String(Math.round(lecture.durationSec / 60)) : '',
  );
  const [source, setSource] = useState<Source>(lecture ? 'keep' : 'link');
  const [link, setLink] = useState('');
  const [videoPath, setVideoPath] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!title.trim()) return setError('Give the lecture a title.');
    if (source === 'link' && !/^https:\/\//.test(link.trim()))
      return setError('Paste a video link that starts with https://');
    if (source === 'upload' && !videoPath)
      return setError('Upload the video first, or choose a link.');
    const minutesNumber = minutes.trim() ? Number(minutes) : null;
    if (minutesNumber !== null && (!Number.isInteger(minutesNumber) || minutesNumber < 0))
      return setError('Length is a whole number of minutes.');
    setError(undefined);
    setBusy(true);
    const body = {
      title: title.trim(),
      description: description.trim(),
      ...(minutesNumber !== null
        ? { durationSec: minutesNumber * 60 }
        : lecture
          ? { durationSec: null }
          : {}),
      ...(source === 'link' && { videoUrl: link.trim(), ...(lecture && { videoPath: null }) }),
      ...(source === 'upload' && { videoPath, ...(lecture && { videoUrl: null }) }),
    };
    try {
      await api(lecture ? `/lectures/${lecture.id}` : `/courses/${courseId}/lectures`, {
        method: lecture ? 'PATCH' : 'POST',
        body,
      });
      await queryClient.invalidateQueries({ queryKey: ['lectures', courseId] });
      if (lecture) await queryClient.invalidateQueries({ queryKey: ['video', lecture.id] });
      toast(lecture ? 'Lecture saved' : 'Lecture added');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const options = [
    ...(lecture
      ? [
          {
            value: 'keep' as const,
            title: 'Keep the current video',
            description: 'Change only the details above',
          },
        ]
      : []),
    {
      value: 'link' as const,
      title: 'YouTube or other link (recommended)',
      description: 'YouTube links play on the lecture page',
    },
    {
      value: 'upload' as const,
      title: 'Upload a file, up to 50 MB',
      description: 'Uploads share 1 GB of storage, so links suit most lectures better',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Title">
        {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Description">
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <Field label="Length in minutes" hint="Optional.">
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className="max-w-32"
          />
        )}
      </Field>
      <RadioCards
        legend="Video"
        name="source"
        value={source}
        onChange={setSource}
        options={options}
      />
      {source === 'link' && (
        <Field label="Video link">
          {(p) => (
            <Input
              {...p}
              type="url"
              placeholder="https://www.youtube.com/watch?v=…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          )}
        </Field>
      )}
      {source === 'upload' &&
        (videoPath ? (
          <Alert tone="success">Video uploaded. Save to attach it.</Alert>
        ) : (
          <FilePicker
            kind="video"
            uploadUrl={`/courses/${courseId}/lectures/upload-url`}
            label="Choose Video"
            onUploaded={(path) => setVideoPath(path)}
          />
        ))}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button busy={busy} onClick={() => void save()}>
          {lecture ? 'Save Lecture' : 'Add Lecture'}
        </Button>
      </div>
    </div>
  );
}

function VideoLabel({ lectureId }: { lectureId: string }) {
  const video = useQuery({
    queryKey: ['video', lectureId],
    queryFn: () => api<LectureVideo>(`/lectures/${lectureId}/video`),
    retry: false,
  });
  if (video.isPending) return null;
  const label = video.data
    ? { file: 'Uploaded', youtube: 'YouTube', link: 'Link' }[video.data.type]
    : 'No video';
  return <span className="text-small text-muted">{label}</span>;
}

export function EditorLectures() {
  const course = useEditorCourse();
  const queryClient = useQueryClient();
  const toast = useToast();
  const lectures = useQuery({
    queryKey: ['lectures', course.id],
    queryFn: () => api<{ items: Lecture[] }>(`/courses/${course.id}/lectures`),
  });
  const [editing, setEditing] = useState<Lecture | 'new'>();
  const [deleting, setDeleting] = useState<Lecture>();

  if (lectures.isPending) return <Skeleton className="h-40" />;
  if (lectures.isError)
    return <ErrorState error={lectures.error} onRetry={() => void lectures.refetch()} />;
  const list = lectures.data.items;

  async function move(index: number, by: -1 | 1) {
    const ids = list.map((l) => l.id);
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    // shown at once, saved in one request
    queryClient.setQueryData(['lectures', course.id], {
      items: ids.map((id) => list.find((l) => l.id === id)!),
    });
    try {
      await api(`/courses/${course.id}/lectures/order`, {
        method: 'PUT',
        body: { lectureIds: ids },
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The new order did not save.', 'danger');
    }
    await queryClient.invalidateQueries({ queryKey: ['lectures', course.id] });
  }

  return (
    <div className="flex flex-col gap-4">
      {list.length === 0 ? (
        <EmptyState title="No lectures yet">Add the first lecture of the course.</EmptyState>
      ) : (
        <ol className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
          {list.map((lecture, i) => (
            <li key={lecture.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span className="w-6 text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 font-serif text-body">{lecture.title}</span>
              <VideoLabel lectureId={lecture.id} />
              {lecture.durationSec !== null && (
                <span className="text-small text-muted">{formatDuration(lecture.durationSec)}</span>
              )}
              <div className="flex">
                <IconButton
                  label={`Move ${lecture.title} up`}
                  icon={<ArrowUp aria-hidden className="size-4" />}
                  disabled={i === 0}
                  onClick={() => void move(i, -1)}
                />
                <IconButton
                  label={`Move ${lecture.title} down`}
                  icon={<ArrowDown aria-hidden className="size-4" />}
                  disabled={i === list.length - 1}
                  onClick={() => void move(i, 1)}
                />
                <IconButton
                  label={`Edit ${lecture.title}`}
                  icon={<Pencil aria-hidden className="size-4" />}
                  onClick={() => setEditing(lecture)}
                />
                <IconButton
                  label={`Delete ${lecture.title}`}
                  icon={<Trash2 aria-hidden className="size-4" />}
                  onClick={() => setDeleting(lecture)}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
      <Button
        className="self-start"
        icon={<Plus aria-hidden className="size-4" />}
        onClick={() => setEditing('new')}
      >
        Add Lecture
      </Button>
      <Dialog
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing === 'new' ? 'Add Lecture' : 'Edit Lecture'}
      >
        {editing !== undefined && (
          <LectureForm
            key={editing === 'new' ? 'new' : editing.id}
            courseId={course.id}
            lecture={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(undefined)}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={deleting !== undefined}
        onClose={() => setDeleting(undefined)}
        title={`Delete “${deleting?.title}”?`}
        confirmLabel="Delete Lecture"
        onConfirm={async () => {
          await api(`/lectures/${deleting!.id}`, { method: 'DELETE' });
          await queryClient.invalidateQueries({ queryKey: ['lectures', course.id] });
          toast('Lecture deleted');
        }}
      >
        <p>The lecture, its uploaded video and students' completion marks are removed.</p>
      </ConfirmDialog>
    </div>
  );
}
