// The required contrast pairs from docs/DESIGN.md section 2, read straight from index.css.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/index.css', 'utf8'); // tests run from the project folder

function tokens(selector: string): Record<string, string> {
  const block = css.slice(
    css.indexOf(`${selector} {`),
    css.indexOf('}', css.indexOf(`${selector} {`)),
  );
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const backgrounds = ['bg', 'surface', 'raised'];
const pairs: [string, string, number][] = [
  ...['text', 'muted', 'link', 'success', 'warning', 'danger'].flatMap((fg) =>
    backgrounds.map((bg): [string, string, number] => [fg, bg, 4.5]),
  ),
  ...['control', 'focus'].flatMap((fg) =>
    backgrounds.map((bg): [string, string, number] => [fg, bg, 3]),
  ),
  ['on-primary', 'primary', 4.5],
  ['on-primary', 'primary-hover', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-nature', 'nature', 4.5],
  ['on-seal', 'seal', 4.5],
  ['on-danger', 'danger-fill', 4.5],
];

describe.each([
  ['light', ':root'],
  ['dark', "[data-theme='dark']"],
])('%s theme contrast', (_name, selector) => {
  const t = tokens(selector);

  it('defines every token', () => {
    expect(Object.keys(t).length).toBeGreaterThanOrEqual(23);
  });

  it.each(pairs)('%s on %s is at least %s:1', (fg, bg, min) => {
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(min);
  });
});
