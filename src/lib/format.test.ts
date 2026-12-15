import { describe, expect, it } from 'vitest';
import { formatDuration, fromLocalInput, toLocalInput, youTubeEmbed } from '@/lib/format';
import { checkFile } from '@/lib/upload';

describe('youTubeEmbed', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
  ])('embeds %s through the privacy-enhanced host', (url) => {
    expect(youTubeEmbed(url)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('leaves other links alone', () => {
    expect(youTubeEmbed('https://vimeo.com/123')).toBeNull();
  });
});

describe('checkFile', () => {
  const file = (type: string, size: number) => new File([new Uint8Array(size)], 'f', { type });

  it('accepts a PDF up to 10 MB', () => {
    expect(checkFile(file('application/pdf', 10_485_760), 'document')).toBeNull();
  });

  it('refuses one byte more, and other types', () => {
    expect(checkFile(file('application/pdf', 10_485_761), 'document')).toMatch(/too large/);
    expect(checkFile(file('text/plain', 10), 'document')).toMatch(/not accepted/);
  });

  it('suggests YouTube for a video over 50 MB', () => {
    expect(checkFile(file('video/mp4', 52_428_801), 'video')).toMatch(/YouTube/);
  });
});

it('formats lengths', () => {
  expect([formatDuration(null), formatDuration(720), formatDuration(5400)]).toEqual([
    null,
    '12 min',
    '1 h 30 min',
  ]);
});

it('round-trips a local date-time input', () => {
  expect(toLocalInput(fromLocalInput('2026-12-18T17:00'))).toBe('2026-12-18T17:00');
});
