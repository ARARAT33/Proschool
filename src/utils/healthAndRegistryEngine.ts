import type { PlatformSection } from '../types/proschool';

export type CapabilityTier = 1 | 2 | 3 | 4 | 5;

export interface CapabilityTierInfo {
  tier: CapabilityTier;
  code: 'working' | 'browser-limited' | 'external-required' | 'simulation' | 'roadmap';
  labelEn: string;
  labelHy: string;
  descEn: string;
  descHy: string;
}

export const CAPABILITY_TIERS: Record<CapabilityTier, CapabilityTierInfo> = {
  1: {
    tier: 1,
    code: 'working',
    labelEn: 'Working in Browser',
    labelHy: 'Աշխատում է 100% Բրաուզերում',
    descEn: 'Executes deterministically in browser memory/sandbox with zero server.',
    descHy: 'Աշխատում է ամբողջությամբ բրաուզերում՝ առանց սերվերի։',
  },
  2: {
    tier: 2,
    code: 'browser-limited',
    labelEn: 'Browser-Limited',
    labelHy: 'Բրաուզերային Սահմանափակում',
    descEn: 'Works client-side within browser security, CORS, or API constraints.',
    descHy: 'Աշխատում է տեղում՝ բրաուզերի CORS և անվտանգության սահմաններում։',
  },
  3: {
    tier: 3,
    code: 'external-required',
    labelEn: 'BYOK / External Service',
    labelHy: 'Արտաքին Ծառայություն / BYOK',
    descEn: 'Requires user-supplied API key, token, or local localhost daemon.',
    descHy: 'Պահանջում է օգտատիրոջ API բանալի կամ տեղային ծրագիր։',
  },
  4: {
    tier: 4,
    code: 'simulation',
    labelEn: 'Educational Simulation',
    labelHy: 'Կրթական Սիմուլյացիա',
    descEn: 'Deterministic model illustrating kernel, cloud, or hardware behavior.',
    descHy: 'Իրատեսական ուսումնական մոդելավորում՝ առանց իրական OS մուտքի։',
  },
  5: {
    tier: 5,
    code: 'roadmap',
    labelEn: 'Roadmap / Planned',
    labelHy: 'Զարգացման Փուլում',
    descEn: 'Architectural blueprint planned for progressive WebAssembly/local expansion.',
    descHy: 'Նախատեսված է հետագա ընդլայնման համար։',
  },
};

export interface ModuleCapabilityEntry {
  id: string;
  nameEn: string;
  nameHy: string;
  section: PlatformSection | 'workspace';
  tier: CapabilityTier;
  runtimeType: string;
  limitationNote: string;
}

export const PLATFORM_CAPABILITY_MATRIX: ModuleCapabilityEntry[] = [
  {
    id: 'cap-workspace',
    nameEn: 'Unified Workspace, IndexedDB & ZIP Backup',
    nameHy: 'Միասնական Աշխատատեղ, IndexedDB և ZIP Պահուստ',
    section: 'workspace',
    tier: 1,
    runtimeType: 'IndexedDB + localStorage + Pure-TS PKZIP',
    limitationNote: 'Data lives in your browser storage; export ZIP/JSON regularly for cross-device backup.',
  },
  {
    id: 'cap-ide-web',
    nameEn: 'VS Web IDE (HTML/CSS/JS + Web Worker + Diff + Git Snapshots)',
    nameHy: 'VS Web IDE (HTML/CSS/JS + Web Worker + Diff)',
    section: 'playground',
    tier: 1,
    runtimeType: 'Sandboxed Iframe + Browser Web Worker',
    limitationNote: 'JS/TS/HTML/CSS run natively; compiled C++/Rust/Go code uses curated runtime subset or external runner.',
  },
  {
    id: 'cap-ai-neural',
    nameEn: 'Neural Network Backprop Trainer & Transformer Attention',
    nameHy: 'Նեյրոնային Ցանց և Transformer Attention',
    section: 'ai',
    tier: 1,
    runtimeType: 'Client-side Float Math + Canvas 2D',
    limitationNote: 'Exact math runs offline; multi-billion-parameter LLMs require BYOK or local Ollama (Tier 3).',
  },
  {
    id: 'cap-ai-byok',
    nameEn: 'BYOK AI Engineering Assistant (Gemini / OpenAI / Ollama)',
    nameHy: 'BYOK ԱԲ Օգնական (Gemini / OpenAI / Ollama)',
    section: 'ai',
    tier: 3,
    runtimeType: 'Direct Browser Fetch + Preview Diff Gate',
    limitationNote: 'Requires your own API key or local Ollama server; falls back to offline AST audit when no key is set.',
  },
  {
    id: 'cap-tools-100k',
    nameEn: 'Developer Toolbox (Crypto, JWT, Subnet, Diff, SQL, QR)',
    nameHy: 'Ծրագրավորման Գործիքներ (Crypto, JWT, Subnet, Diff, SQL)',
    section: 'tools',
    tier: 1,
    runtimeType: 'Deterministic Browser TypeScript Engine',
    limitationNote: 'Runs 100% offline in the browser.',
  },
  {
    id: 'cap-arena',
    nameEn: 'Algorithm Arena & Complexity Judge',
    nameHy: 'Ալգորիթմների Արենա և Թեստավորում',
    section: 'arena',
    tier: 1,
    runtimeType: 'Deterministic JS/Python Test Case Runner',
    limitationNote: 'Browser test harness evaluates curated algorithmic suites.',
  },
  {
    id: 'cap-books',
    nameEn: '12 Engineering Monographs & W3C Exam Verification',
    nameHy: '12 Ինժեներական Գրքեր և Վկայագրեր',
    section: 'books',
    tier: 1,
    runtimeType: 'Static Catalog + WebCrypto ECDSA P-256',
    limitationNote: 'W3C JSON-LD proofs are cryptographically signed client-side; academic acceptance depends on institution policy.',
  },
  {
    id: 'cap-p2p',
    nameEn: 'P2P Teams & BroadcastChannel / WebRTC Mesh',
    nameHy: 'P2P Թիմեր և BroadcastChannel / WebRTC',
    section: 'p2p',
    tier: 2,
    runtimeType: 'WebRTC DataChannel + BroadcastChannel',
    limitationNote: 'Same-browser tabs sync automatically; cross-network peers exchange SDP offers manually (zero signaling server).',
  },
  {
    id: 'cap-aweshell-vfs',
    nameEn: 'AweShell Browser VFS & Git Workflow',
    nameHy: 'AweShell Բրաուզերային VFS և Git',
    section: 'ecosystem',
    tier: 4,
    runtimeType: 'In-Memory POSIX Virtual Filesystem',
    limitationNote: 'VFS terminal is a browser POSIX simulation; connect Localhost WebSocket bridge for a real OS shell (Tier 3).',
  },
  {
    id: 'cap-cellkernel-cloud',
    nameEn: 'CellKernel OS Scheduler & Cloud/K8s Simulator',
    nameHy: 'CellKernel OS և Cloud/K8s Սիմուլյատոր',
    section: 'labs',
    tier: 4,
    runtimeType: 'Educational Architecture Model',
    limitationNote: 'Simulates Ring 0/3 capability IPC and Kubernetes scheduling without real VM virtualization.',
  },
  {
    id: 'cap-mcp-sw',
    nameEn: 'Static /mcp Service Worker & Localhost Bridge',
    nameHy: 'Ստատիկ /mcp Service Worker և Localhost Կամուրջ',
    section: 'ecosystem',
    tier: 2,
    runtimeType: 'Service Worker + Local Node.js stdio/HTTP',
    limitationNote: 'Works in browser SW; desktop AI clients (Claude/Cursor) use downloaded stdio/localhost `.mjs` script.',
  },
  {
    id: 'cap-native-toolchains',
    nameEn: 'Full Multi-GB Native Compilers & Docker Engine',
    nameHy: 'Հսկայական Կոմպիլյատորներ և Docker',
    section: 'playground',
    tier: 5,
    runtimeType: 'Localhost Connector / Future WASM Modules',
    limitationNote: 'Heavy native binaries cannot run on static hosting without a user-run local connector.',
  },
];

export interface ExecutionProfileSpec {
  id: string;
  name: string;
  tier: CapabilityTier;
  description: string;
  limits: string;
}

export const EXECUTION_PROFILES: ExecutionProfileSpec[] = [
  {
    id: 'exec-web-sandbox',
    name: 'Browser Sandboxed Iframe (HTML/CSS/JS)',
    tier: 1,
    description: 'Isolated iframe with allow-scripts rendering live DOM, CSS, and console hooks.',
    limits: 'No parent DOM access; external CDN imports require internet unless cached.',
  },
  {
    id: 'exec-web-worker',
    name: 'Isolated Browser Web Worker (JS Compute)',
    tier: 1,
    description: 'Runs compute-heavy JavaScript off the UI thread with 2.5s infinite-loop termination.',
    limits: 'No DOM access inside Worker; isolated from Cloudflare/cloud servers.',
  },
  {
    id: 'exec-deterministic-multi',
    name: 'Deterministic Multi-Language & SQL Runner',
    tier: 1,
    description: 'Step-by-step variable tracer and educational Python/TS/SQL evaluator.',
    limits: 'Curated language subset for tracing & education; not a full CPython C-extension host.',
  },
  {
    id: 'exec-local-ws',
    name: 'Localhost External Runtime Bridge (WebSocket)',
    tier: 3,
    description: 'Delegates execution to a user-authorized ws://127.0.0.1 daemon on your machine.',
    limits: 'Requires explicit permission and a locally running bridge.',
  },
];

export interface BrowserCapabilityReport {
  checkedAt: string;
  indexedDB: boolean;
  opfs: boolean;
  fileSystemAccess: boolean;
  serviceWorker: boolean;
  webWorker: boolean;
  webAssembly: boolean;
  webCrypto: boolean;
  webRTC: boolean;
  webGL: boolean;
  webGPU: boolean;
  broadcastChannel: boolean;
  webSerial: boolean;
  webUSB: boolean;
}

export function probeBrowserCapabilities(): BrowserCapabilityReport {
  const hasNav = typeof navigator !== 'undefined';
  const hasWin = typeof window !== 'undefined';

  let hasWebGL = false;
  try {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      hasWebGL = !!(canvas.getContext('webgl') || canvas.getContext('webgl2'));
    }
  } catch {
    hasWebGL = false;
  }

  return {
    checkedAt: new Date().toISOString(),
    indexedDB: typeof indexedDB !== 'undefined',
    opfs: hasNav && typeof (navigator.storage as unknown as { getDirectory?: unknown })?.getDirectory === 'function',
    fileSystemAccess: hasWin && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function',
    serviceWorker: hasNav && 'serviceWorker' in navigator,
    webWorker: typeof Worker !== 'undefined',
    webAssembly: typeof WebAssembly !== 'undefined',
    webCrypto: typeof globalThis.crypto?.subtle !== 'undefined',
    webRTC: typeof RTCPeerConnection !== 'undefined',
    webGL: hasWebGL,
    webGPU: hasNav && 'gpu' in navigator,
    broadcastChannel: typeof BroadcastChannel !== 'undefined',
    webSerial: hasNav && 'serial' in navigator,
    webUSB: hasNav && 'usb' in navigator,
  };
}

export function inspectBinaryHexPreview(textOrBytes: string | Uint8Array, maxBytes = 64): string {
  const bytes = typeof textOrBytes === 'string' ? new TextEncoder().encode(textOrBytes) : textOrBytes;
  const slice = bytes.subarray(0, maxBytes);
  const lines: string[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.subarray(i, i + 16);
    const offset = i.toString(16).padStart(4, '0');
    const hex = Array.from(chunk, (b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
    const ascii = Array.from(chunk, (b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');
    lines.push(`${offset}  ${hex}  |${ascii}|`);
  }
  return lines.join('\n') || '(0 bytes)';
}
