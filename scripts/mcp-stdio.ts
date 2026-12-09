import readline from 'node:readline';
import { handleMcpJsonRpc, isMcpNotification } from '../src/utils/mcpEngine';
import { executeLocalWorkspaceTool, LOCAL_WORKSPACE_TOOL } from './localWorkspace';

const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

function writeMessage(message: unknown) {
  process.stdout.write(JSON.stringify(message) + '\n');
}

async function processLocalRequest(request: Parameters<typeof handleMcpJsonRpc>[0]) {
  if (request.method === 'tools/call' && request.params?.name === LOCAL_WORKSPACE_TOOL.name) {
    const id = request.id ?? null;
    try {
      const args = (request.params.arguments ?? {}) as Record<string, unknown>;
      const data = await executeLocalWorkspaceTool(args);
      return { jsonrpc: '2.0' as const, id, result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] } };
    } catch (error) {
      return {
        jsonrpc: '2.0' as const,
        id,
        result: { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : 'Local workspace operation failed.' }] },
      };
    }
  }

  const response = await handleMcpJsonRpc(request, { allowCodeExecution: false }) as any;
  if (request.method === 'tools/list' && response.result?.tools) {
    response.result.tools = [...response.result.tools, LOCAL_WORKSPACE_TOOL];
  }
  if (request.method === 'initialize' && response.result) {
    response.result.instructions = `${response.result.instructions ?? ''} A local-only proschool_local_workspace tool is available in this stdio process for guarded file access and fixed read-only diagnostics.`;
  }
  return response;
}

for await (const line of input) {
  if (!line.trim()) continue;
  let payload: unknown;
  try {
    payload = JSON.parse(line);
  } catch {
    writeMessage({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: expected one JSON-RPC message per line.' },
    });
    continue;
  }

  try {
    if (Array.isArray(payload)) {
      const responses = [];
      for (const request of payload) {
        if (isMcpNotification(request)) {
          await processLocalRequest(request as Parameters<typeof handleMcpJsonRpc>[0]);
        } else {
          responses.push(await processLocalRequest(request as Parameters<typeof handleMcpJsonRpc>[0]));
        }
      }
      if (responses.length) writeMessage(responses);
    } else if (isMcpNotification(payload)) {
      await processLocalRequest(payload as Parameters<typeof handleMcpJsonRpc>[0]);
    } else {
      writeMessage(await processLocalRequest(payload as Parameters<typeof handleMcpJsonRpc>[0]));
    }
  } catch (error) {
    writeMessage({
      jsonrpc: '2.0',
      id: (payload as { id?: string | number | null } | null)?.id ?? null,
      error: { code: -32603, message: error instanceof Error ? error.message : 'Local MCP error' },
    });
  }
}
