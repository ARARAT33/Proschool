# PROSCHOOL

PROSCHOOL is a browser-first software learning and engineering workspace. It combines programming lessons, a local IDE/playground, developer utilities, source research, an engineering-book reader, and a safe local plugin marketplace.

## Working product areas

- **Learning:** catalogued programming-language tracks, lessons, exercises, and local progress.
- **IDE and tools:** browser-side code exercises, project scaffolds, diagnostics, and developer utilities.
- **Translation:** browser-based MyMemory translation for provider-supported language pairs, with UTF-8-safe chunking and daily quota feedback.
- **Books and research:** in-platform engineering monographs plus searches against Open Library, Google Books, Crossref, and Wikipedia. Users can also add a custom JSON search endpoint and search supported text/code files locally.
- **Plugins:** 30 starter declarative plugins run in the browser using an explicit operation allowlist. They cannot execute generated JavaScript, access the shell, read the filesystem, or make network requests.
- **PWA:** installable web app with offline precaching, including the plugin registry.
- **MCP:** a full professional computer/network toolkit over MCP — 15 tools including guarded HTTP inspection, DNS-over-HTTPS, offline IPv4/IPv6 + CIDR analysis, a 26-operation data-transform suite (JSON/YAML/CSV/regex/UUID/hashes/diff), and 23 developer utilities (subnets, JWT, chmod, cron, security scan). Ships as a local stdio server (`npm run mcp:stdio`), a stateless HTTP function adapter for Node.js-capable deployments, and zero-dependency downloadable stdio/localhost-HTTP servers for pure static hosting.

## Run locally

Requirements: Node.js 22+ (or Bun) and package installation.

```bash
npm install
npm run dev
```

Build and verify:

```bash
npm run lint
npm test
npm run build
```

## MCP setup

- **No-host local MCP (full toolset + local workspace):** run `npm run mcp:stdio` and configure your MCP client to launch that command from this repository folder. See [MCP deployment](docs/MCP_DEPLOYMENT.md).
- **Static hosting / zero install:** download the **stdio Server (.mjs)** or **Local HTTP Bridge (.mjs)** from MCP Studio. Both execute the developer, data-transform, HTTP, DNS, and IP tools locally with zero npm dependencies and no server-side code.
- **Cloudflare (recommended for static hosting + live MCP):** the repo ships a Cloudflare Worker MCP endpoint (`worker/`) with `wrangler.jsonc` serving the static PWA build and the live `/mcp` Streamable HTTP endpoint from the same domain. Deploy with `npm run deploy:cf`; develop locally with `npm run cf:dev`. See [MCP deployment](docs/MCP_DEPLOYMENT.md).
- **Remote MCP (Vercel):** alternatively deploy the included `api/mcp.ts` Node.js Function with the included `vercel.json`. Static hosts such as GitHub Pages and the current AI Studio static deployment cannot execute MCP POST requests.
- Remote MCP deliberately does not expose the browser code runner. Arbitrary code execution is kept in the user's browser IDE and is not executed inside a public Node.js function.

## Plugin factory

The optional hourly workflow is in `.github/workflows/plugin-factory.yml`. Add a repository Actions secret named `GEMINI_API_KEY` to enable it. The default model is `gemini-3.5-flash-lite`; you can override it with the `GEMINI_MODEL` repository variable. The workflow validates each declarative plugin and only updates the JSON registry. See [Plugin system](docs/PLUGIN_SYSTEM.md).

The workflow can skip runs when no key is configured, the API quota is unavailable, or the generated plugin is invalid or duplicated. Gemini free-tier access is account- and project-dependent.

## Important boundaries

PROSCHOOL is not yet a universal remote computer-control agent. A web page cannot safely or reliably perform arbitrary operating-system shell commands, install software, or control other applications without a permissioned local agent. The local stdio MCP transport is the foundation for that direction; any future shell/filesystem actions must use explicit permissions, confirmation for destructive operations, and an auditable allowlist.

Custom web sources must permit browser CORS access. File search currently reads text and code formats locally; it does not upload files to a server or parse arbitrary binary/PDF files.
