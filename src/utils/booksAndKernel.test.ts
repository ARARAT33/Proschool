import assert from 'node:assert/strict';
import test from 'node:test';
import { ENGINEERING_BOOKS_CATALOG } from '../data/booksCatalog';
import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import {
  computeBookCompletionStats,
  exportBookToMarkdown,
  getBookForMcp,
  searchEngineeringBooks,
} from './booksEngine';
import {
  createInitialCellKernel,
  sendKernelCellIpc,
  spawnKernelCell,
  stepCellKernelScheduler,
} from './cellKernelEngine';
import {
  buildStaticMcpEndpoints,
  generateLocalHttpMcpServerScript,
  generateRemoteUrlMcpConfig,
  handleMcpJsonRpc,
  PROSCHOOL_MCP_TOOLS,
} from './mcpEngine';
import { searchPlatform } from './searchEngine';
import { createInitialShellState, executeShellCommand } from './terminalEngine';

test('CellKernel OS boots, steps scheduler, spawns cells, and enforces CAP_IPC_SEND', () => {
  let kernel = createInitialCellKernel();
  assert.equal(kernel.tick, 0);
  assert.equal(kernel.cells.length, 4);

  kernel = stepCellKernelScheduler(kernel);
  assert.equal(kernel.tick, 1);
  assert.ok(kernel.activeCid !== null);

  // Spawn an unprivileged Ring 3 cell without CAP_IPC_SEND
  kernel = spawnKernelCell(kernel, 'untrusted-guest', 3, 512, []);
  const guest = kernel.cells.find((c) => c.name === 'untrusted-guest');
  assert.ok(guest);
  assert.equal(guest.ring, 3);

  const denied = sendKernelCellIpc(kernel, guest.cid, 2, 'READ_DISK', '{}');
  assert.equal(denied.ok, false);
  assert.match(denied.error ?? '', /EACCES/i);

  // Spawn a capability-authorized Ring 1 driver cell and send IPC
  kernel = spawnKernelCell(denied.snapshot, 'cap-ipc-driver', 1, 1024, ['CAP_IPC_SEND']);
  const driver = kernel.cells.find((c) => c.name === 'cap-ipc-driver');
  assert.ok(driver);

  const allowed = sendKernelCellIpc(kernel, driver.cid, 2, 'VFS_SYNC', '{"block":42}');
  assert.equal(allowed.ok, true);
  const receiver = allowed.snapshot.cells.find((c) => c.cid === 2);
  assert.ok(receiver && receiver.mailbox.length === 1);
});

test('Engineering Books catalog, full-text search, stats, Markdown export, and MCP payload work', () => {
  assert.equal(ENGINEERING_BOOKS_CATALOG.length, 12);

  const hits = searchEngineeringBooks('CellKernel', 'all');
  assert.ok(hits.some((h) => h.book.id === 'cellkernel-os'));

  const book = ENGINEERING_BOOKS_CATALOG[0];
  const stats = computeBookCompletionStats(book, { [book.chapters[0].id]: true });
  assert.equal(stats.readCount, 1);
  assert.ok(stats.percent > 0);

  const md = exportBookToMarkdown(book);
  assert.match(md, /^# /);
  assert.match(md, /## Chapter 1:/);

  const mcpSummary = getBookForMcp('gitops-edge-cdn') as { selectedBook: { id: string } };
  assert.equal(mcpSummary.selectedBook.id, 'gitops-edge-cdn');
});

test('Static MCP URL endpoints, remote configs, Worker script, and proschool_get_book tool work', async () => {
  assert.ok(PROSCHOOL_MCP_TOOLS.some((t) => t.name === 'proschool_get_book'));

  const endpoints = buildStaticMcpEndpoints('https://proschool.example/');
  assert.equal(endpoints.mcpHttpUrl, 'https://proschool.example/mcp');
  assert.equal(endpoints.mcpSseUrl, 'https://proschool.example/mcp/sse');
  assert.equal(endpoints.manifestUrl, 'https://proschool.example/mcp.json');

  const cursorCfg = JSON.parse(generateRemoteUrlMcpConfig('cursor', endpoints.mcpHttpUrl));
  assert.equal(cursorCfg.mcpServers.proschool.url, 'https://proschool.example/mcp');

  const vscodeCfg = JSON.parse(generateRemoteUrlMcpConfig('vscode', endpoints.mcpHttpUrl));
  assert.equal(vscodeCfg.servers.proschool.type, 'http');

  const localBridgeJs = generateLocalHttpMcpServerScript('https://proschool.example');
  assert.match(localBridgeJs, /Access-Control-Allow-Origin/);
  assert.match(localBridgeJs, /proschool_get_book/);
  assert.ok(!/cloudflare/i.test(localBridgeJs));

  const res = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 42,
    method: 'tools/call',
    params: { name: 'proschool_get_book', arguments: { bookId: 'cellkernel-os', chapterIndex: 1 } },
  });
  assert.ok(!res.error);
  const text = (res.result as { content: { text: string }[] }).content[0].text;
  assert.match(text, /CellKernel/i);
});

test('Global search indexes engineering books & AWE OS CellKernel courses', () => {
  const hits = searchPlatform(
    'CellKernel',
    {
      languages: LANGUAGES_CATALOG,
      tools: TOOLS_CATALOG,
      embeds: [],
      securityModules: [],
      books: ENGINEERING_BOOKS_CATALOG,
    },
    10
  );
  assert.ok(hits.some((h) => h.section === 'books'));
  assert.ok(hits.some((h) => h.section === 'learn'));
});

test('AweShell CLI supports mcp url, open books, and open cellkernel actions', () => {
  const s0 = createInitialShellState();
  const rUrl = executeShellCommand(s0, 'mcp url https://static.proschool.dev');
  assert.equal(rUrl.stderr.length, 0);
  assert.match(rUrl.stdout.join('\n'), /https:\/\/static\.proschool\.dev\/mcp/);

  const rBooks = executeShellCommand(rUrl.nextState, 'open books');
  assert.equal(rBooks.navigateSection, 'books');

  const rKernel = executeShellCommand(rBooks.nextState, 'open cellkernel');
  assert.equal(rKernel.navigateSection, 'labs');
  assert.equal(rKernel.siteActions?.[0]?.type, 'navigate');
});
