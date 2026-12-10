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

test('toolset exposes the professional computer/network toolkit', async () => {
  const names = PROSCHOOL_MCP_TOOLS.map((tool) => tool.name);
  for (const expected of [
    'proschool_data_transform',
    'proschool_http_request',
    'proschool_dns_lookup',
    'proschool_ip_intel',
  ]) {
    assert.ok(names.includes(expected), `missing tool ${expected}`);
  }
  const developerOps = PROSCHOOL_MCP_TOOLS.find((tool) => tool.name === 'proschool_developer_tools')?.inputSchema.properties.operation.enum ?? [];
  assert.ok(developerOps.includes('cron'));
  assert.ok(developerOps.includes('security_scan'));
  assert.ok(developerOps.length >= 20);
});

test('data transform executes deterministic data operations', async () => {
  const call = async (operation: string, args: Record<string, unknown>) => {
    const response = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'proschool_data_transform', arguments: { operation, ...args } },
    });
    return JSON.parse((response.result as any).content[0].text);
  };
  assert.equal((await call('json_minify', { input: '{ "a": 1 }' })).minified, '{"a":1}');
  assert.deepEqual((await call('csv_to_json', { input: 'name,age\nAna,30' })).json, JSON.stringify([{ name: 'Ana', age: 30 }], null, 2));
  assert.equal((await call('number_base', { input: '255', fromBase: 10, toBase: 16 })).converted.toUpperCase(), 'FF');
  assert.equal((await call('timestamp', { input: '1700000000' })).iso, '2023-11-14T22:13:20.000Z');
  const uuids = (await call('uuid_v4', { count: 3 })).uuids;
  assert.equal(uuids.length, 3);
  assert.match(uuids[0], /^[0-9a-f-]{36}$/);
  const regex = await call('regex_test', { input: 'a1 b2', pattern: '[a-z][0-9]' });
  assert.equal(regex.matchCount, 2);
  assert.equal((await call('sha1', { input: 'abc' })).sha1, 'a9993e364706816aba3e25717850c26c9cd0d89d');
  const diff = await call('line_diff', { input: 'one\ntwo', input2: 'one\nthree' });
  assert.equal(diff.added, 1);
  assert.equal(diff.removed, 1);
  const invalidJson = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'proschool_data_transform', arguments: { operation: 'json_format', input: '{broken' } },
  });
  assert.match(invalidJson.error?.message ?? '', /JSON/i);
});

test('developer tools execute the widened operation set', async () => {
  const call = async (operation: string, input: string) => {
    const response = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'proschool_developer_tools', arguments: { operation, input } },
    });
    return JSON.parse((response.result as any).content[0].text);
  };
  assert.equal((await call('crc32', '123456789')).crc32, 'cbf43926');
  assert.equal((await call('chmod', '755')).symbolic, '-rwxr-xr-x');
  assert.equal((await call('cron', '*/15 9-17 * * 1-5')).valid, true);
  assert.equal((await call('password_entropy', 'Tr0ub4dor&3')).bits > 40, true);
  const scan = await call('security_scan', 'const x = eval("1+1");');
  assert.equal(scan.findings[0].rule, 'CODE-INJECTION');
  assert.equal((await call('code_complexity', 'function a(){ if(x){} }')).cyclomaticComplexity, 2);
});

test('ip intel classifies IPv4/IPv6 and validates CIDR membership without network access', async () => {
  const call = async (args: Record<string, unknown>) => {
    const response = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'proschool_ip_intel', arguments: args },
    });
    return JSON.parse((response.result as any).content[0].text);
  };
  const privateV4 = await call({ ip: '192.168.1.10', cidr: '192.168.1.0/24' });
  assert.equal(privateV4.classification, 'Private (RFC1918 192.168/16)');
  assert.equal(privateV4.inSubnet, true);
  assert.equal(privateV4.subnet.usableHosts, 254);
  const loopbackV6 = await call({ ip: '::1' });
  assert.equal(loopbackV6.classification, 'Loopback (::1)');
  const docV6 = await call({ ip: '2001:db8::5', cidr: '2001:db8::/32' });
  assert.equal(docV6.classification, 'Documentation (2001:db8::/32)');
  assert.equal(docV6.inSubnet, true);
  const invalid = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'proschool_ip_intel', arguments: { ip: '999.1.1.1' } },
  });
  assert.match(invalid.error?.message ?? '', /not a valid IPv4/);
});

test('http request tool blocks private and loopback targets before any network call', async () => {
  const blocked = async (url: string) => {
    const response = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'proschool_http_request', arguments: { url } },
    });
    return response.error?.message ?? '';
  };
  assert.match(await blocked('http://127.0.0.1:8080/admin'), /blocked/);
  assert.match(await blocked('http://localhost/x'), /blocked/);
  assert.match(await blocked('http://10.1.2.3/x'), /blocked/);
  assert.match(await blocked('ftp://example.com/x'), /scheme/);
  assert.match(await blocked('not-a-url'), /Invalid URL/);
});

test('dns lookup validates the domain before contacting a resolver', async () => {
  const response = await handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'proschool_dns_lookup', arguments: { domain: 'not_valid', recordType: 'A' } },
  });
  assert.match(response.error?.message ?? '', /not a valid domain/);
});
