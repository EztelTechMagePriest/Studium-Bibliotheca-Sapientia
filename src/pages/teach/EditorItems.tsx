// Course editor tabs for assignments and live classes.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, IconButton } from '@/components/actions';
import { FilePicker } from '@/components/data';
import { Alert, EmptyState, ErrorState, Skeleton, useToast } from '@/components/feedback';
import { Field, Input, Select, Textarea } from '@/components/forms';
import { ConfirmDialog, Dialog } from '@/components/overlays';
import { Badge } from '@/components/themed';
import { api } from '@/lib/api';
import { formatWhen, fromLocalInput, toLocalInput, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { Assignment, LiveClass, Page } from '@/lib/types';
import { useEditorCourse } from '@/pages/teach/CourseEditor';

function FormButtons({
  busy,
  label,
  onCancel,
  onSave,
}: {
  busy: boolean;
  label: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex justify-end gap-3">
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button busy={busy} onClick={onSave}>
        {label}
      </Button>
    </div>
  );
}

/** Runs a save, refreshes the list, reports the outcome in the form. */
function useSave(listKey: unknown[], done: () => void, message: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (request: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await request();
      await queryClient.invalidateQueries({ queryKey: listKey });
      toast(message);
      done();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

// Assignments ------------------------------------------------------------------

function AssignmentForm({
  courseId,
  assignment,
  onDone,
}: {
  courseId: string;
  assignment?: Assignment;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(assignment?.title ?? '');
  const [description, setDescription] = useState(assignment?.description ?? '');
  const [due, setDue] = useState(assignment ? toLocalInput(assignment.dueAt) : '');
  const [attachmentPath, setAttachmentPath] = useState<string | null>();
  const save = useSave(
    ['assignments', courseId],
    onDone,
    assignment ? 'Assignment saved' : 'Assignment added',
  );

  const submit = () => {
    if (!title.trim()) return save.setError('Give the assignment a title.');
    if (!due) return save.setError('Choose a due date and time.');
    const body = {
      title: title.trim(),
      description: description.trim(),
      dueAt: fromLocalInput(due),
      ...(attachmentPath !== undefined && { attachmentPath }),
    };
    void save.run(() =>
      api(assignment ? `/assignments/${assignment.id}` : `/courses/${courseId}/assignments`, {
        method: assignment ? 'PATCH' : 'POST',
        body,
      }),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {save.error && <Alert tone="danger">{save.error}</Alert>}
      <Field label="Title">
        {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Instructions">
        {(p) => (
          <Textarea
            {...p}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <Field label="Due" hint="In your local time.">
        {(p) => (
          <Input
            {...p}
            type="datetime-local"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-col gap-2">
        <p className="font-medium">Attachment</p>
        {attachmentPath ? (
          <Alert tone="success">File uploaded. Save to attach it.</Alert>
        ) : assignment?.hasAttachment && attachmentPath !== null ? (
          <div className="flex items-center gap-3">
            <span className="text-muted">This assignment has an attachment.</span>
            <Button variant="quiet" onClick={() => setAttachmentPath(null)}>
              Remove It
            </Button>
          </div>
        ) : null}
        {!attachmentPath && (
          <FilePicker
            kind="document"
            uploadUrl={`/courses/${courseId}/assignments/upload-url`}
            label={assignment?.hasAttachment ? 'Replace Attachment' : 'Add Attachment'}
            onUploaded={(path) => setAttachmentPath(path)}
          />
        )}
      </div>
      <FormButtons
        busy={save.busy}
        label={assignment ? 'Save Assignment' : 'Add Assignment'}
        onCancel={onDone}
        onSave={submit}
      />
    </div>
  );
}

export function EditorAssignments() {
  const course = useEditorCourse();
  const zone = useTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const list = usePaged<Assignment>(
    ['assignments', course.id],
    `/courses/${course.id}/assignments`,
  );
  const [editing, setEditing] = useState<Assignment | 'new'>();
  const [deleting, setDeleting] = useState<Assignment>();

  if (list.isPending) return <Skeleton className="h-40" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;

  return (
    <div className="flex flex-col gap-4">
      {list.items.length === 0 ? (
        <EmptyState title="No assignments yet">
          Add work for your students, with a due date and an optional attachment.
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
          {list.items.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span className="min-w-0 flex-1 font-serif text-body">{a.title}</span>
              <span className="text-small text-muted">Due {formatWhen(a.dueAt, zone)}</span>
              <Link to={`/teach/assignments/${a.id}`} className="text-small">
                Submissions
              </Link>
              <IconButton
                label={`Edit ${a.title}`}
                icon={<Pencil aria-hidden className="size-4" />}
                onClick={() => setEditing(a)}
              />
              <IconButton
                label={`Delete ${a.title}`}
                icon={<Trash2 aria-hidden className="size-4" />}
                onClick={() => setDeleting(a)}
              />
            </li>
          ))}
        </ul>
      )}
      <Button
        className="self-start"
        icon={<Plus aria-hidden className="size-4" />}
        onClick={() => setEditing('new')}
      >
        Add Assignment
      </Button>
      <Dialog
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing === 'new' ? 'Add Assignment' : 'Edit Assignment'}
      >
        {editing !== undefined && (
          <AssignmentForm
            key={editing === 'new' ? 'new' : editing.id}
            courseId={course.id}
            assignment={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(undefined)}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={deleting !== undefined}
        onClose={() => setDeleting(undefined)}
        title={`Delete “${deleting?.title}”?`}
        confirmLabel="Delete Assignment"
        onConfirm={async () => {
          await api(`/assignments/${deleting!.id}`, { method: 'DELETE' });
          await queryClient.invalidateQueries({ queryKey: ['assignments', course.id] });
          toast('Assignment deleted');
        }}
      >
        <p>
          Its attachment and every student's submission and grade are removed. This cannot be
          undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}

// Live classes -----------------------------------------------------------------

function LiveClassForm({
  courseId,
  liveClass,
  onDone,
}: {
  courseId: string;
  liveClass?: LiveClass;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(liveClass?.title ?? '');
  const [description, setDescription] = useState(liveClass?.description ?? '');
  const [when, setWhen] = useState(liveClass ? toLocalInput(liveClass.scheduledAt) : '');
  const [duration, setDuration] = useState(String(liveClass?.durationMin ?? 60));
  const [link, setLink] = useState('');
  const [platform, setPlatform] = useState<LiveClass['platform']>(liveClass?.platform ?? 'meet');
  const [status, setStatus] = useState<LiveClass['status']>(liveClass?.status ?? 'scheduled');
  const save = useSave(
    ['liveclasses', courseId],
    onDone,
    liveClass ? 'Live class saved' : 'Live class scheduled',
  );

  const submit = () => {
    const minutes = Number(duration);
    if (!title.trim()) return save.setError('Give the class a title.');
    if (!when) return save.setError('Choose the date and time.');
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)
      return save.setError('Length is 1 to 600 minutes.');
    // the link is never shown back (only join returns it), so editing keeps it unless a new one is typed
    if (!liveClass && !/^https:\/\//.test(link.trim()))
      return save.setError('Paste the meeting link, starting with https://');
    if (link.trim() && !/^https:\/\//.test(link.trim()))
      return save.setError('The meeting link must start with https://');
    const body = {
      title: title.trim(),
      description: description.trim(),
      scheduledAt: fromLocalInput(when),
      durationMin: minutes,
      platform,
      ...(link.trim() && { meetingLink: link.trim() }),
      ...(liveClass && { status }),
    };
    void save.run(() =>
      api(liveClass ? `/liveclasses/${liveClass.id}` : `/courses/${courseId}/liveclasses`, {
        method: liveClass ? 'PATCH' : 'POST',
        body,
      }),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {save.error && <Alert tone="danger">{save.error}</Alert>}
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" hint="In your local time.">
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          )}
        </Field>
        <Field label="Length in minutes">
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field
        label="Meeting link"
        hint={
          liveClass
            ? 'Leave empty to keep the current link.'
            : 'Students get it only when they join, from 15 minutes before the start.'
        }
      >
        {(p) => (
          <Input
            {...p}
            type="url"
            placeholder="https://"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Platform">
          {(p) => (
            <Select
              {...p}
              value={platform}
              onChange={(e) => setPlatform(e.target.value as LiveClass['platform'])}
            >
              <option value="meet">Google Meet</option>
              <option value="zoom">Zoom</option>
              <option value="teams">Teams</option>
              <option value="other">Other</option>
            </Select>
          )}
        </Field>
        {liveClass && (
          <Field label="Status">
            {(p) => (
              <Select
                {...p}
                value={status}
                onChange={(e) => setStatus(e.target.value as LiveClass['status'])}
              >
                <option value="scheduled">Scheduled</option>
                <option value="live">Live now</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            )}
          </Field>
        )}
      </div>
      <FormButtons
        busy={save.busy}
        label={liveClass ? 'Save Class' : 'Schedule Class'}
        onCancel={onDone}
        onSave={submit}
      />
    </div>
  );
}

function Attendees({ liveClassId }: { liveClassId: string }) {
  const zone = useTimeZone();
  const list = useQuery({
    queryKey: ['attendees', liveClassId],
    queryFn: () =>
      api<Page<{ userId: string; name: string; joinedAt: string }>>(
        `/liveclasses/${liveClassId}/attendees?limit=100`,
      ),
  });
  if (list.isPending) return <Skeleton className="h-20" />;
  if (list.isError) return <ErrorState error={list.error} />;
  if (list.data.items.length === 0) return <p className="text-muted">Nobody has joined yet.</p>;
  return (
    <ul className="flex flex-col gap-1">
      {list.data.items.map((a) => (
        <li key={a.userId} className="flex justify-between gap-4">
          <span>{a.name}</span>
          <span className="text-small text-muted">{formatWhen(a.joinedAt, zone, false)}</span>
        </li>
      ))}
    </ul>
  );
}

export function EditorLiveClasses() {
  const course = useEditorCourse();
  const zone = useTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const list = usePaged<LiveClass>(['liveclasses', course.id], `/courses/${course.id}/liveclasses`);
  const [editing, setEditing] = useState<LiveClass | 'new'>();
  const [deleting, setDeleting] = useState<LiveClass>();
  const [attendees, setAttendees] = useState<LiveClass>();

  if (list.isPending) return <Skeleton className="h-40" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;

  return (
    <div className="flex flex-col gap-4">
      {list.items.length === 0 ? (
        <EmptyState title="No live classes yet">
          Schedule a class; students can join from 15 minutes before it starts.
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
          {list.items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span className="min-w-0 flex-1 font-serif text-body">{c.title}</span>
              <span className="text-small text-muted">
                {formatWhen(c.scheduledAt, zone)} · {c.durationMin} min
              </span>
              {c.status !== 'scheduled' && (
                <Badge>
                  {
                    {
                      live: 'Live now',
                      completed: 'Completed',
                      cancelled: 'Cancelled',
                      scheduled: '',
                    }[c.status]
                  }
                </Badge>
              )}
              <IconButton
                label={`Who joined ${c.title}`}
                icon={<Users aria-hidden className="size-4" />}
                onClick={() => setAttendees(c)}
              />
              <IconButton
                label={`Edit ${c.title}`}
                icon={<Pencil aria-hidden className="size-4" />}
                onClick={() => setEditing(c)}
              />
              <IconButton
                label={`Delete ${c.title}`}
                icon={<Trash2 aria-hidden className="size-4" />}
                onClick={() => setDeleting(c)}
              />
            </li>
          ))}
        </ul>
      )}
      <Button
        className="self-start"
        icon={<Plus aria-hidden className="size-4" />}
        onClick={() => setEditing('new')}
      >
        Schedule Live Class
      </Button>
      <Dialog
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing === 'new' ? 'Schedule Live Class' : 'Edit Live Class'}
      >
        {editing !== undefined && (
          <LiveClassForm
            key={editing === 'new' ? 'new' : editing.id}
            courseId={course.id}
            liveClass={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(undefined)}
          />
        )}
      </Dialog>
      <Dialog
        open={attendees !== undefined}
        onClose={() => setAttendees(undefined)}
        title={`Who joined: ${attendees?.title ?? ''}`}
      >
        {attendees && <Attendees liveClassId={attendees.id} />}
      </Dialog>
      <ConfirmDialog
        open={deleting !== undefined}
        onClose={() => setDeleting(undefined)}
        title={`Delete “${deleting?.title}”?`}
        confirmLabel="Delete Class"
        onConfirm={async () => {
          await api(`/liveclasses/${deleting!.id}`, { method: 'DELETE' });
          await queryClient.invalidateQueries({ queryKey: ['liveclasses', course.id] });
          toast('Live class deleted');
        }}
      >
        <p>
          The class and its attendance list are removed. To keep it on record, mark it cancelled
          instead.
        </p>
      </ConfirmDialog>
    </div>
  );
}
