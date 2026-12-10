import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  generateOpenApiActionSchema,
  handleMcpJsonRpc,
  isMcpNotification,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_PROMPTS,
  PROSCHOOL_MCP_RESOURCES,
  PROSCHOOL_MCP_TOOLS,
} from '../src/utils/mcpEngine.ts';

type VercelRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[]>;
};
type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (value: unknown) => VercelResponse;
};

export const config = {
  api: { bodyParser: { sizeLimit: '2mb' } },
};

function sendJson(res: VercelResponse, status: number, value: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

function setCors(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Last-Event-Id'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, Content-Type');
  res.setHeader('Cache-Control', 'no-store');
}

function getOrigin(req: VercelRequest) {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  return host ? `${proto}://${host}` : '';
}

async function processPayload(payload: unknown) {
  if (Array.isArray(payload)) {
    const responses: unknown[] = [];
    for (const item of payload) {
      if (isMcpNotification(item)) {
        await handleMcpJsonRpc(item as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false });
      } else {
        responses.push(await handleMcpJsonRpc(item as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false }));
      }
    }
    return responses.length ? { notificationOnly: false, body: responses } : { notificationOnly: true, body: null };
  }

  if (isMcpNotification(payload)) {
    await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false });
    return { notificationOnly: true, body: null };
  }

  return {
    notificationOnly: false,
    body: await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false }),
  };
}

/**
 * Stateless MCP Streamable HTTP endpoint for Vercel's Node.js Functions runtime.
 * No database, API key, Worker, or persistent session store is required.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCors(res);
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const query = req.query || {};
  if (method === 'GET' && query.manifest === '1') {
    const origin = getOrigin(req);
    sendJson(res, 200, {
      name: 'proschool-mcp',
      version: '3.0.0',
      protocolVersion: MCP_PROTOCOL_VERSION,
      server: { url: `${origin}/mcp` },
      endpoints: { streamableHttp: `${origin}/mcp`, tools: `${origin}/mcp/tools` },
      capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } },
    });
    return;
  }

  if (method === 'GET' && query.tools === '1') {
    sendJson(res, 200, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      serverInfo: { name: 'proschool-mcp', version: '3.0.0' },
      tools: PROSCHOOL_MCP_TOOLS.filter((tool) => tool.name !== 'proschool_execute_code'),
      resources: PROSCHOOL_MCP_RESOURCES,
      prompts: PROSCHOOL_MCP_PROMPTS,
    });
    return;
  }

  if (method === 'GET' && query.openapi === '1') {
    const origin = getOrigin(req);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(generateOpenApiActionSchema(origin));
    return;
  }

  if (method === 'GET') {
    // Streamable HTTP GET is an optional server-initiated SSE stream. This server
    // does not advertise server-initiated messages, so it correctly returns 405.
    res.setHeader('Allow', 'POST, OPTIONS, DELETE');
    sendJson(res, 405, { error: 'This MCP endpoint accepts JSON-RPC POST requests. Use /mcp.json for discovery.' });
    return;
  }

  if (method === 'DELETE') {
    res.statusCode = 200;
    res.end();
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, DELETE, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let payload = req.body;
  if (payload === undefined && typeof (req as any).on === 'function') {
    const chunks: Buffer[] = [];
    for await (const chunk of req as any) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    try {
      payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
  }

  if (!payload || typeof payload !== 'object') {
    sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Expected a JSON-RPC 2.0 object or batch.' } });
    return;
  }

  try {
    const result = await processPayload(payload);
    if (result.notificationOnly) {
      res.statusCode = 202;
      res.end();
      return;
    }

    const acceptsSse = String(req.headers.accept || '').includes('text/event-stream') &&
      !String(req.headers.accept || '').includes('application/json');
    if (acceptsSse) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.end(`event: message\\ndata: ${JSON.stringify(result.body)}\\n\\n`);
      return;
    }

    sendJson(res, 200, result.body);
  } catch (error) {
    sendJson(res, 500, {
      jsonrpc: '2.0',
      id: (payload as { id?: string | number | null }).id ?? null,
      error: { code: -32603, message: error instanceof Error ? error.message : 'Internal MCP error' },
    });
  }
}
