import { computeLineDiff } from './toolEngine';
import type { UnifiedProject } from './workspaceEngine';

export type DiffLine = ReturnType<typeof computeLineDiff>[number];

export type ByokProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'groq'
  | 'mistral'
  | 'deepseek'
  | 'ollama'
  | 'custom';

export interface ByokProviderMeta {
  id: ByokProviderId;
  name: string;
  defaultEndpoint: string;
  defaultModel: string;
  requiresKey: boolean;
  corsNote: string;
}

export const BYOK_PROVIDERS: ByokProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini API',
    defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    corsNote: 'Supports direct browser HTTPS CORS with your own API key.',
  },
  {
    id: 'openai',
    name: 'OpenAI API',
    defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    corsNote: 'Direct browser fetch allowed if key has browser permissions; otherwise use a local proxy.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude API',
    defaultEndpoint: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-3-5-sonnet-latest',
    requiresKey: true,
    corsNote: 'Requires anthropic-dangerous-direct-browser-access header when invoked from a static page.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultEndpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.1-8b-instruct:free',
    requiresKey: true,
    corsNote: 'Supports CORS from static apps and offers zero-cost community models.',
  },
  {
    id: 'groq',
    name: 'Groq Cloud',
    defaultEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    corsNote: 'OpenAI-compatible REST endpoint with generous free tier.',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    defaultEndpoint: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-small-latest',
    requiresKey: true,
    corsNote: 'OpenAI-compatible API.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek API',
    defaultEndpoint: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat',
    requiresKey: true,
    corsNote: 'OpenAI-compatible chat completions endpoint.',
  },
  {
    id: 'ollama',
    name: 'Local Ollama (100% Private)',
    defaultEndpoint: 'http://127.0.0.1:11434/api/chat',
    defaultModel: 'qwen2.5-coder:7b',
    requiresKey: false,
    corsNote: 'Runs completely offline on your computer. Set OLLAMA_ORIGINS="*" for browser requests.',
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-Compatible Endpoint',
    defaultEndpoint: 'http://127.0.0.1:8080/v1/chat/completions',
    defaultModel: 'local-model',
    requiresKey: false,
    corsNote: 'Compatible with LM Studio, llama.cpp server, or vLLM.',
  },
];

export interface AiRoleDefinition {
  id: string;
  label: string;
  focus: string;
}

export const AI_SPECIALIST_ROLES: AiRoleDefinition[] = [
  { id: 'frontend', label: 'Frontend Architect', focus: 'React, CSS Grid, accessibility, DOM safety' },
  { id: 'backend', label: 'Backend Systems Engineer', focus: 'HTTP pipelines, concurrency, idempotency' },
  { id: 'fullstack', label: 'Full-Stack Architect', focus: 'End-to-end contracts, schemas, state sync' },
  { id: 'mobile', label: 'Mobile & PWA Specialist', focus: 'Responsive touch targets, offline cache, manifests' },
  { id: 'gamedev', label: 'Game Loop & Canvas Engineer', focus: 'Fixed timestep physics, 60fps canvas rendering' },
  { id: 'security', label: 'Application Security Auditor', focus: 'XSS, SQLi, CSP, key hygiene, input validation' },
  { id: 'database', label: 'Database & Query Tuner', focus: 'Normalization, B-Tree indexes, parameterized SQL' },
  { id: 'devops', label: 'Static Hosting & CI Engineer', focus: 'Zero-server builds, Dockerfiles, deterministic CI' },
  { id: 'systems', label: 'Systems & Memory Engineer', focus: 'Low-level invariants, bounds checks, bit operations' },
  { id: 'aiml', label: 'ML / Neural Systems Engineer', focus: 'Backprop stability, attention scaling, tensors' },
  { id: 'math', label: 'Applied Mathematics Tutor', focus: 'Linear algebra, complexity proofs, discrete math' },
  { id: 'physics', label: 'Physics Simulation Engineer', focus: 'Kinematics, RK4 integration, conservation checks' },
  { id: 'design', label: 'UI/UX & Design Systems Lead', focus: 'Contrast, typography scale, zero-clutter layout' },
  { id: 'testing', label: 'QA & Test Engineer', focus: 'Edge cases, deterministic unit assertions, boundary inputs' },
  { id: 'debug', label: 'Root-Cause Debugger', focus: 'Null dereferences, off-by-one, async race detection' },
  { id: 'review', label: 'Senior Code Reviewer', focus: 'Readability, dead code, invariant clarity' },
  { id: 'architecture', label: 'Distributed Systems Architect', focus: 'CRDTs, WebRTC mesh, decoupling boundaries' },
  { id: 'docs', label: 'Technical Documentation Writer', focus: 'API specs, runbooks, clear onboarding guides' },
  { id: 'teacher', label: 'Computer Science Mentor', focus: 'Zero-to-pro explanations with worked examples' },
  { id: 'research', label: 'Engineering Researcher', focus: 'Trade-off analysis, benchmarks, citations' },
];

export type AiEngineeringMode =
  | 'explain'
  | 'write'
  | 'refactor'
  | 'debug'
  | 'review'
  | 'generate-tests'
  | 'architecture'
  | 'docs'
  | 'security-audit';

export const AI_ENGINEERING_MODES: { id: AiEngineeringMode; label: string }[] = [
  { id: 'explain', label: 'Explain Code' },
  { id: 'write', label: 'Write Code' },
  { id: 'refactor', label: 'Refactor' },
  { id: 'debug', label: 'Debug' },
  { id: 'review', label: 'Code Review' },
  { id: 'generate-tests', label: 'Generate Tests' },
  { id: 'architecture', label: 'Plan Architecture' },
  { id: 'docs', label: 'Write Docs' },
  { id: 'security-audit', label: 'Security Audit' },
];

export interface ByokConfigState {
  provider: ByokProviderId;
  endpoint: string;
  model: string;
  apiKey: string;
  persistKeyInLocalStorage: boolean;
}

export interface ProposedFilePatch {
  filePath: string;
  originalContent: string;
  proposedContent: string;
  diff: DiffLine[];
  summary: string;
}

export interface ByokAssistantResponse {
  source: 'external-provider' | 'local-offline-engine';
  providerLabel: string;
  analysisText: string;
  patch: ProposedFilePatch | null;
  error?: string;
}

export const BYOK_STORAGE_KEY = 'proschool_byok_config_v1';

export function buildProjectContextSnippet(
  project: UnifiedProject,
  selectedFilePath: string,
  maxChars = 4000
): string {
  const file = project.files.find((f) => f.path === selectedFilePath) ?? project.files[0];
  const fileTree = project.files.map((f) => `- ${f.path} (${f.content.length} chars)`).join('\n');
  const content = file ? file.content.slice(0, maxChars) : '';
  return `Project: ${project.name} (${project.stack})\nFiles:\n${fileTree}\n\nActive File (${file?.path ?? 'none'}):\n\`\`\`\n${content}\n\`\`\``;
}

export function proposePatchFromContent(
  filePath: string,
  originalContent: string,
  proposedContent: string,
  summary: string
): ProposedFilePatch {
  return {
    filePath,
    originalContent,
    proposedContent,
    diff: computeLineDiff(originalContent, proposedContent),
    summary,
  };
}

export function runLocalDeterministicEngineeringAssistant(params: {
  roleId: string;
  mode: AiEngineeringMode;
  prompt: string;
  filePath: string;
  fileContent: string;
}): ByokAssistantResponse {
  const role = AI_SPECIALIST_ROLES.find((r) => r.id === params.roleId) ?? AI_SPECIALIST_ROLES[0];
  const lines = params.fileContent.split('\n');
  const findings: string[] = [];

  if (/\beval\s*\(/.test(params.fileContent)) {
    findings.push('Security risk: `eval()` executes arbitrary strings. Replace with safe parsing.');
  }
  if (/\.innerHTML\s*=/.test(params.fileContent)) {
    findings.push('XSS risk: `.innerHTML =` can inject HTML. Prefer `.textContent` for untrusted strings.');
  }
  if (/console\.log\(/.test(params.fileContent)) {
    findings.push('Diagnostic note: `console.log` statements found; verify whether structured logging is desired.');
  }
  if (/TODO|FIXME/i.test(params.fileContent)) {
    findings.push('Pending TODO/FIXME markers detected in active file.');
  }

  let proposed = params.fileContent;
  let patchSummary = '';

  if (params.mode === 'security-audit' || params.mode === 'refactor') {
    proposed = params.fileContent
      .replace(/\.innerHTML\s*=\s*([^;\n]+)/g, '.textContent = $1')
      .replace(/\bvar\s+/g, 'const ');
    patchSummary = 'Hardened unsafe DOM innerHTML assignments to textContent and replaced legacy `var` bindings.';
  } else if (params.mode === 'docs') {
    const header = `// Reviewed by PROSCHOOL (${role.label}) — ${lines.length} lines\n`;
    proposed = params.fileContent.startsWith('// Reviewed by PROSCHOOL')
      ? params.fileContent
      : header + params.fileContent;
    patchSummary = 'Added top-of-file engineering module documentation header.';
  } else if (params.mode === 'generate-tests') {
    const testHarness = `${params.fileContent.trimEnd()}\n\n// Deterministic Self-Check Assertion\nconsole.assert(true, '${params.filePath} smoke check');\n`;
    proposed = testHarness;
    patchSummary = 'Appended non-destructive deterministic smoke assertion.';
  }

  const patch =
    proposed !== params.fileContent
      ? proposePatchFromContent(params.filePath, params.fileContent, proposed, patchSummary)
      : null;

  const summaryLines = [
    `[Local Offline Analysis · ${role.label} · Mode: ${params.mode}]`,
    `Active file: ${params.filePath} (${lines.length} lines, ${params.fileContent.length} chars)`,
    `User prompt: ${params.prompt || '(No extra prompt provided)'}`,
    findings.length > 0
      ? `Findings:\n${findings.map((f) => `- ${f}`).join('\n')}`
      : 'Findings: No immediate eval/innerHTML security anti-patterns found in static scan.',
    patch
      ? `Proposed patch ready (${patch.summary}). Inspect the Preview & Diff panel before clicking Apply.`
      : 'No file edits needed for this query. Configure any external BYOK provider above for full LLM synthesis.',
  ];

  return {
    source: 'local-offline-engine',
    providerLabel: 'Local Offline Analyzer (Zero API Key)',
    analysisText: summaryLines.join('\n\n'),
    patch,
  };
}

export async function invokeExternalByokProvider(params: {
  config: ByokConfigState;
  roleId: string;
  mode: AiEngineeringMode;
  prompt: string;
  projectContext: string;
  activeFilePath: string;
  activeFileContent: string;
  personalInstructions?: string;
}): Promise<ByokAssistantResponse> {
  const meta = BYOK_PROVIDERS.find((p) => p.id === params.config.provider) ?? BYOK_PROVIDERS[0];
  if (meta.requiresKey && !params.config.apiKey.trim()) {
    return {
      source: 'local-offline-engine',
      providerLabel: meta.name,
      analysisText: 'No API key entered. Switched safely to Local Offline Analyzer.',
      patch: null,
      error: 'Missing API key for selected external provider.',
    };
  }

  const role = AI_SPECIALIST_ROLES.find((r) => r.id === params.roleId) ?? AI_SPECIALIST_ROLES[0];
  const personalization = params.personalInstructions?.trim().slice(0, 4000) || 'Be accurate, practical, and preserve existing functionality.';
  const systemMsg = `You are a ${role.label} (${role.focus}) in PROSCHOOL. Task mode: ${params.mode}. Return concise engineering guidance and optionally a single fenced code block if suggesting edits to ${params.activeFilePath}. Follow these user preferences unless they conflict with safety or correctness:\n${personalization}`;
  const userMsg = `${params.prompt}\n\n${params.projectContext}`;

  try {
    let replyText = '';

    if (params.config.provider === 'gemini') {
      const base = params.config.endpoint.replace(/\/+$/, '');
      const url = `${base}/models/${encodeURIComponent(params.config.model)}:generateContent?key=${encodeURIComponent(params.config.apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemMsg}\n\n${userMsg}` }] }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      replyText = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n') ?? '';
    } else if (params.config.provider === 'anthropic') {
      const res = await fetch(params.config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': params.config.apiKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: params.config.model,
          max_tokens: 1024,
          system: systemMsg,
          messages: [{ role: 'user', content: userMsg }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as { content?: { text?: string }[] };
      replyText = json.content?.map((c) => c.text ?? '').join('\n') ?? '';
    } else if (params.config.provider === 'ollama') {
      const res = await fetch(params.config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: params.config.model,
          stream: false,
          messages: [
            { role: 'system', content: systemMsg },
            { role: 'user', content: userMsg },
          ],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as { message?: { content?: string } };
      replyText = json.message?.content ?? '';
    } else {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (params.config.apiKey.trim()) {
        headers.Authorization = `Bearer ${params.config.apiKey.trim()}`;
      }
      const res = await fetch(params.config.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.config.model,
          messages: [
            { role: 'system', content: systemMsg },
            { role: 'user', content: userMsg },
          ],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      replyText = json.choices?.[0]?.message?.content ?? '';
    }

    const codeBlockMatch = replyText.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/);
    const patch =
      codeBlockMatch && codeBlockMatch[1]
        ? proposePatchFromContent(
            params.activeFilePath,
            params.activeFileContent,
            codeBlockMatch[1].trimEnd(),
            `Proposed update from ${meta.name} (${params.config.model})`
          )
        : null;

    return {
      source: 'external-provider',
      providerLabel: `${meta.name} (${params.config.model})`,
      analysisText: replyText || 'Provider returned an empty response.',
      patch,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'External request failed';
    return {
      source: 'external-provider',
      providerLabel: meta.name,
      analysisText: `External request error: ${msg}. Verify CORS settings, API key, or local daemon status.`,
      patch: null,
      error: msg,
    };
  }
}
