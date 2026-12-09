import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleMcpJsonRpc,
  isMcpNotification,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_TOOLS,
} from './mcpEngine';

test('MCP initialize negotiates the latest supported protocol version', async () => {
  const response = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'test', version: '1' } },
  });
  assert.equal(response.jsonrpc, '2.0');
  assert.equal(response.id, 1);
  assert.equal((response.result as any).protocolVersion, '2025-06-18');
  assert.equal((response.result as any).serverInfo.name, 'proschool-mcp');
});

test('tools/list returns registered tools with JSON-RPC envelope', async () => {
  const response = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const tools = (response.result as any).tools;
  assert.ok(Array.isArray(tools));
  assert.equal(tools.length, PROSCHOOL_MCP_TOOLS.length);
  assert.ok(tools.some((tool: any) => tool.name === 'proschool_search_catalog'));
  assert.ok(tools.some((tool: any) => tool.name === 'proschool_search_sources'));
  assert.ok(tools.some((tool: any) => tool.name === 'proschool_translate_text'));
  const remote = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 10, method: 'tools/list' }, { allowCodeExecution: false });
  const remoteTools = (remote.result as any).tools;
  assert.ok(!remoteTools.some((tool: any) => tool.name === 'proschool_execute_code'));

});

test('tools/call executes a deterministic utility and returns MCP text content', async () => {
  const response = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'proschool_developer_tools', arguments: { operation: 'base64', input: 'Proschool' } },
  });
  const content = (response.result as any).content;
  assert.equal(content[0].type, 'text');
  assert.match(content[0].text, /UHJvc2Nob29s/);
});

test('unknown methods and tools return explicit JSON-RPC errors', async () => {
  const methodError = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 4, method: 'not/a/method' });
  assert.equal(methodError.error?.code, -32601);
  const toolError = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'does_not_exist', arguments: {} },
  });
  assert.equal(toolError.error?.code, -32603);
});

test('notifications are identified without treating ordinary requests as notifications', () => {
  assert.equal(isMcpNotification({ jsonrpc: '2.0', method: 'notifications/initialized' }), true);
  assert.equal(isMcpNotification({ jsonrpc: '2.0', id: 7, method: 'tools/list' }), false);
});

test('remote MCP policy blocks server-side code execution', async () => {
  const response = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 9,
    method: 'tools/call',
    params: { name: 'proschool_execute_code', arguments: { languageId: 'javascript', code: 'console.log("no")' } },
  }, { allowCodeExecution: false });
  assert.match(response.error?.message ?? '', /Remote code execution is disabled/);
});
