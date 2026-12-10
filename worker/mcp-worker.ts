import {
  generateOpenApiActionSchema,
  handleMcpJsonRpc,
  isMcpNotification,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_PROMPTS,
  PROSCHOOL_MCP_RESOURCES,
  PROSCHOOL_MCP_TOOLS,
  SUPPORTED_MCP_VERSIONS,
} from '../src/utils/mcpEngine';

export const WORKER_VERSION = '3.0.0';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, Last-Event-Id',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Content-Type',
  'Cache-Control': 'no-store',
};

function jsonResponse(value: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...extraHeaders },
  });
}

function textResponse(body: string, status: number, contentType: string): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': contentType, ...CORS_HEADERS },
  });
}

function requestOrigin(request: Request): string {
  try {
    return new URL(request.url).origin;
  } catch {
    return '';
  }
}

export async function processMcpPayload(payload: unknown): Promise<{ notificationOnly: boolean; body: unknown }> {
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

export async function handleMcpRequest(request: Request): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const origin = requestOrigin(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (method === 'GET') {
    if (url.searchParams.get('manifest') === '1') {
      return jsonResponse({
        name: 'proschool-mcp',
        version: WORKER_VERSION,
        protocolVersion: MCP_PROTOCOL_VERSION,
        supportedVersions: SUPPORTED_MCP_VERSIONS,
        server: { url: `${origin}/mcp` },
        endpoints: { streamableHttp: `${origin}/mcp`, tools: `${origin}/mcp?tools=1` },
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
      });
    }
    if (url.searchParams.get('tools') === '1') {
      return jsonResponse({
        protocolVersion: MCP_PROTOCOL_VERSION,
        serverInfo: { name: 'proschool-mcp', version: WORKER_VERSION },
        tools: PROSCHOOL_MCP_TOOLS.filter((tool) => tool.name !== 'proschool_execute_code'),
        resources: PROSCHOOL_MCP_RESOURCES,
        prompts: PROSCHOOL_MCP_PROMPTS,
      });
    }
    if (url.searchParams.get('openapi') === '1') {
      return textResponse(generateOpenApiActionSchema(origin), 200, 'application/json; charset=utf-8');
    }
    return jsonResponse(
      { error: 'This MCP endpoint accepts JSON-RPC POST requests. Use /mcp?manifest=1 for discovery.' },
      405,
      { Allow: 'POST, OPTIONS, DELETE' }
    );
  }

  if (method === 'DELETE') {
    return new Response(null, { status: 200, headers: CORS_HEADERS });
  }

  if (method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST, DELETE, OPTIONS' });
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > 2 * 1024 * 1024) {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request body exceeds the 2 MB limit.' } },
      413
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  }

  if (!payload || typeof payload !== 'object') {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Expected a JSON-RPC 2.0 object or batch.' } },
      400
    );
  }

  try {
    const result = await processMcpPayload(payload);
    if (result.notificationOnly) {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    const acceptsSse =
      String(request.headers.get('accept') || '').includes('text/event-stream') &&
      !String(request.headers.get('accept') || '').includes('application/json');
    if (acceptsSse) {
      return new Response(`event: message\ndata: ${JSON.stringify(result.body)}\n\n`, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          ...CORS_HEADERS,
        },
      });
    }
    return jsonResponse(result.body);
  } catch (error) {
    return jsonResponse({
      jsonrpc: '2.0',
      id: (payload as { id?: string | number | null }).id ?? null,
      error: { code: -32603, message: error instanceof Error ? error.message : 'Internal MCP error' },
    }, 500);
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    return handleMcpRequest(request);
  },
};
