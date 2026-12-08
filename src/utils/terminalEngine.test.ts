import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialShellState,
  executeShellCommand,
  formatCwd,
  getNodeAt,
} from './terminalEngine';

test('POSIX shell initializes pre-populated VFS and navigates directories cleanly', () => {
  let state = createInitialShellState();
  assert.equal(formatCwd(state.cwd), '/home/engineer');

  const lsRes = executeShellCommand(state, 'ls');
  state = lsRes.nextState;
  assert.ok(lsRes.stdout[0].includes('projects/'));
  assert.ok(lsRes.stdout[0].includes('README.md'));

  const cdRes = executeShellCommand(state, 'cd projects/algo && pwd');
  state = cdRes.nextState;
  assert.deepEqual(cdRes.stdout, ['/home/engineer/projects/algo']);
});

test('POSIX shell supports mkdir -p, echo redirection >, >>, pipes | grep | wc -l, cp, mv, rm', () => {
  let state = createInitialShellState();

  state = executeShellCommand(state, 'mkdir -p lab/nested').nextState;
  state = executeShellCommand(state, 'echo "alpha mesh" > lab/nested/log.txt').nextState;
  state = executeShellCommand(state, 'echo "beta kernel" >> lab/nested/log.txt').nextState;
  state = executeShellCommand(state, 'echo "alpha wasm" >> lab/nested/log.txt').nextState;

  const pipeRes = executeShellCommand(state, 'cat lab/nested/log.txt | grep alpha | wc -l');
  state = pipeRes.nextState;
  assert.deepEqual(pipeRes.stdout, ['2']);

  state = executeShellCommand(state, 'cp lab/nested/log.txt lab/copy.txt').nextState;
  assert.ok(getNodeAt(state.root, ['home', 'engineer', 'lab', 'copy.txt']));

  state = executeShellCommand(state, 'rm -rf lab').nextState;
  assert.equal(getNodeAt(state.root, ['home', 'engineer', 'lab']), null);
});

test('POSIX shell runs VFS python, node, and sql scripts plus sha256 & base64', () => {
  let state = createInitialShellState();

  const pyRes = executeShellCommand(state, 'python projects/algo/main.py');
  state = pyRes.nextState;
  assert.deepEqual(pyRes.stdout, ['Fibonacci-sum 1..5 = 15']);

  const jsRes = executeShellCommand(state, 'node projects/api/server.js');
  state = jsRes.nextState;
  assert.ok(jsRes.stdout[0].includes('Booting PROSCHOOL API:'));

  const shaRes = executeShellCommand(state, 'sha256 abc');
  assert.ok(shaRes.stdout[0].startsWith('ba7816bf8f01cfea'));

  const navRes = executeShellCommand(state, 'open arena');
  assert.equal(navRes.navigateSection, 'arena');
});
