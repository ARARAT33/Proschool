// Frontier Engineering Engines:
// 1. Live WebAssembly Binary Compiler & LEB128 Encoder
// 2. Cryptographic FIPS 180-4 SHA-256 Merkle Proof Tree & Verifier
// 3. Hardware Bit-Timing Logic Analyzer (UART 8N1 / SPI / I2C)
// 4. CRDT Vector Clock & Causal Merge Simulator

// ---------------------------------------------------------------------------
// 1. Live WebAssembly Binary Compiler & LEB128 Encoder
// ---------------------------------------------------------------------------

export interface WasmSectionBreakdown {
  id: number;
  name: string;
  hexBytes: string;
  detail: string;
}

export interface WasmCompileResult {
  success: boolean;
  error?: string;
  bytes: Uint8Array;
  hexDump: string;
  watDisassembly: string[];
  sections: WasmSectionBreakdown[];
  opcodesCount: number;
}

export function encodeUnsignedLEB128(value: number): number[] {
  const out: number[] = [];
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

export function encodeSignedLEB128(value: number): number[] {
  const out: number[] = [];
  let v = value | 0;
  let more = true;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    const signBit = (byte & 0x40) !== 0;
    if ((v === 0 && !signBit) || (v === -1 && signBit)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; name: 'a' | 'b' }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeExpr(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9]/.test(expr[i])) {
        numStr += expr[i++];
      }
      tokens.push({ type: 'num', value: Number.parseInt(numStr, 10) });
      continue;
    }
    if (ch === 'a' || ch === 'b') {
      tokens.push({ type: 'ident', name: ch });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    throw new Error(`Unsupported token "${ch}". Allowed: parameters a, b, integers, + - * / %, ( ).`);
  }
  return tokens;
}

export function compileExprToWasmBytes(exprSource: string): WasmCompileResult {
  try {
    const trimmed = exprSource.trim();
    if (!trimmed) {
      throw new Error('Expression is empty. Example: (a + b) * 3 - 5');
    }
    const tokens = tokenizeExpr(trimmed);
    let pos = 0;
    const bodyOps: number[] = [];
    const watLines: string[] = [
      '(module',
      '  (func $compute (export "compute") (param $a i32) (param $b i32) (result i32)',
    ];

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parsePrimary = (): void => {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression.');
      if (tok.type === 'op' && tok.op === '-') {
        consume();
        bodyOps.push(0x41, ...encodeSignedLEB128(0));
        watLines.push('    i32.const 0');
        parsePrimary();
        bodyOps.push(0x6b); // i32.sub
        watLines.push('    i32.sub');
        return;
      }
      if (tok.type === 'num') {
        consume();
        bodyOps.push(0x41, ...encodeSignedLEB128(tok.value));
        watLines.push(`    i32.const ${tok.value}`);
        return;
      }
      if (tok.type === 'ident') {
        consume();
        const idx = tok.name === 'a' ? 0 : 1;
        bodyOps.push(0x20, idx); // local.get
        watLines.push(`    local.get $${tok.name}`);
        return;
      }
      if (tok.type === 'lparen') {
        consume();
        parseAddSub();
        const close = consume();
        if (!close || close.type !== 'rparen') {
          throw new Error('Missing closing parenthesis ")".');
        }
        return;
      }
      throw new Error('Unexpected token in primary expression.');
    };

    const parseMulDiv = (): void => {
      parsePrimary();
      while (
        peek()?.type === 'op' &&
        (peek() as { op: string }).op.match(/[*\/%]/)
      ) {
        const opTok = consume() as { type: 'op'; op: '*' | '/' | '%' };
        parsePrimary();
        if (opTok.op === '*') {
          bodyOps.push(0x6c);
          watLines.push('    i32.mul');
        } else if (opTok.op === '/') {
          bodyOps.push(0x6d);
          watLines.push('    i32.div_s');
        } else {
          bodyOps.push(0x6f);
          watLines.push('    i32.rem_s');
        }
      }
    };

    const parseAddSub = (): void => {
      parseMulDiv();
      while (peek()?.type === 'op' && ((peek() as { op: string }).op === '+' || (peek() as { op: string }).op === '-')) {
        const opTok = consume() as { type: 'op'; op: '+' | '-' };
        parseMulDiv();
        if (opTok.op === '+') {
          bodyOps.push(0x6a);
          watLines.push('    i32.add');
        } else {
          bodyOps.push(0x6b);
          watLines.push('    i32.sub');
        }
      }
    };

    parseAddSub();
    if (pos < tokens.length) {
      throw new Error('Unexpected trailing tokens in expression.');
    }

    bodyOps.push(0x0b); // end function
    watLines.push('  )', ')');

    const toHex = (arr: number[]) =>
      arr.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');

    // Section 1: Type [(i32, i32) -> i32]
    const typePayload = [0x01, 0x60, 0x02, 0x7f, 0x7f, 0x01, 0x7f];
    const secType = [0x01, ...encodeUnsignedLEB128(typePayload.length), ...typePayload];

    // Section 3: Function [type index 0]
    const funcPayload = [0x01, 0x00];
    const secFunc = [0x03, ...encodeUnsignedLEB128(funcPayload.length), ...funcPayload];

    // Section 7: Export ["compute" -> func 0]
    const exportName = Array.from(new TextEncoder().encode('compute'));
    const exportPayload = [0x01, exportName.length, ...exportName, 0x00, 0x00];
    const secExport = [0x07, ...encodeUnsignedLEB128(exportPayload.length), ...exportPayload];

    // Section 10: Code [1 body: 0 locals + bodyOps]
    const funcBody = [0x00, ...bodyOps];
    const codePayload = [0x01, ...encodeUnsignedLEB128(funcBody.length), ...funcBody];
    const secCode = [0x0a, ...encodeUnsignedLEB128(codePayload.length), ...codePayload];

    const header = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
    const allBytes = new Uint8Array([
      ...header,
      ...secType,
      ...secFunc,
      ...secExport,
      ...secCode,
    ]);

    const sections: WasmSectionBreakdown[] = [
      {
        id: 0,
        name: 'Magic + Version Header',
        hexBytes: toHex(header),
        detail: '\\0asm + WebAssembly MVP v1',
      },
      {
        id: 1,
        name: 'Type Section (0x01)',
        hexBytes: toHex(secType),
        detail: 'Signature #0: (param i32 i32) (result i32)',
      },
      {
        id: 3,
        name: 'Function Section (0x03)',
        hexBytes: toHex(secFunc),
        detail: 'Func #0 mapped to Type #0',
      },
      {
        id: 7,
        name: 'Export Section (0x07)',
        hexBytes: toHex(secExport),
        detail: 'Exports func #0 as "compute"',
      },
      {
        id: 10,
        name: 'Code Section (0x0A)',
        hexBytes: toHex(secCode),
        detail: `${bodyOps.length} stack bytecode opcodes`,
      },
    ];

    return {
      success: true,
      bytes: allBytes,
      hexDump: toHex(Array.from(allBytes)),
      watDisassembly: watLines,
      sections,
      opcodesCount: bodyOps.length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'WASM compilation error.',
      bytes: new Uint8Array(0),
      hexDump: '',
      watDisassembly: [],
      sections: [],
      opcodesCount: 0,
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Cryptographic FIPS 180-4 SHA-256 Merkle Proof Tree & Verifier
// ---------------------------------------------------------------------------

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(val: number, bits: number): number {
  return (val >>> bits) | (val << (32 - bits));
}

export function sha256HexSync(input: string): string {
  const bytes = Array.from(new TextEncoder().encode(input));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) {
    bytes.push(0x00);
  }
  const hiLen = Math.floor(bitLen / 0x100000000);
  const loLen = bitLen >>> 0;
  for (let i = 3; i >= 0; i--) bytes.push((hiLen >>> (i * 8)) & 0xff);
  for (let i = 3; i >= 0; i--) bytes.push((loLen >>> (i * 8)) & 0xff);

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const W = new Array<number>(64).fill(0);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] =
        ((bytes[offset + i * 4] << 24) |
          (bytes[offset + i * 4 + 1] << 16) |
          (bytes[offset + i * 4 + 2] << 8) |
          bytes[offset + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

export interface MerkleProofStep {
  level: number;
  position: 'left' | 'right';
  siblingHash: string;
}

export interface MerkleTreeResult {
  root: string;
  leafHashes: string[];
  levels: string[][]; // level 0 = leaves, last level = [root]
}

export function buildMerkleTree(chunks: string[]): MerkleTreeResult {
  const safeChunks = chunks.length > 0 ? chunks : ['empty'];
  const leafHashes = safeChunks.map((c) => sha256HexSync(`leaf:${c}`));
  const levels: string[][] = [leafHashes];

  let current = leafHashes;
  while (current.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : current[i];
      nextLevel.push(sha256HexSync(`node:${left}:${right}`));
    }
    levels.push(nextLevel);
    current = nextLevel;
  }

  return {
    root: current[0],
    leafHashes,
    levels,
  };
}

export function getMerkleProof(chunks: string[], targetIndex: number): MerkleProofStep[] {
  const tree = buildMerkleTree(chunks);
  if (targetIndex < 0 || targetIndex >= tree.leafHashes.length) return [];
  const proof: MerkleProofStep[] = [];
  let idx = targetIndex;

  for (let lvl = 0; lvl < tree.levels.length - 1; lvl++) {
    const nodes = tree.levels[lvl];
    const isRight = idx % 2 === 1;
    const siblingIdx = isRight ? idx - 1 : idx + 1;
    const siblingHash = siblingIdx < nodes.length ? nodes[siblingIdx] : nodes[idx];
    proof.push({
      level: lvl,
      position: isRight ? 'left' : 'right',
      siblingHash,
    });
    idx = Math.floor(idx / 2);
  }
  return proof;
}

export function verifyMerkleProof(
  leafData: string,
  proof: MerkleProofStep[],
  expectedRoot: string
): { valid: boolean; computedRoot: string; trace: string[] } {
  let hash = sha256HexSync(`leaf:${leafData}`);
  const trace: string[] = [`Leaf SHA-256 = ${hash.slice(0, 16)}...`];

  for (const step of proof) {
    hash =
      step.position === 'left'
        ? sha256HexSync(`node:${step.siblingHash}:${hash}`)
        : sha256HexSync(`node:${hash}:${step.siblingHash}`);
    trace.push(
      `L${step.level} (${step.position === 'left' ? 'sibling || curr' : 'curr || sibling'}) -> ${hash.slice(0, 16)}...`
    );
  }

  return {
    valid: hash === expectedRoot,
    computedRoot: hash,
    trace,
  };
}

// ---------------------------------------------------------------------------
// 3. Hardware Bit-Timing Logic Analyzer (UART 8N1 / SPI / I2C)
// ---------------------------------------------------------------------------

export type HardwareProtocol = 'UART' | 'SPI' | 'I2C';

export interface TimingCycle {
  index: number;
  label: string;
  clock: 0 | 1;
  data: 0 | 1;
  phase: 'IDLE' | 'START' | 'ADDR' | 'DATA' | 'ACK' | 'STOP';
}

export interface DecodedProtocolFrame {
  charLabel: string;
  hexByte: string;
  binaryByte: string;
  bitSummary: string;
}

export interface BitTimingReport {
  protocol: HardwareProtocol;
  baudOrFreq: string;
  totalBits: number;
  cycles: TimingCycle[];
  frames: DecodedProtocolFrame[];
}

export function analyzeBitTimingProtocol(
  protocol: HardwareProtocol,
  payload: string
): BitTimingReport {
  const safeText = payload.slice(0, 6) || 'OK';
  const bytes = Array.from(new TextEncoder().encode(safeText)).slice(0, 4);
  const cycles: TimingCycle[] = [];
  const frames: DecodedProtocolFrame[] = [];

  if (protocol === 'UART') {
    for (const byte of bytes) {
      const ch = byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.';
      const bitsLsb: (0 | 1)[] = [];
      for (let b = 0; b < 8; b++) {
        bitsLsb.push(((byte >> b) & 1) as 0 | 1);
      }
      frames.push({
        charLabel: ch,
        hexByte: `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`,
        binaryByte: byte.toString(2).padStart(8, '0'),
        bitSummary: `Start(0) + LSB[${bitsLsb.join('')}] + Stop(1)`,
      });

      cycles.push({ index: cycles.length, label: 'ST', clock: 1, data: 0, phase: 'START' });
      bitsLsb.forEach((bit, idx) => {
        cycles.push({ index: cycles.length, label: `D${idx}`, clock: (idx % 2) as 0 | 1, data: bit, phase: 'DATA' });
      });
      cycles.push({ index: cycles.length, label: 'SP', clock: 1, data: 1, phase: 'STOP' });
    }
    return {
      protocol,
      baudOrFreq: '115200 baud · 8N1 Async (LSB-first)',
      totalBits: cycles.length,
      cycles,
      frames,
    };
  }

  if (protocol === 'SPI') {
    cycles.push({ index: 0, label: 'CS↓', clock: 0, data: 0, phase: 'START' });
    for (const byte of bytes) {
      const ch = byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.';
      const bitsMsb: (0 | 1)[] = [];
      for (let b = 7; b >= 0; b--) {
        const bit = ((byte >> b) & 1) as 0 | 1;
        bitsMsb.push(bit);
        cycles.push({ index: cycles.length, label: `B${b}`, clock: 1, data: bit, phase: 'DATA' });
      }
      frames.push({
        charLabel: ch,
        hexByte: `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`,
        binaryByte: bitsMsb.join(''),
        bitSummary: `MOSI MSB-first [${bitsMsb.join('')}] Mode 0 (CPOL=0, CPHA=0)`,
      });
    }
    cycles.push({ index: cycles.length, label: 'CS↑', clock: 0, data: 1, phase: 'STOP' });
    return {
      protocol,
      baudOrFreq: '4 MHz SCLK · Full-Duplex Mode 0 (MSB-first)',
      totalBits: cycles.length,
      cycles,
      frames,
    };
  }

  // I2C Protocol: START + 7-bit 0x3C addr + W(0) + ACK + byte + ACK + STOP
  cycles.push({ index: 0, label: 'S', clock: 1, data: 0, phase: 'START' });
  const devAddr = 0x3c;
  for (let b = 6; b >= 0; b--) {
    cycles.push({ index: cycles.length, label: `A${b}`, clock: 1, data: ((devAddr >> b) & 1) as 0 | 1, phase: 'ADDR' });
  }
  cycles.push({ index: cycles.length, label: 'W', clock: 1, data: 0, phase: 'ADDR' });
  cycles.push({ index: cycles.length, label: 'ACK', clock: 1, data: 0, phase: 'ACK' });

  for (const byte of bytes.slice(0, 2)) {
    const ch = byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.';
    const bitsMsb: (0 | 1)[] = [];
    for (let b = 7; b >= 0; b--) {
      const bit = ((byte >> b) & 1) as 0 | 1;
      bitsMsb.push(bit);
      cycles.push({ index: cycles.length, label: `D${b}`, clock: 1, data: bit, phase: 'DATA' });
    }
    cycles.push({ index: cycles.length, label: 'ACK', clock: 1, data: 0, phase: 'ACK' });
    frames.push({
      charLabel: ch,
      hexByte: `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`,
      binaryByte: bitsMsb.join(''),
      bitSummary: `Addr 0x3C(W) -> Data [${bitsMsb.join('')}] + ACK(0)`,
    });
  }
  cycles.push({ index: cycles.length, label: 'P', clock: 1, data: 1, phase: 'STOP' });

  return {
    protocol,
    baudOrFreq: '400 kHz Fast-Mode I2C · Addr 0x3C',
    totalBits: cycles.length,
    cycles,
    frames,
  };
}

// ---------------------------------------------------------------------------
// 4. CRDT Vector Clock & Distributed Replica Merge Simulator
// ---------------------------------------------------------------------------

export interface ClusterNodeState {
  nodeId: 'Node-A' | 'Node-B' | 'Node-C';
  clock: Record<string, number>;
  entries: Record<string, { value: string; updatedBy: string; lamport: number }>;
  history: string[];
}

export type ClusterStateMap = Record<'Node-A' | 'Node-B' | 'Node-C', ClusterNodeState>;

export function createInitialClusterState(): ClusterStateMap {
  return {
    'Node-A': {
      nodeId: 'Node-A',
      clock: { 'Node-A': 1, 'Node-B': 0, 'Node-C': 0 },
      entries: { title: { value: 'PROSCHOOL Spec v1', updatedBy: 'Node-A', lamport: 1 } },
      history: ['Init title = "PROSCHOOL Spec v1" [A:1, B:0, C:0]'],
    },
    'Node-B': {
      nodeId: 'Node-B',
      clock: { 'Node-A': 1, 'Node-B': 0, 'Node-C': 0 },
      entries: { title: { value: 'PROSCHOOL Spec v1', updatedBy: 'Node-A', lamport: 1 } },
      history: ['Synced initial baseline from Node-A [A:1, B:0, C:0]'],
    },
    'Node-C': {
      nodeId: 'Node-C',
      clock: { 'Node-A': 1, 'Node-B': 0, 'Node-C': 0 },
      entries: { title: { value: 'PROSCHOOL Spec v1', updatedBy: 'Node-A', lamport: 1 } },
      history: ['Synced initial baseline from Node-A [A:1, B:0, C:0]'],
    },
  };
}

export function performClusterLocalWrite(
  cluster: ClusterStateMap,
  nodeId: 'Node-A' | 'Node-B' | 'Node-C',
  key: string,
  value: string
): ClusterStateMap {
  const node = cluster[nodeId];
  const nextClock = { ...node.clock, [nodeId]: (node.clock[nodeId] ?? 0) + 1 };
  const maxLamport =
    Math.max(0, ...Object.values(node.entries).map((e) => e.lamport)) + 1;
  return {
    ...cluster,
    [nodeId]: {
      ...node,
      clock: nextClock,
      entries: {
        ...node.entries,
        [key]: { value, updatedBy: nodeId, lamport: maxLamport },
      },
      history: [
        `Write ${key}="${value}" (L${maxLamport}) [${nextClock['Node-A']},${nextClock['Node-B']},${nextClock['Node-C']}]`,
        ...node.history,
      ].slice(0, 6),
    },
  };
}

export function syncClusterReplicas(
  cluster: ClusterStateMap,
  sourceId: 'Node-A' | 'Node-B' | 'Node-C',
  targetId: 'Node-A' | 'Node-B' | 'Node-C'
): { nextCluster: ClusterStateMap; relation: 'equal' | 'before' | 'after' | 'concurrent' } {
  if (sourceId === targetId) return { nextCluster: cluster, relation: 'equal' };
  const src = cluster[sourceId];
  const dst = cluster[targetId];

  const keys = ['Node-A', 'Node-B', 'Node-C'];
  let srcLt = false;
  let dstLt = false;
  const mergedClock: Record<string, number> = {};
  for (const k of keys) {
    const sv = src.clock[k] ?? 0;
    const dv = dst.clock[k] ?? 0;
    if (sv < dv) srcLt = true;
    if (sv > dv) dstLt = true;
    mergedClock[k] = Math.max(sv, dv);
  }
  const relation: 'equal' | 'before' | 'after' | 'concurrent' =
    !srcLt && !dstLt ? 'equal' : srcLt && !dstLt ? 'before' : dstLt && !srcLt ? 'after' : 'concurrent';

  const mergedEntries = { ...dst.entries };
  for (const [k, sEntry] of Object.entries(src.entries)) {
    const dEntry = mergedEntries[k];
    if (
      !dEntry ||
      sEntry.lamport > dEntry.lamport ||
      (sEntry.lamport === dEntry.lamport && sEntry.updatedBy > dEntry.updatedBy)
    ) {
      mergedEntries[k] = sEntry;
    }
  }

  return {
    relation,
    nextCluster: {
      ...cluster,
      [targetId]: {
        ...dst,
        clock: mergedClock,
        entries: mergedEntries,
        history: [
          `Merged ${sourceId} -> ${targetId} (${relation.toUpperCase()}) [${mergedClock['Node-A']},${mergedClock['Node-B']},${mergedClock['Node-C']}]`,
          ...dst.history,
        ].slice(0, 6),
      },
    },
  };
}
