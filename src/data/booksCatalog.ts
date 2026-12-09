export interface BookChapter {
  id: string;
  chapterNumber: number;
  title: string;
  readingMinutes: number;
  formula?: string;
  summary: string;
  sections: {
    heading: string;
    body: string[];
    callout?: string;
  }[];
  codeSample: {
    languageId: 'javascript' | 'python' | 'sql' | 'html';
    label: string;
    code: string;
  };
  checkpointQuiz: {
    question: string;
    options: string[];
    correctIndex: number;
  };
}

export interface EngineeringBook {
  id: string;
  title: string;
  titleHy: string;
  subtitle: string;
  authors: string;
  edition: string;
  category: 'Systems & Kernels' | 'AI & Algorithms' | 'Web & UI Systems' | 'Security & Distributed';
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  isbnRef: string;
  accentHex: string;
  description: string;
  chapters: BookChapter[];
}

export const ENGINEERING_BOOKS_CATALOG: EngineeringBook[] = [
  {
    id: 'cellkernel-os',
    title: 'CellKernel OS: Cellular Microkernel Architecture',
    titleHy: 'CellKernel OS. Բջջային Միկրոկեռնելների Ճարտարապետություն',
    subtitle: 'Capability-Isolated Rings, Zero-Copy Mailbox IPC & Deterministic Scheduling',
    authors: 'AWE OS Systems Research Group',
    edition: '2nd Revised Monograph · 2026',
    category: 'Systems & Kernels',
    difficulty: 'Advanced',
    isbnRef: 'PRO-MONO-001',
    accentHex: '#059669',
    description:
      'Deep engineering treatise on the cellular microkernel design exemplified by AWE_OS_Cellkernel: partitioning OS subsystems into capability-verified Cells communicating strictly over bounded ring-buffer IPC channels.',
    chapters: [
      {
        id: 'ck-ch1',
        chapterNumber: 1,
        title: 'Cellular Microkernel Philosophy & Fault Domains',
        readingMinutes: 14,
        formula: 'T_ipc = T_cap_verify + O(1)_ring_enqueue <= 85 CPU cycles',
        summary: 'Why decomposing monolithic kernels into isolated Cells stops driver panics from crashing the supervisor.',
        sections: [
          {
            heading: 'Monolithic Risk vs. Cellular Containment',
            body: [
              'In traditional monolithic kernels, an out-of-bounds write inside a filesystem or network driver corrupts kernel heap metadata globally. A cellular microkernel isolates each subsystem inside its own address space (Ring 1 for services, Ring 3 for untrusted compute, Ring 0 reserved strictly for scheduler and capability arbitration).',
              'Each Cell receives a sparse capability vector at boot time—for instance CAP_IO_READ or CAP_NET_MESH—so even a compromised driver cannot forge memory mappings or elevate privileges.',
            ],
            callout: 'Invariant: Zero ambient authority. Every cross-cell syscall validates an unforgeable capability handle before enqueueing.',
          },
          {
            heading: 'Bounded Deterministic Ring Mailboxes',
            body: [
              'Instead of unbounded dynamic allocations on IRQ paths, Cells exchange fixed-size descriptors through pre-allocated ring buffers with monotonic sequence cursors.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'CellKernel Capability Arbiter Simulation',
          code: `const cells = [
  { cid: 1, name: 'supervisor', ring: 0, caps: ['CAP_SPAWN', 'CAP_IPC'] },
  { cid: 2, name: 'vfs-cell', ring: 1, caps: ['CAP_IO', 'CAP_IPC'] },
  { cid: 3, name: 'sandbox-cell', ring: 3, caps: [] },
];

function sendIpc(fromCid, toCid, opcode) {
  const sender = cells.find((c) => c.cid === fromCid);
  if (!sender || (!sender.caps.includes('CAP_IPC') && sender.ring !== 0)) {
    return { ok: false, error: \`EACCES: CID=\${fromCid} lacks CAP_IPC\` };
  }
  return { ok: true, frame: \`[\${sender.name} -> CID=\${toCid}] \${opcode}\` };
}

console.log(sendIpc(2, 1, 'FLUSH_WAL'));
console.log(sendIpc(3, 1, 'MOUNT_ROOT'));`,
        },
        checkpointQuiz: {
          question: 'Which layer in a CellKernel microkernel validates cross-cell capability handles?',
          options: [
            'Ring 0 supervisor & capability arbiter',
            'Ring 3 userland sandbox',
            'Unprivileged browser DOM parser',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'ck-ch2',
        chapterNumber: 2,
        title: 'Priority Fair-Share Scheduler & IRQ Tick Stepping',
        readingMinutes: 16,
        formula: 'Score(c) = Priority(c) - (ExecutedTicks(c) mod Quantum)',
        summary: 'Preventing high-priority IPC bursts from starving user-space compute Cells.',
        sections: [
          {
            heading: 'Anti-Starvation Aging Windows',
            body: [
              'Pure strict-priority scheduling risks locking Ring 3 compute Cells indefinitely whenever Ring 1 I/O interrupts arrive in bursts. Subtracting a bounded modulo quantum penalty dynamically rotates the active CID across ready queues.',
              'Try modifying the priorities and stepping CPU ticks inside PROSCHOOL Architecture Lab -> CellKernel OS tab.',
            ],
          },
        ],
        codeSample: {
          languageId: 'python',
          label: 'Deterministic Cell Scheduler Trace (Python)',
          code: `queue = [
    {"cid": 1, "name": "supervisor", "prio": 10, "ticks": 0},
    {"cid": 2, "name": "vfs", "prio": 8, "ticks": 0},
    {"cid": 3, "name": "worker", "prio": 5, "ticks": 0},
]

for step in range(1, 6):
    chosen = max(queue, key=lambda c: c["prio"] - (c["ticks"] % 4))
    chosen["ticks"] += 1
    print("tick", step, "-> CID", chosen["cid"], chosen["name"])`,
        },
        checkpointQuiz: {
          question: 'Why does the scheduler subtract executed ticks modulo quantum from base priority?',
          options: [
            'To prevent lower-priority cells from starving during heavy high-priority traffic',
            'To disable all Ring 0 interrupts permanently',
            'To bypass virtual memory translation',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'ck-ch3',
        chapterNumber: 3,
        title: 'Page-Table Descriptors & Isolated Slab Allocators',
        readingMinutes: 13,
        formula: 'VirtAddr = [PML4:9][PDPT:9][PD:9][PT:9][Offset:12]',
        summary: 'Mapping 4 KiB pages safely between hardware descriptors and isolated Cell memory pools.',
        sections: [
          {
            heading: 'W^X Memory Protection',
            body: [
              'No page frame may simultaneously hold Write and Execute flags. Code segments are sealed RX while mailbox ring pages remain RW + NX.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Virtual Address Bitwise Page Walker',
          code: `const virtAddr = 0x00405A2C;
const pageIndex = virtAddr >>> 12;
const pageOffset = virtAddr & 0xFFF;
console.log('Virtual Address:', '0x' + virtAddr.toString(16));
console.log('Page Index:', pageIndex, 'Byte Offset:', pageOffset);`,
        },
        checkpointQuiz: {
          question: 'What security invariant does W^X enforce on microkernel memory pages?',
          options: [
            'A memory page cannot be both writable and executable at the same time',
            'All Ring 3 pages are readable by every other process',
            'Page offsets must be 32 bits wide',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'gitops-edge-cdn',
    title: 'Zero-Server Edge CDNs, GitOps DNS & Open Protocols',
    titleHy: 'Առանց Սերվերի Edge CDN, GitOps DNS և Բաց Պրոտոկոլներ',
    subtitle: 'Static Asset Distribution, Web Font CORS Pipelines & Declarative Domain Registries',
    authors: 'Infrastructure & Web Standards Lab',
    edition: '1st Edition · 2026',
    category: 'Security & Distributed',
    difficulty: 'Intermediate',
    isbnRef: 'PRO-MONO-002',
    accentHex: '#0284c7',
    description:
      'Complete operational blueprint for running zero-server global infrastructure: declarative JSON-backed GitOps subdomain registries (is-a-dev model), immutable Web Font CSS APIs, and static Service Worker MCP gateways.',
    chapters: [
      {
        id: 'edge-ch1',
        chapterNumber: 1,
        title: 'Declarative GitOps DNS Registries & PR Automation',
        readingMinutes: 12,
        formula: 'PR(domain.json) -> SchemaLint -> DNS Record Sync -> Anycast Propagation',
        summary: 'How community domain registries validate CNAME/A/TXT JSON manifests via Git pull requests with zero central panel.',
        sections: [
          {
            heading: 'Validating DNS Record Schemas Before Merge',
            body: [
              'In automated registries such as community developer domains, every subdomain lives as a small JSON file inside version control specifying owner handle and DNS record targets (CNAME, A, AAAA, TXT).',
              'Continuous Integration validates ownership, prohibits conflicting CNAME + A records on the apex node, and pushes verified zone changes directly to edge DNS.',
            ],
            callout: 'RFC Rule: A CNAME record must never coexist with A, AAAA, or MX records on the exact same label.',
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'GitOps DNS JSON Schema Validator',
          code: `function validateDomainRecord(manifest) {
  const errors = [];
  if (!manifest.owner?.username) errors.push('Missing owner username');
  if (manifest.record?.CNAME && (manifest.record?.A || manifest.record?.MX)) {
    errors.push('RFC violation: CNAME cannot coexist with A or MX records');
  }
  return { valid: errors.length === 0, errors };
}

console.log(validateDomainRecord({ owner: { username: 'dev' }, record: { CNAME: 'site.pages.dev' } }));
console.log(validateDomainRecord({ owner: { username: 'dev' }, record: { CNAME: 'x.dev', A: ['1.2.3.4'] } }));`,
        },
        checkpointQuiz: {
          question: 'Which DNS combination violates RFC standards in a declarative domain manifest?',
          options: [
            'Having both CNAME and A/MX records on the exact same subdomain label',
            'Using two AAAA IPv6 records together',
            'Adding an HTTPS TXT verification record alongside an A record',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'edge-ch2',
        chapterNumber: 2,
        title: 'High-Speed Web Font APIs & Immutable Cache Headers',
        readingMinutes: 11,
        formula: 'Cache-Control: public, max-age=31536000, immutable',
        summary: 'Serving WOFF2 font glyphs and CSS2 endpoints globally with zero origin compute.',
        sections: [
          {
            heading: 'Cross-Origin Font Delivery & Font-Display Swap',
            body: [
              'Font files require explicit Access-Control-Allow-Origin: * headers because browsers enforce CORS even on public font fetches inside @font-face declarations.',
              'Combining unicode-range subsetting with font-display: swap eliminates invisible text flash (FOIT) while keeping initial CSS payloads tiny.',
            ],
          },
        ],
        codeSample: {
          languageId: 'html',
          label: 'Font-Display Swap & CORS Stylesheet Demo',
          code: `<div style="font-family: 'Plus Jakarta Sans', system-ui, sans-serif; padding: 16px; border: 1px solid #cbd5e1; border-radius: 10px;">
  <h3 style="margin: 0 0 6px 0; color: #059669;">AweConnect Edge Font Delivery</h3>
  <p style="margin: 0; font-size: 13px; color: #334155;">Zero-blocking typography rendered via unicode-range subsetting and swap policy.</p>
</div>`,
        },
        checkpointQuiz: {
          question: 'Why must web font CDN responses include Access-Control-Allow-Origin headers?',
          options: [
            'Browsers enforce CORS checks on @font-face binary WOFF2/TTF fetches',
            'Browsers refuse to parse CSS without a cookie header',
            'Fonts only load over FTP otherwise',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'edge-ch3',
        chapterNumber: 3,
        title: 'Service Worker Static MCP URL Gateways',
        readingMinutes: 14,
        formula: 'fetch("/mcp") -> ServiceWorker Intercept -> JSON-RPC 2.0 Dispatch -> Response(200)',
        summary: 'Exposing live HTTP JSON-RPC & SSE URLs cleanly from purely static websites.',
        sections: [
          {
            heading: 'Turning Any Static Origin into an MCP Server',
            body: [
              'By registering a root-scoped Service Worker (/mcp-sw.js) alongside static manifests (/mcp.json and /mcp/openapi.json), even a static SPA hosted at $0 cost responds directly to POST /mcp and GET /mcp/sse.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'JSON-RPC 2.0 Static Endpoint Dispatch',
          code: `const rpcReq = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };
console.log('Dispatching:', JSON.stringify(rpcReq));
console.log('Static MCP transport ready on /mcp and /mcp/sse');`,
        },
        checkpointQuiz: {
          question: 'Which browser primitive allows a zero-server static page to intercept POST /mcp requests on its origin?',
          options: [
            'A registered Service Worker fetch event handler',
            'HTML marquee elements',
            'Inline CSS custom properties',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'algorithms-mastery',
    title: 'Algorithms, Complexity & Competitive Engineering',
    titleHy: 'Ալգորիթմներ, Բարդություն և Մրցակցային Ծրագրավորում',
    subtitle: 'Asymptotic Tight Bounds, Dynamic Programming, Graphs & Amortized Structures',
    authors: 'PROSCHOOL Olympiad & Algorithms Faculty',
    edition: '4th Edition · 2026',
    category: 'AI & Algorithms',
    difficulty: 'Intermediate',
    isbnRef: 'PRO-MONO-003',
    accentHex: '#7c3aed',
    description:
      'Rigorous coverage of hash maps, monotonic stacks, sliding windows, Dijkstra shortest paths, and dynamic programming state transitions with live executable proofs.',
    chapters: [
      {
        id: 'alg-ch1',
        chapterNumber: 1,
        title: 'Amortized Analysis & Hash-Indexed Linear Scans',
        readingMinutes: 15,
        formula: 'T(n) = O(n) worst-case time · O(n) auxiliary space',
        summary: 'Trading modest memory footprints for guaranteed single-pass O(n) lookup speed.',
        sections: [
          {
            heading: 'Complement Indexing Over Nested Loops',
            body: [
              'Replacing nested quadratic comparisons with a hash index transforms 10^10 operations on n = 10^5 inputs into 10^5 constant-time lookups.',
            ],
          },
        ],
        codeSample: {
          languageId: 'python',
          label: 'Single-Pass Two-Sum Proof (Python)',
          code: `def two_sum(nums, target):
    seen = {}
    for i, val in enumerate(nums):
        comp = target - val
        if comp in seen:
            return [seen[comp], i]
        seen[val] = i
    return []

print("Indices:", two_sum([2, 7, 11, 15], 9))`,
        },
        checkpointQuiz: {
          question: 'What is the time complexity of Two Sum when backed by a hash table?',
          options: ['O(n) average time', 'O(n^2) always', 'O(n!)'],
          correctIndex: 0,
        },
      },
      {
        id: 'alg-ch2',
        chapterNumber: 2,
        title: 'Dynamic Programming State Compression & Kadane',
        readingMinutes: 16,
        formula: 'dp[i] = max(A[i], dp[i - 1] + A[i])',
        summary: 'Collapsing linear DP recurrence tables down to O(1) registers.',
        sections: [
          {
            heading: 'Rolling Register Optimization',
            body: [
              'Whenever dp[i] depends exclusively on dp[i-1], storing the full table wastes O(n) RAM. A single scalar accumulator achieves optimal O(1) space.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Kadane O(1) Space Accumulator',
          code: `const arr = [-2, 1, -3, 4, -1, 2, 1, -5, 4];
let cur = arr[0], best = arr[0];
for (let i = 1; i < arr.length; i++) {
  cur = Math.max(arr[i], cur + arr[i]);
  best = Math.max(best, cur);
}
console.log('Max Subarray Sum:', best);`,
        },
        checkpointQuiz: {
          question: 'How much auxiliary space does rolling Kadane DP require?',
          options: ['O(1) constant memory', 'O(n log n)', 'O(n^2)'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'deep-learning-math',
    title: 'Deep Learning, Backpropagation & Transformer Attention',
    titleHy: 'Խորը Ուսուցում, Backpropagation և Տրանսֆորմերների Ուշադրություն',
    subtitle: 'Calculus of Gradients, Loss Landscapes & Multi-Head Matrix Attention',
    authors: 'PROSCHOOL Zero-Server AI Lab',
    edition: '3rd Edition · 2026',
    category: 'AI & Algorithms',
    difficulty: 'Advanced',
    isbnRef: 'PRO-MONO-004',
    accentHex: '#d97706',
    description:
      'Derive forward passes, binary cross-entropy loss, gradient updates, and scaled dot-product self-attention from raw linear algebra—zero black boxes.',
    chapters: [
      {
        id: 'dl-ch1',
        chapterNumber: 1,
        title: 'Chain Rule Gradients & Non-Linear Decision Surfaces',
        readingMinutes: 18,
        formula: 'dL/dW = (dL/dy_hat) * (dy_hat/dz) * x^T',
        summary: 'Why linear perceptrons fail on XOR and how hidden tanh layers warp coordinate space.',
        sections: [
          {
            heading: 'Non-Linearity Creates Linear Separability',
            body: [
              'Stacking affine layers without activation collapses into a single linear matrix multiplication. Applying tanh(z) bends feature coordinates so output hyperplanes split XOR quadrants cleanly.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: '2-Input Sigmoid Neuron Forward + Gradient Step',
          code: `const sigmoid = (z) => 1 / (1 + Math.exp(-z));
let w1 = 0.4, w2 = -0.3, b = 0.1;
const x1 = 1, x2 = 0, target = 1, lr = 0.5;
for (let epoch = 1; epoch <= 4; epoch++) {
  const z = w1 * x1 + w2 * x2 + b;
  const pred = sigmoid(z);
  const err = pred - target;
  w1 -= lr * err * x1;
  w2 -= lr * err * x2;
  b -= lr * err;
  console.log('epoch', epoch, 'pred=', pred.toFixed(4));
}`,
        },
        checkpointQuiz: {
          question: 'Why must multi-layer neural networks include non-linear activations like tanh or ReLU?',
          options: [
            'Without non-linearity, stacked linear layers collapse into a single linear mapping',
            'To delete all floating-point weights after epoch 1',
            'To make matrix multiplication run backwards',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'dl-ch2',
        chapterNumber: 2,
        title: 'Scaled Dot-Product Self-Attention Equations',
        readingMinutes: 17,
        formula: 'Attention(Q, K, V) = softmax((Q * K^T) / sqrt(d_k)) * V',
        summary: 'Preventing large embedding dimensions from saturating softmax gradients.',
        sections: [
          {
            heading: 'Variance Normalization by √d_k',
            body: [
              'If components of Q and K have zero mean and unit variance, their dot product has variance d_k. Dividing by √d_k keeps logits inside the responsive region of softmax.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Softmax Attention Row Computation',
          code: `function softmax(logits, temp = 1.0) {
  const scaled = logits.map((v) => v / temp);
  const maxL = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => Number((e / sum).toFixed(4)));
}
console.log('Attention weights:', softmax([2.4, 0.8, 0.2]));`,
        },
        checkpointQuiz: {
          question: 'Why does Transformer attention divide Q·K^T by sqrt(d_k) before softmax?',
          options: [
            'To stabilize variance and avoid tiny vanishing gradients in softmax',
            'To double sequence length cleanly',
            'To sort tokens alphabetically',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'compilers-wasm',
    title: 'Compilers, Recursive Descent ASTs & WebAssembly VM',
    titleHy: 'Կոմպիլյատորներ, AST Ծառեր և WebAssembly Վիրտուալ Մեքենա',
    subtitle: 'Lexical Scanning, Operator Precedence & Stack Bytecode Emission',
    authors: 'Languages & Runtime Engineering Group',
    edition: '2nd Edition · 2026',
    category: 'Systems & Kernels',
    difficulty: 'Advanced',
    isbnRef: 'PRO-MONO-005',
    accentHex: '#2563eb',
    description:
      'Construct lexers, parse mathematical and functional syntax into AST nodes, and lower expressions onto deterministic stack machines.',
    chapters: [
      {
        id: 'cmp-ch1',
        chapterNumber: 1,
        title: 'Lexers, Lookahead Cursors & Token Streams',
        readingMinutes: 14,
        formula: 'CharStream -> Token[] -> AST -> Bytecode Instructions',
        summary: 'Scanning identifiers, literals, and operators in single O(n) linear passes.',
        sections: [
          {
            heading: 'Maximal Munch Tokenization',
            body: [
              'Lexers consume the longest matching character sequence for multi-character operators like >=, ===, or -> before advancing the cursor index.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Zero-Dependency Expression Tokenizer',
          code: `function tokenize(src) {
  return src.match(/\\d+|[a-zA-Z_]+|[+\\-*/=()]/g) || [];
}
console.log('Tokens:', tokenize('total = price * 2 + 15'));`,
        },
        checkpointQuiz: {
          question: 'What output does the lexical scanner pass into the parser?',
          options: [
            'An ordered stream of typed tokens',
            'Compiled ELF machine binaries',
            'CSS Flexbox declarations',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'database-internals',
    title: 'Database Storage Engines, B+Trees & Query Planners',
    titleHy: 'Տվյալների Բազաների Միջուկներ, B+Tree և Query Planner',
    subtitle: 'Page Caching, WAL Durability, B-Tree Node Splits & Relational Algebra',
    authors: 'Data Reliability & Storage Guild',
    edition: '2nd Edition · 2026',
    category: 'Systems & Kernels',
    difficulty: 'Intermediate',
    isbnRef: 'PRO-MONO-006',
    accentHex: '#059669',
    description:
      'Understand why B-Tree index seeks beat full table scans logarithmically, how Write-Ahead Logs survive crashes, and how to read EXPLAIN query costs.',
    chapters: [
      {
        id: 'db-ch1',
        chapterNumber: 1,
        title: 'B-Tree Page Splits & Logarithmic Search Cost',
        readingMinutes: 15,
        formula: 'I/O_cost <= ceil(log_M(N)) page reads (M = branching factor)',
        summary: 'Keeping disk trees shallow (height 3–4) even across 100M+ database rows.',
        sections: [
          {
            heading: 'High Fan-Out Minimizes Disk Latency',
            body: [
              'Because relational engines size B-Tree nodes to match 8 KB or 16 KB storage pages, hundreds of sorted keys fit inside one node, resolving 100 million rows in just 4 page reads.',
            ],
          },
        ],
        codeSample: {
          languageId: 'sql',
          label: 'Indexed Query Filter Verification (SQL)',
          code: `SELECT id, full_name, track, score FROM students WHERE score >= 85 ORDER BY score DESC;`,
        },
        checkpointQuiz: {
          question: 'Why do relational databases favor B+Trees with large branching factors?',
          options: [
            'High fan-out minimizes tree height and disk/page I/O depth',
            'Trees do not support range queries',
            'Because hash tables are always strictly ordered',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'cryptography-appsec',
    title: 'Applied Cryptography, TLS 1.3 & Web AppSec Defense',
    titleHy: 'Կիրառական Կրիպտոգրաֆիա, TLS 1.3 և Վեբ Անվտանգություն',
    subtitle: 'ECDSA P-256 Signatures, Verifiable Credentials, XSS & SQLi Eradication',
    authors: 'PROSCHOOL Security Engineering Team',
    edition: '3rd Edition · 2026',
    category: 'Security & Distributed',
    difficulty: 'Intermediate',
    isbnRef: 'PRO-MONO-007',
    accentHex: '#dc2626',
    description:
      'Examine SHA-256 bit avalanche, asymmetric digital signatures via WebCrypto, parameterized SQL safety, and strict Content-Security-Policy hardening.',
    chapters: [
      {
        id: 'sec-ch1',
        chapterNumber: 1,
        title: 'Cryptographic Hashing & Tamper-Evident Credentials',
        readingMinutes: 13,
        formula: 'Sig = Sign_sk(SHA256(CanonicalJSON)) -> Verify_pk(Sig, Payload) === true',
        summary: 'Why changing a single character flips roughly 50% of digest bits.',
        sections: [
          {
            heading: 'Binding Claims to Public Keys',
            body: [
              'Academic certificates become verifiable offline when the claim payload is canonicalized, hashed with SHA-256, and signed using ECDSA P-256.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Constant-Time Signature Comparison Check',
          code: `function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
console.log('Match exact:', safeEqual('PRO-SEAL-256', 'PRO-SEAL-256'));
console.log('Match altered:', safeEqual('PRO-SEAL-256', 'PRO-SEAL-257'));`,
        },
        checkpointQuiz: {
          question: 'Why do security systems compare digests with constant-time XOR accumulation?',
          options: [
            'To avoid timing side-channel leaks based on early byte mismatches',
            'To compress strings by 90%',
            'To disable HTTPS encryption',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'webrtc-crdt-mesh',
    title: 'Zero-Server P2P Mesh, WebRTC & Causal CRDTs',
    titleHy: 'Առանց Սերվերի P2P Ցանցեր, WebRTC և CRDT Սինխրոնիզացիա',
    subtitle: 'DTLS DataChannels, Vector Clocks & Conflict-Free Replicated State',
    authors: 'Distributed P2P Lab',
    edition: '2nd Edition · 2026',
    category: 'Security & Distributed',
    difficulty: 'Advanced',
    isbnRef: 'PRO-MONO-008',
    accentHex: '#059669',
    description:
      'Design real-time collaborative IDEs, whiteboards, voice huddles, and sprint boards without paying for centralized backend databases.',
    chapters: [
      {
        id: 'p2p-ch1',
        chapterNumber: 1,
        title: 'Vector Clocks & Last-Writer-Wins Convergence',
        readingMinutes: 15,
        formula: 'V_a < V_b iff forall k: V_a[k] <= V_b[k] and exists j: V_a[j] < V_b[j]',
        summary: 'Guaranteeing identical final state across peers even when packets arrive out of order.',
        sections: [
          {
            heading: 'Causal Ordering Without a Central Clock',
            body: [
              'Physical wall clocks drift across client devices. Vector clocks paired with deterministic tie-breaking on peer fingerprint guarantee eventual consistency across offline merges.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Vector Clock Causal Relation Check',
          code: `function mergeClocks(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out = {};
  for (const k of keys) out[k] = Math.max(a[k] || 0, b[k] || 0);
  return out;
}
console.log('Merged:', mergeClocks({ alpha: 2, beta: 1 }, { alpha: 1, beta: 4 }));`,
        },
        checkpointQuiz: {
          question: 'What problem do CRDT vector clocks solve in peer-to-peer apps?',
          options: [
            'Determining causal order and concurrency without trusting drifted device clocks',
            'Rendering 3D fonts inside WebGL',
            'Compressing PNG images',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'rust-systems-guide',
    title: 'Systems Safety in Rust, C++20 & Ownership Models',
    titleHy: 'Համակարգային Անվտանգություն Rust և C++20 Լեզուներով',
    subtitle: 'Affine Types, Zero-Cost Abstractions & Lock-Free Concurrency',
    authors: 'Systems & Runtime Faculty',
    edition: '2nd Edition · 2026',
    category: 'Systems & Kernels',
    difficulty: 'Advanced',
    isbnRef: 'PRO-MONO-009',
    accentHex: '#b45309',
    description:
      'Eliminate use-after-free, null dereferences, and data races statically at compile time without sacrificing hardware latency.',
    chapters: [
      {
        id: 'rust-ch1',
        chapterNumber: 1,
        title: 'Aliasing XOR Mutability Rule',
        readingMinutes: 14,
        formula: 'SafeMemory <=> Multiple(&T) XOR Single(&mut T)',
        summary: 'How enforcing shared-immutable or exclusive-mutable references prevents data races.',
        sections: [
          {
            heading: 'Zero Runtime Garbage Collection',
            body: [
              'Every value has a single owner; deterministic RAII drops release file descriptors and heap buffers right when lexical scope ends.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'RAII Scoped Resource Pattern Simulation',
          code: `function withScopedBuffer(sizeKb, fn) {
  const buf = { sizeKb, freed: false };
  try {
    return fn(buf);
  } finally {
    buf.freed = true;
    console.log('Deterministic RAII release:', buf.sizeKb + 'KB freed =', buf.freed);
  }
}
withScopedBuffer(512, (b) => console.log('Using buffer:', b.sizeKb + 'KB'));`,
        },
        checkpointQuiz: {
          question: 'What does Rust’s borrow checker forbid on the same value simultaneously?',
          options: [
            'Holding a mutable reference alongside any other active reference',
            'Returning integers from functions',
            'Printing strings to stdout',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'web-ui-aweui',
    title: 'Browser Rendering Internals, CSS Grid & AweUI Systems',
    titleHy: 'Բրաուզերի Ռենդերինգ, CSS Grid և AweUI Դիզայն Համակարգեր',
    subtitle: 'Layout Reflow Budgets, Zero-Runtime Tokens & WCAG Contrast Math',
    authors: 'UI Architecture & Design Systems Lab',
    edition: '1st Edition · 2026',
    category: 'Web & UI Systems',
    difficulty: 'Foundational',
    isbnRef: 'PRO-MONO-010',
    accentHex: '#0284c7',
    description:
      'Build accessible zero-runtime CSS component libraries like AweUI 1.0, audit WCAG luminance ratios mathematically, and keep GPU animations at 60–120 FPS.',
    chapters: [
      {
        id: 'ui-ch1',
        chapterNumber: 1,
        title: 'Relative Luminance & WCAG 4.5:1 Contrast Geometry',
        readingMinutes: 11,
        formula: 'CR = (L_lighter + 0.05) / (L_darker + 0.05) >= 4.5 (AA)',
        summary: 'Computing exact perceptual contrast ratios in TypeScript rather than guessing colors.',
        sections: [
          {
            heading: 'Compositor-Only Motion Budget',
            body: [
              'Animating transform and opacity executes purely on the GPU compositor thread, avoiding main-thread Layout and Paint recalculation passes.',
            ],
          },
        ],
        codeSample: {
          languageId: 'html',
          label: 'AweUI Accessible Card Pattern',
          code: `<section style="max-width:420px;padding:18px;border:1px solid #cbd5e1;border-radius:12px;font-family:system-ui;">
  <div style="font-size:12px;color:#047857;font-weight:600;">WCAG AA Verified · Contrast 7.2:1</div>
  <h3 style="margin:6px 0;color:#0f172a;">AweUI Structural Surface</h3>
  <p style="margin:0;font-size:13px;color:#475569;">Hairline border hierarchy without nested card clutter.</p>
</section>`,
        },
        checkpointQuiz: {
          question: 'Which CSS properties animate purely on the GPU compositor without triggering Layout reflow?',
          options: ['transform and opacity', 'width and margin-left', 'padding-top and height'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'typescript-clean-arch',
    title: 'TypeScript Type Theory & Decoupled Clean Architecture',
    titleHy: 'TypeScript Տիպերի Տեսություն և Մաքուր Ճարտարապետություն',
    subtitle: 'Discriminated Unions, Exhaustive Pattern Matching & Pure Domain Cores',
    authors: 'Software Architecture Guild',
    edition: '2nd Edition · 2026',
    category: 'Web & UI Systems',
    difficulty: 'Intermediate',
    isbnRef: 'PRO-MONO-011',
    accentHex: '#4f46e5',
    description:
      'Decouple deterministic domain logic (`src/utils`) from React components so unit tests verify invariants in milliseconds without DOM overhead.',
    chapters: [
      {
        id: 'ts-ch1',
        chapterNumber: 1,
        title: 'Making Illegal States Unrepresentable',
        readingMinutes: 12,
        formula: 'type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }',
        summary: 'Replacing boolean flag explosions with tagged discriminated unions checked at compile time.',
        sections: [
          {
            heading: 'Pure Domain Separation',
            body: [
              'Extracting scheduling, diagnostics, and pricing math out of UI hooks guarantees deterministic behavior under node:test in under 5ms.',
            ],
          },
        ],
        codeSample: {
          languageId: 'javascript',
          label: 'Tagged Union Result Pattern',
          code: `function divide(a, b) {
  if (b === 0) return { ok: false, error: 'Division by zero' };
  return { ok: true, value: a / b };
}
console.log(divide(42, 6));
console.log(divide(42, 0));`,
        },
        checkpointQuiz: {
          question: 'Why extract pure domain rules outside React UI components?',
          options: [
            'To verify business invariants quickly and deterministically with unit tests',
            'Because TypeScript forbids functions outside JSX',
            'To increase bundle size intentionally',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'posix-containers',
    title: 'Linux Kernel, POSIX Pipelines & Container Primitives',
    titleHy: 'Linux Միջուկ, POSIX Հրամանաշար և Կոնտեյներներ',
    subtitle: 'Pipes, Virtual File Systems, awk/sed/jq Stream Algebra & Namespaces',
    authors: 'DevOps & Shell Engineering Team',
    edition: '2nd Edition · 2026',
    category: 'Systems & Kernels',
    difficulty: 'Foundational',
    isbnRef: 'PRO-MONO-012',
    accentHex: '#0f766e',
    description:
      'Master composable Unix pipes (`grep | awk | sort | uniq`), POSIX file permissions, Virtual File System semantics, and how containers isolate processes.',
    chapters: [
      {
        id: 'lin-ch1',
        chapterNumber: 1,
        title: 'Standard Streams & Composable Pipe Algebra',
        readingMinutes: 12,
        formula: 'stdout(cmd_1) ===pipe===> stdin(cmd_2)',
        summary: 'Connecting small deterministic tools together inside AweShell v4.2.',
        sections: [
          {
            heading: 'Everything Is a Byte Stream',
            body: [
              'Unix utilities avoid bloated monolithic GUIs by reading line-oriented UTF-8 text from STDIN and writing clean filtered records to STDOUT.',
            ],
          },
        ],
        codeSample: {
          languageId: 'python',
          label: 'Stream Pipeline Simulation (Python)',
          code: `lines = ["ERR disk full", "OK boot", "ERR timeout", "OK ping"]
errors = [line for line in lines if line.startswith("ERR")]
print("Filtered error count:", len(errors))
print("Lines:", errors)`,
        },
        checkpointQuiz: {
          question: 'How does the shell pipe operator (|) connect two commands?',
          options: [
            'Wires the STDOUT of the left command into the STDIN of the right command',
            'Deletes the left file permanently',
            'Opens two unrelated browser popups',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
];
