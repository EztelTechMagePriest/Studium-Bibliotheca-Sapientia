import { useEffect, useState } from 'react';
import { useAuth } from '@/app/auth';

/** The current time, ticking every 30 s, so time-based states (join windows, missing work) update by themselves. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** The viewer's time zone: the one saved on their profile, else the browser's (DESIGN.md section 12). */
export function useTimeZone(): string {
  const { profile } = useAuth();
  return profile?.timezone && profile.timezone !== 'UTC'
    ? profile.timezone
    : Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** "Fri 18 Dec, 5:00 PM GMT+8": due dates and live classes always name the zone. */
export function formatWhen(iso: string, timeZone: string, withZone = true): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    ...(withZone && { timeZoneName: 'short' }),
  }).format(new Date(iso));
}

export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** `<input type="datetime-local">` speaks the browser's local time; the API wants ISO with an offset. */
export const fromLocalInput = (value: string) => new Date(value).toISOString();

export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** YouTube links play embedded through the privacy-enhanced host the CSP allows. */
export function youTubeEmbed(url: string): string | null {
  const id = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(url)?.[1];
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
