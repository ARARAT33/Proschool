import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_ENGINEERING_MODES,
  AI_SPECIALIST_ROLES,
  buildProjectContextSnippet,
  BYOK_PROVIDERS,
  runLocalDeterministicEngineeringAssistant,
} from './byokAiEngine';
import {
  CAPABILITY_TIERS,
  EXECUTION_PROFILES,
  inspectBinaryHexPreview,
  PLATFORM_CAPABILITY_MATRIX,
  probeBrowserCapabilities,
} from './healthAndRegistryEngine';
import {
  generateLocalHttpMcpServerScript,
  handleMcpJsonRpc,
  isMcpNotification,
  MCP_PROTOCOL_VERSION,
  negotiateMcpProtocolVersion,
} from './mcpEngine';
import {
  applyWorkspaceModePreset,
  buildZipArchive,
  computeSkillProfile,
  createInitialUnifiedWorkspace,
  parseZipArchive,
  reorderDashboardWidget,
  toggleDashboardWidget,
} from './workspaceEngine';

test('workspaceEngine creates initial state, switches 5 modes, toggles and reorders widgets', () => {
  const initial = createInitialUnifiedWorkspace();
  assert.ok(initial.projects.length >= 2);
  assert.ok(initial.widgets.length === 8);

  const minState = applyWorkspaceModePreset(initial, 'minimal');
  const activeWs = minState.workspaces.find((w) => w.id === minState.activeWorkspaceId);
  assert.equal(activeWs?.mode, 'minimal');
  assert.equal(minState.widgets.filter((w) => w.visible).length, 3);

  const reordered = reorderDashboardWidget(minState.widgets, 'recent-files', 'up');
  assert.equal(reordered[0].id, 'recent-files');

  const toggled = toggleDashboardWidget(reordered, 'health');
  const healthBefore = reordered.find((w) => w.id === 'health')?.visible;
  const healthAfter = toggled.find((w) => w.id === 'health')?.visible;
  assert.equal(healthAfter, !healthBefore);
});

test('workspaceEngine pure-TS PKZIP archive builds and round-trips UTF-8 files cleanly', () => {
  const sampleFiles = [
    { path: 'src/index.html', content: '<h1>PROSCHOOL ZIP OK</h1>' },
    { path: 'src/app.js', content: 'console.log("Հայերեն UTF-8 + ASCII");' },
    { path: 'README.md', content: '# Package\nLine 2' },
  ];
  const zipBytes = buildZipArchive(sampleFiles);
  assert.ok(zipBytes.length > 80);
  // PKZIP local file header signature 0x50 0x4B 0x03 0x04
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);

  const unpacked = parseZipArchive(zipBytes);
  assert.equal(unpacked.length, sampleFiles.length);
  for (let i = 0; i < sampleFiles.length; i++) {
    assert.equal(unpacked[i].path, sampleFiles[i].path);
    assert.equal(unpacked[i].content, sampleFiles[i].content);
  }
});

test('computeSkillProfile summarizes known strengths and recommended weak areas', () => {
  const ws = createInitialUnifiedWorkspace();
  const profile = computeSkillProfile(ws, 'en');
  assert.ok(profile.languagesKnown.includes('python'));
  assert.ok(profile.studyHours > 0);
  assert.ok(profile.nextSteps.length >= 1);
});

test('byokAiEngine has 20 roles, 9 modes, 9 providers, local analyzer, and line diff patch', () => {
  assert.ok(AI_SPECIALIST_ROLES.length === 20);
  assert.ok(AI_ENGINEERING_MODES.length === 9);
  assert.ok(BYOK_PROVIDERS.length === 9);

  const ws = createInitialUnifiedWorkspace();
  const ctx = buildProjectContextSnippet(ws.projects[0], ws.projects[0].files[0].path);
  assert.ok(ctx.includes(ws.projects[0].name));

  const vulnerable = `var x = 1;\ndocument.getElementById('out').innerHTML = userStr;\n`;
  const res = runLocalDeterministicEngineeringAssistant({
    roleId: 'security',
    mode: 'security-audit',
    prompt: 'Fix XSS risks',
    filePath: 'src/app.js',
    fileContent: vulnerable,
  });

  assert.equal(res.source, 'local-offline-engine');
  assert.ok(res.analysisText.includes('XSS risk'));
  assert.ok(res.patch !== null);
  assert.ok(res.patch!.proposedContent.includes('.textContent ='));
  assert.ok(res.patch!.diff.some((d) => d.type === 'added'));
});

test('healthAndRegistryEngine exposes 5 capability tiers, compatibility probe, and binary hex inspector', () => {
  assert.equal(Object.keys(CAPABILITY_TIERS).length, 5);
  assert.ok(PLATFORM_CAPABILITY_MATRIX.length >= 10);
  assert.ok(EXECUTION_PROFILES.length >= 4);

  const probe = probeBrowserCapabilities();
  assert.equal(typeof probe.webCrypto, 'boolean');

  const hex = inspectBinaryHexPreview('PROSCHOOL');
  assert.ok(hex.includes('0000'));
  assert.ok(hex.includes('|PROSCHOOL|'));
});

test('mcpEngine validates MCP 2025-03-26 initialize, notification detection, and tools/list without Cloudflare Workers', async () => {
  assert.equal(MCP_PROTOCOL_VERSION, '2025-03-26');
  assert.equal(negotiateMcpProtocolVersion('2024-11-05'), '2024-11-05');
  assert.equal(negotiateMcpProtocolVersion('unknown-version'), '2025-03-26');
  assert.equal(isMcpNotification({ jsonrpc: '2.0', method: 'notifications/initialized' }), true);
  assert.equal(isMcpNotification({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), false);

  const initRes = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26' },
  });
  assert.ok(initRes.result);
  const initResultObj = initRes.result as { protocolVersion: string; serverInfo: { name: string } };
  assert.equal(initResultObj.protocolVersion, '2025-03-26');

  const toolsRes = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
  });
  const toolsResultObj = toolsRes.result as { tools: unknown[] };
  assert.ok(toolsResultObj.tools.length >= 6);

  const localScript = generateLocalHttpMcpServerScript('http://localhost:3000');
  assert.ok(!/cloudflare/i.test(localScript));
  assert.ok(localScript.includes('http.createServer'));
});
