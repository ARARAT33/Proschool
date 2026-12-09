import test from 'node:test';
import assert from 'node:assert/strict';
import { runLocalPlugin, type LocalPlugin } from './pluginEngine';

const plugin = (id: string, steps: LocalPlugin['steps']): LocalPlugin => ({
  id, name: id, category: 'Test', description: 'Test plugin', version: 1, steps,
});

test('local plugin pipeline applies deterministic safe text operations', async () => {
  const result = await runLocalPlugin(plugin('clean', [
    { op: 'normalize-newlines' },
    { op: 'trim' },
    { op: 'remove-empty-lines' },
    { op: 'dedupe-lines' },
  ]), '  Alpha\r\n\r\nBeta\nAlpha  ');
  assert.equal(result, 'Alpha\nBeta');
});

test('CSV conversion handles quoted commas and JSON output', async () => {
  const result = await runLocalPlugin(plugin('csv', [{ op: 'csv-to-json' }]), 'name,city\n"Ada, Lovelace",London');
  assert.deepEqual(JSON.parse(result), [{ name: 'Ada, Lovelace', city: 'London' }]);
});

test('Base64 encode and decode preserve Unicode text', async () => {
  const encoded = await runLocalPlugin(plugin('encode', [{ op: 'base64-encode' }]), 'Բարև Proschool');
  const decoded = await runLocalPlugin(plugin('decode', [{ op: 'base64-decode' }]), encoded);
  assert.equal(decoded, 'Բարև Proschool');
});

test('unknown operations are rejected instead of executed as code', async () => {
  await assert.rejects(
    runLocalPlugin(plugin('unsafe', [{ op: 'eval', value: 'alert(1)' }]), 'x'),
    /Blocked plugin operation/
  );
});

test('SHA-256 plugin returns the standard known digest', async () => {
  const result = await runLocalPlugin(plugin('hash', [{ op: 'sha256' }]), 'abc');
  assert.equal(result, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('JSON flatten and JSON-to-CSV plugins handle nested data', async () => {
  const flattened = await runLocalPlugin(plugin('flatten', [{ op: 'json-flatten' }]), '{"user":{"name":"Ada"}}');
  assert.deepEqual(JSON.parse(flattened), { 'user.name': 'Ada' });
  const csv = await runLocalPlugin(plugin('json-to-csv', [{ op: 'json-to-csv' }]), '[{"name":"Ada","city":"London"}]');
  assert.equal(csv, 'name,city\nAda,London');
});

test('Markdown link extraction emits labels and destinations', async () => {
  const result = await runLocalPlugin(plugin('links', [{ op: 'extract-markdown-links' }]), '[Docs](https://example.org/docs)');
  assert.equal(result, 'Docs — https://example.org/docs');
});
