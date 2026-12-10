import {
  Bot,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Globe,
  Link2,
  Play,
  Server,
  Terminal,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import type { PlatformLocale } from '../types/proschool';
import {
  buildStaticMcpEndpoints,
  generateChatbotClientConfig,
  generateLocalHttpMcpServerScript,
  generateOpenApiActionSchema,
  generateRemoteUrlMcpConfig,
  generateStandaloneMcpServerScript,
  generateUniversalChatbotPrompt,
  handleMcpJsonRpc,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_PROMPTS,
  PROSCHOOL_MCP_RESOURCES,
  PROSCHOOL_MCP_TOOLS,
} from '../utils/mcpEngine';

interface McpStudioProps {
  locale?: PlatformLocale;
}

type ClientKind = 'claude' | 'cursor' | 'vscode' | 'windsurf' | 'gemini';
type ConfigViewMode = 'mcp-url' | 'mcp-json' | 'local-http' | 'openapi' | 'server-mjs' | 'prompt';

export function McpStudio({ locale = 'en' }: McpStudioProps) {
  const isHy = locale === 'hy';
  const appOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://proschool.app';
  const endpoints = buildStaticMcpEndpoints(appOrigin);

  const [selectedClient, setSelectedClient] = useState<ClientKind>('cursor');
  const [configMode, setConfigMode] = useState<ConfigViewMode>('mcp-url');
  const [customMcpUrl, setCustomMcpUrl] = useState(endpoints.mcpHttpUrl);
  const [scriptPath, setScriptPath] = useState('~/proschool-mcp/proschool-mcp-server.mjs');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [urlTestStatus, setUrlTestStatus] = useState<{ ok: boolean; label: string; detail: string } | null>(null);
  const [testingUrl, setTestingUrl] = useState(false);

  // Interactive Live JSON-RPC 2.0 Playground State
  const [selectedTool, setSelectedTool] = useState(PROSCHOOL_MCP_TOOLS[0].name);
  const [rpcMethod, setRpcMethod] = useState<'tools/call' | 'tools/list' | 'resources/read' | 'initialize'>('tools/call');
  const [rpcArgsInput, setRpcArgsInput] = useState('{\n  "query": "cellkernel",\n  "limit": 5\n}');
  const [rpcResponse, setRpcResponse] = useState<string>('');
  const [rpcRunning, setRpcRunning] = useState(false);

  const copySnippet = (key: string, value: string) => {
    navigator.clipboard?.writeText(value)?.catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const activeConfigText =
    configMode === 'mcp-url'
      ? generateRemoteUrlMcpConfig(selectedClient, customMcpUrl)
      : configMode === 'mcp-json'
        ? generateChatbotClientConfig(selectedClient, scriptPath)
        : configMode === 'local-http'
          ? generateLocalHttpMcpServerScript(appOrigin)
          : configMode === 'openapi'
            ? generateOpenApiActionSchema(appOrigin)
            : configMode === 'server-mjs'
              ? generateStandaloneMcpServerScript(appOrigin)
              : generateUniversalChatbotPrompt(appOrigin);

  const handleDownloadStandaloneMcp = () => {
    const script = generateStandaloneMcpServerScript(appOrigin);
    const blob = new Blob([script], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proschool-mcp-server.mjs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadLocalHttpBridge = () => {
    const script = generateLocalHttpMcpServerScript(appOrigin);
    const blob = new Blob([script], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proschool-local-http-mcp.mjs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleTestLiveMcpUrl = async () => {
    setTestingUrl(true);
    try {
      const initRes = await fetch(customMcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {},
            clientInfo: { name: 'proschool-mcp-probe', version: '1.0.0' },
          },
        }),
      });
      const sessionId = initRes.headers.get('mcp-session-id') || '';
      const initContentType = initRes.headers.get('content-type') || '';
      if (!initRes.ok || !initContentType.includes('application/json')) {
        const bodyPreview = (await initRes.text()).slice(0, 500);
        throw new Error(`Initialize returned HTTP ${initRes.status} (${initContentType || 'unknown content type'}), not an MCP JSON response. ${bodyPreview}`);
      }
      const initData = await initRes.json();
      if (initData?.jsonrpc !== '2.0' || !initData?.result?.protocolVersion) {
        throw new Error('Initialize response is not a valid MCP JSON-RPC initialize result.');
      }

      const notifRes = await fetch(customMcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'notifications/initialized',
        }),
      });

      const toolsRes = await fetch(customMcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
      });
      const toolsContentType = toolsRes.headers.get('content-type') || '';
      if (!toolsRes.ok || !toolsContentType.includes('application/json')) {
        const bodyPreview = (await toolsRes.text()).slice(0, 500);
        throw new Error(`tools/list returned HTTP ${toolsRes.status} (${toolsContentType || 'unknown content type'}). ${bodyPreview}`);
      }
      const data = await toolsRes.json();
      const count = Array.isArray(data?.result?.tools) ? data.result.tools.length : 0;
      const validToolsResponse = data?.jsonrpc === '2.0' && count > 0;
      const negotiated = initData.result.protocolVersion;
      const ok = initRes.ok && notifRes.ok && toolsRes.ok && validToolsResponse;
      setUrlTestStatus({
        ok,
        label: ok
          ? `HTTP ${toolsRes.status} · MCP Endpoint Verified (v${negotiated})`
          : 'MCP endpoint responded, but protocol verification failed',
        detail: `initialize=${initRes.status}, notify=${notifRes.status}, tools/list=${count} tools${sessionId ? ` · Session=${sessionId.slice(0, 8)}` : ''}`,
      });
      setRpcResponse(JSON.stringify({ initialize: initData, toolsList: data }, null, 2));
    } catch (error) {
      const localFallback = await handleMcpJsonRpc({ jsonrpc: '2.0', id: Date.now(), method: 'tools/list' });
      setUrlTestStatus({
        ok: false,
        label: 'Remote MCP HTTP endpoint is not available',
        detail: `${error instanceof Error ? error.message : 'HTTP verification failed'} Browser-local tools are available only inside this open PROSCHOOL page; they do not make the remote URL an MCP server.`,
      });
      setRpcResponse(JSON.stringify({ remoteError: error instanceof Error ? error.message : 'HTTP verification failed', browserLocalFallback: localFallback }, null, 2));
    } finally {
      setTestingUrl(false);
    }
  };

  const handleToolSelect = (toolName: string) => {
    setSelectedTool(toolName);
    setRpcMethod('tools/call');
    const samples: Record<string, Record<string, unknown>> = {
      proschool_search_catalog: { query: 'rust', limit: 5 },
      proschool_search_sources: { provider: 'openlibrary', query: 'operating systems', limit: 5 },
      proschool_translate_text: { text: 'Hello world', sourceLanguage: 'en', targetLanguage: 'hy' },
      proschool_get_curriculum: { languageId: 'python', stepNumber: 3 },
      proschool_execute_code: { languageId: 'python', code: 'total = 0\nfor i in range(1, 5):\n  total += i\nprint("Sum:", total)' },
      proschool_ide_diagnostics: { fileName: 'src/app.js', content: 'const el = document.getElementById("x");\neval("1+1");' },
      proschool_generate_blueprint: { languageId: 'typescript', frameworkId: 'webrtc-mesh', projectName: 'ai-edge-node' },
      proschool_developer_tools: { operation: 'subnet', input: '10.42.0.0/24' },
      proschool_data_transform: { operation: 'json_to_yaml', input: '{"name": "proschool", "tracks": ["python", "rust"]}' },
      proschool_http_request: { url: 'https://api.github.com/zen', method: 'GET' },
      proschool_dns_lookup: { domain: 'example.com', recordType: 'A', resolver: 'google' },
      proschool_ip_intel: { ip: '192.168.1.10', cidr: '192.168.1.0/24' },
      proschool_ai_train_mlp: { dataset: 'xor', epochs: 80 },
      proschool_verify_credential: { credentialJson: '{"@context":["https://www.w3.org/2018/credentials/v1"],"id":"urn:uuid:demo"}' },
      proschool_get_book: { bookId: 'cellkernel-os', chapterIndex: 1 },
    };
    setRpcArgsInput(JSON.stringify(samples[toolName] ?? {}, null, 2));
  };

  const handleExecuteRpc = async () => {
    setRpcRunning(true);
    try {
      let parsedArgs: Record<string, unknown> = {};
      if (rpcArgsInput.trim()) {
        parsedArgs = JSON.parse(rpcArgsInput);
      }
      const params =
        rpcMethod === 'tools/call'
          ? { name: selectedTool, arguments: parsedArgs }
          : rpcMethod === 'resources/read'
            ? { uri: String(parsedArgs.uri ?? 'proschool://catalog/languages') }
            : {};

      const res = await handleMcpJsonRpc({
        jsonrpc: '2.0',
        id: Date.now(),
        method: rpcMethod,
        params,
      });
      setRpcResponse(JSON.stringify(res, null, 2));
    } catch (err) {
      setRpcResponse(
        JSON.stringify(
          {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: err instanceof Error ? err.message : 'Invalid JSON arguments' },
          },
          null,
          2
        )
      );
    } finally {
      setRpcRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="max-w-3xl">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Model Context Protocol (MCP v{MCP_PROTOCOL_VERSION}) · Real Streamable HTTP &amp; SSE URL
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {isHy
              ? 'PROSCHOOL Իրական MCP URL Սերվեր և ԱԲ Չաթբոթների Կամուրջ'
              : 'PROSCHOOL Live MCP URL Server & Universal Chatbot Bridge'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {isHy
              ? 'Միացրեք համատեղելի MCP կլիենտին իրական Streamable HTTP endpoint-ին՝ /mcp հասցեով։ Static hosting-ը ինքնուրույն չի կարող սպասարկել արտաքին MCP POST հարցումներ։'
              : 'Connect a compatible MCP client to the Streamable HTTP endpoint at /mcp. Static hosting alone cannot serve external MCP POST requests.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="mcp-download-server-btn"
            onClick={handleDownloadStandaloneMcp}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>stdio Server (.mjs)</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadLocalHttpBridge}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Server className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Local HTTP Bridge (.mjs)</span>
          </button>
        </div>
      </div>

      {/* Live Direct Static MCP URL Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
              <Link2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{isHy ? 'Ուղիղ Միացվող MCP Սերվերի URL Հասցե' : 'Live Connectable MCP Server URL'}</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isHy
                ? 'Պատճենեք այս URL-ը Cursor, Claude, VS Code, Windsurf կամ ցանկացած MCP կլիենտի մեջ — սերվերը վերադարձնում է վավեր initialize և tools/list պատասխաններ։'
                : 'Served live over HTTP POST/GET/SSE at /mcp and /mcp/sse — paste the URL directly into Cursor, Claude, VS Code, or any MCP client.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="mcp-test-url-btn"
            onClick={handleTestLiveMcpUrl}
            disabled={testingUrl}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{testingUrl ? 'Testing URL...' : 'Test Live /mcp URL'}</span>
          </button>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { id: 'http', label: 'Primary MCP HTTP URL', val: endpoints.mcpHttpUrl },
            { id: 'sse', label: 'MCP SSE Stream URL', val: endpoints.mcpSseUrl },
            { id: 'openapi', label: 'ChatGPT OpenAPI Schema URL', val: endpoints.openApiUrl },
            { id: 'manifest', label: 'Static Discovery Manifest', val: endpoints.manifestUrl },
          ].map((item) => (
            <div
              key={item.id}
              className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>{item.label}</span>
                <button
                  type="button"
                  onClick={() => copySnippet(`ep-${item.id}`, item.val)}
                  className="font-mono text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  {copiedKey === `ep-${item.id}` ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="mt-1 truncate font-mono text-xs text-slate-900 dark:text-emerald-300" title={item.val}>
                {item.val}
              </div>
            </div>
          ))}
        </div>

        {urlTestStatus && (
          <div
            data-testid="mcp-url-test-status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <span className="font-semibold">{urlTestStatus.label}</span>
            <span className="font-mono text-[11px]">{urlTestStatus.detail}</span>
          </div>
        )}
      </div>

      {/* Left/Right Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Column 1: Setup for ANY AI Chatbot */}
        <div className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Bot className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Connect to Any AI Chatbot</span>
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {PROSCHOOL_MCP_TOOLS.length} Tools · {PROSCHOOL_MCP_RESOURCES.length} Resources · {PROSCHOOL_MCP_PROMPTS.length} Prompts
            </span>
          </div>

          {/* Target AI Client Selector */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'cursor', label: 'Cursor IDE' },
                { id: 'vscode', label: 'VS Code Copilot' },
                { id: 'claude', label: 'Claude Desktop' },
                { id: 'windsurf', label: 'Windsurf' },
                { id: 'gemini', label: 'Gemini CLI' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedClient(c.id);
                  if (configMode !== 'mcp-url' && configMode !== 'mcp-json') {
                    setConfigMode('mcp-url');
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedClient === c.id && (configMode === 'mcp-url' || configMode === 'mcp-json')
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Export Format Switcher */}
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            {(
              [
                { id: 'mcp-url', label: 'MCP URL Config', Icon: Link2 },
                { id: 'mcp-json', label: 'Local stdio Config', Icon: FileCode2 },
                { id: 'local-http', label: 'Localhost HTTP Bridge', Icon: Server },
                { id: 'openapi', label: 'ChatGPT OpenAPI 3.1', Icon: Globe },
                { id: 'server-mjs', label: 'Node.js stdio', Icon: Terminal },
                { id: 'prompt', label: 'Universal Prompt', Icon: Code2 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setConfigMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  configMode === id
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {configMode === 'mcp-url' && (
            <div>
              <label htmlFor="mcp-endpoint-url-input" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Target Static MCP Endpoint URL (Browser Service Worker or Localhost Bridge)
              </label>
              <input
                id="mcp-endpoint-url-input"
                type="url"
                value={customMcpUrl}
                onChange={(e) => setCustomMcpUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
              />
            </div>
          )}

          {configMode === 'mcp-json' && (
            <div>
              <label htmlFor="mcp-script-path" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Local Path to Downloaded proschool-mcp-server.mjs
              </label>
              <input
                id="mcp-script-path"
                type="text"
                value={scriptPath}
                onChange={(e) => setScriptPath(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
              />
            </div>
          )}

          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] text-slate-400">
              <span className="font-mono">
                {configMode === 'mcp-url'
                  ? `${selectedClient}.url.mcp.json`
                  : configMode === 'mcp-json'
                    ? `${selectedClient}.stdio.mcp.json`
                    : configMode === 'local-http'
                      ? 'proschool-local-http-mcp.mjs (Localhost Node HTTP Bridge)'
                      : configMode === 'openapi'
                        ? 'openapi-chatgpt-action.json'
                        : configMode === 'server-mjs'
                          ? 'proschool-mcp-server.mjs (Node >=18 zero-deps)'
                          : 'universal-chatbot-system-prompt.txt'}
              </span>
              <button
                type="button"
                onClick={() => copySnippet('active-cfg', activeConfigText)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 font-mono text-[11px] text-emerald-300 hover:border-emerald-500"
              >
                {copiedKey === 'active-cfg' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedKey === 'active-cfg' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="max-h-72 w-full overflow-x-auto whitespace-pre-wrap break-words p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">
              {activeConfigText}
            </pre>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs break-words text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <strong>Web Agent &amp; Static URL Gateways:</strong> PROSCHOOL intercepts{' '}
            <code className="font-mono text-emerald-700 dark:text-emerald-400">/mcp</code> via Service Worker, accepts{' '}
            <code className="font-mono">?mcp_method=tools/list</code> query URLs, exposes{' '}
            <code className="font-mono">window.PROSCHOOL_MCP</code>, and responds to{' '}
            <code className="font-mono break-all">window.postMessage(&#123; channel: &quot;proschool-mcp&quot;, ... &#125;)</code>.
          </div>
        </div>

        {/* Column 2: Live Interactive JSON-RPC 2.0 MCP Playground */}
        <div className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Wrench className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Live JSON-RPC 2.0 Tool Playground</span>
            </h3>
            <button
              type="button"
              data-testid="mcp-run-rpc-btn"
              onClick={handleExecuteRpc}
              disabled={rpcRunning}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{rpcRunning ? 'Executing...' : 'Send JSON-RPC Call'}</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mcp-method-select" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                MCP JSON-RPC Method
              </label>
              <select
                id="mcp-method-select"
                value={rpcMethod}
                onChange={(e) => setRpcMethod(e.target.value as typeof rpcMethod)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="tools/call">tools/call</option>
                <option value="tools/list">tools/list</option>
                <option value="resources/read">resources/read</option>
                <option value="initialize">initialize</option>
              </select>
            </div>

            <div>
              <label htmlFor="mcp-tool-select" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Target PROSCHOOL MCP Tool
              </label>
              <select
                id="mcp-tool-select"
                value={selectedTool}
                onChange={(e) => handleToolSelect(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PROSCHOOL_MCP_TOOLS.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mcp-args-input" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              JSON Arguments Payload
            </label>
            <textarea
              id="mcp-args-input"
              rows={5}
              value={rpcArgsInput}
              onChange={(e) => setRpcArgsInput(e.target.value)}
              spellCheck={false}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>Live JSON-RPC 2.0 Output</span>
              {rpcResponse && (
                <button
                  type="button"
                  onClick={() => copySnippet('rpc-res', rpcResponse)}
                  className="font-mono text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  {copiedKey === 'rpc-res' ? 'Copied Output' : 'Copy JSON'}
                </button>
              )}
            </div>
            <pre
              data-testid="mcp-rpc-output"
              className="max-h-60 min-h-[120px] w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300"
            >
              {rpcResponse || 'Click "Send JSON-RPC Call" to invoke PROSCHOOL MCP in real time...'}
            </pre>
          </div>
        </div>
      </div>

      {/* Registered MCP Capabilities Directory */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
          Exposed MCP Tool Inventory ({PROSCHOOL_MCP_TOOLS.length})
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PROSCHOOL_MCP_TOOLS.map((tool) => (
            <button
              key={tool.name}
              type="button"
              onClick={() => handleToolSelect(tool.name)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                selectedTool === tool.name
                  ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <div className="truncate font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {tool.name}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {tool.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
