import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { SAFE_PLUGIN_OPERATIONS } from './pluginEngine';

test('plugin registry has unique ids and only allowlisted operations', async () => {
  const registry = JSON.parse(await fs.readFile(new URL('../../public/plugins/registry.json', import.meta.url), 'utf8'));
  assert.equal(registry.schemaVersion, 1);
  assert.ok(Array.isArray(registry.plugins));
  assert.ok(registry.plugins.length >= 20);
  const ids = registry.plugins.map((plugin: any) => plugin.id);
  const names = registry.plugins.map((plugin: any) => plugin.name.toLocaleLowerCase());
  assert.equal(new Set(ids).size, ids.length, 'plugin ids must be unique');
  assert.equal(new Set(names).size, names.length, 'plugin names must be unique');
  for (const plugin of registry.plugins) {
    assert.ok(Array.isArray(plugin.steps) && plugin.steps.length >= 1 && plugin.steps.length <= 6);
    for (const step of plugin.steps) {
      assert.ok(SAFE_PLUGIN_OPERATIONS.includes(step.op), `unsupported operation ${step.op} in ${plugin.id}`);
    }
  }
});
