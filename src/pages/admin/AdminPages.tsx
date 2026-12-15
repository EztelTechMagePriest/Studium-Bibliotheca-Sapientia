import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth, type Role } from '@/app/auth';
import { Button, IconButton } from '@/components/actions';
import { LoadMore, Panel, Stat, TabLinks } from '@/components/data';
import { Alert, EmptyState, ErrorState, Skeleton, useToast } from '@/components/feedback';
import { Field, Input, Select } from '@/components/forms';
import { ConfirmDialog, Dialog } from '@/components/overlays';
import { Badge, PageHeader } from '@/components/themed';
import { api } from '@/lib/api';
import { formatDate, formatWhen, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { AdminUser, ChatMessage, Course, Ref } from '@/lib/types';

function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <PageHeader latin="Curia" title={title} />
      <TabLinks
        label="Admin sections"
        links={[
          { to: '/admin', label: 'Overview', end: true },
          { to: '/admin/users', label: 'Users' },
          { to: '/admin/content', label: 'Content' },
        ]}
      />
      {children}
    </>
  );
}

/** A search box that updates `onSearch` 300 ms after the last key. */
function SearchBox({ label, onSearch }: { label: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const id = setTimeout(() => onSearch(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text, onSearch]);
  return (
    <div className="relative mb-6 max-w-xl">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        className="pl-9"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

interface Stats {
  users: { student: number; instructor: number; admin: number; none: number };
  courses: { published: number; draft: number };
  enrollments: number;
  submissions: number;
  recentUsers: AdminUser[];
  recentCourses: Course[];
}

export function AdminOverview() {
  const zone = useTimeZone();
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api<Stats>('/admin/stats'),
  });
  return (
    <AdminShell title="Admin">
      {stats.isPending ? (
        <Skeleton className="h-40" />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="flex flex-col gap-8">
          {(() => {
            const s = stats.data;
            const users = s.users.student + s.users.instructor + s.users.admin + s.users.none;
            return (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Stat label="Users" value={users} />
                  <Stat label="Courses" value={s.courses.published + s.courses.draft} />
                  <Stat label="Enrollments" value={s.enrollments} />
                  <Stat label="Submissions" value={s.submissions} />
                </div>
                <p className="text-muted">
                  Users by role: Student {s.users.student} · Instructor {s.users.instructor} · Admin{' '}
                  {s.users.admin}
                  {s.users.none > 0 && ` · Not chosen ${s.users.none}`}. Courses:{' '}
                  {s.courses.published} published, {s.courses.draft} drafts.
                </p>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Newest Users">
                    <ul className="flex flex-col gap-1">
                      {s.recentUsers.map((u) => (
                        <li key={u.id} className="flex justify-between gap-3">
                          <span>{u.name}</span>
                          <span className="text-small text-muted">
                            {formatDate(u.createdAt, zone)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                  <Panel title="Newest Courses">
                    <ul className="flex flex-col gap-1">
                      {s.recentCourses.map((c) => (
                        <li key={c.id} className="flex justify-between gap-3">
                          <Link to={`/teach/courses/${c.id}`}>{c.title}</Link>
                          <Badge tone={c.status === 'published' ? 'success' : 'neutral'}>
                            {c.status === 'published' ? 'Published' : 'Draft'}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </AdminShell>
  );
}

interface UserImpact {
  courses: number;
  lectures: number;
  studentsAffected: number;
  submissionsInCourses: number;
  ownSubmissions: number;
  enrollments: number;
  chatMessages: number;
}

function UserRow({ user }: { user: AdminUser }) {
  const { profile } = useAuth();
  const zone = useTimeZone();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(user.name);
  const [deleting, setDeleting] = useState(false);
  const impact = useQuery({
    queryKey: ['admin', 'impact', user.id],
    queryFn: () => api<UserImpact>(`/admin/users/${user.id}/impact`),
    enabled: deleting,
  });
  const self = user.id === profile?.id;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const patch = async (body: { role?: Role; name?: string }) => {
    try {
      await api(`/admin/users/${user.id}`, { method: 'PATCH', body });
      await refresh();
      toast(
        body.role
          ? `${user.name} is now ${body.role === 'student' ? 'a student' : 'an instructor'}`
          : 'Name saved',
      );
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save.', 'danger');
      return false;
    }
  };

  return (
    <tr className="border-b border-line max-md:flex max-md:flex-col max-md:gap-1 max-md:py-3">
      <td className="py-2 pr-4">
        <span className="font-medium">{user.name}</span>
        {self && <span className="text-small text-muted"> (you)</span>}
      </td>
      <td className="py-2 pr-4 break-all">{user.email}</td>
      <td className="py-2 pr-4">
        {user.role === 'admin' || self ? (
          <Badge>{user.role === 'admin' ? 'Admin' : user.role}</Badge>
        ) : (
          <Select
            aria-label={`Role of ${user.name}`}
            value={user.role ?? ''}
            className="max-w-40"
            onChange={(e) => void patch({ role: e.target.value as Role })}
          >
            {user.role === null && <option value="">Not chosen</option>}
            <option value="student">Student</option>
            <option value="instructor">Instructor</option>
          </Select>
        )}
      </td>
      <td className="py-2 pr-4 text-small text-muted">{formatDate(user.createdAt, zone)}</td>
      <td className="py-2">
        <div className="flex">
          <IconButton
            label={`Rename ${user.name}`}
            icon={<Pencil aria-hidden className="size-4" />}
            onClick={() => setRenaming(true)}
          />
          {!self && (
            <IconButton
              label={`Delete ${user.name}`}
              icon={<Trash2 aria-hidden className="size-4" />}
              onClick={() => setDeleting(true)}
            />
          )}
        </div>
        {/* mounted only while open: a closed dialog per row would fill the page with hidden text */}
        {renaming && (
          <Dialog
            open={renaming}
            onClose={() => setRenaming(false)}
            title={`Rename ${user.name}`}
            footer={
              <Button
                onClick={async () => (await patch({ name: name.trim() })) && setRenaming(false)}
              >
                Save Name
              </Button>
            }
          >
            <Field label="Name">
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
          </Dialog>
        )}
        {deleting && (
          <ConfirmDialog
            open={deleting}
            onClose={() => setDeleting(false)}
            title="Delete this account?"
            confirmLabel="Delete Account"
            typeToConfirm={user.email ?? user.id}
            onConfirm={async () => {
              try {
                await api(`/admin/users/${user.id}`, {
                  method: 'DELETE',
                  body: { confirmEmail: user.email },
                });
                await refresh();
                toast(`${user.name}'s account was deleted`);
              } catch (err) {
                toast(
                  err instanceof Error ? err.message : 'Could not delete the account.',
                  'danger',
                );
              }
            }}
          >
            {impact.data ? (
              <p>
                This permanently removes {user.name}'s account
                {impact.data.courses > 0 &&
                  `, their ${impact.data.courses} courses with ${impact.data.lectures} lectures and ${impact.data.submissionsInCourses} submissions from ${impact.data.studentsAffected} students`}
                {impact.data.ownSubmissions > 0 &&
                  `, and their own ${impact.data.ownSubmissions} submissions`}
                . It cannot be undone.
              </p>
            ) : impact.isError ? (
              <Alert tone="danger">{impact.error.message}</Alert>
            ) : (
              <p className="text-muted">Counting what will be removed…</p>
            )}
          </ConfirmDialog>
        )}
      </td>
    </tr>
  );
}

export function AdminUsers() {
  const [q, setQ] = useState('');
  const users = usePaged<AdminUser>(
    ['admin', 'users', q],
    `/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  );
  return (
    <AdminShell title="Users">
      <SearchBox label="Search by name or email" onSearch={setQ} />
      {users.isPending ? (
        <Skeleton className="h-40" />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : users.items.length === 0 ? (
        <EmptyState title="No users match">Try part of the name or the email address.</EmptyState>
      ) : (
        // a table on wide screens; each row stacks as a card on narrow ones
        <table className="w-full text-left">
          <thead className="max-md:sr-only">
            <tr className="border-b border-line text-small text-muted">
              <th className="py-2 pr-4 font-medium">Name</th>
              <th className="py-2 pr-4 font-medium">Email</th>
              <th className="py-2 pr-4 font-medium">Role</th>
              <th className="py-2 pr-4 font-medium">Joined</th>
              <th className="py-2 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {users.items.map((u) => (
              <UserRow key={u.id} user={u} />
            ))}
          </tbody>
        </table>
      )}
      <LoadMore
        hasMore={users.hasNextPage}
        loading={users.isFetchingNextPage}
        onLoad={() => void users.fetchNextPage()}
      />
    </AdminShell>
  );
}

type ChatItem = Pick<ChatMessage, 'id' | 'body' | 'createdAt' | 'sender'> & { course: Ref };

export function AdminContent() {
  const zone = useTimeZone();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [type, setType] = useState<'courses' | 'chat'>('courses');
  const [q, setQ] = useState('');
  const [deleting, setDeleting] = useState<ChatItem>();
  const path = `/admin/content?type=${type}${q ? `&q=${encodeURIComponent(q)}` : ''}`;
  const courses = usePaged<Course>(['admin', 'content', 'courses', q], path, type === 'courses');
  const chat = usePaged<ChatItem>(['admin', 'content', 'chat', q], path, type === 'chat');
  const list = type === 'courses' ? courses : chat;

  return (
    <AdminShell title="Content">
      <div role="group" aria-label="Content type" className="mb-4 flex gap-2">
        <Button
          variant={type === 'courses' ? 'primary' : 'secondary'}
          aria-pressed={type === 'courses'}
          onClick={() => setType('courses')}
        >
          Courses
        </Button>
        <Button
          variant={type === 'chat' ? 'primary' : 'secondary'}
          aria-pressed={type === 'chat'}
          onClick={() => setType('chat')}
        >
          Chat Messages
        </Button>
      </div>
      <SearchBox
        key={type}
        label={type === 'courses' ? 'Search courses' : 'Search messages'}
        onSearch={setQ}
      />
      {list.isPending ? (
        <Skeleton className="h-40" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.items.length === 0 ? (
        <EmptyState title="Nothing found" />
      ) : type === 'courses' ? (
        <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
          {courses.items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span className="min-w-0 flex-1 font-serif text-body">{c.title}</span>
              <span className="text-small text-muted">{c.instructor.name}</span>
              <Badge tone={c.status === 'published' ? 'success' : 'neutral'}>
                {c.status === 'published' ? 'Published' : 'Draft'}
              </Badge>
              <Link to={`/teach/courses/${c.id}`}>Edit</Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
          {chat.items.map((m) => (
            <li key={m.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-small text-muted">
                  {m.sender.name} in{' '}
                  <Link to={`/courses/${m.course.id}/chat`}>{m.course.title}</Link> ·{' '}
                  {formatWhen(m.createdAt, zone, false)}
                </p>
                <p className="font-serif break-words whitespace-pre-wrap">{m.body}</p>
              </div>
              <IconButton
                label="Delete message"
                icon={<Trash2 aria-hidden className="size-4" />}
                onClick={() => setDeleting(m)}
              />
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasMore={list.hasNextPage}
        loading={list.isFetchingNextPage}
        onLoad={() => void list.fetchNextPage()}
      />
      <ConfirmDialog
        open={deleting !== undefined}
        onClose={() => setDeleting(undefined)}
        title="Delete this message?"
        confirmLabel="Delete Message"
        onConfirm={async () => {
          await api(`/chat/${deleting!.id}`, { method: 'DELETE' });
          await queryClient.invalidateQueries({ queryKey: ['admin', 'content', 'chat'] });
          toast('Message deleted');
        }}
      >
        <p className="font-serif">“{deleting?.body}”</p>
      </ConfirmDialog>
    </AdminShell>
  );
}
