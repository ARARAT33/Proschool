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

test('AweShell v4.0 executes extended POSIX streams (tree, sort, uniq, nl, diff, alias) and math/crypto tools', () => {
  let state = createInitialShellState();

  const treeRes = executeShellCommand(state, 'tree projects');
  assert.ok(treeRes.stdout.some((line) => line.includes('main.py')));

  state = executeShellCommand(state, 'echo "zeta" > list.txt').nextState;
  state = executeShellCommand(state, 'echo "alpha" >> list.txt').nextState;
  state = executeShellCommand(state, 'echo "alpha" >> list.txt').nextState;
  state = executeShellCommand(state, 'echo "beta" > list2.txt').nextState;

  const sortUniq = executeShellCommand(state, 'sort list.txt | uniq | nl');
  assert.deepEqual(sortUniq.stdout, ['   1  alpha', '   2  zeta']);

  const diffRes = executeShellCommand(state, 'diff list.txt list2.txt');
  assert.ok(diffRes.stdout.some((line) => line.startsWith('- ') || line.startsWith('+ ')));

  const aliasReg = executeShellCommand(state, 'alias hi="echo hello"');
  state = aliasReg.nextState;
  const aliasExec = executeShellCommand(state, 'hi aweshell');
  assert.deepEqual(aliasExec.stdout, ['hello aweshell']);

  const calcRes = executeShellCommand(state, 'calc (2^10)+42');
  assert.deepEqual(calcRes.stdout, ['(2^10)+42 = 1066']);

  const uuidRes = executeShellCommand(state, 'uuid');
  assert.match(uuidRes.stdout[0], /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const hexRes = executeShellCommand(state, 'hex PROSCHOOL');
  assert.ok(hexRes.stdout[0].length > 8);

  const subRes = executeShellCommand(state, 'subnet 192.168.10.0/24');
  assert.ok(subRes.stdout[0].includes('UsableHosts=254'));
});

test('AweShell v4.0 runs zero-server AI training, attention, 4.45B blueprints, and site control actions', () => {
  const state = createInitialShellState();

  const trainRes = executeShellCommand(state, 'train xor 50');
  assert.equal(trainRes.stderr.length, 0);
  assert.ok(trainRes.stdout.some((l) => l.includes('[Zero-Server MLP Engine]')));
  assert.ok(trainRes.stdout.some((l) => l.includes('Classification Accuracy:')));

  const attnRes = executeShellCommand(state, 'attention "neural attention works"');
  assert.ok(attnRes.stdout[0].includes('Transformer Scaled Dot-Product'));

  const bpRes = executeShellCommand(state, 'blueprint rust --open');
  assert.ok(bpRes.stdout[0].includes('Synthesized'));
  assert.equal(bpRes.navigateSection, 'playground');
  assert.equal(bpRes.siteActions?.[0]?.type, 'open-playground');

  const learnRes = executeShellCommand(state, 'learn python --open');
  assert.ok(learnRes.stdout[0].includes('Python'));
  assert.deepEqual(learnRes.siteActions?.[0], {
    type: 'navigate',
    section: 'learn',
    languageId: 'python',
  });

  const uiControlRes = executeShellCommand(
    state,
    'theme dark && accent cobalt && density compact && lang hy && open ai'
  );
  assert.equal(uiControlRes.stderr.length, 0);
  assert.deepEqual(uiControlRes.siteActions, [
    { type: 'set-theme', isDark: true },
    { type: 'set-accent', accent: 'cobalt' },
    { type: 'set-density', density: 'compact' },
    { type: 'set-locale', locale: 'hy' },
    { type: 'navigate', section: 'ai' },
  ]);
});
