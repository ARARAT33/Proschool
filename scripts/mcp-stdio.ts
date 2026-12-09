import readline from 'node:readline';
import { handleMcpJsonRpc, isMcpNotification } from '../src/utils/mcpEngine';

const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

function writeMessage(message: unknown) {
  process.stdout.write(JSON.stringify(message) + '\n');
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
          await handleMcpJsonRpc(request, { allowCodeExecution: false });
        } else {
          responses.push(await handleMcpJsonRpc(request, { allowCodeExecution: false }));
        }
      }
      if (responses.length) writeMessage(responses);
    } else if (isMcpNotification(payload)) {
      await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false });
    } else {
      writeMessage(await handleMcpJsonRpc(payload as Parameters<typeof handleMcpJsonRpc>[0], { allowCodeExecution: false }));
    }
  } catch (error) {
    writeMessage({
      jsonrpc: '2.0',
      id: (payload as { id?: string | number | null } | null)?.id ?? null,
      error: { code: -32603, message: error instanceof Error ? error.message : 'Local MCP error' },
    });
  }
}
