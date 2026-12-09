# PROSCHOOL MCP HTTP deployment

The browser application is a static Vite/PWA build. A static host can serve the UI and service worker, but it cannot execute an HTTP JSON-RPC POST handler. Returning `index.html` with HTTP 200 from `/mcp` is not an MCP server.

## Vercel deployment (Node.js Function)

This repository includes a stateless Streamable HTTP MCP handler at `api/mcp.ts` and rewrites for the public MCP routes. Deploy the repository to Vercel with the included `vercel.json` and the normal Vite build command. No database, API key, Cloudflare Worker, or persistent session store is needed for the current local-catalog tools.

After deployment, verify:

- `GET /mcp.json` returns JSON discovery metadata.
- `POST /mcp` with an MCP `initialize` request returns JSON-RPC, not HTML.
- `POST /mcp` with `tools/list` returns the registered tools.
- `POST /mcp` with `tools/call` runs a catalog tool.
- `GET /mcp` may return 405 because this stateless server does not expose server-initiated SSE streams. MCP clients should use Streamable HTTP POST.

Example initialize request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-06-18",
    "capabilities": {},
    "clientInfo": { "name": "mcp-client", "version": "1.0.0" }
  }
}
```

## Static hosting limitation

GitHub Pages, ordinary static hosting, and the current AI Studio static deployment cannot execute `api/mcp.ts`. The frontend's in-browser MCP bridge is useful to the running page, but it is not a publicly reachable remote MCP server for external clients. Keep the static site for the UI/PWA and point external MCP clients to the deployed function origin.

## Security and scope

The public HTTP endpoint intentionally omits `proschool_execute_code` from `tools/list`. That code runner remains available only in the browser IDE, where execution stays on the user's device. Do not expose `new Function`-based browser execution in a Node.js server process.

The endpoint exposes the tools already registered in `src/utils/mcpEngine.ts`. Code execution capabilities must remain sandboxed; do not expose arbitrary host shell execution through a public unauthenticated endpoint. Add authentication and per-user quotas before adding tools that access private files, networks, accounts, or external write operations.


## Local MCP without an HTTP server

If you do not want hosting, a remote server, a Worker, a domain, or cloud deployment, use the stdio transport on the computer where PROSCHOOL is installed:

```bash
npm install
npm run mcp:stdio
```

Configure a local MCP client to launch the repository command. Example configuration (replace the path with the actual repository folder):

```json
{
  "mcpServers": {
    "proschool": {
      "command": "npm",
      "args": ["run", "mcp:stdio"],
      "cwd": "C:\\Users\\YOUR_USER\\Proschool"
    }
  }
}
```

The stdio transport reads one JSON-RPC message per line and writes protocol responses to stdout. Diagnostic messages must go to stderr. The local transport exposes the same safe tools as the remote HTTP endpoint; server-side code execution remains disabled. This option does not make MCP remotely accessible over the internet.


### Local workspace and safe command tools

The stdio server additionally exposes `proschool_local_workspace`. Its workspace root is the configured `cwd` (or `PROSCHOOL_WORKSPACE` environment variable). It can:

- list workspace files and directories;
- read text files up to 2 MB;
- search literal text in a bounded set of workspace files;
- create or overwrite a text file up to 1 MB only when `confirmWrite=true` is supplied, and require `confirmOverwrite=true` for an existing file;
- run a fixed read-only set of diagnostics: Git status/diff/log and Node/Python/Bun version checks.

It deliberately has no delete operation and no arbitrary shell-string execution. Paths are restricted to the configured workspace, symbolic links and Git/build folders are rejected, credential files such as `.env` and private keys are hidden, and the tool is not exposed by the remote HTTP MCP endpoint. This is a safer starting point for local computer workflows; it is not unrestricted operating-system control.
