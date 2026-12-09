import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStandaloneBundleHtml,
  deriveCommitHash,
  evaluateWatchExpression,
  getIntelliSenseCompletions,
  runIdeStaticDiagnostics,
  searchAcrossWorkspaceFiles,
} from './ideEngine';
import {
  generateChatbotClientConfig,
  generateOpenApiActionSchema,
  generateStandaloneMcpServerScript,
  handleMcpJsonRpc,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_TOOLS,
} from './mcpEngine';
import { applyCollabEvent, createInitialCollabState } from './p2pCollabEngine';
import { createInitialShellState, executeShellCommand } from './terminalEngine';

test('VS IDE static diagnostics detect eval, XSS innerHTML, unbalanced delimiters, and SQL unsafe mutations', () => {
  const diags = runIdeStaticDiagnostics([
    { name: 'src/app.js', content: 'eval("x");\ndocument.body.innerHTML = userInput;\nfunction broken( {' },
    { name: 'query.sql', content: 'DELETE FROM users;' },
    { name: 'index.html', content: '<img src="/logo.png" />' },
  ]);
  assert.ok(diags.some((d) => d.rule === 'security/no-eval'));
  assert.ok(diags.some((d) => d.rule === 'security/xss-sink'));
  assert.ok(diags.some((d) => d.rule === 'syntax/delimiter-balance'));
  assert.ok(diags.some((d) => d.rule === 'sql/safe-mutation'));
  assert.ok(diags.some((d) => d.rule === 'a11y/img-alt'));
});

test('VS IDE search, watch evaluator, completions, commit hash, and standalone bundle work deterministically', () => {
  const hits = searchAcrossWorkspaceFiles(
    [
      { id: '1', name: 'src/main.py', content: 'total = 0\nprint("hello")' },
      { id: '2', name: 'README.md', content: 'hello world guide' },
    ],
    'hello'
  );
  assert.equal(hits.length, 2);

  assert.equal(evaluateWatchExpression('total + 15', { total: '25' }), '40');
  assert.equal(evaluateWatchExpression('name', { name: 'PROSCHOOL' }), 'PROSCHOOL');

  const completions = getIntelliSenseCompletions('python', false, 'html');
  assert.ok(completions.length >= 2);

  const h1 = deriveCommitHash('abc|123');
  const h2 = deriveCommitHash('abc|123');
  assert.equal(h1, h2);
  assert.equal(h1.length, 7);

  const html = buildStandaloneBundleHtml('Demo App', '<h1>Hi</h1>', 'h1{color:red}', 'console.log(1)');
  assert.ok(html.includes('<!DOCTYPE html>') && html.includes('<h1>Hi</h1>') && html.includes('console.log(1)'));
});

test('P2P Teams supports team roles, 4-column Kanban status, PR code reviews, and team polls', () => {
  const host = {
    id: 'peer-host',
    name: 'Aram',
    fingerprint: 'PRO-1111-AAAA',
    transport: 'local-twin' as const,
    role: 'host' as const,
    joinedAt: 1000,
    lastSeen: 1000,
  };
  let state = createInitialCollabState('team-sprint', host);

  state = applyCollabEvent(state, {
    eventId: 'role-1',
    type: 'peer:role',
    peerId: host.id,
    role: 'lead',
  });
  assert.equal(state.peers[host.id].role, 'lead');

  state = applyCollabEvent(state, {
    eventId: 'task-status-1',
    type: 'task:status',
    taskId: state.tasks[0].id,
    status: 'done',
  });
  assert.equal(state.tasks[0].status, 'done');
  assert.equal(state.tasks[0].done, true);

  state = applyCollabEvent(state, {
    eventId: 'pr-1',
    type: 'review:create',
    review: {
      id: 'pr-custom',
      title: 'Harden WebRTC signaling checksum',
      branch: 'feat/p2p-verify',
      baselineCode: 'const ok = false;',
      authorName: 'Aram',
      verdict: 'open',
      comments: [],
      updatedAt: 2000,
    },
  });
  state = applyCollabEvent(state, {
    eventId: 'pr-cmt-1',
    type: 'review:comment',
    reviewId: 'pr-custom',
    comment: {
      id: 'c1',
      line: 1,
      authorName: 'Aram',
      fingerprint: host.fingerprint,
      body: 'Use strict equality check here.',
      resolved: false,
      createdAt: 2100,
    },
  });
  state = applyCollabEvent(state, {
    eventId: 'pr-verd-1',
    type: 'review:verdict',
    reviewId: 'pr-custom',
    verdict: 'approved',
  });
  const pr = state.reviews?.find((r) => r.id === 'pr-custom');
  assert.equal(pr?.verdict, 'approved');
  assert.equal(pr?.comments.length, 1);

  state = applyCollabEvent(state, {
    eventId: 'poll-1',
    type: 'poll:create',
    poll: {
      id: 'poll-custom',
      question: 'Next transport mode?',
      createdBy: 'Aram',
      createdAt: 3000,
      options: [
        { id: 'opt-a', label: 'WebRTC Mesh', votes: [] },
        { id: 'opt-b', label: 'BroadcastChannel', votes: [] },
      ],
    },
  });
  state = applyCollabEvent(state, {
    eventId: 'vote-1',
    type: 'poll:vote',
    pollId: 'poll-custom',
    optionId: 'opt-a',
    peerId: host.id,
  });
  const poll = state.polls?.find((p) => p.id === 'poll-custom');
  assert.deepEqual(poll?.options[0].votes, [host.id]);
});

test('AweShell v4.2 handles stateful VFS git workflow, write, jq, sed, awk, npm test, and mcp CLI', () => {
  let shell = createInitialShellState();

  const w = executeShellCommand(shell, `write app.json '{"team":"proschool","score":99}'`);
  shell = w.nextState;
  assert.equal(w.stderr.length, 0);

  const jqRes = executeShellCommand(shell, 'cat app.json | jq -r .team');
  shell = jqRes.nextState;
  assert.equal(jqRes.stdout[0], 'proschool');

  const sedRes = executeShellCommand(shell, 'cat app.json | sed s/proschool/academy/');
  assert.ok(sedRes.stdout[0].includes('academy'));

  const awkRes = executeShellCommand(shell, 'echo "alpha beta gamma" | awk \'{print $2}\'');
  assert.equal(awkRes.stdout[0], 'beta');

  const gAdd = executeShellCommand(shell, 'git add app.json');
  shell = gAdd.nextState;
  const gCommit = executeShellCommand(shell, 'git commit -m "add config"');
  shell = gCommit.nextState;
  assert.equal(gCommit.stderr.length, 0);

  const gLog = executeShellCommand(shell, 'git log');
  assert.ok(gLog.stdout.some((line) => line.includes('add config')));

  const branchRes = executeShellCommand(shell, 'git checkout -b feat/mcp');
  shell = branchRes.nextState;
  assert.equal(shell.git?.branch, 'feat/mcp');

  const npmTest = executeShellCommand(shell, 'npm test');
  assert.ok(npmTest.stdout.some((line) => line.includes('verified')));

  const npmBuild = executeShellCommand(shell, 'npm run build');
  assert.ok(npmBuild.stdout.some((line) => line.includes('dist/index.html')));

  const envCmd = executeShellCommand(shell, 'echo $PWD');
  assert.equal(envCmd.stdout[0], '/home/engineer');

  const mcpTools = executeShellCommand(shell, 'mcp tools');
  assert.ok(mcpTools.stdout.some((line) => line.includes('proschool_execute_code')));

  const openMcp = executeShellCommand(shell, 'open mcp');
  assert.equal(openMcp.navigateSection, 'ecosystem');
  const firstAction = openMcp.siteActions?.[0];
  assert.ok(firstAction && firstAction.type === 'navigate' && firstAction.subTab === 'mcp');
});

test('AI MCP Engine handles JSON-RPC 2.0 initialize, tools/list, tools/call, and client config exports', async () => {
  const initRes = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal((initRes.result as { protocolVersion: string }).protocolVersion, MCP_PROTOCOL_VERSION);

  const listRes = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal((listRes.result as { tools: typeof PROSCHOOL_MCP_TOOLS }).tools.length, PROSCHOOL_MCP_TOOLS.length);

  const execRes = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'proschool_execute_code',
      arguments: { languageId: 'javascript', code: 'console.log(6 * 7);' },
    },
  });
  const textPayload = (execRes.result as { content: { text: string }[] }).content[0].text;
  const parsed = JSON.parse(textPayload);
  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.stdout, ['42']);

  const diagRes = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'proschool_ide_diagnostics',
      arguments: { fileName: 'unsafe.js', content: 'eval("1+1");' },
    },
  });
  const diagParsed = JSON.parse((diagRes.result as { content: { text: string }[] }).content[0].text);
  assert.ok(diagParsed.issueCount >= 1);

  const claudeCfg = generateChatbotClientConfig('claude');
  assert.ok(claudeCfg.includes('mcpServers') && claudeCfg.includes('proschool'));

  const vscodeCfg = generateChatbotClientConfig('vscode');
  assert.ok(vscodeCfg.includes('servers') && vscodeCfg.includes('stdio'));

  const openApi = generateOpenApiActionSchema();
  assert.ok(openApi.includes('3.1.0') && openApi.includes('/mcp/rpc'));

  const serverScript = generateStandaloneMcpServerScript();
  assert.ok(serverScript.includes('#!/usr/bin/env node') && serverScript.includes('proschool_execute_code'));
});
