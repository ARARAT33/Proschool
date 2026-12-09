import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_PRESETS,
  DEFAULT_UI_PREFERENCES,
  DENSITY_PRESETS,
  parseUiPreferences,
  togglePinnedMenuId,
} from './uiPreferences';

test('parseUiPreferences returns safe defaults on invalid or missing input', () => {
  assert.deepEqual(parseUiPreferences(null), DEFAULT_UI_PREFERENCES);
  assert.deepEqual(parseUiPreferences('not-valid-json{'), DEFAULT_UI_PREFERENCES);
  const sanitized = parseUiPreferences(
    JSON.stringify({
      accent: 'cobalt',
      density: 'compact',
      fontScale: 'lg',
      codeFont: 'fira',
      shellDock: 'floating',
      pinnedMenuIds: ['menu-1-1', 'menu-7-1'],
    })
  );
  assert.equal(sanitized.accent, 'cobalt');
  assert.equal(sanitized.density, 'compact');
  assert.equal(sanitized.fontScale, 'lg');
  assert.equal(sanitized.codeFont, 'fira');
  assert.equal(sanitized.shellDock, 'floating');
  assert.deepEqual(sanitized.pinnedMenuIds, ['menu-1-1', 'menu-7-1']);
});

test('parseUiPreferences rejects unknown enum values while keeping valid fields', () => {
  const sanitized = parseUiPreferences(
    JSON.stringify({
      accent: 'neon-pink',
      density: 'focus',
      shellDock: 'unknown',
    })
  );
  assert.equal(sanitized.accent, DEFAULT_UI_PREFERENCES.accent);
  assert.equal(sanitized.density, 'focus');
  assert.equal(sanitized.shellDock, DEFAULT_UI_PREFERENCES.shellDock);
});

test('togglePinnedMenuId pins and unpins menu entries without mutating source', () => {
  const start = { ...DEFAULT_UI_PREFERENCES, pinnedMenuIds: ['menu-1-1'] };
  const pinned = togglePinnedMenuId(start, 'menu-10-2');
  assert.deepEqual(pinned.pinnedMenuIds, ['menu-10-2', 'menu-1-1']);
  assert.deepEqual(start.pinnedMenuIds, ['menu-1-1']);

  const unpinned = togglePinnedMenuId(pinned, 'menu-1-1');
  assert.deepEqual(unpinned.pinnedMenuIds, ['menu-10-2']);
});

test('ACCENT_PRESETS and DENSITY_PRESETS provide complete metadata', () => {
  assert.equal(ACCENT_PRESETS.length, 4);
  assert.equal(DENSITY_PRESETS.length, 3);
});
