import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { ENGINEERING_BOOKS_CATALOG } from '../data/booksCatalog';
import { AI_CURRICULUM_MODULES, createMlpNetwork, generateAiDataset, trainMlpBatch } from './aiStudioEngine';
import { getBookForMcp } from './booksEngine';
import { verifyVerifiableCredentialJson } from './examEngine';
import { runMultiLanguageScript } from './codeRunner';
import { synthesizeCombinatorialProject } from './combinatorialEngine';
import { sha256HexSync } from './frontierLabEngine';
import { runIdeStaticDiagnostics } from './ideEngine';
import { searchPlatform } from './searchEngine';
import { translateWithMyMemory } from './translationEngine';
import {
  analyzeShannonEntropy,
  calculateSubnet,
  decodeJwtToken,
  formatSqlQuery,
  utf8ToBase64,
} from './toolEngine';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface McpPromptDefinition {
  name: string;
  description: string;
  arguments: { name: string; description: string; required?: boolean }[];
}

export interface McpJsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const SUPPORTED_MCP_VERSIONS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
  '2024-10-07',
] as const;

export function negotiateMcpProtocolVersion(requested?: unknown): string {
  if (typeof requested === 'string' && (SUPPORTED_MCP_VERSIONS as readonly string[]).includes(requested)) {
    return requested;
  }
  return MCP_PROTOCOL_VERSION;
}

export function isMcpNotification(request: unknown): boolean {
  if (!request || typeof request !== 'object') return false;
  const req = request as { id?: unknown; method?: unknown };
  if (typeof req.method === 'string' && (req.method.startsWith('notifications/') || req.method === 'initialized')) {
    return true;
  }
  return !('id' in req) || req.id === undefined;
}

export const PROSCHOOL_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'proschool_search_catalog',
    description:
      `Search the current PROSCHOOL catalog of ${LANGUAGES_CATALOG.length} programming-language tracks and ${TOOLS_CATALOG.length} developer utilities, plus books, AI modules, algorithms, embeds, and security labs.`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword (e.g. rust, dijkstra, sha256, attention)' },
        limit: { type: 'number', description: 'Maximum results (1-20)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'proschool_search_sources',
    description: 'Search selected public book and scholarly catalogs (Open Library, Google Books, or Crossref) and return source links, authors, publication dates, and descriptions.',
    inputSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', description: 'Public source catalog to query', enum: ['openlibrary', 'googlebooks', 'crossref', 'wikipedia'] },
        query: { type: 'string', description: 'Book title, author, subject, DOI topic, or research phrase' },
        limit: { type: 'number', description: 'Maximum results (1-20)' },
      },
      required: ['provider', 'query'],
    },
  },
  {
    name: 'proschool_translate_text',
    description: 'Translate text through MyMemory for supported language pairs. A single request is limited to 5,000 characters; provider daily quotas and pair coverage apply.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Text to translate (up to 5,000 characters)' },
        sourceLanguage: { type: 'string', description: 'Source ISO language code, e.g. en, hy, ru' },
        targetLanguage: { type: 'string', description: 'Target ISO language code, e.g. en, hy, ru' },
      },
      required: ['text', 'sourceLanguage', 'targetLanguage'],
    },
  },
  {
    name: 'proschool_get_curriculum',
    description:
      'Retrieve the available lesson outline, difficulty, complexity notes, common pitfalls, and starter code for a catalogued programming language.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: { type: 'string', description: 'Language ID or name (e.g. python, rust, typescript, sql)' },
        stepNumber: { type: 'number', description: 'Optional lesson step 1..10 (omit for syllabus overview)' },
      },
      required: ['languageId'],
    },
  },
  {
    name: 'proschool_execute_code',
    description:
      'Run supported JavaScript, TypeScript, Python, or SQL snippets in the local browser sandbox. Remote MCP endpoints disable code execution for server safety.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: {
          type: 'string',
          description: 'Runtime language identifier',
          enum: ['python', 'javascript', 'typescript', 'sql'],
        },
        code: { type: 'string', description: 'Source code or SQL query to run' },
      },
      required: ['languageId', 'code'],
    },
  },
  {
    name: 'proschool_ide_diagnostics',
    description:
      'Run static AST/regex security & syntax diagnostics across code files (detects eval, XSS sinks, delimiter mismatches, unsafe SQL mutations, missing alt attributes).',
    inputSchema: {
      type: 'object',
      properties: {
        fileName: { type: 'string', description: 'Virtual file path (e.g. src/app.js, query.sql)' },
        content: { type: 'string', description: 'File contents to audit' },
      },
      required: ['fileName', 'content'],
    },
  },
  {
    name: 'proschool_generate_blueprint',
    description:
      'Generate a multi-file project scaffold from the available language, framework, and architecture presets.',
    inputSchema: {
      type: 'object',
      properties: {
        languageId: { type: 'string', description: 'Primary stack language (e.g. typescript, rust, python, go)' },
        frameworkId: { type: 'string', description: 'Framework ID (e.g. webrtc-mesh, react-vite, fastapi)' },
        projectName: { type: 'string', description: 'Generated project folder slug' },
      },
      required: ['languageId'],
    },
  },
  {
    name: 'proschool_developer_tools',
    description:
      'Invoke stateless cryptography, networking, SQL formatting, and entropy developer utilities.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          description: 'Tool operation',
          enum: ['sha256', 'base64', 'subnet', 'entropy', 'jwt', 'sql_format'],
        },
        input: { type: 'string', description: 'Payload string, IPv4 CIDR, JWT, or SQL query' },
      },
      required: ['operation', 'input'],
    },
  },
  {
    name: 'proschool_ai_train_mlp',
    description:
      'Train a zero-server Multi-Layer Perceptron (MLP) neural network in deterministic browser/local memory and report BCE loss + accuracy.',
    inputSchema: {
      type: 'object',
      properties: {
        dataset: {
          type: 'string',
          description: 'Classification dataset',
          enum: ['xor', 'circle', 'spiral', 'linear'],
        },
        epochs: { type: 'number', description: 'Training epochs (10-300)' },
      },
      required: ['dataset'],
    },
  },
  {
    name: 'proschool_verify_credential',
    description:
      'Verify a PROSCHOOL W3C Verifiable Credential (.vc.json) Honours diploma structure and SHA-256 tamper integrity digest.',
    inputSchema: {
      type: 'object',
      properties: {
        credentialJson: { type: 'string', description: 'JSON string of the .vc.json Verifiable Credential' },
      },
      required: ['credentialJson'],
    },
  },
  {
    name: 'proschool_get_book',
    description:
      'Read PROSCHOOL Engineering Books & Monographs (CellKernel OS Architecture, GitOps Edge CDNs, Algorithms, Deep Learning, Compilers, Databases, WebRTC CRDTs) with runnable examples and formal formulas.',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string', description: 'Book slug or keyword (e.g. cellkernel-os, gitops-edge-cdn, deep-learning-math)' },
        chapterIndex: { type: 'number', description: 'Optional 1-based chapter index' },
      },
    },
  },
];

export const PROSCHOOL_MCP_RESOURCES: McpResourceDefinition[] = [
  {
    uri: 'proschool://catalog/languages',
    name: `PROSCHOOL ${LANGUAGES_CATALOG.length} Programming Language Tracks`,
    description: 'Metadata and lesson outlines for the programming-language tracks available in this catalog.',
    mimeType: 'application/json',
  },
  {
    uri: 'proschool://catalog/books',
    name: 'PROSCHOOL Engineering Monographs & Textbooks Index',
    description: 'Titles, categories, and chapter counts for the engineering monographs included in this application.',
    mimeType: 'application/json',
  },
  {
    uri: 'proschool://catalog/tools',
    name: `PROSCHOOL ${TOOLS_CATALOG.length} Developer Utilities`,
    description: 'Featured cryptography, network, CSS, data, and AST utilities.',
    mimeType: 'application/json',
  },
  {
    uri: 'proschool://curriculum/ects-standard',
    name: 'PROSCHOOL Curriculum Assessment Metadata',
    description: 'In-platform learning-credit labels and assessment metadata. This is not an external accreditation.',
    mimeType: 'application/json',
  },
];

export const PROSCHOOL_MCP_PROMPTS: McpPromptDefinition[] = [
  {
    name: 'teach_ects_lesson',
    description: 'Teach a dense Computer Science concept with Big-O cost, memory model, pitfalls, and live verified execution via PROSCHOOL.',
    arguments: [
      { name: 'language', description: 'Target language (e.g. rust, python)', required: true },
      { name: 'step', description: 'Lesson step 1..10', required: false },
    ],
  },
  {
    name: 'security_code_audit',
    description: 'Perform a full static diagnostic and OWASP security review using proschool_ide_diagnostics and proschool_developer_tools.',
    arguments: [
      { name: 'code', description: 'Source code snippet to audit', required: true },
    ],
  },
  {
    name: 'study_engineering_book',
    description: 'Walk through chapters, invariants, and runnable proofs from PROSCHOOL Engineering Monographs.',
    arguments: [
      { name: 'bookId', description: 'Monograph ID (e.g. cellkernel-os)', required: true },
    ],
  },
];

export async function handleMcpJsonRpc(
  request: McpJsonRpcRequest,
  options: { allowCodeExecution?: boolean } = {}
): Promise<McpJsonRpcResponse> {
  const id = request?.id ?? null;
  if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 Request' },
    };
  }

  if (request.method.startsWith('notifications/') || request.method === 'initialized') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  const params = (request.params ?? {}) as Record<string, unknown>;

  switch (request.method) {
    case 'initialize': {
      const negotiatedVersion = negotiateMcpProtocolVersion(params.protocolVersion);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: negotiatedVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
            logging: {},
          },
          serverInfo: {
            name: 'proschool-mcp',
            version: '2.1.0',
          },
          instructions:
            options.allowCodeExecution === false
              ? 'PROSCHOOL remote MCP endpoint. Code execution is disabled remotely. Use proschool_search_catalog, proschool_search_sources, proschool_translate_text, proschool_get_curriculum, proschool_get_book, proschool_ide_diagnostics, proschool_generate_blueprint, proschool_developer_tools, proschool_ai_train_mlp, and proschool_verify_credential.'
              : 'PROSCHOOL in-browser MCP bridge. Use proschool_search_catalog, proschool_search_sources, proschool_translate_text, proschool_get_curriculum, proschool_get_book, proschool_execute_code, proschool_ide_diagnostics, proschool_generate_blueprint, proschool_developer_tools, proschool_ai_train_mlp, and proschool_verify_credential.',
        },
      };
    }

    case 'ping': {
      return { jsonrpc: '2.0', id, result: { ok: true, mode: 'proschool-mcp-live' } };
    }

    case 'logging/setLevel': {
      return { jsonrpc: '2.0', id, result: {} };
    }

    case 'tools/list': {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: options.allowCodeExecution === false ? PROSCHOOL_MCP_TOOLS.filter((tool) => tool.name !== 'proschool_execute_code') : PROSCHOOL_MCP_TOOLS },
      };
    }

    case 'resources/list': {
      return {
        jsonrpc: '2.0',
        id,
        result: { resources: PROSCHOOL_MCP_RESOURCES },
      };
    }

    case 'resources/templates/list': {
      return {
        jsonrpc: '2.0',
        id,
        result: { resourceTemplates: [] },
      };
    }

    case 'resources/read': {
      const uri = String(params.uri ?? '');
      if (uri === 'proschool://catalog/languages') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  {
                    totalLanguages: LANGUAGES_CATALOG.length,
                    totalLessons: LANGUAGES_CATALOG.length * 10,
                    sample: LANGUAGES_CATALOG.slice(0, 20).map((l) => ({
                      id: l.id,
                      name: l.name,
                      category: l.categoryLabel,
                      difficulty: l.difficulty,
                      runnerMode: l.runnerMode,
                    })),
                  },
                  null,
                  2
                ),
              },
            ],
          },
        };
      }
      if (uri === 'proschool://catalog/books') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  {
                    totalBooks: ENGINEERING_BOOKS_CATALOG.length,
                    books: ENGINEERING_BOOKS_CATALOG.map((b) => ({
                      id: b.id,
                      title: b.title,
                      category: b.category,
                      chapters: b.chapters.length,
                    })),
                  },
                  null,
                  2
                ),
              },
            ],
          },
        };
      }
      if (uri === 'proschool://catalog/tools') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  {
                    indexedTools: TOOLS_CATALOG.length,
                    featured: TOOLS_CATALOG.slice(0, 15).map((t) => ({
                      id: t.id,
                      name: t.name,
                      category: t.categoryLabel,
                    })),
                  },
                  null,
                  2
                ),
              },
            ],
          },
        };
      }
      if (uri === 'proschool://curriculum/ects-standard') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  {
                    creditWeight: '6.0 ECTS (44 study hours across 10 modules)',
                    honoursClassification: {
                      firstClass: '>= 85% (Distinction)',
                      upperSecond: '70% - 84% (2:1)',
                      lowerSecond: '60% - 69% (2:2)',
                    },
                    cryptography: 'W3C Verifiable Credential JSON-LD signed with WebCrypto ECDSA P-256 + SHA-256',
                  },
                  null,
                  2
                ),
              },
            ],
          },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${uri}` },
      };
    }

    case 'prompts/list': {
      return {
        jsonrpc: '2.0',
        id,
        result: { prompts: PROSCHOOL_MCP_PROMPTS },
      };
    }

    case 'prompts/get': {
      const name = String(params.name ?? '');
      const args = (params.arguments ?? {}) as Record<string, string>;
      if (name === 'teach_ects_lesson') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: `Teach ${args.language || 'Python'} using PROSCHOOL ECTS curriculum`,
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Call proschool_get_curriculum for languageId="${args.language || 'python'}"${args.step ? ` stepNumber=${args.step}` : ''}, explain formal semantics, time/memory cost, pitfalls, and run the code with proschool_execute_code.`,
                },
              },
            ],
          },
        };
      }
      if (name === 'security_code_audit') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Static diagnostics and security audit',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Run proschool_ide_diagnostics on the provided snippet and explain remediation steps:\n\n${args.code || ''}`,
                },
              },
            ],
          },
        };
      }
      if (name === 'study_engineering_book') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: `Study engineering monograph ${args.bookId || 'cellkernel-os'}`,
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Use proschool_get_book for bookId="${args.bookId || 'cellkernel-os'}" and walk through the chapters, system invariants, and runnable examples.`,
                },
              },
            ],
          },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown prompt: ${name}` },
      };
    }

    case 'tools/call': {
      const toolName = String(params.name ?? '');
      const args = (params.arguments ?? {}) as Record<string, unknown>;

      try {
        if (toolName === 'proschool_execute_code' && options.allowCodeExecution === false) {
          throw new Error('Remote code execution is disabled on HTTP MCP endpoints. Use the in-browser PROSCHOOL IDE for sandboxed code exercises.');
        }
        const output = await executeMcpTool(toolName, args);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: typeof output === 'string' ? output : JSON.stringify(output, null, 2),
              },
            ],
          },
        };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'MCP tool execution failed',
          },
        };
      }
    }

    default:
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${request.method}` },
      };
  }
}

async function executeMcpTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'proschool_search_catalog': {
      const q = String(args.query ?? '').trim();
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 8));
      const hits = searchPlatform(
        q,
        {
          languages: LANGUAGES_CATALOG,
          tools: TOOLS_CATALOG,
          embeds: [],
          securityModules: [],
          arenaProblems: [],
          aiModules: AI_CURRICULUM_MODULES,
        },
        limit
      );
      return { query: q, count: hits.length, hits };
    }

    case 'proschool_search_sources': {
      const provider = String(args.provider ?? 'openlibrary');
      const query = String(args.query ?? '').trim();
      if (!query) throw new Error('A non-empty source search query is required.');
      if (!['openlibrary', 'googlebooks', 'crossref', 'wikipedia'].includes(provider)) {
        throw new Error(`Unsupported public source provider '${provider}'.`);
      }
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 10));
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      try {
        let endpoint: URL;
        if (provider === 'openlibrary') {
          endpoint = new URL('https://openlibrary.org/search.json');
          endpoint.searchParams.set('q', query);
          endpoint.searchParams.set('limit', String(limit));
          endpoint.searchParams.set('fields', 'key,title,author_name,first_publish_year,language,edition_count');
        } else if (provider === 'googlebooks') {
          endpoint = new URL('https://www.googleapis.com/books/v1/volumes');
          endpoint.searchParams.set('q', query);
          endpoint.searchParams.set('maxResults', String(limit));
          endpoint.searchParams.set('printType', 'books');
        } else if (provider === 'wikipedia') {
          endpoint = new URL('https://en.wikipedia.org/w/api.php');
          endpoint.searchParams.set('action', 'query');
          endpoint.searchParams.set('list', 'search');
          endpoint.searchParams.set('srsearch', query);
          endpoint.searchParams.set('srlimit', String(limit));
          endpoint.searchParams.set('format', 'json');
          endpoint.searchParams.set('origin', '*');
        } else {
          endpoint = new URL('https://api.crossref.org/works');
          endpoint.searchParams.set('query.bibliographic', query);
          endpoint.searchParams.set('rows', String(limit));
        }
        const response = await fetch(endpoint, {
          signal: controller.signal,
          headers: { Accept: 'application/json', 'User-Agent': 'PROSCHOOL/1.0 (public catalog search)' },
        });
        if (!response.ok) throw new Error(`${provider} returned HTTP ${response.status}.`);
        const data = await response.json() as Record<string, any>;
        let results: Record<string, unknown>[] = [];
        if (provider === 'openlibrary') {
          results = (data.docs ?? []).slice(0, limit).map((item: any) => ({
            title: item.title ?? 'Untitled',
            authors: item.author_name ?? [],
            year: item.first_publish_year ?? null,
            languages: item.language ?? [],
            editions: item.edition_count ?? null,
            source: 'Open Library',
            url: item.key ? `https://openlibrary.org${item.key}` : 'https://openlibrary.org',
          }));
        } else if (provider === 'googlebooks') {
          results = (data.items ?? []).slice(0, limit).map((item: any) => {
            const info = item.volumeInfo ?? {};
            return {
              title: info.title ?? 'Untitled',
              authors: info.authors ?? [],
              year: info.publishedDate ?? null,
              languages: info.language ? [info.language] : [],
              description: info.description ?? '',
              source: 'Google Books',
              url: info.infoLink ?? `https://books.google.com/books?id=${item.id}`,
            };
          });
        } else if (provider === 'wikipedia') {
          results = (data.query?.search ?? []).slice(0, limit).map((item: any) => ({
            title: item.title ?? 'Untitled',
            authors: 'Wikipedia contributors',
            year: item.timestamp ? String(item.timestamp).slice(0, 10) : null,
            description: String(item.snippet ?? '').replace(/<[^>]*>/g, ' '),
            source: 'Wikipedia',
            url: `https://en.wikipedia.org/?curid=${item.pageid}`,
          }));
        } else {
          results = (data.message?.items ?? []).slice(0, limit).map((item: any) => ({
            title: item.title?.[0] ?? 'Untitled publication',
            authors: (item.author ?? []).map((author: any) => [author.given, author.family].filter(Boolean).join(' ')),
            year: item.published?.['date-parts']?.[0]?.[0] ?? null,
            doi: item.DOI ?? null,
            source: 'Crossref',
            url: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : 'https://search.crossref.org'),
          }));
        }
        return { provider, query, count: results.length, results };
      } finally {
        clearTimeout(timeout);
      }
    }

    case 'proschool_translate_text': {
      const text = String(args.text ?? '');
      const sourceLanguage = String(args.sourceLanguage ?? '');
      const targetLanguage = String(args.targetLanguage ?? '');
      return await translateWithMyMemory(text, sourceLanguage, targetLanguage);
    }

    case 'proschool_get_curriculum': {
      const target = String(args.languageId ?? 'python').toLowerCase().trim();
      const lang =
        LANGUAGES_CATALOG.find((l) => l.id.toLowerCase() === target || l.name.toLowerCase() === target) ??
        LANGUAGES_CATALOG.find((l) => l.name.toLowerCase().includes(target));
      if (!lang) {
        throw new Error(`Language '${target}' not found. Available catalog tracks: ${LANGUAGES_CATALOG.length}.`);
      }
      const stepNum = Number(args.stepNumber);
      if (stepNum >= 1 && stepNum <= lang.lessons.length) {
        const lesson = lang.lessons[stepNum - 1];
        return {
          language: lang.name,
          fileExtension: lang.fileExtension,
          lesson,
        };
      }
      return {
        id: lang.id,
        name: lang.name,
        category: lang.categoryLabel,
        difficulty: lang.difficulty,
        totalEcts: 6.0,
        lessons: lang.lessons.map((l) => ({
          stepNumber: l.stepNumber,
          title: l.title,
          bloomLevel: l.bloomLevel,
          timeComplexity: l.timeComplexity,
          ectsCredits: l.ectsCredits,
        })),
      };
    }

    case 'proschool_execute_code': {
      const languageId = String(args.languageId ?? 'python');
      const code = String(args.code ?? '');
      return runMultiLanguageScript(code, languageId);
    }

    case 'proschool_ide_diagnostics': {
      const fileName = String(args.fileName ?? 'src/main.js');
      const content = String(args.content ?? '');
      const issues = runIdeStaticDiagnostics([{ name: fileName, content }]);
      return { fileName, issueCount: issues.length, issues };
    }

    case 'proschool_generate_blueprint': {
      const languageId = String(args.languageId ?? 'typescript');
      const frameworkId = String(args.frameworkId ?? 'webrtc-mesh');
      const projectName = String(args.projectName ?? 'proschool-service');
      return synthesizeCombinatorialProject({
        languageId,
        frameworkId,
        databaseId: 'indexeddb',
        architectureId: 'local-first-crdt',
        securityId: 'webcrypto-ecdh',
        deployId: 'static-zero-cost',
        uiKitId: 'aweui-zero',
        observabilityId: 'otel-vitest',
        projectName,
      });
    }

    case 'proschool_developer_tools': {
      const op = String(args.operation ?? 'sha256');
      const input = String(args.input ?? '');
      if (op === 'sha256') return { operation: op, sha256: sha256HexSync(input) };
      if (op === 'base64') return { operation: op, base64: utf8ToBase64(input) };
      if (op === 'subnet') return { operation: op, ...calculateSubnet(input || '10.42.0.0/24') };
      if (op === 'entropy') return { operation: op, ...analyzeShannonEntropy(input) };
      if (op === 'jwt') return { operation: op, ...decodeJwtToken(input) };
      if (op === 'sql_format') return { operation: op, ...formatSqlQuery(input) };
      throw new Error(`Unsupported tool operation '${op}'.`);
    }

    case 'proschool_ai_train_mlp': {
      const ds = (['xor', 'circle', 'spiral', 'linear'].includes(String(args.dataset))
        ? String(args.dataset)
        : 'xor') as 'xor' | 'circle' | 'spiral' | 'linear';
      const epochs = Math.min(300, Math.max(10, Number(args.epochs) || 80));
      const data = generateAiDataset(ds, 60);
      let net = createMlpNetwork([6, 4], 'tanh', 0.22, 42);
      net = trainMlpBatch(net, data, epochs);
      return {
        dataset: ds,
        epochs,
        architecture: '2-6-4-1 (tanh)',
        finalLoss: Number((net.lossHistory[net.lossHistory.length - 1] ?? 0).toFixed(4)),
        accuracyPercent: Number((net.accuracy * 100).toFixed(2)),
      };
    }

    case 'proschool_verify_credential': {
      const rawJson = String(args.credentialJson ?? '');
      return await verifyVerifiableCredentialJson(rawJson);
    }

    case 'proschool_get_book': {
      const bookId = String(args.bookId ?? 'cellkernel-os');
      const chIdx = args.chapterIndex !== undefined ? Number(args.chapterIndex) : undefined;
      return getBookForMcp(bookId, chIdx);
    }

    default:
      throw new Error(`Tool '${name}' is not registered on PROSCHOOL MCP.`);
  }
}

export function generateChatbotClientConfig(
  client: 'claude' | 'cursor' | 'vscode' | 'windsurf' | 'gemini',
  scriptPath = '/path/to/proschool-mcp-server.mjs'
): string {
  const serverDef = {
    command: 'node',
    args: [scriptPath],
    env: {
      PROSCHOOL_MODE: 'zero-server-static',
    },
  };

  if (client === 'vscode') {
    return JSON.stringify(
      {
        servers: {
          proschool: {
            type: 'stdio',
            ...serverDef,
          },
        },
      },
      null,
      2
    );
  }

  return JSON.stringify(
    {
      mcpServers: {
        proschool: serverDef,
      },
    },
    null,
    2
  );
}

export function generateOpenApiActionSchema(appOrigin = 'https://proschool.app'): string {
  return JSON.stringify(
    {
      openapi: '3.1.0',
      info: {
        title: 'PROSCHOOL MCP HTTP API',
        description:
          'OpenAPI schema for the PROSCHOOL MCP tools, local code runner, static diagnostics, project scaffolds, source search, and credential checks.',
        version: '1.0.0',
      },
      servers: [{ url: appOrigin }],
      paths: {
        '/mcp/rpc': {
          post: {
            operationId: 'invokeProschoolMcp',
            summary: 'Invoke any PROSCHOOL MCP JSON-RPC 2.0 tool over WebMCP / local bridge',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['jsonrpc', 'id', 'method'],
                    properties: {
                      jsonrpc: { type: 'string', enum: ['2.0'] },
                      id: { type: 'integer' },
                      method: { type: 'string', enum: ['initialize', 'tools/list', 'tools/call', 'resources/list', 'resources/read'] },
                      params: { type: 'object' },
                    },
                  },
                },
              },
            },
            responses: {
              '200': {
                description: 'JSON-RPC 2.0 Tool Response',
              },
            },
          },
        },
      },
    },
    null,
    2
  );
}

export function generateStandaloneMcpServerScript(appUrl = 'https://proschool.app'): string {
  const toolsJson = JSON.stringify(PROSCHOOL_MCP_TOOLS, null, 2);
  return `#!/usr/bin/env node
/**
 * PROSCHOOL Zero-Dependency Standalone MCP Server (stdio JSON-RPC 2.0)
 * Drop into Claude Desktop, Cursor, VS Code Copilot, Windsurf, or Gemini CLI.
 * Zero external npm packages required — pure Node.js >= 18 ESM.
 * Origin: ${appUrl}
 */
import readline from 'node:readline';
import crypto from 'node:crypto';
import vm from 'node:vm';

const TOOLS = ${toolsJson};

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\\n');
}

function runHandler(name, args = {}) {
  if (name === 'proschool_execute_code') {
    const logs = [];
    const sandbox = { console: { log: (...a) => logs.push(a.map(String).join(' ')) } };
    if (args.languageId === 'javascript' || args.languageId === 'typescript') {
      try {
        vm.runInNewContext(String(args.code || ''), sandbox, { timeout: 1000 });
        return { success: true, stdout: logs, stderr: [] };
      } catch (e) {
        return { success: false, stdout: logs, stderr: [String(e)] };
      }
    }
    return { note: 'Open PROSCHOOL Web Studio for full Python/SQL runtime', code: args.code };
  }
  if (name === 'proschool_developer_tools') {
    const op = String(args.operation || 'sha256');
    const input = String(args.input || '');
    if (op === 'sha256') {
      return { sha256: crypto.createHash('sha256').update(input).digest('hex') };
    }
    if (op === 'base64') {
      return { base64: Buffer.from(input, 'utf8').toString('base64') };
    }
    return { operation: op, input, origin: '${appUrl}' };
  }
  if (name === 'proschool_ide_diagnostics') {
    const content = String(args.content || '');
    const issues = [];
    content.split('\\n').forEach((line, idx) => {
      if (/\\beval\\s*\\(/.test(line)) issues.push({ line: idx + 1, severity: 'error', rule: 'security/no-eval' });
      if (/\\.innerHTML\\s*=/.test(line)) issues.push({ line: idx + 1, severity: 'warning', rule: 'security/xss-sink' });
    });
    return { fileName: args.fileName || 'file.js', issueCount: issues.length, issues };
  }
  return {
    tool: name,
    args,
    catalogUrl: '${appUrl}',
    note: 'Connected cleanly via PROSCHOOL Standalone Static MCP Server.',
  };
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const id = req.id ?? null;

  if (req.method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '${MCP_PROTOCOL_VERSION}',
        capabilities: { tools: {} },
        serverInfo: { name: 'proschool-static-mcp', version: '1.0.0' },
      },
    });
  }
  if (req.method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }
  if (req.method === 'tools/call') {
    const out = runHandler(req.params?.name, req.params?.arguments);
    return send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] },
    });
  }
  if (req.method === 'ping') {
    return send({ jsonrpc: '2.0', id, result: { ok: true } });
  }
  if (id !== null) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
  }
});
`;
}

export function generateUniversalChatbotPrompt(appUrl = 'https://proschool.app'): string {
  const toolSummary = PROSCHOOL_MCP_TOOLS.map(
    (t) => `- ${t.name}(${Object.keys(t.inputSchema.properties).join(', ')}): ${t.description}`
  ).join('\n');
  return `You are connected to PROSCHOOL (${appUrl}) via Model Context Protocol (MCP v${MCP_PROTOCOL_VERSION}).
Direct Static MCP Endpoints:
- HTTP JSON-RPC 2.0 URL: ${appUrl}/mcp
- SSE Event Stream URL: ${appUrl}/mcp/sse
- OpenAPI 3.1 Action URL: ${appUrl}/mcp/openapi.json
- Discovery Manifest: ${appUrl}/mcp.json

Available PROSCHOOL Tools:
${toolSummary}

When the user asks to learn a programming language, read a textbook chapter, test code, generate a scaffold, audit security, or verify a credential, invoke the matching PROSCHOOL MCP tool via JSON-RPC 2.0 (POST ${appUrl}/mcp or method: "tools/call").`;
}

export interface StaticMcpEndpoints {
  mcpHttpUrl: string;
  mcpSseUrl: string;
  openApiUrl: string;
  manifestUrl: string;
  wellKnownUrl: string;
  queryGatewayUrl: string;
}

export function buildStaticMcpEndpoints(appOrigin = 'https://proschool.app'): StaticMcpEndpoints {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  return {
    mcpHttpUrl: `${cleanOrigin}/mcp`,
    mcpSseUrl: `${cleanOrigin}/mcp/sse`,
    openApiUrl: `${cleanOrigin}/mcp/openapi.json`,
    manifestUrl: `${cleanOrigin}/mcp.json`,
    wellKnownUrl: `${cleanOrigin}/.well-known/mcp.json`,
    queryGatewayUrl: `${cleanOrigin}/?mcp_method=tools/list`,
  };
}

export function generateRemoteUrlMcpConfig(
  client: 'claude' | 'cursor' | 'vscode' | 'windsurf' | 'gemini',
  mcpEndpointUrl: string
): string {
  const cleanUrl = mcpEndpointUrl.trim() || 'https://proschool.app/mcp';
  if (client === 'vscode') {
    return JSON.stringify(
      {
        servers: {
          proschool: {
            type: 'http',
            url: cleanUrl,
          },
        },
      },
      null,
      2
    );
  }
  if (client === 'cursor' || client === 'windsurf') {
    return JSON.stringify(
      {
        mcpServers: {
          proschool: {
            url: cleanUrl,
          },
        },
      },
      null,
      2
    );
  }
  if (client === 'gemini') {
    return JSON.stringify(
      {
        mcpServers: {
          proschool: {
            httpUrl: cleanUrl,
            trust: true,
          },
        },
      },
      null,
      2
    );
  }
  // Claude Desktop supports streamable HTTP URL or zero-install npx mcp-remote bridge
  return JSON.stringify(
    {
      mcpServers: {
        proschool: {
          command: 'npx',
          args: ['-y', 'mcp-remote', cleanUrl],
        },
      },
    },
    null,
    2
  );
}

export function generateLocalHttpMcpServerScript(appUrl = 'https://proschool.app'): string {
  const toolsJson = JSON.stringify(PROSCHOOL_MCP_TOOLS, null, 2);
  return `#!/usr/bin/env node
/**
 * PROSCHOOL Localhost HTTP + SSE MCP Bridge (Zero-Cloud-Cost, Worker-Free)
 * Run locally with Node.js >= 18 or Bun: \`node proschool-local-http-mcp.mjs\`
 * Exposes http://127.0.0.1:8787/mcp and /mcp/sse with CORS enabled.
 */
import http from 'node:http';

const PORT = Number(process.env.PROSCHOOL_MCP_PORT || 8787);
const TOOLS = ${toolsJson};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
  'Content-Type': 'application/json; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  const url = new URL(req.url || '/', \`http://127.0.0.1:\${PORT}\`);

  if (url.pathname.endsWith('/sse')) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Access-Control-Allow-Origin': '*' });
    res.write(\`event: endpoint\\ndata: http://127.0.0.1:\${PORT}/mcp\\n\\n\`);
    res.end();
    return;
  }

  if (req.method === 'GET') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({ name: 'proschool-local-http-mcp', url: \`http://127.0.0.1:\${PORT}/mcp\`, origin: '${appUrl}', tools: TOOLS }, null, 2));
    return;
  }

  let raw = '';
  for await (const chunk of req) raw += chunk;
  let rpc = {};
  try { rpc = JSON.parse(raw || '{}'); } catch {
    res.writeHead(400, CORS);
    res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
    return;
  }
  const id = rpc.id ?? null;
  if (rpc.method === 'initialize') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({
      jsonrpc: '2.0', id,
      result: { protocolVersion: '${MCP_PROTOCOL_VERSION}', capabilities: { tools: {} }, serverInfo: { name: 'proschool-local-http-mcp', version: '2.1.0' } }
    }));
    return;
  }
  if (rpc.method === 'tools/list') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({ jsonrpc: '2.0', id, result: { tools: TOOLS } }));
    return;
  }
  if (rpc.method === 'tools/call') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({
      jsonrpc: '2.0', id,
      result: { content: [{ type: 'text', text: JSON.stringify({ tool: rpc.params?.name, args: rpc.params?.arguments, origin: '${appUrl}', transport: 'localhost-http' }, null, 2) }] }
    }));
    return;
  }
  res.writeHead(200, CORS);
  res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(\`PROSCHOOL Local HTTP MCP Server listening on http://127.0.0.1:\${PORT}/mcp\`);
});`;
}


