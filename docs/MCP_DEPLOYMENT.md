# PROSCHOOL MCP HTTP deployment

The browser application is a static Vite/PWA build. A static host can serve the UI and service worker, but it cannot execute an HTTP JSON-RPC POST handler. Returning `index.html` with HTTP 200 from `/mcp` is not an MCP server.

## Cloudflare deployment (Worker + static assets)

On Cloudflare, `api/mcp.ts` (a Vercel-style Node function) cannot run. This repository instead ships a web-standard Cloudflare Worker endpoint plus a `wrangler.jsonc` that serves the static Vite/PWA build and the live MCP endpoint from the same domain:

- `worker/index.ts` — Worker entry (default `fetch` handler only, as required by workerd).
- `worker/mcp-worker.ts` — full Streamable HTTP MCP implementation on `Request`/`Response` web APIs: `POST /mcp` JSON-RPC (single, batch, notifications → 202, SSE-accepting clients), `GET /mcp?manifest=1` / `?tools=1` / `?openapi=1`, CORS, 2 MB body guard, and the same no-remote-code-execution policy as every other transport.
- `wrangler.jsonc` — serves `./dist` as static assets with single-page-application fallback and routes `/mcp`, `/mcp/*`, `/mcp.json`, and `/.well-known/mcp.json` to the Worker first.

Deploy (requires a Cloudflare account login):

```bash
npm install
npm run deploy:cf
```

Develop locally against the real workerd runtime:

```bash
npm run cf:dev
```

After deployment, verify:

- `GET /mcp?manifest=1` returns JSON discovery metadata.
- `POST /mcp` with an MCP `initialize` request returns JSON-RPC, not HTML.
- `POST /mcp` with `tools/list` returns the registered tools.
- `POST /mcp` with `tools/call` executes a tool (e.g. `proschool_dns_lookup`).
- Any other path serves the static app with SPA fallback (`index.html`).

Then point Cursor, Claude, VS Code, Windsurf, or any MCP client at `https://<your-worker>.workers.dev/mcp` (or your custom domain).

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

GitHub Pages, ordinary static hosting, and the current AI Studio static deployment cannot execute `api/mcp.ts`. Use the Cloudflare Worker deployment above for a hosted live endpoint, or the downloadable standalone/bridge servers for zero-host use. The frontend's in-browser MCP bridge is useful to the running page, but it is not a publicly reachable remote MCP server for external clients. Keep the static site for the UI/PWA and point external MCP clients to the deployed function origin.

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


### Professional toolset (server v3.0.0)

The MCP server registers the following tools; all of them are pure functions or guarded network calls, so they also work from the static site's in-browser bridge and from the downloadable standalone server:

- `proschool_search_catalog`, `proschool_search_sources`, `proschool_translate_text`, `proschool_get_curriculum`, `proschool_get_book` — learning and research catalog tools.
- `proschool_execute_code` — browser/IDE-only sandboxed runner (removed from every remote HTTP tool list).
- `proschool_ide_diagnostics`, `proschool_generate_blueprint`, `proschool_verify_credential`, `proschool_ai_train_mlp` — static analysis, scaffolding, credential, and ML tools.
- `proschool_developer_tools` — 23 stateless operations: SHA-256, Base64/hex/binary/HTML encodings, slugify, Morse, CRC32, FNV-1a64, chmod, cron, password entropy, XML/SQL formatting, security scanning, code complexity, IPv4 subnets, Shannon entropy, JWT decoding.
- `proschool_data_transform` — 26 operations: JSON format/validate/minify, JSON↔YAML, JSON↔CSV, TypeScript interfaces, URL parsing/encoding, regex testing, UUID v4, timestamps, WCAG color contrast, number bases, line diffs, HTML→JSX, CSS→SCSS, API client snippets, Caesar/Vigenère/XOR ciphers, SHA-1/384/512.
- `proschool_http_request` — guarded HTTP(S) inspector: method allowlist, loopback/private-IP blocking, timeout, response-size cap.
- `proschool_dns_lookup` — DNS-over-HTTPS (Google or Cloudflare) for A/AAAA/CNAME/MX/TXT/NS/SOA records.
- `proschool_ip_intel` — offline IPv4/IPv6 classification and CIDR membership with subnet details.

### Local workspace and safe command tools

The stdio server additionally exposes `proschool_local_workspace`. Its workspace root is the configured `cwd` (or `PROSCHOOL_WORKSPACE` environment variable). It can:

- list workspace files and directories;
- read text files up to 2 MB;
- search literal text in a bounded set of workspace files;
- create or overwrite a text file up to 1 MB only when `confirmWrite=true` is supplied, and require `confirmOverwrite=true` for an existing file;
- inspect file metadata (`file_stat`) and bounded directory trees (`directory_tree`, depth ≤ 4);
- read the project's npm scripts (`package_scripts`);
- run an npm script only when it is already defined in `package.json` **and** `confirmRun=true` is supplied (`run_npm_script`), with a 10-minute timeout and capped output;
- report platform, CPU, memory, Node version, and Git branch (`env_info`);
- run a fixed read-only set of diagnostics: Git status/diff/log and Node/Python/Bun version checks.

It deliberately has no delete operation and no arbitrary shell-string execution. Paths are restricted to the configured workspace, symbolic links and Git/build folders are rejected, credential files such as `.env` and private keys are hidden, and the tool is not exposed by the remote HTTP MCP endpoint. This is a safer starting point for local computer workflows; it is not unrestricted operating-system control.

### Downloadable zero-install servers

MCP Studio can download two self-contained scripts that execute the developer, data-transform, HTTP, DNS, and IP tools locally without installing PROSCHOOL:

- **stdio Server (.mjs)** — drop into Claude Desktop, Cursor, VS Code, Windsurf, or Gemini CLI as a stdio server.
- **Local HTTP Bridge (.mjs)** — run `node proschool-local-http-mcp.mjs` and point any MCP client at `http://127.0.0.1:8787/mcp`; it binds to loopback only.

Both scripts are generated from `src/utils/mcpEngine.ts` (`generateStandaloneMcpServerScript` / `generateLocalHttpMcpServerScript`) and share one tool runtime, so their behavior matches the full engine for the supported operations.
