import { REALTIME_SUBSCRIBE_STATES } from '@supabase/realtime-js';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { Send, Trash2 } from 'lucide-react';
import { m } from 'motion/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useAuth } from '@/app/auth';
import { Button, cx, IconButton } from '@/components/actions';
import { EmptyState, ErrorState, Skeleton, useToast } from '@/components/feedback';
import { Textarea } from '@/components/forms';
import { ConfirmDialog } from '@/components/overlays';
import { Avatar } from '@/components/themed';
import { api } from '@/lib/api';
import { realtime } from '@/lib/realtime';
import { formatTime, useTimeZone } from '@/lib/format';
import { usePaged } from '@/lib/queries';
import type { ChatMessage, Page } from '@/lib/types';
import { useCourse } from '@/pages/course/CourseLayout';

type Pending = { id: string; body: string; failed: boolean };
type Row = { id: string; course_id: string; sender_id: string; body: string; created_at: string };

export function CourseChat() {
  const { course } = useCourse();
  const { profile } = useAuth();
  const zone = useTimeZone();
  const toast = useToast();
  const queryClient = useQueryClient();
  const key = ['chat', course.id];
  const history = usePaged<ChatMessage>(key, `/courses/${course.id}/chat`);
  const [pending, setPending] = useState<Pending[]>([]);
  const [text, setText] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [toDelete, setToDelete] = useState<ChatMessage>();
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  /** Adds a message to the newest page unless it is already there (the sender also hears their own insert). */
  const addToCache = (message: ChatMessage) =>
    queryClient.setQueryData<InfiniteData<Page<ChatMessage>>>(key, (data) => {
      if (!data || data.pages.some((p) => p.items.some((i) => i.id === message.id))) return data;
      const [first, ...rest] = data.pages;
      return { ...data, pages: [{ ...first!, items: [message, ...first!.items] }, ...rest] };
    });

  // live updates: inserts the server says this user may see (RLS), deletes by id
  useEffect(() => {
    let hadError = false;
    let cancelled = false;
    let channel: Awaited<ReturnType<typeof realtime>>['channels'][number] | undefined;
    void realtime().then((client) => {
      if (cancelled) return;
      channel = client
        // a fresh name per subscription: rejoining the same name right after leaving it (a quick
        // remount) can arrive after the leave and lose the subscription
        .channel(`chat:${course.id}:${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'chat_messages',
            filter: `course_id=eq.${course.id}`,
          },
          (payload) => {
            const row = payload.new as Row;
            const data = queryClient.getQueryData<InfiniteData<Page<ChatMessage>>>(key);
            const known = data?.pages.flatMap((p) => p.items);
            if (known?.some((i) => i.id === row.id)) return;
            const sender = known?.find((i) => i.sender.id === row.sender_id)?.sender;
            const announce = (name: string) =>
              row.sender_id !== profile?.id && setAnnouncement(`${name}: ${row.body}`);
            if (sender) {
              addToCache({
                id: row.id,
                courseId: row.course_id,
                body: row.body,
                createdAt: row.created_at,
                sender,
              });
              announce(sender.name);
              return;
            }
            // a sender we have no name for yet: reload the newest page, then announce with the name
            void queryClient.invalidateQueries({ queryKey: key }).then(() => {
              const loaded = queryClient.getQueryData<InfiniteData<Page<ChatMessage>>>(key);
              const name = loaded?.pages[0]?.items.find((i) => i.id === row.id)?.sender.name;
              announce(name ?? 'New message');
            });
          },
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'chat_messages' },
          (payload) => {
            const id = (payload.old as { id?: string }).id;
            queryClient.setQueryData<InfiniteData<Page<ChatMessage>>>(
              key,
              (data) =>
                data && {
                  ...data,
                  pages: data.pages.map((p) => ({
                    ...p,
                    items: p.items.filter((i) => i.id !== id),
                  })),
                },
            );
          },
        )
        .subscribe((status) => {
          if (
            status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
            status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT ||
            status === REALTIME_SUBSCRIBE_STATES.CLOSED
          )
            hadError = true;
          // back after a drop: fetch what was missed
          if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED && hadError) {
            hadError = false;
            void queryClient.invalidateQueries({ queryKey: key });
          }
        });
    });
    return () => {
      cancelled = true;
      if (channel) void realtime().then((client) => client.removeChannel(channel!));
    };
    // key is derived from course.id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id, profile?.id, queryClient]);

  // oldest at the top; the API pages newest first
  const messages = [...history.items].reverse();
  const shown = [...messages, ...pending.filter((p) => !messages.some((msg) => msg.id === p.id))];

  // stay at the bottom when new messages arrive, unless the reader scrolled up
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [shown.length]);

  async function send(message: Pending) {
    setPending((all) => [...all.filter((p) => p.id !== message.id), { ...message, failed: false }]);
    nearBottom.current = true;
    try {
      const saved = await api<ChatMessage>(`/courses/${course.id}/chat`, {
        method: 'POST',
        body: { id: message.id, body: message.body },
      });
      addToCache(saved);
      setPending((all) => all.filter((p) => p.id !== message.id));
    } catch {
      setPending((all) => all.map((p) => (p.id === message.id ? { ...p, failed: true } : p)));
    }
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    void send({ id: crypto.randomUUID(), body, failed: false });
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  if (history.isPending) return <Skeleton className="h-80" />;
  if (history.isError)
    return <ErrorState error={history.error} onRetry={() => void history.refetch()} />;

  return (
    <section aria-labelledby="chat-title" className="flex flex-col gap-3">
      <div>
        <p lang="la" className="font-serif text-muted italic">
          Colloquium
        </p>
        <h2 id="chat-title" className="text-h2">
          Course Chat
        </h2>
      </div>
      {/* announced politely: new messages from others only, never older ones loaded on request */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex h-[min(60vh,560px)] flex-col gap-4 overflow-y-auto rounded-card bg-surface p-4 shadow-card"
      >
        {history.hasNextPage && (
          <Button
            variant="quiet"
            className="self-center"
            busy={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}
          >
            Load Earlier Messages
          </Button>
        )}
        {shown.length === 0 && (
          <EmptyState title="No messages yet">Start the conversation.</EmptyState>
        )}
        {shown.map((msg) => {
          const isPending = !('sender' in msg);
          const mine = isPending || msg.sender.id === profile?.id;
          return (
            <m.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cx('flex max-w-[80%] gap-2', mine && 'flex-row-reverse self-end')}
            >
              {!mine && !isPending && <Avatar name={msg.sender.name} className="shrink-0" />}
              <div className="flex flex-col gap-0.5">
                <p className={cx('text-small text-muted', mine && 'text-right')}>
                  {isPending ? 'You' : mine ? 'You' : msg.sender.name}
                  {!isPending && ` · ${formatTime(msg.createdAt, zone)}`}
                </p>
                <p
                  className={cx(
                    'rounded-card px-3 py-2 font-serif text-body break-words whitespace-pre-wrap',
                    mine ? 'bg-raised' : 'bg-bg',
                    isPending && !msg.failed && 'opacity-70',
                  )}
                >
                  {/* plain text, never HTML (security requirement 9) */}
                  {msg.body}
                </p>
                {isPending && msg.failed && (
                  <p className="text-small text-danger">
                    Not sent.{' '}
                    <button type="button" className="underline" onClick={() => void send(msg)}>
                      Try Again
                    </button>
                  </p>
                )}
                {isPending && !msg.failed && <p className="text-small text-muted">Sending…</p>}
                {!isPending && profile?.role === 'admin' && (
                  <IconButton
                    label="Delete message"
                    icon={<Trash2 aria-hidden className="size-4" />}
                    className="self-end"
                    onClick={() => setToDelete(msg)}
                  />
                )}
              </div>
            </m.div>
          );
        })}
      </div>
      <form onSubmit={submit} className="flex items-end gap-2">
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <Textarea
          id="chat-input"
          rows={2}
          maxLength={2000}
          placeholder="Write a message…"
          className="min-h-12 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button
          type="submit"
          icon={<Send aria-hidden className="size-4" />}
          disabled={!text.trim()}
        >
          Send
        </Button>
      </form>
      <p className="text-small text-muted">Enter sends. Shift and Enter starts a new line.</p>
      <ConfirmDialog
        open={toDelete !== undefined}
        onClose={() => setToDelete(undefined)}
        title="Delete this message?"
        confirmLabel="Delete Message"
        onConfirm={async () => {
          await api(`/chat/${toDelete!.id}`, { method: 'DELETE' });
          await queryClient.invalidateQueries({ queryKey: key });
          toast('Message deleted');
        }}
      >
        <p className="font-serif">“{toDelete?.body}”</p>
      </ConfirmDialog>
    </section>
  );
}
