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
  analyzeCodeComplexity,
  analyzeShannonEntropy,
  base64ToUtf8,
  binaryToText,
  caesarCipher,
  calculatePasswordEntropy,
  calculateSubnet,
  computeLineDiff,
  contrastRatio,
  convertCssToScssVars,
  convertHtmlToJsx,
  convertNumberBase,
  crc32Hash,
  csvToJson,
  decodeHtmlEntities,
  decodeJwtToken,
  encodeHtmlEntities,
  explainCronExpression,
  fnv1a64Hex,
  formatJsonToTypeScript,
  formatSqlQuery,
  formatXmlDocument,
  generateApiClientSnippets,
  hexToText,
  jsonToCsv,
  jsonToYaml,
  parseChmodOctal,
  scanCodeSecurity,
  textToBinary,
  textToHex,
  textToMorse,
  utf8ToBase64,
  vigenereCipher,
  xorCipherHex,
  yamlToJson,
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
      'Invoke stateless cryptography, encoding, networking, SQL/XML formatting, chmod, cron, entropy, security-scan, and code-complexity developer utilities on a single payload string.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          description: 'Tool operation',
          enum: [
            'sha256',
            'base64',
            'base64_decode',
            'hex_encode',
            'hex_decode',
            'binary_encode',
            'binary_decode',
            'html_encode',
            'html_decode',
            'slugify',
            'morse',
            'crc32',
            'fnv1a64',
            'chmod',
            'cron',
            'password_entropy',
            'xml_format',
            'security_scan',
            'code_complexity',
            'subnet',
            'entropy',
            'jwt',
            'sql_format',
          ],
        },
        input: { type: 'string', description: 'Payload string, IPv4 CIDR, JWT, SQL query, XML, code, cron expression, or octal mode' },
      },
      required: ['operation', 'input'],
    },
  },
  {
    name: 'proschool_data_transform',
    description:
      'Professional data and code conversion toolkit: JSON format/validate, YAML, CSV, TypeScript interfaces, URL parsing, regex testing, UUID v4, timestamps, WCAG color contrast, number bases, line diffs, HTML-to-JSX, CSS-to-SCSS, API client snippets, classical ciphers, and SHA family hashes.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          description: 'Data transform operation',
          enum: [
            'json_format',
            'json_minify',
            'json_validate',
            'json_to_yaml',
            'yaml_to_json',
            'json_to_typescript',
            'csv_to_json',
            'json_to_csv',
            'url_parse',
            'url_encode',
            'url_decode',
            'regex_test',
            'uuid_v4',
            'timestamp',
            'color_contrast',
            'number_base',
            'line_diff',
            'html_to_jsx',
            'css_to_scss',
            'api_snippets',
            'caesar',
            'vigenere',
            'xor',
            'sha1',
            'sha384',
            'sha512',
          ],
        },
        input: { type: 'string', description: 'Primary payload: JSON, YAML, CSV, URL, text, left diff side, first color, or value to convert' },
        input2: { type: 'string', description: 'Secondary payload: right diff side, second color, cipher key, or request body JSON' },
        pattern: { type: 'string', description: 'Regular expression source for regex_test' },
        flags: { type: 'string', description: 'Regular expression flags for regex_test (default g)' },
        count: { type: 'number', description: 'UUID count (1-50) for uuid_v4 or Caesar shift for caesar (default 3)' },
        fromBase: { type: 'number', description: 'Source numeric base for number_base (2-36, default 10)' },
        toBase: { type: 'number', description: 'Target numeric base for number_base (2-36, default 16)' },
      },
      required: ['operation', 'input'],
    },
  },
  {
    name: 'proschool_http_request',
    description:
      'Inspect an HTTP(S) endpoint: performs a guarded fetch with method allowlist, loopback/private-IP blocking, timeout, and response-size cap, returning status, headers, and a body preview. Works in-browser and in the local stdio MCP process.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Absolute http(s) URL to request' },
        method: { type: 'string', description: 'HTTP method', enum: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] },
        headersJson: { type: 'string', description: 'Optional JSON object string of request headers' },
        body: { type: 'string', description: 'Optional request body (sent as text)' },
        timeoutMs: { type: 'number', description: 'Timeout in milliseconds (1000-30000, default 12000)' },
        maxBytes: { type: 'number', description: 'Body preview byte cap (1000-1000000, default 200000)' },
      },
      required: ['url'],
    },
  },
  {
    name: 'proschool_dns_lookup',
    description:
      'Resolve DNS records over DNS-over-HTTPS (Google or Cloudflare resolvers) for A, AAAA, CNAME, MX, TXT, NS, or SOA record types.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'Domain name without scheme (e.g. example.com)' },
        recordType: { type: 'string', description: 'DNS record type', enum: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA'] },
        resolver: { type: 'string', description: 'DNS-over-HTTPS provider', enum: ['google', 'cloudflare'] },
      },
      required: ['domain'],
    },
  },
  {
    name: 'proschool_ip_intel',
    description:
      'Static IPv4/IPv6 analysis without any network call: validity, address classification (private, loopback, link-local, unique-local, multicast, CGNAT, documentation, global), and optional CIDR membership check with subnet details for IPv4.',
    inputSchema: {
      type: 'object',
      properties: {
        ip: { type: 'string', description: 'IPv4 or IPv6 address to analyze' },
        cidr: { type: 'string', description: 'Optional CIDR (e.g. 10.42.0.0/24 or 2001:db8::/32) to test membership' },
      },
      required: ['ip'],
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
            version: '3.0.0',
          },
          instructions:
            options.allowCodeExecution === false
              ? 'PROSCHOOL remote MCP endpoint. Code execution is disabled remotely. Tools: proschool_search_catalog, proschool_search_sources, proschool_translate_text, proschool_get_curriculum, proschool_get_book, proschool_ide_diagnostics, proschool_generate_blueprint, proschool_developer_tools, proschool_data_transform, proschool_http_request, proschool_dns_lookup, proschool_ip_intel, proschool_ai_train_mlp, and proschool_verify_credential.'
              : 'PROSCHOOL in-browser MCP bridge. Tools: proschool_search_catalog, proschool_search_sources, proschool_translate_text, proschool_get_curriculum, proschool_get_book, proschool_execute_code, proschool_ide_diagnostics, proschool_generate_blueprint, proschool_developer_tools, proschool_data_transform, proschool_http_request, proschool_dns_lookup, proschool_ip_intel, proschool_ai_train_mlp, and proschool_verify_credential.',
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
      if (op === 'base64_decode') return { operation: op, text: base64ToUtf8(input) };
      if (op === 'hex_encode') return { operation: op, hex: textToHex(input) };
      if (op === 'hex_decode') return { operation: op, text: hexToText(input) };
      if (op === 'binary_encode') return { operation: op, binary: textToBinary(input) };
      if (op === 'binary_decode') return { operation: op, text: binaryToText(input) };
      if (op === 'html_encode') return { operation: op, escaped: encodeHtmlEntities(input) };
      if (op === 'html_decode') return { operation: op, text: decodeHtmlEntities(input) };
      if (op === 'slugify') {
        const slug = input
          .toLowerCase()
          .trim()
          .replace(/[^\p{L}\p{N}\s-]/gu, '')
          .replace(/[\s_-]+/g, '-')
          .replace(/^-+|-+$/g, '');
        return { operation: op, slug };
      }
      if (op === 'morse') return { operation: op, morse: textToMorse(input) };
      if (op === 'crc32') return { operation: op, crc32: crc32Hash(input) };
      if (op === 'fnv1a64') return { operation: op, fnv1a64: fnv1a64Hex(input) };
      if (op === 'chmod') return { operation: op, ...parseChmodOctal(input) };
      if (op === 'cron') return { operation: op, ...explainCronExpression(input) };
      if (op === 'password_entropy') return { operation: op, ...calculatePasswordEntropy(input) };
      if (op === 'xml_format') return { operation: op, ...formatXmlDocument(input) };
      if (op === 'security_scan') {
        const findings = scanCodeSecurity(input);
        return { operation: op, findingCount: findings.length, findings };
      }
      if (op === 'code_complexity') return { operation: op, ...analyzeCodeComplexity(input) };
      if (op === 'subnet') return { operation: op, ...calculateSubnet(input || '10.42.0.0/24') };
      if (op === 'entropy') return { operation: op, ...analyzeShannonEntropy(input) };
      if (op === 'jwt') return { operation: op, ...decodeJwtToken(input) };
      if (op === 'sql_format') return { operation: op, ...formatSqlQuery(input) };
      throw new Error(`Unsupported tool operation '${op}'.`);
    }

    case 'proschool_data_transform': {
      return await runDataTransform(args);
    }

    case 'proschool_http_request': {
      return await runGuardedHttpRequest(args);
    }

    case 'proschool_dns_lookup': {
      return await runDnsOverHttps(args);
    }

    case 'proschool_ip_intel': {
      const ip = String(args.ip ?? '').trim();
      const cidr = args.cidr !== undefined ? String(args.cidr).trim() : undefined;
      return analyzeIpIntel(ip, cidr);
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

async function digestHex(algorithm: 'SHA-1' | 'SHA-384' | 'SHA-512', input: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('WebCrypto (crypto.subtle) is unavailable in this runtime; SHA-1/SHA-384/SHA-512 require a secure context or Node.js 18+.');
  }
  const digest = await globalThis.crypto.subtle.digest(algorithm, new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function generateUuidV4(count: number): string[] {
  const total = Math.min(50, Math.max(1, count || 1));
  const out: string[] = [];
  for (let i = 0; i < total; i++) {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      out.push(globalThis.crypto.randomUUID());
    } else {
      const bytes = new Uint8Array(16);
      globalThis.crypto?.getRandomValues?.(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      out.push(`${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`);
    }
  }
  return out;
}

async function runDataTransform(args: Record<string, unknown>): Promise<unknown> {
  const op = String(args.operation ?? 'json_format');
  const input = String(args.input ?? '');
  const input2 = args.input2 !== undefined ? String(args.input2) : undefined;

  switch (op) {
    case 'json_format':
      return { operation: op, formatted: JSON.stringify(JSON.parse(input), null, 2) };
    case 'json_minify':
      return { operation: op, minified: JSON.stringify(JSON.parse(input)) };
    case 'json_validate': {
      try {
        const parsed = JSON.parse(input);
        return { operation: op, valid: true, type: Array.isArray(parsed) ? 'array' : typeof parsed, topLevelKeys: parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? Object.keys(parsed).length : null };
      } catch (error) {
        return { operation: op, valid: false, error: error instanceof Error ? error.message : 'Invalid JSON' };
      }
    }
    case 'json_to_yaml':
      return { operation: op, yaml: jsonToYaml(input) };
    case 'yaml_to_json':
      return { operation: op, json: yamlToJson(input) };
    case 'json_to_typescript':
      return { operation: op, typescript: formatJsonToTypeScript(input, String(args.rootName ?? 'RootObject')) };
    case 'csv_to_json':
      return { operation: op, json: csvToJson(input) };
    case 'json_to_csv':
      return { operation: op, csv: jsonToCsv(input) };
    case 'url_parse': {
      const url = new URL(input);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      return { operation: op, protocol: url.protocol.replace(/:$/, ''), host: url.host, hostname: url.hostname, port: url.port || null, pathname: url.pathname, query, hash: url.hash || null, origin: url.origin };
    }
    case 'url_encode':
      return { operation: op, encoded: encodeURIComponent(input) };
    case 'url_decode':
      return { operation: op, decoded: decodeURIComponent(input) };
    case 'regex_test': {
      const pattern = String(args.pattern ?? input);
      const flags = String(args.flags ?? 'g').replace(/[^gimsuy]/g, '') || 'g';
      if (input.length > 100_000) throw new Error('regex_test input exceeds the 100,000 character guard.');
      const regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
      const matches: Record<string, unknown>[] = [];
      let exec: RegExpExecArray | null;
      while ((exec = regex.exec(input)) !== null && matches.length < 500) {
        matches.push({ match: exec[0], index: exec.index, groups: exec.groups ?? null, captureGroups: exec.slice(1) });
        if (exec[0] === '') regex.lastIndex += 1;
      }
      return { operation: op, pattern, flags, matchCount: matches.length, truncated: matches.length >= 500, matches };
    }
    case 'uuid_v4':
      return { operation: op, uuids: generateUuidV4(Number(args.count) || 1) };
    case 'timestamp': {
      const raw = input.trim();
      if (!raw) {
        const now = new Date();
        return { operation: op, iso: now.toISOString(), unixSeconds: Math.floor(now.getTime() / 1000), unixMilliseconds: now.getTime() };
      }
      const asNumber = Number(raw);
      const date = Number.isFinite(asNumber) && raw !== '' ? new Date(asNumber < 1e12 ? asNumber * 1000 : asNumber) : new Date(raw);
      if (Number.isNaN(date.getTime())) throw new Error(`Unrecognized timestamp input '${raw}'. Provide Unix seconds/milliseconds or an ISO 8601 string.`);
      return { operation: op, iso: date.toISOString(), unixSeconds: Math.floor(date.getTime() / 1000), unixMilliseconds: date.getTime(), utc: date.toUTCString() };
    }
    case 'color_contrast':
      return { operation: op, ...contrastRatio(input, input2 ?? '#ffffff') };
    case 'number_base':
      return { operation: op, converted: convertNumberBase(input, Number(args.fromBase) || 10, Number(args.toBase) || 16) };
    case 'line_diff': {
      const diff = computeLineDiff(input, input2 ?? '');
      return { operation: op, added: diff.filter((d) => d.type === 'added').length, removed: diff.filter((d) => d.type === 'removed').length, unchanged: diff.filter((d) => d.type === 'same').length, diff };
    }
    case 'html_to_jsx':
      return { operation: op, jsx: convertHtmlToJsx(input) };
    case 'css_to_scss':
      return { operation: op, scss: convertCssToScssVars(input) };
    case 'api_snippets':
      return { operation: op, ...generateApiClientSnippets(String(args.method ?? 'GET'), input, input2) };
    case 'caesar':
      return { operation: op, output: caesarCipher(input, Number(args.count) || 3), shift: Number(args.count) || 3 };
    case 'vigenere':
      return { operation: op, output: vigenereCipher(input, input2 ?? 'key', Boolean(args.decrypt)) };
    case 'xor':
      return { operation: op, output: xorCipherHex(input, input2 ?? 'key') };
    case 'sha1':
      return { operation: op, sha1: await digestHex('SHA-1', input) };
    case 'sha384':
      return { operation: op, sha384: await digestHex('SHA-384', input) };
    case 'sha512':
      return { operation: op, sha512: await digestHex('SHA-512', input) };
    default:
      throw new Error(`Unsupported data transform operation '${op}'.`);
  }
}

const BLOCKED_HTTP_HOST_PATTERN = /^(localhost|localhost\.|0\.0\.0\.0|127\.|10\.|169\.254\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/i;

function assertSafeHttpTarget(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid URL '${rawUrl}'. Provide an absolute http(s) URL.`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Blocked URL scheme '${url.protocol}'. Only http: and https: are allowed.`);
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || BLOCKED_HTTP_HOST_PATTERN.test(host)) {
    throw new Error(`Requests to loopback, link-local, or private-network host '${host}' are blocked.`);
  }
  if (host.startsWith('172.')) {
    const second = Number(host.split('.')[1]);
    if (second >= 16 && second <= 31) throw new Error(`Requests to private-network host '${host}' are blocked.`);
  }
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
    throw new Error(`Requests to private IPv6 host '${host}' are blocked.`);
  }
  return url;
}

async function runGuardedHttpRequest(args: Record<string, unknown>): Promise<unknown> {
  const url = assertSafeHttpTarget(String(args.url ?? ''));
  const method = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(args.method)) ? String(args.method) : 'GET';
  const timeoutMs = Math.min(30_000, Math.max(1_000, Number(args.timeoutMs) || 12_000));
  const maxBytes = Math.min(1_000_000, Math.max(1_000, Number(args.maxBytes) || 200_000));
  let headers: Record<string, string> = { Accept: 'application/json, text/plain;q=0.9, */*;q=0.8' };
  if (args.headersJson) {
    const parsed = JSON.parse(String(args.headersJson)) as Record<string, string>;
    headers = { ...headers, ...Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)])) };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' || args.body === undefined ? undefined : String(args.body),
      signal: controller.signal,
      redirect: 'follow',
    });
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });
    const bodyText = await response.text();
    const preview = bodyText.slice(0, maxBytes);
    return {
      url: response.url || url.toString(),
      method,
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      contentType: response.headers.get('content-type') ?? null,
      headers: responseHeaders,
      bodyPreview: preview,
      bodyBytes: Buffer.byteLength ? Buffer.byteLength(bodyText, 'utf8') : bodyText.length,
      truncated: bodyText.length > preview.length,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Request to ${url.host} timed out after ${timeoutMs} ms.`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const DNS_STATUS_MESSAGES: Record<number, string> = {
  0: 'NOERROR',
  1: 'FORMERR',
  2: 'SERVFAIL',
  3: 'NXDOMAIN',
  4: 'NOTIMP',
  5: 'REFUSED',
};

async function runDnsOverHttps(args: Record<string, unknown>): Promise<unknown> {
  const domain = String(args.domain ?? '').trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
  const recordType = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA'].includes(String(args.recordType)) ? String(args.recordType) : 'A';
  const resolver = String(args.resolver ?? 'google') === 'cloudflare' ? 'cloudflare' : 'google';
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain)) {
    throw new Error(`'${domain}' is not a valid domain name. Provide a hostname without scheme or path.`);
  }
  const endpoint = resolver === 'cloudflare'
    ? `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${recordType}`
    : `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${recordType}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(endpoint, { headers: { Accept: 'application/dns-json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`DNS-over-HTTPS resolver returned HTTP ${response.status}.`);
    const data = (await response.json()) as { Status?: number; Answer?: { name: string; type: number; TTL: number; data: string }[]; Authority?: { data: string }[] };
    const answers = (data.Answer ?? []).map((answer) => ({ name: answer.name, type: answer.type, ttl: answer.TTL, data: answer.data }));
    return {
      domain,
      recordType,
      resolver,
      status: data.Status ?? 0,
      statusLabel: DNS_STATUS_MESSAGES[data.Status ?? 0] ?? `UNKNOWN(${data.Status})`,
      answerCount: answers.length,
      answers,
      authority: (data.Authority ?? []).map((a) => a.data),
    };
  } finally {
    clearTimeout(timeout);
  }
}

function classifyIpv4Address(ip: string): Record<string, unknown> {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    throw new Error(`'${ip}' is not a valid IPv4 address.`);
  }
  const octets = parts.map(Number);
  const value = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const inRange = (cidr: string) => {
    const [base, prefixRaw] = cidr.split('/');
    const prefix = Number(prefixRaw);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const [b0, b1, b2, b3] = base.split('.').map(Number);
    const baseValue = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
    return (value & mask) === (baseValue & mask);
  };
  let classification = 'Global / Public';
  if (inRange('0.0.0.0/8')) classification = 'Reserved (this-network)';
  else if (inRange('10.0.0.0/8')) classification = 'Private (RFC1918 10/8)';
  else if (inRange('100.64.0.0/10')) classification = 'Carrier-Grade NAT (RFC6598)';
  else if (inRange('127.0.0.0/8')) classification = 'Loopback';
  else if (inRange('169.254.0.0/16')) classification = 'Link-Local (APIPA)';
  else if (inRange('172.16.0.0/12')) classification = 'Private (RFC1918 172.16/12)';
  else if (inRange('192.0.2.0/24')) classification = 'Documentation (TEST-NET-1)';
  else if (inRange('192.168.0.0/16')) classification = 'Private (RFC1918 192.168/16)';
  else if (inRange('198.51.100.0/24')) classification = 'Documentation (TEST-NET-2)';
  else if (inRange('203.0.113.0/24')) classification = 'Documentation (TEST-NET-3)';
  else if (inRange('224.0.0.0/4')) classification = 'Multicast';
  else if (inRange('240.0.0.0/4')) classification = 'Reserved (former Class E)';
  const firstOctet = octets[0];
  let addressClass = 'E';
  if (firstOctet < 128) addressClass = 'A';
  else if (firstOctet < 192) addressClass = 'B';
  else if (firstOctet < 224) addressClass = 'C';
  else if (firstOctet < 240) addressClass = 'D (Multicast)';
  return { valid: true, version: 4, ip, classification, isPrivate: classification.includes('Private'), isLoopback: classification === 'Loopback', addressClass, numeric: value, hex: value.toString(16).padStart(8, '0') };
}

function classifyIpv6Address(ip: string): Record<string, unknown> {
  const normalized = ip.toLowerCase();
  if (!/^[0-9a-f:]+$/.test(normalized) || (normalized.match(/::/g)?.length ?? 0) > 1) {
    throw new Error(`'${ip}' is not a valid IPv6 address.`);
  }
  const [headRaw, tailRaw] = normalized.split('::');
  const head = headRaw ? headRaw.split(':').filter(Boolean) : [];
  const tail = tailRaw !== undefined ? (tailRaw ? tailRaw.split(':').filter(Boolean) : []) : [];
  const missing = 8 - head.length - tail.length;
  if (tailRaw === undefined && head.length !== 8) throw new Error(`'${ip}' is not a valid IPv6 address.`);
  if (missing < 0 || (tailRaw !== undefined && missing === 0 && (head.length + tail.length !== 8))) throw new Error(`'${ip}' is not a valid IPv6 address.`);
  const groups = [...head, ...Array(Math.max(0, tailRaw !== undefined ? missing : 0)).fill('0'), ...tail];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) throw new Error(`'${ip}' is not a valid IPv6 address.`);
  let value = 0n;
  for (const group of groups) value = (value << 16n) | BigInt(parseInt(group, 16));
  const prefixMatch = (prefix: string, bits: number) => {
    const [base] = prefix.split('::');
    const baseGroups = (base ? base.split(':') : []).flatMap((g) => (g.includes('.') ? [String(parseInt(g.split('.')[0], 10) >> 8), String(parseInt(g.split('.')[0], 10) & 255)] : [g]));
    let baseValue = 0n;
    for (let i = 0; i < 8; i++) baseValue = (baseValue << 16n) | BigInt(i < baseGroups.length ? parseInt(baseGroups[i] || '0', 16) : 0);
    const mask = bits === 0 ? 0n : ((1n << BigInt(bits)) - 1n) << BigInt(128 - bits);
    return (value & mask) === (baseValue & mask);
  };
  let classification = 'Global Unicast';
  if (value === 0n) classification = 'Unspecified (::)';
  else if (value === 1n) classification = 'Loopback (::1)';
  else if (prefixMatch('ff00::', 8)) classification = 'Multicast';
  else if (prefixMatch('fe80::', 10)) classification = 'Link-Local';
  else if (prefixMatch('fc00::', 7)) classification = 'Unique-Local (ULA)';
  else if (prefixMatch('2001:db8::', 32)) classification = 'Documentation (2001:db8::/32)';
  else if (prefixMatch('::ffff:0:0', 96)) classification = 'IPv4-Mapped';
  else if (prefixMatch('2001::', 32)) classification = 'Teredo / Special-Purpose';
  return { valid: true, version: 6, ip: normalized, expanded: groups.join(':'), classification, isPrivate: ['Link-Local', 'Unique-Local (ULA)'].includes(classification), isLoopback: classification === 'Loopback (::1)', bigint: value.toString() };
}

function analyzeIpIntel(ip: string, cidr?: string): Record<string, unknown> {
  const isV4 = /^[0-9.]+$/.test(ip);
  const result = isV4 ? classifyIpv4Address(ip) : classifyIpv6Address(ip);
  if (!cidr) return result;
  const cidrIsV4 = /^[0-9./]+$/.test(cidr) && !cidr.includes('::');
  if (cidrIsV4 !== isV4) {
    throw new Error(`Address family mismatch between '${ip}' and '${cidr}'.`);
  }
  if (isV4) {
    const subnet = calculateSubnet(cidr);
    const [base, prefixRaw] = cidr.split('/');
    const prefix = Number(prefixRaw ?? 32);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error('IPv4 CIDR prefix must be between 0 and 32.');
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const ipNum = Number(result.numeric);
    const [b0, b1, b2, b3] = base.split('.').map(Number);
    const baseValue = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
    const inSubnet = (ipNum & mask) === (baseValue & mask);
    return { ...result, cidr, inSubnet, subnet: subnet };
  }
  const [baseRaw, prefixRaw] = cidr.split('/');
  const prefix = Number(prefixRaw ?? 128);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) throw new Error('IPv6 CIDR prefix must be between 0 and 128.');
  const baseBig = BigInt((classifyIpv6Address(baseRaw ?? '::') as { bigint: string }).bigint);
  const value = BigInt((result as { bigint: string }).bigint);
  const mask = prefix === 0 ? 0n : ((1n << BigInt(prefix)) - 1n) << BigInt(128 - prefix);
  return { ...result, cidr, inSubnet: (value & mask) === (baseBig & mask) };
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

export function generateMcpToolRuntimeJs(): string {
  return String.raw`function jsonText(value) {
  return JSON.stringify(value, null, 2);
}

function hashHex(algo, text) {
  return crypto.createHash(algo).update(String(text), 'utf8').digest('hex');
}

function textToHexRun(text) {
  return Buffer.from(String(text), 'utf8').toString('hex');
}

function hexToTextRun(hex) {
  const clean = String(hex).replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) throw new Error('Hex input must have an even number of digits.');
  return Buffer.from(clean, 'hex').toString('utf8');
}

function textToBinaryRun(text) {
  return Array.from(Buffer.from(String(text), 'utf8'), function (b) { return b.toString(2).padStart(8, '0'); }).join(' ');
}

function binaryToTextRun(bin) {
  const groups = String(bin).trim().split(/\s+/).filter(Boolean);
  if (groups.some(function (g) { return !/^[01]{8}$/.test(g); })) throw new Error('Binary input must be space-separated 8-bit groups.');
  return Buffer.from(groups.map(function (g) { return parseInt(g, 2); })).toString('utf8');
}

function htmlEscapeRun(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function htmlUnescapeRun(text) {
  return String(text)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

function slugifyRun(text) {
  return String(text).toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', ' ': '/' };

function morseRun(text) {
  return String(text).toUpperCase().split('').map(function (c) { return MORSE[c] !== undefined ? MORSE[c] : c; }).join(' ');
}

var CRC_TABLE = (function () {
  var table = new Int32Array(256);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32Run(text) {
  var crc = -1;
  var bytes = Buffer.from(String(text), 'utf8');
  for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff];
  return ((crc ^ -1) >>> 0).toString(16);
}

function fnv1a64Run(text) {
  var hash = 0xcbf29ce484222325n;
  var bytes = Buffer.from(String(text), 'utf8');
  for (var i = 0; i < bytes.length; i++) {
    hash ^= BigInt(bytes[i]);
    hash = (hash * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(16);
}

function chmodRun(mode) {
  var clean = String(mode).trim();
  if (!/^[0-7]{3}$/.test(clean)) throw new Error('CHMOD mode must be 3 octal digits between 0-7 (e.g. 755).');
  var roles = ['Owner (User)', 'Group', 'Others'];
  var breakdown = clean.split('').map(function (digit, idx) {
    var n = Number(digit);
    return { role: roles[idx], read: Boolean(n & 4), write: Boolean(n & 2), exec: Boolean(n & 1) };
  });
  var symbolic = breakdown.map(function (b) { return (b.read ? 'r' : '-') + (b.write ? 'w' : '-') + (b.exec ? 'x' : '-'); }).join('');
  return { octal: clean, symbolic: '-' + symbolic, command: 'chmod ' + clean + ' filename', breakdown: breakdown };
}

function cronDescribe(expr) {
  var parts = String(expr).trim().split(/\s+/);
  if (parts.length !== 5) return { valid: false, summary: 'Cron expression must have 5 fields: minute hour day-of-month month day-of-week', fields: [] };
  var labels = ['Minute (0-59)', 'Hour (0-23)', 'Day of Month (1-31)', 'Month (1-12)', 'Day of Week (0-6)'];
  var units = ['minute', 'hour', 'day', 'month', 'weekday'];
  function describeField(val, unit) {
    if (val === '*') return 'Every ' + unit;
    if (val.indexOf('*/') === 0) return 'Every ' + val.slice(2) + ' ' + unit + '(s)';
    if (val.indexOf(',') !== -1) return 'Only at ' + val;
    if (val.indexOf('-') !== -1) return 'Range ' + val;
    return 'Exact value ' + val;
  }
  var fields = parts.map(function (v, i) { return { name: labels[i], value: v, meaning: describeField(v, units[i]) }; });
  return { valid: true, summary: fields.map(function (f) { return f.name.split(' ')[0] + ': ' + f.meaning; }).join(' \u00b7 '), fields: fields };
}

function passwordEntropyRun(password) {
  var pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 33;
  if (pool === 0 || password.length === 0) return { bits: 0, poolSize: 0, strengthLabel: 'Empty', crackTimeEstimate: '0 seconds' };
  var bits = Number((password.length * Math.log2(pool)).toFixed(1));
  var label = 'Weak';
  var crack = 'Milliseconds';
  if (bits >= 80) { label = 'Excellent (High Entropy)'; crack = 'Millennia'; }
  else if (bits >= 60) { label = 'Strong'; crack = 'Decades'; }
  else if (bits >= 40) { label = 'Moderate'; crack = 'Hours to days'; }
  return { bits: bits, poolSize: pool, strengthLabel: label, crackTimeEstimate: crack };
}

function securityScanRun(code) {
  var findings = [];
  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(code)) findings.push({ severity: 'High', rule: 'CODE-INJECTION', message: 'eval() or new Function() introduces arbitrary dynamic code injection exposure.' });
  if (/\.innerHTML\s*=|dangerouslySetInnerHTML/.test(code)) findings.push({ severity: 'High', rule: 'DOM-XSS', message: 'Unsanitized HTML sink (DOM XSS); prefer textContent or strict DOMPurify sanitization.' });
  if (new RegExp("SELECT\\s+.+[\"'\\x60]\\s*\\+|\\x60SELECT[^\\x60]*\\$\\{", "i").test(code)) findings.push({ severity: 'High', rule: 'SQL-INJECTION', message: 'Dynamic SQL string concatenation detected; bind parameters via $1 / ? placeholders.' });
  if (/(password|secret|api_?key|token)\s*[:=]\s*["'][^"']{6,}["']/i.test(code)) findings.push({ severity: 'Medium', rule: 'HARDCODED-SECRET', message: 'Hardcoded secret or API key literal detected; load via server process.env.' });
  if (/http:\/\/(?!localhost|127\.0\.0\.1)/i.test(code)) findings.push({ severity: 'Low', rule: 'INSECURE-TRANSPORT', message: 'Plaintext http:// endpoint detected; upgrade to TLS https:// in production.' });
  return findings;
}

function codeComplexityRun(code) {
  var lines = String(code).split(/\r?\n/);
  var commentLines = lines.filter(function (l) { return /^\s*(\/\/|\/\*|\*|#)/.test(l); }).length;
  var emptyLines = lines.filter(function (l) { return !l.trim(); }).length;
  var codeLines = Math.max(0, lines.length - commentLines - emptyLines);
  var functionsCount = (code.match(/\b(function|def|fn|func|class)\b|=>/g) || []).length;
  var branchesCount = (code.match(/\b(if|else if|elif|for|while|case|catch|\?\?|\&\&|\|\|)\b/g) || []).length;
  var complexity = 1 + branchesCount;
  return { totalLines: lines.length, codeLines: codeLines, commentLines: commentLines, functionsCount: functionsCount, branchesCount: branchesCount, cyclomaticComplexity: complexity, rating: complexity <= 8 ? 'Excellent' : complexity <= 16 ? 'Moderate' : 'Needs Refactor' };
}

function ipToIntRun(ip) {
  var parts = String(ip).trim().split('.');
  if (parts.length !== 4) throw new Error('IPv4 address must contain 4 octets');
  var num = 0;
  for (var i = 0; i < 4; i++) {
    if (!/^\d+$/.test(parts[i])) throw new Error('Invalid octet: "' + parts[i] + '"');
    var n = Number(parts[i]);
    if (n < 0 || n > 255) throw new Error('Octet must be within 0-255 (' + parts[i] + ')');
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function intToIpRun(num) { return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255].join('.'); }

function subnetRun(input) {
  var partsArr = String(input).trim().split('/');
  var cidr = partsArr[1] !== undefined ? Number(partsArr[1]) : 24;
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) throw new Error('CIDR prefix must be an integer between 0 and 32');
  var ipNum = ipToIntRun(partsArr[0]);
  var mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  var network = (ipNum & mask) >>> 0;
  var broadcast = (network | (~mask >>> 0)) >>> 0;
  var usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.pow(2, 32 - cidr) - 2;
  var firstOctet = (ipNum >>> 24) & 255;
  var ipClass = 'E';
  if (firstOctet < 128) ipClass = 'A'; else if (firstOctet < 192) ipClass = 'B'; else if (firstOctet < 224) ipClass = 'C'; else if (firstOctet < 240) ipClass = 'D (Multicast)';
  return { ip: intToIpRun(ipNum), cidr: cidr, networkAddress: intToIpRun(network), broadcastAddress: intToIpRun(broadcast), subnetMask: intToIpRun(mask), firstHost: intToIpRun(cidr >= 31 ? network : (network + 1) >>> 0), lastHost: intToIpRun(cidr >= 31 ? broadcast : (broadcast - 1) >>> 0), usableHosts: usableHosts, ipClass: ipClass };
}

function jwtDecodeRun(token) {
  var parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('JWT token must contain 3 segments (header.payload.signature)');
  function fix(s) { var b = s.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return Buffer.from(b, 'base64').toString('utf8'); }
  var header = JSON.parse(fix(parts[0]));
  var payload = JSON.parse(fix(parts[1]));
  var expiredStatus = 'No exp claim';
  if (typeof payload.exp === 'number') {
    var expMs = payload.exp * 1000;
    expiredStatus = expMs < Date.now() ? 'Expired (' + new Date(expMs).toISOString() + ')' : 'Valid until ' + new Date(expMs).toISOString();
  }
  return { header: header, payload: payload, signature: parts[2], expiredStatus: expiredStatus };
}

function shannonRun(input) {
  var bytes = Buffer.from(String(input), 'utf8');
  var counts = {};
  for (var i = 0; i < bytes.length; i++) { var b = bytes[i]; counts[b] = (counts[b] || 0) + 1; }
  var unique = Object.keys(counts).length;
  var entropy = 0;
  for (var key in counts) { var p = counts[key] / bytes.length; entropy -= p * Math.log2(p); }
  var perByte = bytes.length ? Number(entropy.toFixed(3)) : 0;
  var classification = perByte < 4.5 ? 'Plaintext / Low' : perByte < 7 ? 'Structured Code / Medium' : 'Compressed / High-Entropy';
  return { byteLength: bytes.length, uniqueBytes: unique, entropyBitsPerByte: perByte, redundancyPercent: bytes.length ? Number(((1 - entropy / 8) * 100).toFixed(1)) : 0, classification: classification };
}

function jsonToYamlRun(jsonStr) {
  var data = JSON.parse(jsonStr);
  function toYaml(val, depth) {
    var pad = '  '.repeat(depth);
    if (val === null) return 'null';
    if (typeof val === 'boolean' || typeof val === 'number') return String(val);
    if (typeof val === 'string') return /[:#\n"']/.test(val) || val === '' ? JSON.stringify(val) : val;
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]';
      return val.map(function (item) {
        if (typeof item === 'object' && item !== null) return pad + '- ' + toYaml(item, depth + 1).trimStart();
        return pad + '- ' + toYaml(item, depth + 1);
      }).join('\n');
    }
    var entries = Object.entries(val);
    if (entries.length === 0) return '{}';
    return entries.map(function (pair) {
      if (typeof pair[1] === 'object' && pair[1] !== null && (!Array.isArray(pair[1]) || pair[1].length > 0) && Object.keys(pair[1]).length > 0) return pad + pair[0] + ':\n' + toYaml(pair[1], depth + 1);
      return pad + pair[0] + ': ' + toYaml(pair[1], depth + 1);
    }).join('\n');
  }
  return toYaml(data, 0);
}

function yamlToJsonRun(yamlStr) {
  var lines = String(yamlStr).split(/\r?\n/).map(function (l) { return l.replace(/\s+#.*$/, ''); }).filter(function (l) { return l.trim() && l.trim().indexOf('#') !== 0; });
  function parseScalar(raw) {
    var t = raw.trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null' || t === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if ((t.indexOf('"') === 0 && t.lastIndexOf('"') === t.length - 1) || (t.indexOf("'") === 0 && t.lastIndexOf("'") === t.length - 1)) return t.slice(1, -1);
    return t;
  }
  var root = {};
  var stack = [{ indent: -1, target: root, lastKey: undefined }];
  for (var li = 0; li < lines.length; li++) {
    var line = lines[li];
    var indent = line.search(/\S/);
    var trimmed = line.trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    var top = stack[stack.length - 1];
    if (trimmed.indexOf('- ') === 0) {
      var valStr = trimmed.slice(2).trim();
      if (Array.isArray(top.target)) top.target.push(parseScalar(valStr));
      else if (top.lastKey && typeof top.target === 'object') {
        var arr = Array.isArray(top.target[top.lastKey]) ? top.target[top.lastKey] : [];
        arr.push(parseScalar(valStr));
        top.target[top.lastKey] = arr;
      }
      continue;
    }
    var colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    var key = trimmed.slice(0, colonIdx).trim();
    var rest = trimmed.slice(colonIdx + 1).trim();
    if (!Array.isArray(top.target)) {
      if (rest === '') { var child = {}; top.target[key] = child; top.lastKey = key; stack.push({ indent: indent, target: child }); }
      else { top.target[key] = parseScalar(rest); top.lastKey = key; }
    }
  }
  return JSON.stringify(root, null, 2);
}

function csvToJsonRun(csvText) {
  var lines = String(csvText).trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return '[]';
  var headers = lines[0].split(',').map(function (h) { return h.trim(); });
  var rows = lines.slice(1).map(function (line) {
    var cols = line.split(',').map(function (c) { return c.trim(); });
    var obj = {};
    headers.forEach(function (h, i) { var raw = cols[i] !== undefined ? cols[i] : ''; obj[h] = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw; });
    return obj;
  });
  return JSON.stringify(rows, null, 2);
}

function jsonToCsvRun(jsonStr) {
  var parsed = JSON.parse(jsonStr);
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('JSON input must be a non-empty array of objects');
  var headers = Array.from(new Set(parsed.flatMap(function (row) { return typeof row === 'object' && row ? Object.keys(row) : []; })));
  var rows = parsed.map(function (row) {
    return headers.map(function (h) { var s = String(row && row[h] !== undefined && row[h] !== null ? row[h] : ''); return s.indexOf(',') !== -1 ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
  });
  return [headers.join(',')].concat(rows).join('\n');
}

function urlParseRun(input) {
  var url = new URL(String(input));
  var query = {};
  url.searchParams.forEach(function (value, key) { query[key] = value; });
  return { protocol: url.protocol.replace(/:$/, ''), host: url.host, hostname: url.hostname, port: url.port || null, pathname: url.pathname, query: query, hash: url.hash || null, origin: url.origin };
}

function regexTestRun(input, args) {
  var pattern = args.pattern !== undefined ? String(args.pattern) : String(input);
  var flags = String(args.flags !== undefined ? args.flags : 'g').replace(/[^gimsuy]/g, '') || 'g';
  if (String(input).length > 100000) throw new Error('regex_test input exceeds the 100,000 character guard.');
  if (flags.indexOf('g') === -1) flags += 'g';
  var regex = new RegExp(pattern, flags);
  var matches = [];
  var exec;
  while ((exec = regex.exec(String(input))) !== null && matches.length < 500) {
    matches.push({ match: exec[0], index: exec.index, groups: exec.groups || null, captureGroups: exec.slice(1) });
    if (exec[0] === '') regex.lastIndex += 1;
  }
  return { pattern: pattern, flags: flags, matchCount: matches.length, truncated: matches.length >= 500, matches: matches };
}

function uuidV4Run(count) {
  var total = Math.min(50, Math.max(1, Number(count) || 1));
  var out = [];
  for (var i = 0; i < total; i++) out.push(crypto.randomUUID());
  return out;
}

function timestampRun(input) {
  var raw = String(input).trim();
  if (!raw) {
    var now = new Date();
    return { iso: now.toISOString(), unixSeconds: Math.floor(now.getTime() / 1000), unixMilliseconds: now.getTime() };
  }
  var asNumber = Number(raw);
  var date = Number.isFinite(asNumber) && raw !== '' ? new Date(asNumber < 1e12 ? asNumber * 1000 : asNumber) : new Date(raw);
  if (Number.isNaN(date.getTime())) throw new Error('Unrecognized timestamp input. Provide Unix seconds/milliseconds or an ISO 8601 string.');
  return { iso: date.toISOString(), unixSeconds: Math.floor(date.getTime() / 1000), unixMilliseconds: date.getTime(), utc: date.toUTCString() };
}

function colorContrastRun(hex1, hex2) {
  function parseHex(h) {
    var clean = String(h).replace('#', '').trim();
    var full = clean.length === 3 ? clean.split('').map(function (c) { return c + c; }).join('') : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error('Invalid HEX color: ' + h);
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  function lum(rgb) {
    var parts = rgb.map(function (c) { var s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  }
  var l1 = lum(parseHex(hex1));
  var l2 = lum(parseHex(hex2));
  var ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
  return { ratio: ratio, aaNormal: ratio >= 4.5, aaaNormal: ratio >= 7, aaLarge: ratio >= 3 };
}

function numberBaseRun(value, fromBase, toBase) {
  var parsed = parseInt(String(value), Number(fromBase) || 10);
  if (Number.isNaN(parsed)) throw new Error('Value is not valid in base ' + fromBase);
  return parsed.toString(Number(toBase) || 16);
}

function lineDiffRun(leftText, rightText) {
  var left = String(leftText).split(/\r?\n/);
  var right = String(rightText).split(/\r?\n/);
  var maxLen = Math.max(left.length, right.length);
  var result = [];
  for (var i = 0; i < maxLen; i++) {
    var l = left[i];
    var r = right[i];
    if (l === r && l !== undefined) result.push({ type: 'same', line: l });
    else { if (l !== undefined) result.push({ type: 'removed', line: l }); if (r !== undefined) result.push({ type: 'added', line: r }); }
  }
  return result;
}

function htmlToJsxRun(html) {
  return String(html)
    .replace(/\bclass=/g, 'className=').replace(/\bfor=/g, 'htmlFor=')
    .replace(/\btabindex=/gi, 'tabIndex=').replace(/\breadonly\b/gi, 'readOnly').replace(/\bmaxlength=/gi, 'maxLength=')
    .replace(/\bonclick=/gi, 'onClick=').replace(/\bonchange=/gi, 'onChange=')
    .replace(/<(input|img|br|hr|meta|link)([^>]*?)(?<!\/)>/gi, '<$1$2 />')
    .replace(/<!--([\s\S]*?)-->/g, '{/*$1*/}');
}

function cssToScssRun(css) {
  var vars = [];
  var converted = String(css).replace(/--([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g, function (_m, name, val) { vars.push('$' + name + ': ' + String(val).trim() + ';'); return ''; });
  converted = converted.replace(/var\(--([a-zA-Z0-9_-]+)\)/g, function (_m, name) { return '$' + name; });
  var header = vars.length > 0 ? vars.join('\n') + '\n\n' : '';
  return header + converted.trim();
}

function apiSnippetsRun(method, url, bodyJson) {
  var m = String(method).toUpperCase();
  var safeUrl = String(url).trim() || 'https://api.example.com/v1/items';
  var hasBody = ['GET', 'HEAD'].indexOf(m) === -1 && bodyJson && String(bodyJson).trim().length > 0;
  var body = String(bodyJson || '').trim();
  return {
    curl: hasBody ? 'curl -X ' + m + ' "' + safeUrl + '" \\\n  -H "Content-Type: application/json" \\\n  -d ' + JSON.stringify(body) : 'curl -X ' + m + ' "' + safeUrl + '" \\\n  -H "Accept: application/json"',
    fetchJs: hasBody ? 'const response = await fetch("' + safeUrl + '", {\n  method: "' + m + '",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(' + body + ')\n});\nconst data = await response.json();' : 'const response = await fetch("' + safeUrl + '", { method: "' + m + '" });\nconst data = await response.json();',
    pythonRequests: hasBody ? 'import requests\n\nres = requests.' + m.toLowerCase() + '("' + safeUrl + '", json=' + body + ')\nprint(res.status_code, res.json())' : 'import requests\n\nres = requests.' + m.toLowerCase() + '("' + safeUrl + '")\nprint(res.status_code, res.json())'
  };
}

function caesarRun(text, shift) {
  var s = ((Number(shift) || 3) % 26 + 26) % 26;
  return String(text).replace(/[a-zA-Z]/g, function (c) {
    var base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + s) % 26) + base);
  });
}

function vigenereRun(text, key, decrypt) {
  var k = String(key || 'key').toLowerCase().replace(/[^a-z]/g, '') || 'a';
  var ki = 0;
  return String(text).replace(/[a-zA-Z]/g, function (c) {
    var base = c <= 'Z' ? 65 : 97;
    var shift = k.charCodeAt(ki % k.length) - 97;
    ki += 1;
    if (decrypt) shift = (26 - shift) % 26;
    return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
  });
}

function xorHexRun(text, key) {
  var bytes = Buffer.from(String(text), 'utf8');
  var keyBytes = Buffer.from(String(key || 'key'), 'utf8');
  if (keyBytes.length === 0) throw new Error('XOR key must not be empty.');
  var out = Buffer.alloc(bytes.length);
  for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
  return out.toString('hex');
}

function classifyIpv4Run(ip) {
  var parts = String(ip).split('.');
  if (parts.length !== 4 || parts.some(function (p) { return !/^\d{1,3}$/.test(p) || Number(p) > 255; })) throw new Error("'" + ip + "' is not a valid IPv4 address.");
  var octets = parts.map(Number);
  var value = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  function inRange(base, prefix) {
    var mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    var baseValue = ipToIntRun(base);
    return (value & mask) === (baseValue & mask);
  }
  var classification = 'Global / Public';
  if (inRange('0.0.0.0', 8)) classification = 'Reserved (this-network)';
  else if (inRange('10.0.0.0', 8)) classification = 'Private (RFC1918 10/8)';
  else if (inRange('100.64.0.0', 10)) classification = 'Carrier-Grade NAT (RFC6598)';
  else if (inRange('127.0.0.0', 8)) classification = 'Loopback';
  else if (inRange('169.254.0.0', 16)) classification = 'Link-Local (APIPA)';
  else if (inRange('172.16.0.0', 12)) classification = 'Private (RFC1918 172.16/12)';
  else if (inRange('192.0.2.0', 24)) classification = 'Documentation (TEST-NET-1)';
  else if (inRange('192.168.0.0', 16)) classification = 'Private (RFC1918 192.168/16)';
  else if (inRange('198.51.100.0', 24)) classification = 'Documentation (TEST-NET-2)';
  else if (inRange('203.0.113.0', 24)) classification = 'Documentation (TEST-NET-3)';
  else if (inRange('224.0.0.0', 4)) classification = 'Multicast';
  else if (inRange('240.0.0.0', 4)) classification = 'Reserved (former Class E)';
  var firstOctet = octets[0];
  var addressClass = 'E';
  if (firstOctet < 128) addressClass = 'A'; else if (firstOctet < 192) addressClass = 'B'; else if (firstOctet < 224) addressClass = 'C'; else if (firstOctet < 240) addressClass = 'D (Multicast)';
  return { valid: true, version: 4, ip: String(ip), classification: classification, isPrivate: classification.indexOf('Private') !== -1, isLoopback: classification === 'Loopback', addressClass: addressClass, numeric: value, hex: value.toString(16).padStart(8, '0') };
}

function classifyIpv6Run(ip) {
  var normalized = String(ip).toLowerCase();
  if (!/^[0-9a-f:]+$/.test(normalized) || (normalized.match(/::/g) || []).length > 1) throw new Error("'" + ip + "' is not a valid IPv6 address.");
  var splitParts = normalized.split('::');
  var head = splitParts[0] ? splitParts[0].split(':').filter(Boolean) : [];
  var tail = splitParts.length > 1 ? (splitParts[1] ? splitParts[1].split(':').filter(Boolean) : []) : [];
  var missing = 8 - head.length - tail.length;
  if (splitParts.length === 1 && head.length !== 8) throw new Error("'" + ip + "' is not a valid IPv6 address.");
  if (missing < 0 || (splitParts.length > 1 && missing === 0 && head.length + tail.length !== 8)) throw new Error("'" + ip + "' is not a valid IPv6 address.");
  var groups = head.concat(new Array(Math.max(0, splitParts.length > 1 ? missing : 0)).fill('0')).concat(tail);
  if (groups.length !== 8 || groups.some(function (g) { return !/^[0-9a-f]{1,4}$/.test(g); })) throw new Error("'" + ip + "' is not a valid IPv6 address.");
  var value = 0n;
  for (var gi = 0; gi < groups.length; gi++) value = (value << 16n) | BigInt(parseInt(groups[gi], 16));
  function prefixMatch(baseBig, bits) {
    var mask = bits === 0 ? 0n : ((1n << BigInt(bits)) - 1n) << BigInt(128 - bits);
    return (value & mask) === (baseBig & mask);
  }
  var classification = 'Global Unicast';
  if (value === 0n) classification = 'Unspecified (::)';
  else if (value === 1n) classification = 'Loopback (::1)';
  else if (prefixMatch(0xff00n << 112n, 8)) classification = 'Multicast';
  else if (prefixMatch(0xfe80n << 112n, 10)) classification = 'Link-Local';
  else if (prefixMatch(0xfc00n << 112n, 7)) classification = 'Unique-Local (ULA)';
  else if (prefixMatch(0x20010db8n << 96n, 32)) classification = 'Documentation (2001:db8::/32)';
  else if (prefixMatch(0xffffn << 32n, 96)) classification = 'IPv4-Mapped';
  else if (prefixMatch(0x2001n << 96n, 32)) classification = 'Teredo / Special-Purpose';
  return { valid: true, version: 6, ip: normalized, expanded: groups.join(':'), classification: classification, isPrivate: classification === 'Link-Local' || classification === 'Unique-Local (ULA)', isLoopback: classification === 'Loopback (::1)', bigint: value.toString() };
}

function ipIntelRun(ip, cidr) {
  var isV4 = /^[0-9.]+$/.test(String(ip));
  var result = isV4 ? classifyIpv4Run(ip) : classifyIpv6Run(ip);
  if (!cidr) return result;
  var cidrIsV4 = /^[0-9./]+$/.test(String(cidr)) && String(cidr).indexOf('::') === -1;
  if (cidrIsV4 !== isV4) throw new Error("Address family mismatch between '" + ip + "' and '" + cidr + "'.");
  if (isV4) {
    var subnet = subnetRun(cidr);
    var splitC = String(cidr).split('/');
    var prefix = splitC[1] !== undefined ? Number(splitC[1]) : 32;
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error('IPv4 CIDR prefix must be between 0 and 32.');
    var mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    var baseValue = ipToIntRun(splitC[0]);
    var inSubnet = ((Number(result.numeric) & mask) === (baseValue & mask));
    result.cidr = cidr; result.inSubnet = inSubnet; result.subnet = subnet;
    return result;
  }
  var splitV6 = String(cidr).split('/');
  var prefixV6 = splitV6[1] !== undefined ? Number(splitV6[1]) : 128;
  if (!Number.isInteger(prefixV6) || prefixV6 < 0 || prefixV6 > 128) throw new Error('IPv6 CIDR prefix must be between 0 and 128.');
  var baseBig = BigInt(classifyIpv6Run(splitV6[0] || '::').bigint);
  var valueBig = BigInt(result.bigint);
  var maskV6 = prefixV6 === 0 ? 0n : ((1n << BigInt(prefixV6)) - 1n) << BigInt(128 - prefixV6);
  result.cidr = cidr; result.inSubnet = (valueBig & maskV6) === (baseBig & maskV6);
  return result;
}

function assertSafeHttpTarget(rawUrl) {
  var url = new URL(String(rawUrl).trim());
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error("Blocked URL scheme '" + url.protocol + "'. Only http: and https: are allowed.");
  var host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || host.slice(-10) === '.localhost' || host.slice(-6) === '.local' || host.slice(-9) === '.internal' || /^(localhost|0\.0\.0\.0|127\.|10\.|169\.254\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host)) {
    throw new Error("Requests to loopback, link-local, or private-network host '" + host + "' are blocked.");
  }
  if (host.indexOf('172.') === 0) {
    var second = Number(host.split('.')[1]);
    if (second >= 16 && second <= 31) throw new Error("Requests to private-network host '" + host + "' are blocked.");
  }
  if (host.indexOf('fc') === 0 || host.indexOf('fd') === 0 || host.indexOf('fe80') === 0) throw new Error("Requests to private IPv6 host '" + host + "' are blocked.");
  return url;
}

async function httpRequestRun(args) {
  var url = assertSafeHttpTarget(args.url !== undefined ? args.url : '');
  var method = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].indexOf(String(args.method)) !== -1 ? String(args.method) : 'GET';
  var timeoutMs = Math.min(30000, Math.max(1000, Number(args.timeoutMs) || 12000));
  var maxBytes = Math.min(1000000, Math.max(1000, Number(args.maxBytes) || 200000));
  var headers = { Accept: 'application/json, text/plain;q=0.9, */*;q=0.8' };
  if (args.headersJson) headers = Object.assign(headers, JSON.parse(String(args.headersJson)));
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  try {
    var response = await fetch(url, { method: method, headers: headers, body: (method === 'GET' || method === 'HEAD' || args.body === undefined) ? undefined : String(args.body), signal: controller.signal, redirect: 'follow' });
    var responseHeaders = {};
    response.headers.forEach(function (value, key) { responseHeaders[key] = value; });
    var bodyText = await response.text();
    var preview = bodyText.slice(0, maxBytes);
    return { url: response.url || url.toString(), method: method, status: response.status, statusText: response.statusText, ok: response.ok, contentType: response.headers.get('content-type') || null, headers: responseHeaders, bodyPreview: preview, bodyBytes: Buffer.byteLength(bodyText, 'utf8'), truncated: bodyText.length > preview.length };
  } catch (error) {
    if (error && error.name === 'AbortError') throw new Error('Request to ' + url.host + ' timed out after ' + timeoutMs + ' ms.');
    throw error;
  } finally { clearTimeout(timer); }
}

var DNS_STATUS = { 0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };

async function dnsLookupRun(args) {
  var domain = String(args.domain !== undefined ? args.domain : '').trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
  var recordType = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA'].indexOf(String(args.recordType)) !== -1 ? String(args.recordType) : 'A';
  var resolver = String(args.resolver !== undefined ? args.resolver : 'google') === 'cloudflare' ? 'cloudflare' : 'google';
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain)) throw new Error("'" + domain + "' is not a valid domain name. Provide a hostname without scheme or path.");
  var endpoint = resolver === 'cloudflare' ? 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=' + recordType : 'https://dns.google/resolve?name=' + encodeURIComponent(domain) + '&type=' + recordType;
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 10000);
  try {
    var response = await fetch(endpoint, { headers: { Accept: 'application/dns-json' }, signal: controller.signal });
    if (!response.ok) throw new Error('DNS-over-HTTPS resolver returned HTTP ' + response.status + '.');
    var data = await response.json();
    var answers = (data.Answer || []).map(function (a) { return { name: a.name, type: a.type, ttl: a.TTL, data: a.data }; });
    return { domain: domain, recordType: recordType, resolver: resolver, status: data.Status !== undefined ? data.Status : 0, statusLabel: DNS_STATUS[data.Status !== undefined ? data.Status : 0] || 'UNKNOWN', answerCount: answers.length, answers: answers, authority: (data.Authority || []).map(function (a) { return a.data; }) };
  } finally { clearTimeout(timer); }
}

async function runProschoolTool(name, args) {
  args = args || {};
  var input = args.input !== undefined ? String(args.input) : '';
  var input2 = args.input2 !== undefined ? String(args.input2) : undefined;
  if (name === 'proschool_developer_tools') {
    var op = String(args.operation !== undefined ? args.operation : 'sha256');
    switch (op) {
      case 'sha256': return { operation: op, sha256: hashHex('sha256', input) };
      case 'base64': return { operation: op, base64: Buffer.from(input, 'utf8').toString('base64') };
      case 'base64_decode': return { operation: op, text: Buffer.from(input, 'base64').toString('utf8') };
      case 'hex_encode': return { operation: op, hex: textToHexRun(input) };
      case 'hex_decode': return { operation: op, text: hexToTextRun(input) };
      case 'binary_encode': return { operation: op, binary: textToBinaryRun(input) };
      case 'binary_decode': return { operation: op, text: binaryToTextRun(input) };
      case 'html_encode': return { operation: op, escaped: htmlEscapeRun(input) };
      case 'html_decode': return { operation: op, text: htmlUnescapeRun(input) };
      case 'slugify': return { operation: op, slug: slugifyRun(input) };
      case 'morse': return { operation: op, morse: morseRun(input) };
      case 'crc32': return { operation: op, crc32: crc32Run(input) };
      case 'fnv1a64': return { operation: op, fnv1a64: fnv1a64Run(input) };
      case 'chmod': return Object.assign({ operation: op }, chmodRun(input));
      case 'cron': return Object.assign({ operation: op }, cronDescribe(input));
      case 'password_entropy': return Object.assign({ operation: op }, passwordEntropyRun(input));
      case 'security_scan': { var f = securityScanRun(input); return { operation: op, findingCount: f.length, findings: f }; }
      case 'code_complexity': return Object.assign({ operation: op }, codeComplexityRun(input));
      case 'subnet': return Object.assign({ operation: op }, subnetRun(input || '10.42.0.0/24'));
      case 'entropy': return Object.assign({ operation: op }, shannonRun(input));
      case 'jwt': return Object.assign({ operation: op }, jwtDecodeRun(input));
      default: throw new Error("Operation '" + op + "' runs on the full PROSCHOOL engine (npm run mcp:stdio) or the PROSCHOOL app.");
    }
  }
  if (name === 'proschool_data_transform') {
    var dop = String(args.operation !== undefined ? args.operation : 'json_format');
    switch (dop) {
      case 'json_format': return { operation: dop, formatted: jsonText(JSON.parse(input)) };
      case 'json_minify': return { operation: dop, minified: JSON.stringify(JSON.parse(input)) };
      case 'json_validate': { try { var p = JSON.parse(input); return { operation: dop, valid: true, type: Array.isArray(p) ? 'array' : typeof p }; } catch (e) { return { operation: dop, valid: false, error: String(e.message || e) }; } }
      case 'json_to_yaml': return { operation: dop, yaml: jsonToYamlRun(input) };
      case 'yaml_to_json': return { operation: dop, json: yamlToJsonRun(input) };
      case 'csv_to_json': return { operation: dop, json: csvToJsonRun(input) };
      case 'json_to_csv': return { operation: dop, csv: jsonToCsvRun(input) };
      case 'url_parse': return Object.assign({ operation: dop }, urlParseRun(input));
      case 'url_encode': return { operation: dop, encoded: encodeURIComponent(input) };
      case 'url_decode': return { operation: dop, decoded: decodeURIComponent(input) };
      case 'regex_test': return Object.assign({ operation: dop }, regexTestRun(input, args));
      case 'uuid_v4': return { operation: dop, uuids: uuidV4Run(args.count) };
      case 'timestamp': return Object.assign({ operation: dop }, timestampRun(input));
      case 'color_contrast': return Object.assign({ operation: dop }, colorContrastRun(input, input2 !== undefined ? input2 : '#ffffff'));
      case 'number_base': return { operation: dop, converted: numberBaseRun(input, args.fromBase, args.toBase) };
      case 'line_diff': { var d = lineDiffRun(input, input2 !== undefined ? input2 : ''); return { operation: dop, added: d.filter(function (x) { return x.type === 'added'; }).length, removed: d.filter(function (x) { return x.type === 'removed'; }).length, unchanged: d.filter(function (x) { return x.type === 'same'; }).length, diff: d }; }
      case 'html_to_jsx': return { operation: dop, jsx: htmlToJsxRun(input) };
      case 'css_to_scss': return { operation: dop, scss: cssToScssRun(input) };
      case 'api_snippets': return Object.assign({ operation: dop }, apiSnippetsRun(args.method !== undefined ? args.method : 'GET', input, input2));
      case 'caesar': return { operation: dop, output: caesarRun(input, args.count), shift: Number(args.count) || 3 };
      case 'vigenere': return { operation: dop, output: vigenereRun(input, input2 !== undefined ? input2 : 'key', Boolean(args.decrypt)) };
      case 'xor': return { operation: dop, output: xorHexRun(input, input2 !== undefined ? input2 : 'key') };
      case 'sha1': return { operation: dop, sha1: hashHex('sha1', input) };
      case 'sha384': return { operation: dop, sha384: hashHex('sha384', input) };
      case 'sha512': return { operation: dop, sha512: hashHex('sha512', input) };
      default: throw new Error("Operation '" + dop + "' runs on the full PROSCHOOL engine (npm run mcp:stdio) or the PROSCHOOL app.");
    }
  }
  if (name === 'proschool_http_request') return await httpRequestRun(args);
  if (name === 'proschool_dns_lookup') return await dnsLookupRun(args);
  if (name === 'proschool_ip_intel') return ipIntelRun(String(args.ip !== undefined ? args.ip : ''), args.cidr !== undefined ? String(args.cidr) : undefined);
  if (name === 'proschool_execute_code' && (args.languageId === 'javascript' || args.languageId === 'typescript')) {
    var logs = [];
    var sandbox = { console: { log: function () { logs.push(Array.prototype.slice.call(arguments).map(String).join(' ')); } } };
    try { vm.runInNewContext(String(args.code || ''), sandbox, { timeout: 1000 }); return { success: true, stdout: logs, stderr: [] }; }
    catch (e) { return { success: false, stdout: logs, stderr: [String(e)] }; }
  }
  if (name === 'proschool_ide_diagnostics') {
    var issues = [];
    String(args.content || '').split('\n').forEach(function (line, idx) {
      if (/\beval\s*\(/.test(line)) issues.push({ line: idx + 1, severity: 'error', rule: 'security/no-eval' });
      if (/\.innerHTML\s*=/.test(line)) issues.push({ line: idx + 1, severity: 'warning', rule: 'security/xss-sink' });
    });
    return { fileName: args.fileName || 'file.js', issueCount: issues.length, issues: issues };
  }
  return { tool: name, supportedLocally: false, note: "This tool runs on the full PROSCHOOL engine. Start it locally with 'npm run mcp:stdio' from the PROSCHOOL repository, or open the PROSCHOOL app.", catalogUrl: appUrl };
}
`;
}

export function generateStandaloneMcpServerScript(appUrl = 'https://proschool.app'): string {
  const toolsJson = JSON.stringify(PROSCHOOL_MCP_TOOLS, null, 2);
  return `#!/usr/bin/env node
/**
 * PROSCHOOL Zero-Dependency Standalone MCP Server (stdio JSON-RPC 2.0)
 * Drop into Claude Desktop, Cursor, VS Code Copilot, Windsurf, or Gemini CLI.
 * Zero external npm packages required — pure Node.js >= 18 ESM.
 * Executes PROSCHOOL developer, data-transform, HTTP, DNS, and IP tools locally.
 * Origin: ${appUrl}
 */
import readline from 'node:readline';
import crypto from 'node:crypto';
import vm from 'node:vm';

const appUrl = '${appUrl}';
const TOOLS = ${toolsJson};

${generateMcpToolRuntimeJs()}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\\n');
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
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
        serverInfo: { name: 'proschool-static-mcp', version: '3.0.0' },
        instructions: 'PROSCHOOL standalone MCP server. proschool_developer_tools, proschool_data_transform, proschool_http_request, proschool_dns_lookup, proschool_ip_intel, proschool_ide_diagnostics, and JavaScript/TypeScript proschool_execute_code run fully locally; catalog, curriculum, book, translation, and credential tools require the full engine (npm run mcp:stdio) or the PROSCHOOL app.',
      },
    });
  }
  if (req.method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }
  if (req.method === 'ping') {
    return send({ jsonrpc: '2.0', id, result: { ok: true, mode: 'proschool-standalone' } });
  }
  if (req.method === 'tools/call') {
    try {
      const out = await runProschoolTool(req.params?.name, req.params?.arguments);
      return send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] },
      });
    } catch (error) {
      return send({
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : 'Tool execution failed.' }] },
      });
    }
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
 * Executes PROSCHOOL developer, data-transform, HTTP, DNS, and IP tools locally.
 */
import http from 'node:http';
import crypto from 'node:crypto';
import vm from 'node:vm';

const appUrl = '${appUrl}';
const PORT = Number(process.env.PROSCHOOL_MCP_PORT || 8787);
const TOOLS = ${toolsJson};

${generateMcpToolRuntimeJs()}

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
    res.end(JSON.stringify({ name: 'proschool-local-http-mcp', url: \`http://127.0.0.1:\${PORT}/mcp\`, origin: appUrl, tools: TOOLS }, null, 2));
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
      result: { protocolVersion: '${MCP_PROTOCOL_VERSION}', capabilities: { tools: {} }, serverInfo: { name: 'proschool-local-http-mcp', version: '3.0.0' } }
    }));
    return;
  }
  if (rpc.method === 'tools/list') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({ jsonrpc: '2.0', id, result: { tools: TOOLS } }));
    return;
  }
  if (rpc.method === 'ping') {
    res.writeHead(200, CORS);
    res.end(JSON.stringify({ jsonrpc: '2.0', id, result: { ok: true, mode: 'proschool-local-http' } }));
    return;
  }
  if (rpc.method === 'tools/call') {
    try {
      const out = await runProschoolTool(rpc.params?.name, rpc.params?.arguments);
      res.writeHead(200, CORS);
      res.end(JSON.stringify({
        jsonrpc: '2.0', id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] }
      }));
    } catch (error) {
      res.writeHead(200, CORS);
      res.end(JSON.stringify({
        jsonrpc: '2.0', id,
        result: { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : 'Tool execution failed.' }] }
      }));
    }
    return;
  }
  res.writeHead(200, CORS);
  res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(\`PROSCHOOL Local HTTP MCP Server listening on http://127.0.0.1:\${PORT}/mcp\`);
});
`;
}

