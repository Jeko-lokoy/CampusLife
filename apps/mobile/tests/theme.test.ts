import assert from 'node:assert/strict';
import { test } from 'node:test';
import { palettes, resolveColorMode } from '../src/theme/tokens';

test('an explicit appearance choice overrides device appearance', () => {
  assert.equal(resolveColorMode('light', 'dark'), 'light');
  assert.equal(resolveColorMode('dark', 'light'), 'dark');
  assert.equal(resolveColorMode('dark', null), 'dark');
});

test('System follows device changes and falls back to light when no preference exists', () => {
  assert.equal(resolveColorMode('system', 'light'), 'light');
  assert.equal(resolveColorMode('system', 'dark'), 'dark');
  assert.equal(resolveColorMode('system', null), 'light');
  assert.equal(resolveColorMode('system', undefined), 'light');
});

// Independent WCAG relative-luminance calculation checks the actual design tokens.
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a: string, b: string): number {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('normal text, muted text, buttons and badges meet 4.5:1 token contrast in both modes', () => {
  for (const [mode, colors] of Object.entries(palettes)) {
    for (const foreground of ['text', 'muted'] as const) {
      for (const background of ['background', 'surface', 'surfaceAlt'] as const) {
        assert.ok(contrast(colors[foreground], colors[background]) >= 4.5, `${mode}: ${foreground}/${background}`);
      }
    }
    for (const [foreground, background] of [
      ['onMint', 'mint'], ['text', 'mint'], ['muted', 'mint'], ['onHero', 'heroMid'], ['heroMuted', 'heroMid'], ['onHero', 'heroEnd'], ['heroMuted', 'heroEnd'], ['onAction', 'actionMid'], ['onAction', 'actionEnd'], ['onAction', 'action'], ['onHero', 'hero'], ['heroMuted', 'hero'], ['onAccent', 'accentSurface'],
    ] as const) assert.ok(contrast(colors[foreground], colors[background]) >= 4.5, `${mode}: ${foreground}/${background}`);
  }
});
