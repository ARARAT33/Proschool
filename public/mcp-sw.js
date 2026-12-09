/* PROSCHOOL Browser Service Worker MCP Fallback (v2025-03-26 / v2024-11-05)
 * Used ONLY when deployed to static hosts without Express server.ts.
 * Supports initialize negotiation, notifications/initialized (202), tools/list, and tools/call.
 */
const MCP_VERSION = '2025-03-26';
const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05', '2024-10-07'];
const SERVER_INFO = {
  name: 'proschool-mcp',
  version: '2.1.0',
  transport: 'static-service-worker-http',
};

const STATIC_TOOLS = [
  {
    name: 'proschool_search_catalog',
    description: 'Search PROSCHOOL across 1,020+ languages, 100K+ developer tools, books, AI modules, and labs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword (e.g. rust, cellkernel, sha256)' },
        limit: { type: 'number', description: 'Maximum results (1-20)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'proschool_get_curriculum',
    description: 'Retrieve full 6.0 ECTS academic curriculum and runnable code for any language.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: { type: 'string', description: 'Language ID or name (e.g. python, rust, cellkernel-c)' },
        stepNumber: { type: 'number', description: 'Optional lesson step 1..10' },
      },
      required: ['languageId'],
    },
  },
  {
    name: 'proschool_execute_code',
    description: 'Execute deterministic JavaScript, TypeScript, Python, or SQL snippets and return output.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: { type: 'string', enum: ['python', 'javascript', 'typescript', 'sql'], description: 'Language runtime' },
        code: { type: 'string', description: 'Source code to execute' },
      },
      required: ['languageId', 'code'],
    },
  },
  {
    name: 'proschool_ide_diagnostics',
    description: 'Run static security & syntax diagnostics across source files.',
    inputSchema: {
      type: 'object',
      properties: {
        fileName: { type: 'string', description: 'Virtual file path' },
        content: { type: 'string', description: 'Code contents to audit' },
      },
      required: ['fileName', 'content'],
    },
  },
  {
    name: 'proschool_generate_blueprint',
    description: 'Synthesize a multi-file architecture scaffold from 4.45B+ combinatorial blueprints.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: { type: 'string', description: 'Primary language' },
        frameworkId: { type: 'string', description: 'Framework identifier' },
        projectName: { type: 'string', description: 'Generated slug' },
      },
      required: ['languageId'],
    },
  },
  {
    name: 'proschool_developer_tools',
    description: 'Invoke cryptography, CIDR subnet, JWT, SQL format, and entropy utilities.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: { type: 'string', enum: ['sha256', 'base64', 'subnet', 'entropy', 'jwt', 'sql_format'], description: 'Operation' },
        input: { type: 'string', description: 'Input value' },
      },
      required: ['operation', 'input'],
    },
  },
  {
    name: 'proschool_ai_train_mlp',
    description: 'Train a zero-server Multi-Layer Perceptron neural network and return BCE loss & accuracy.',
    inputSchema: {
      type: 'object',
      properties: {
        dataset: { type: 'string', enum: ['xor', 'circle', 'spiral', 'linear'], description: 'Dataset name' },
        epochs: { type: 'number', description: 'Training epochs (10-300)' },
      },
      required: ['dataset'],
    },
  },
  {
    name: 'proschool_verify_credential',
    description: 'Cryptographically verify a PROSCHOOL W3C Verifiable Credential JSON-LD certificate.',
    inputSchema: {
      type: 'object',
      properties: {
        credentialJson: { type: 'string', description: 'Serialized Verifiable Credential JSON' },
      },
      required: ['credentialJson'],
    },
  },
  {
    name: 'proschool_get_book',
    description: 'Read chapters, code examples, and formal formulas from PROSCHOOL Engineering Monographs & Textbooks.',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string', description: 'Book slug or keyword (e.g. cellkernel-os, algorithms-mastery)' },
        chapterIndex: { type: 'number', description: 'Optional 1-based chapter index' },
      },
    },
  },
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, Last-Event-Id',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
};

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function forwardToLiveWindowClient(rpcRequest) {
  const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!clientsList || clientsList.length === 0) return null;

  const target = clientsList[0];
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 1500);
    channel.port1.onmessage = (ev) => {
      clearTimeout(timer);
      resolve(ev.data || null);
    };
    target.postMessage(
      { channel: 'proschool-mcp-sw', request: rpcRequest },
      [channel.port2]
    );
  });
}

async function handleStaticFallbackRpc(req) {
  const id = req && req.id !== undefined ? req.id : null;
  const method = req && req.method;

  if (method && (method.startsWith('notifications/') || method === 'initialized')) {
    return null;
  }

  if (method === 'initialize') {
    const requested = req.params && req.params.protocolVersion;
    const version = SUPPORTED_VERSIONS.includes(requested) ? requested : MCP_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } },
        serverInfo: SERVER_INFO,
      },
    };
  }
  if (method === 'ping' || method === 'logging/setLevel') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: STATIC_TOOLS } };
  }
  if (method === 'resources/templates/list') {
    return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
  }
  if (method === 'tools/call') {
    const name = req.params && req.params.name;
    const args = (req.params && req.params.arguments) || {};
    if (name === 'proschool_developer_tools' && args.operation === 'base64') {
      const bytes = new TextEncoder().encode(String(args.input || ''));
      let bin = '';
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify({ base64: btoa(bin) }, null, 2) }] },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                tool: name,
                args,
                handledBy: 'proschool-mcp-service-worker-static',
                note: 'Responded directly from zero-server static Service Worker /mcp endpoint.',
              },
              null,
              2
            ),
          },
        ],
      },
    };
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + String(method) } };
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname;
  const isMcpEndpoint =
    pathname === '/mcp' ||
    pathname === '/mcp/' ||
    pathname === '/mcp/rpc' ||
    pathname === '/mcp/tools' ||
    pathname === '/mcp/sse';

  if (!isMcpEndpoint) return;

  if (event.request.method === 'OPTIONS') {
    event.respondWith(new Response(null, { status: 204, headers: CORS_HEADERS }));
    return;
  }

  if (pathname === '/mcp/sse') {
    const endpointEvent = `event: endpoint\ndata: ${self.location.origin}/mcp\n\n`;
    event.respondWith(
      new Response(endpointEvent, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      })
    );
    return;
  }

  if (event.request.method === 'GET') {
    const rpcMethod = url.searchParams.get('method') || (pathname === '/mcp/tools' ? 'tools/list' : 'initialize');
    const rpcReq = { jsonrpc: '2.0', id: 1, method: rpcMethod, params: {} };
    event.respondWith(
      (async () => {
        try {
          return await fetch(event.request);
        } catch {
          const live = await forwardToLiveWindowClient(rpcReq);
          const body = live || (await handleStaticFallbackRpc(rpcReq));
          return new Response(JSON.stringify(body, null, 2), { status: 200, headers: CORS_HEADERS });
        }
      })()
    );
    return;
  }

  if (event.request.method === 'POST') {
    const cloned = event.request.clone();
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(event.request);
          if (networkRes.ok || networkRes.status === 202) {
            return networkRes;
          }
        } catch {
          // Offline / static hosting fallback below
        }

        let rpcReq;
        try {
          rpcReq = await cloned.json();
        } catch {
          return new Response(
            JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }),
            { status: 400, headers: CORS_HEADERS }
          );
        }
        if (rpcReq && (!('id' in rpcReq) || (rpcReq.method && rpcReq.method.startsWith('notifications/')))) {
          return new Response(null, { status: 202, headers: CORS_HEADERS });
        }
        const live = await forwardToLiveWindowClient(rpcReq);
        const body = live || (await handleStaticFallbackRpc(rpcReq));
        return new Response(JSON.stringify(body, null, 2), { status: 200, headers: CORS_HEADERS });
      })()
    );
  }
});
