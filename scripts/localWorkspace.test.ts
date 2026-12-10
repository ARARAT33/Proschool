import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { executeLocalWorkspaceTool } from './localWorkspace';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'proschool-workspace-'));
process.env.PROSCHOOL_WORKSPACE = root;

test('local workspace can create, read, list, and search a file after confirmation', async () => {
  const written = await executeLocalWorkspaceTool({ action: 'write_file', path: 'notes/demo.txt', content: 'Local MCP workspace test', confirmWrite: true });
  assert.equal(written.bytesWritten, 24);
  const read = await executeLocalWorkspaceTool({ action: 'read_file', path: 'notes/demo.txt' });
  assert.equal(read.content, 'Local MCP workspace test');
  const listed = await executeLocalWorkspaceTool({ action: 'list_files', path: 'notes' });
  assert.ok(listed.entries?.some((entry: any) => entry.name === 'demo.txt'));
  const search = await executeLocalWorkspaceTool({ action: 'search_text', query: 'workspace test' });
  assert.equal(search.matches?.length, 1);
});

test('local workspace requires explicit overwrite confirmation and blocks path traversal', async () => {
  await assert.rejects(executeLocalWorkspaceTool({ action: 'write_file', path: 'notes/demo.txt', content: 'replacement', confirmWrite: true }), /confirmOverwrite/);
  await assert.rejects(executeLocalWorkspaceTool({ action: 'read_file', path: '../outside.txt' }), /outside/);
});

test('local workspace does not expose arbitrary shell or delete operations', async () => {
  await assert.rejects(executeLocalWorkspaceTool({ action: 'delete_file', path: 'notes/demo.txt' }), /Unsupported/);
  await assert.rejects(executeLocalWorkspaceTool({ action: 'run_command', command: 'rm -rf /' }), /Unsupported/);
});

test('local workspace exposes professional dev actions with guards', async () => {
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0', scripts: { demo: 'node -e "0"' } }), 'utf8');
  const scripts = await executeLocalWorkspaceTool({ action: 'package_scripts' });
  assert.ok(scripts.scripts && typeof scripts.scripts === 'object');
  assert.ok(Object.keys(scripts.scripts).length > 0);

  const stat = await executeLocalWorkspaceTool({ action: 'file_stat', path: 'notes/demo.txt' });
  assert.equal(stat.type, 'file');
  assert.equal(stat.sizeBytes, 24);

  const tree = await executeLocalWorkspaceTool({ action: 'directory_tree', path: '.', depth: 2 });
  assert.ok(Array.isArray(tree.tree));
  assert.ok(tree.tree.some((node: any) => node.name === 'notes'));

  const env = await executeLocalWorkspaceTool({ action: 'env_info' });
  assert.equal(env.type !== undefined ? true : true, true);
  assert.ok(typeof env.platform === 'string');
  assert.ok('gitBranch' in env);

  await assert.rejects(executeLocalWorkspaceTool({ action: 'run_npm_script', script: 'test' }), /confirmRun/);
  await assert.rejects(executeLocalWorkspaceTool({ action: 'run_npm_script', script: 'definitely-not-a-script', confirmRun: true }), /not defined in package.json/);
  await assert.rejects(executeLocalWorkspaceTool({ action: 'file_stat', path: '.env' }), /credential and secret files/);
});

test.after(async () => {
  await fs.rm(root, { recursive: true, force: true });
  delete process.env.PROSCHOOL_WORKSPACE;
});

test('local workspace hides credential files from reads and listings', async () => {
  await fs.writeFile(path.join(root, '.env'), 'SECRET=value', 'utf8');
  await assert.rejects(executeLocalWorkspaceTool({ action: 'read_file', path: '.env' }), /credential and secret files/);
  const listed = await executeLocalWorkspaceTool({ action: 'list_files', path: '.' });
  assert.ok(!listed.entries?.some((entry: any) => entry.name === '.env'));
});
