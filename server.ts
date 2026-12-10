import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

// Allow importing workspace TypeScript modules cleanly under both `node server.ts` and `tsx server.ts`
await import('tsx/esm/api')
  .then(({ register }) => {
    register();
  })
  .catch(() => {
    // Already running inside tsx or precompiled runtime
  });

const {
  generateOpenApiActionSchema,
  handleMcpJsonRpc,
  isMcpNotification,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_PROMPTS,
  PROSCHOOL_MCP_RESOURCES,
  PROSCHOOL_MCP_TOOLS,
  SUPPORTED_MCP_VERSIONS,
} = await import('./src/utils/mcpEngine.ts');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const sseSessions = new Map<string, { res: Response; heartbeat: NodeJS.Timeout }>();
const streamableSessions = new Set<string>();

function applyMcpCors(res: Response, sessionId?: string) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Last-Event-Id'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, Content-Type');
  if (sessionId) {
    res.setHeader('Mcp-Session-Id', sessionId);
  }
}

async function processMcpPayload(
  payload: unknown
): Promise<{ isAllNotifications: boolean; responseBody: unknown }> {
  if (Array.isArray(payload)) {
    const responses = [];
    for (const item of payload) {
      if (isMcpNotification(item)) {
        await handleMcpJsonRpc(item, { allowCodeExecution: false });
        continue;
      }
      responses.push(await handleMcpJsonRpc(item, { allowCodeExecution: false }));
    }
    if (responses.length === 0) {
      return { isAllNotifications: true, responseBody: null };
    }
    return { isAllNotifications: false, responseBody: responses };
  }

  if (isMcpNotification(payload)) {
    await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false });
    return { isAllNotifications: true, responseBody: null };
  }

  const singleRes = await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false });
  return { isAllNotifications: false, responseBody: singleRes };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // CORS preflight for all MCP and manifest paths
  app.options(['/mcp', '/mcp/', '/mcp/*', '/mcp.json', '/.well-known/mcp.json'], (_req, res) => {
    applyMcpCors(res);
    res.status(204).end();
  });

  // Discovery manifests with live origin URLs
  app.get(['/mcp.json', '/.well-known/mcp.json'], (req, res) => {
    applyMcpCors(res);
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
    const origin = `${proto}://${host}`;
    res.json({
      name: 'proschool-mcp',
      version: '3.0.0',
      protocolVersion: MCP_PROTOCOL_VERSION,
      supportedVersions: SUPPORTED_MCP_VERSIONS,
      mcpVersion: MCP_PROTOCOL_VERSION,
      server: {
        name: 'proschool-mcp',
        url: `${origin}/mcp`,
        sseUrl: `${origin}/mcp/sse`,
        messagesUrl: `${origin}/mcp/messages`,
        openApiUrl: `${origin}/mcp/openapi.json`,
      },
      endpoints: {
        streamableHttp: `${origin}/mcp`,
        mcpHttp: `${origin}/mcp`,
        mcpSse: `${origin}/mcp/sse`,
        mcpMessages: `${origin}/mcp/messages`,
        mcpRpc: `${origin}/mcp/rpc`,
        tools: `${origin}/mcp/tools`,
        openApiAction: `${origin}/mcp/openapi.json`,
      },
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
      tools: PROSCHOOL_MCP_TOOLS,
    });
  });

  app.get('/mcp/tools', (_req, res) => {
    applyMcpCors(res);
    res.json({
      protocolVersion: MCP_PROTOCOL_VERSION,
      serverInfo: { name: 'proschool-mcp', version: '3.0.0' },
      tools: PROSCHOOL_MCP_TOOLS,
    });
  });

  app.get('/mcp/openapi.json', (req, res) => {
    applyMcpCors(res);
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
    const origin = `${proto}://${host}`;
    try {
      res.json(JSON.parse(generateOpenApiActionSchema(origin)));
    } catch {
      res.type('application/json').send(generateOpenApiActionSchema(origin));
    }
  });

  // Streamable HTTP MCP Endpoint (GET)
  app.get(['/mcp', '/mcp/'], async (req, res) => {
    const queryMethod = req.query.method as string | undefined;
    const sessionId = (req.headers['mcp-session-id'] as string) || crypto.randomUUID();
    applyMcpCors(res, sessionId);

    if (queryMethod) {
      const result = await handleMcpJsonRpc({
        jsonrpc: '2.0',
        id: 1,
        method: queryMethod,
        params: {},
      }, { allowCodeExecution: false });
      res.json(result);
      return;
    }

    const accept = String(req.headers.accept || '');
    const prefersSseOnly = accept.includes('text/event-stream') && !accept.includes('application/json');

    if (prefersSseOnly) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Mcp-Session-Id': sessionId,
      });
      res.write(': proschool-mcp streamable-http sse connected\n\n');
      const hb = setInterval(() => {
        if (!res.writableEnded) res.write(': ping\n\n');
      }, 20_000);
      req.on('close', () => {
        clearInterval(hb);
      });
      return;
    }

    res.json({
      jsonrpc: '2.0',
      name: 'proschool-mcp',
      protocolVersion: MCP_PROTOCOL_VERSION,
      supportedVersions: SUPPORTED_MCP_VERSIONS,
      transport: ['streamable-http', 'http-sse'],
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
      toolsCount: PROSCHOOL_MCP_TOOLS.length,
      resourcesCount: PROSCHOOL_MCP_RESOURCES.length,
      promptsCount: PROSCHOOL_MCP_PROMPTS.length,
      tools: PROSCHOOL_MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    });
  });

  // Streamable HTTP MCP Endpoint (POST) — handles initialize, notifications/initialized, tools/list, tools/call, etc.
  app.post(['/mcp', '/mcp/', '/mcp/rpc'], async (req, res) => {
    let sessionId = req.headers['mcp-session-id'] as string | undefined;
    const body = req.body;

    if (!body || typeof body !== 'object') {
      applyMcpCors(res, sessionId);
      res.status(400).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: expected JSON-RPC 2.0 object or array' },
      });
      return;
    }

    const isInit = !Array.isArray(body) && (body as { method?: string }).method === 'initialize';
    if (isInit || !sessionId) {
      sessionId = sessionId || crypto.randomUUID();
      streamableSessions.add(sessionId);
    }

    applyMcpCors(res, sessionId);

    const { isAllNotifications, responseBody } = await processMcpPayload(body);
    if (isAllNotifications) {
      res.status(202).end();
      return;
    }

    const accept = String(req.headers.accept || '');
    const clientRequestsSseStream =
      accept.includes('text/event-stream') && !accept.includes('application/json');

    if (clientRequestsSseStream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Access-Control-Allow-Origin': '*',
        'Mcp-Session-Id': sessionId,
      });
      res.write(`event: message\ndata: ${JSON.stringify(responseBody)}\n\n`);
      res.end();
      return;
    }

    res.status(200).json(responseBody);
  });

  app.delete(['/mcp', '/mcp/'], (req, res) => {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;
    if (sessionId) streamableSessions.delete(sessionId);
    applyMcpCors(res, sessionId);
    res.status(200).json({ ok: true, closed: sessionId ?? null });
  });

  // Legacy MCP HTTP+SSE Transport (2024-11-05): GET /mcp/sse + POST /mcp/messages
  app.get('/mcp/sse', (req, res) => {
    const sessionId = crypto.randomUUID();
    applyMcpCors(res, sessionId);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Mcp-Session-Id': sessionId,
    });

    res.write(`event: endpoint\ndata: /mcp/messages?sessionId=${sessionId}\n\n`);

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 20_000);

    sseSessions.set(sessionId, { res, heartbeat });

    req.on('close', () => {
      clearInterval(heartbeat);
      sseSessions.delete(sessionId);
    });
  });

  app.post('/mcp/messages', async (req, res) => {
    const sessionId = String(req.query.sessionId || req.headers['mcp-session-id'] || '');
    applyMcpCors(res, sessionId || undefined);

    const { isAllNotifications, responseBody } = await processMcpPayload(req.body);
    const activeSse = sessionId ? sseSessions.get(sessionId) : undefined;

    if (activeSse && !activeSse.res.writableEnded) {
      if (!isAllNotifications && responseBody) {
        activeSse.res.write(`event: message\ndata: ${JSON.stringify(responseBody)}\n\n`);
      }
      res.status(202).end();
      return;
    }

    if (isAllNotifications) {
      res.status(202).end();
      return;
    }
    res.status(200).json(responseBody);
  });

  // Frontend Vite dev middleware or production static files
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PROSCHOOL server + live MCP URL listening on http://0.0.0.0:${PORT}/mcp`);
  });
}

startServer();
