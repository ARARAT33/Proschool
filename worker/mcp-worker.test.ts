import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMcpRequest, WORKER_VERSION } from './mcp-worker';

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://proschool.example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('cloudflare worker serves MCP discovery manifests', async () => {
  const manifest = await handleMcpRequest(new Request('https://proschool.example.workers.dev/mcp?manifest=1'));
  assert.equal(manifest.status, 200);
  const data = await manifest.json() as any;
  assert.equal(data.name, 'proschool-mcp');
  assert.equal(data.version, WORKER_VERSION);
  assert.equal(data.protocolVersion, '2025-06-18');

  const toolsRes = await handleMcpRequest(new Request('https://proschool.example.workers.dev/mcp?tools=1'));
  const tools = (await toolsRes.json() as any).tools;
  assert.ok(tools.some((tool: any) => tool.name === 'proschool_data_transform'));
  assert.ok(!tools.some((tool: any) => tool.name === 'proschool_execute_code'));
});

test('cloudflare worker completes the MCP handshake over POST', async () => {
  const init = await handleMcpRequest(post({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } },
  }));
  assert.equal(init.status, 200);
  assert.match(init.headers.get('access-control-allow-origin') ?? '', /\*/);
  const initData = await init.json() as any;
  assert.equal(initData.result.serverInfo.name, 'proschool-mcp');

  const notification = await handleMcpRequest(post({ jsonrpc: '2.0', method: 'notifications/initialized' }));
  assert.equal(notification.status, 202);

  const list = await handleMcpRequest(post({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }));
  const listData = await list.json() as any;
  assert.ok(listData.result.tools.length >= 14);

  const call = await handleMcpRequest(post({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'proschool_ip_intel', arguments: { ip: '127.0.0.1' } },
  }));
  const callData = await call.json() as any;
  assert.match(callData.result.content[0].text, /Loopback/);
});

test('cloudflare worker enforces transport guards', async () => {
  const options = await handleMcpRequest(new Request('https://proschool.example.workers.dev/mcp', { method: 'OPTIONS' }));
  assert.equal(options.status, 204);

  const forbiddenGet = await handleMcpRequest(new Request('https://proschool.example.workers.dev/mcp'));
  assert.equal(forbiddenGet.status, 405);

  const deleted = await handleMcpRequest(new Request('https://proschool.example.workers.dev/mcp', { method: 'DELETE' }));
  assert.equal(deleted.status, 200);

  const badJson = await handleMcpRequest(post('{not-json'));
  assert.equal(badJson.status, 400);
  assert.equal(((await badJson.json()) as any).error.code, -32700);

  const badPayload = await handleMcpRequest(post('"just a string"'));
  assert.equal(badPayload.status, 400);

  const remoteCode = await handleMcpRequest(post({
    jsonrpc: '2.0',
    id: 9,
    method: 'tools/call',
    params: { name: 'proschool_execute_code', arguments: { languageId: 'javascript', code: 'console.log(1)' } },
  }));
  const remoteCodeData = await remoteCode.json() as any;
  assert.match(remoteCodeData.error.message, /Remote code execution is disabled/);
});

test('cloudflare worker supports SSE-accepting clients and batch requests', async () => {
  const sse = await handleMcpRequest(post({ jsonrpc: '2.0', id: 4, method: 'tools/list', params: {} }, { Accept: 'text/event-stream' }));
  assert.match(sse.headers.get('content-type') ?? '', /text\/event-stream/);
  assert.match(await sse.text(), /^event: message\ndata: /);

  const batch = await handleMcpRequest(post([
    { jsonrpc: '2.0', id: 5, method: 'ping' },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
  ]));
  const batchData = await batch.json() as any;
  assert.ok(Array.isArray(batchData));
  assert.equal(batchData.length, 1);
});
