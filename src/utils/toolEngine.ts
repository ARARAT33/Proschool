export interface TransformResult {
  output: string;
  meta?: string;
  error?: string;
}

export function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToUtf8(input: string): string {
  const binary = atob(input.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function textToHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');
}

export function hexToText(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) {
    throw new Error('Hex string length must be even');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

export function textToBinary(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return Array.from(bytes)
    .map((b) => b.toString(2).padStart(8, '0'))
    .join(' ');
}

export function binaryToText(bin: string): string {
  const tokens = bin.trim().split(/\s+/).filter(Boolean);
  const bytes = new Uint8Array(tokens.length);
  for (let i = 0; i < tokens.length; i++) {
    if (!/^[01]{1,8}$/.test(tokens[i])) {
      throw new Error(`Invalid 8-bit binary token: "${tokens[i]}"`);
    }
    bytes[i] = parseInt(tokens[i], 2);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeHtmlEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

export function crc32Hash(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function fnv1a64Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= BigInt(bytes[i]);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

export async function shaHex(
  input: string,
  algo: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'
): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest(algo, data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function caesarCipher(input: string, shift: number): string {
  const normalizedShift = ((shift % 26) + 26) % 26;
  return input.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch >= 'a' ? 97 : 65;
    return String.fromCharCode(((ch.charCodeAt(0) - base + normalizedShift) % 26) + base);
  });
}

export function vigenereCipher(input: string, key: string, decrypt = false): string {
  const cleanKey = key.replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (!cleanKey) return input;
  let ki = 0;
  return input.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch >= 'a' ? 97 : 65;
    const shift = cleanKey.charCodeAt(ki % cleanKey.length) - 65;
    ki++;
    const effective = decrypt ? (26 - shift) % 26 : shift;
    return String.fromCharCode(((ch.charCodeAt(0) - base + effective) % 26) + base);
  });
}

export function xorCipherHex(input: string, key: string): string {
  if (!key) return '';
  const inBytes = new TextEncoder().encode(input);
  const keyBytes = new TextEncoder().encode(key);
  const out = new Uint8Array(inBytes.length);
  for (let i = 0; i < inBytes.length; i++) {
    out[i] = inBytes[i] ^ keyBytes[i % keyBytes.length];
  }
  return Array.from(out)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---',
  '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...',
  '8': '---..', '9': '----.', ' ': '/',
};

export function textToMorse(input: string): string {
  return input
    .toUpperCase()
    .split('')
    .map((c) => MORSE_MAP[c] ?? c)
    .join(' ');
}

export function runTextTransform(operation: string, input: string): TransformResult {
  try {
    switch (operation) {
      case 'base64-encode':
        return { output: utf8ToBase64(input), meta: `${input.length} chars -> Base64` };
      case 'base64-decode':
        return { output: base64ToUtf8(input), meta: 'UTF-8 decoded' };
      case 'hex-encode':
        return { output: textToHex(input), meta: 'Hexadecimal (UTF-8)' };
      case 'hex-decode':
        return { output: hexToText(input), meta: 'Decoded UTF-8 text' };
      case 'binary-encode':
        return { output: textToBinary(input), meta: '8-bit Binary' };
      case 'binary-decode':
        return { output: binaryToText(input), meta: 'Decoded Binary' };
      case 'url-encode':
        return { output: encodeURIComponent(input), meta: 'Percent-encoded URI' };
      case 'url-decode':
        return { output: decodeURIComponent(input), meta: 'Decoded URI' };
      case 'html-encode':
        return { output: encodeHtmlEntities(input), meta: 'HTML Entities escaped' };
      case 'html-decode':
        return { output: decodeHtmlEntities(input), meta: 'HTML Entities unescaped' };
      case 'slugify':
        return {
          output: input
            .toLowerCase()
            .trim()
            .replace(/[^\p{L}\p{N}\s-]/gu, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, ''),
          meta: 'URL-safe Slug',
        };
      case 'uppercase':
        return { output: input.toUpperCase(), meta: 'UPPERCASE' };
      case 'lowercase':
        return { output: input.toLowerCase(), meta: 'lowercase' };
      case 'reverse':
        return { output: Array.from(input).reverse().join(''), meta: 'Reversed codepoints' };
      case 'dedupe-lines': {
        const lines = input.split(/\r?\n/);
        const unique = Array.from(new Set(lines));
        return {
          output: unique.join('\n'),
          meta: `${unique.length} unique lines out of ${lines.length}`,
        };
      }
      case 'sort-lines': {
        const lines = input.split(/\r?\n/).sort((a, b) => a.localeCompare(b));
        return { output: lines.join('\n'), meta: `${lines.length} lines sorted` };
      }
      case 'word-stats': {
        const chars = Array.from(input).length;
        const bytes = new TextEncoder().encode(input).length;
        const words = input.trim() ? input.trim().split(/\s+/).length : 0;
        const lines = input ? input.split(/\r?\n/).length : 0;
        return {
          output: `Characters: ${chars}\nWords: ${words}\nLines: ${lines}\nUTF-8 Bytes: ${bytes}\nEst. reading time (~200 wpm): ${Math.max(1, Math.ceil(words / 200))} min`,
          meta: 'Lexical payload metrics',
        };
      }
      case 'minify-css':
        return {
          output: input
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\s+/g, ' ')
            .replace(/\s*([{}:;,])\s*/g, '$1')
            .replace(/;}/g, '}')
            .trim(),
          meta: 'Minified CSS',
        };
      case 'minify-html':
        return {
          output: input
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/>\s+</g, '><')
            .replace(/\s{2,}/g, ' ')
            .trim(),
          meta: 'Minified HTML',
        };
      case 'minify-js':
        return {
          output: input
            .replace(/\/\/.*$/gm, '')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\s+/g, ' ')
            .replace(/\s*([{}();,:=+\-*/<>])\s*/g, '$1')
            .trim(),
          meta: 'Minified JS',
        };
      default:
        return { output: input };
    }
  } catch (err) {
    return {
      output: '',
      error: err instanceof Error ? err.message : 'Transform execution error',
    };
  }
}

export interface SubnetInfo {
  ip: string;
  cidr: number;
  networkAddress: string;
  broadcastAddress: string;
  subnetMask: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number;
  ipClass: string;
  binaryMask: string;
}

function ipToInt(ip: string): number {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) throw new Error('IPv4 address must contain 4 octets');
  let num = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) throw new Error(`Invalid octet: "${part}"`);
    const n = Number(part);
    if (n < 0 || n > 255) throw new Error(`Octet must be within 0–255 (${n})`);
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function intToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

export function calculateSubnet(ipWithCidr: string): SubnetInfo {
  const [ipPart, cidrPart] = ipWithCidr.trim().split('/');
  const cidr = cidrPart !== undefined ? Number(cidrPart) : 24;
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) {
    throw new Error('CIDR prefix must be an integer between 0 and 32');
  }
  const ipNum = ipToInt(ipPart);
  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const network = (ipNum & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.pow(2, 32 - cidr) - 2;
  const firstHost = cidr >= 31 ? network : (network + 1) >>> 0;
  const lastHost = cidr >= 31 ? broadcast : (broadcast - 1) >>> 0;
  const firstOctet = (ipNum >>> 24) & 255;
  let ipClass = 'E';
  if (firstOctet < 128) ipClass = 'A';
  else if (firstOctet < 192) ipClass = 'B';
  else if (firstOctet < 224) ipClass = 'C';
  else if (firstOctet < 240) ipClass = 'D (Multicast)';

  const binaryMask = [
    (mask >>> 24) & 255,
    (mask >>> 16) & 255,
    (mask >>> 8) & 255,
    mask & 255,
  ]
    .map((o) => o.toString(2).padStart(8, '0'))
    .join('.');

  return {
    ip: intToIp(ipNum),
    cidr,
    networkAddress: intToIp(network),
    broadcastAddress: intToIp(broadcast),
    subnetMask: intToIp(mask),
    firstHost: intToIp(firstHost),
    lastHost: intToIp(lastHost),
    usableHosts,
    ipClass,
    binaryMask,
  };
}

export function parseChmodOctal(octalStr: string): {
  octal: string;
  symbolic: string;
  command: string;
  breakdown: { role: string; read: boolean; write: boolean; exec: boolean }[];
} {
  const clean = octalStr.trim();
  if (!/^[0-7]{3}$/.test(clean)) {
    throw new Error('CHMOD mode must be 3 octal digits between 0–7 (e.g., 755)');
  }
  const roles = ['Owner (User)', 'Group', 'Others'];
  const breakdown = clean.split('').map((digit, idx) => {
    const n = Number(digit);
    return {
      role: roles[idx],
      read: Boolean(n & 4),
      write: Boolean(n & 2),
      exec: Boolean(n & 1),
    };
  });
  const symbolic = breakdown
    .map((b) => `${b.read ? 'r' : '-'}${b.write ? 'w' : '-'}${b.exec ? 'x' : '-'}`)
    .join('');
  return {
    octal: clean,
    symbolic: `-${symbolic}`,
    command: `chmod ${clean} filename`,
    breakdown,
  };
}

export function decodeJwtToken(token: string): {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expiredStatus: string;
} {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('JWT token must contain 3 segments (header.payload.signature)');
  }
  const fixBase64Url = (s: string) => {
    let b = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    return base64ToUtf8(b);
  };
  const header = JSON.parse(fixBase64Url(parts[0]));
  const payload = JSON.parse(fixBase64Url(parts[1]));
  let expiredStatus = 'No exp claim';
  if (typeof payload.exp === 'number') {
    const expMs = payload.exp * 1000;
    expiredStatus =
      expMs < Date.now()
        ? `Expired (${new Date(expMs).toISOString()})`
        : `Valid until ${new Date(expMs).toISOString()}`;
  }
  return {
    header,
    payload,
    signature: parts[2],
    expiredStatus,
  };
}

export function explainCronExpression(expr: string): {
  valid: boolean;
  summary: string;
  fields: { name: string; value: string; meaning: string }[];
} {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    return {
      valid: false,
      summary: 'Cron expression must have 5 fields: minute hour day-of-month month day-of-week',
      fields: [],
    };
  }
  const labels = ['Minute (0-59)', 'Hour (0-23)', 'Day of Month (1-31)', 'Month (1-12)', 'Day of Week (0-6)'];
  const describeField = (val: string, unit: string) => {
    if (val === '*') return `Every ${unit}`;
    if (val.startsWith('*/')) return `Every ${val.slice(2)} ${unit}(s)`;
    if (val.includes(',')) return `Only at ${val}`;
    if (val.includes('-')) return `Range ${val}`;
    return `Exact value ${val}`;
  };
  const units = ['minute', 'hour', 'day', 'month', 'weekday'];
  const fields = parts.map((v, i) => ({
    name: labels[i],
    value: v,
    meaning: describeField(v, units[i]),
  }));
  return {
    valid: true,
    summary: fields.map((f) => `${f.name.split(' ')[0]}: ${f.meaning}`).join(' · '),
    fields,
  };
}

export function formatJsonToTypeScript(jsonStr: string, rootName = 'RootObject'): string {
  const parsed = JSON.parse(jsonStr);
  const inferType = (val: unknown): string => {
    if (val === null) return 'null';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      return `${inferType(val[0])}[]`;
    }
    if (typeof val === 'object') {
      const entries = Object.entries(val as Record<string, unknown>);
      if (entries.length === 0) return 'Record<string, unknown>';
      const props = entries
        .map(([k, v]) => `  ${/^[a-zA-Z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${inferType(v)};`)
        .join('\n');
      return `{\n${props}\n}`;
    }
    return typeof val;
  };
  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
    const entries = Object.entries(parsed as Record<string, unknown>);
    const body = entries
      .map(([k, v]) => `  ${/^[a-zA-Z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${inferType(v)};`)
      .join('\n');
    return `export interface ${rootName} {\n${body}\n}`;
  }
  return `export type ${rootName} = ${inferType(parsed)};`;
}

export function csvToJson(csvText: string): string {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return '[]';
  const headers = lines[0].split(',').map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    const obj: Record<string, string | number> = {};
    headers.forEach((h, i) => {
      const raw = cols[i] ?? '';
      obj[h] = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
    });
    return obj;
  });
  return JSON.stringify(rows, null, 2);
}

export function jsonToCsv(jsonStr: string): string {
  const parsed = JSON.parse(jsonStr);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('JSON input must be a non-empty array of objects');
  }
  const headers = Array.from(
    new Set(parsed.flatMap((row) => (typeof row === 'object' && row ? Object.keys(row) : [])))
  );
  const rows = parsed.map((row) =>
    headers
      .map((h) => {
        const val = row?.[h] ?? '';
        const s = String(val);
        return s.includes(',') ? `"${s.replace(/"/g, '""')}"` : s;
      })
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function contrastRatio(hex1: string, hex2: string): {
  ratio: number;
  aaNormal: boolean;
  aaaNormal: boolean;
  aaLarge: boolean;
} {
  const parseHex = (h: string) => {
    const clean = h.replace('#', '').trim();
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Invalid HEX color: ${h}`);
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  };
  const lum = (rgb: number[]) => {
    const [r, g, b] = rgb.map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(parseHex(hex1));
  const l2 = lum(parseHex(hex2));
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  const ratio = Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaaNormal: ratio >= 7,
    aaLarge: ratio >= 3,
  };
}

export function calculatePasswordEntropy(password: string): {
  bits: number;
  poolSize: number;
  strengthLabel: string;
  crackTimeEstimate: string;
} {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 33;
  if (pool === 0 || password.length === 0) {
    return { bits: 0, poolSize: 0, strengthLabel: 'Empty', crackTimeEstimate: '0 seconds' };
  }
  const bits = Number((password.length * Math.log2(pool)).toFixed(1));
  let strengthLabel = 'Weak';
  let crackTimeEstimate = 'Milliseconds';
  if (bits >= 80) {
    strengthLabel = 'Excellent (High Entropy)';
    crackTimeEstimate = 'Millennia';
  } else if (bits >= 60) {
    strengthLabel = 'Strong';
    crackTimeEstimate = 'Decades';
  } else if (bits >= 40) {
    strengthLabel = 'Moderate';
    crackTimeEstimate = 'Hours to days';
  }
  return { bits, poolSize: pool, strengthLabel, crackTimeEstimate };
}

export function convertNumberBase(value: string, fromBase: number, toBase: number): string {
  const parsed = parseInt(value.trim(), fromBase);
  if (Number.isNaN(parsed)) {
    throw new Error(`Value "${value}" is invalid for radix ${fromBase}`);
  }
  return parsed.toString(toBase).toUpperCase();
}

export function generateDeterministicQrMatrix(text: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      seed ^= (r * 31 + c * 17) ^ text.length;
      seed = Math.imul(seed, 16777619);
      grid[r][c] = (seed & 1) === 1;
    }
  }
  return grid;
}

export function computeLineDiff(leftText: string, rightText: string): {
  type: 'same' | 'removed' | 'added';
  line: string;
}[] {
  const left = leftText.split(/\r?\n/);
  const right = rightText.split(/\r?\n/);
  const maxLen = Math.max(left.length, right.length);
  const result: { type: 'same' | 'removed' | 'added'; line: string }[] = [];
  for (let i = 0; i < maxLen; i++) {
    const l = left[i];
    const r = right[i];
    if (l === r && l !== undefined) {
      result.push({ type: 'same', line: l });
    } else {
      if (l !== undefined) result.push({ type: 'removed', line: l });
      if (r !== undefined) result.push({ type: 'added', line: r });
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Extended Ecosystem Tool Engines (SQL, XML, YAML, JSX, SCSS, Security, AST, CSS Grid/Flex, API)
// ---------------------------------------------------------------------------

export function formatSqlQuery(sql: string): { formatted: string; statementCount: number; valid: boolean; warning?: string } {
  const trimmed = sql.trim();
  if (!trimmed) {
    return { formatted: '', statementCount: 0, valid: false, warning: 'SQL query is empty' };
  }
  const keywords = [
    'SELECT',
    'FROM',
    'WHERE',
    'INNER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'JOIN',
    'ON',
    'GROUP BY',
    'HAVING',
    'ORDER BY',
    'LIMIT',
    'OFFSET',
    'INSERT INTO',
    'VALUES',
    'UPDATE',
    'SET',
    'DELETE FROM',
    'CREATE TABLE',
    'ALTER TABLE',
    'RETURNING',
    'AND',
    'OR',
  ];
  let out = trimmed.replace(/\s+/g, ' ');
  for (const kw of keywords) {
    const rx = new RegExp(`\\b${kw}\\b`, 'gi');
    out = out.replace(rx, kw);
  }
  const lineBreakKeywords = [
    'FROM',
    'WHERE',
    'INNER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'GROUP BY',
    'HAVING',
    'ORDER BY',
    'LIMIT',
    'VALUES',
    'SET',
    'RETURNING',
  ];
  for (const kw of lineBreakKeywords) {
    const rx = new RegExp(`\\s+(${kw})\\b`, 'g');
    out = out.replace(rx, `\n$1`);
  }
  out = out.replace(/\s+(AND|OR)\b/g, '\n  $1');
  const statements = trimmed.split(';').filter((s) => s.trim().length > 0);
  const valid = /^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH|EXPLAIN)\b/i.test(trimmed);
  return {
    formatted: out,
    statementCount: statements.length,
    valid,
    warning: valid ? undefined : 'Non-standard or unrecognized leading SQL keyword',
  };
}

export function formatXmlDocument(xml: string): { formatted: string; valid: boolean; error?: string } {
  const trimmed = xml.trim();
  if (!trimmed) return { formatted: '', valid: false, error: 'XML document is empty' };
  const tokens = trimmed.replace(/>\s*</g, '><').replace(/</g, '\n<').trim().split('\n').filter(Boolean);
  const stack: string[] = [];
  let indent = 0;
  const lines: string[] = [];

  for (const token of tokens) {
    if (token.startsWith('<?') || token.startsWith('<!')) {
      lines.push(`${'  '.repeat(indent)}${token}`);
      continue;
    }
    const closeMatch = token.match(/^<\/([a-zA-Z0-9_:-]+)>/);
    if (closeMatch) {
      indent = Math.max(0, indent - 1);
      const expected = stack.pop();
      if (expected !== closeMatch[1]) {
        return {
          formatted: tokens.join('\n'),
          valid: false,
          error: `Closing tag </${closeMatch[1]}> does not match open tag <${expected ?? '?'}>`,
        };
      }
      lines.push(`${'  '.repeat(indent)}${token}`);
      continue;
    }
    const selfClosing = /\/>$/.test(token) || /^<([a-zA-Z0-9_:-]+)[^>]*>.*<\/\1>$/.test(token);
    lines.push(`${'  '.repeat(indent)}${token}`);
    if (!selfClosing) {
      const openMatch = token.match(/^<([a-zA-Z0-9_:-]+)/);
      if (openMatch) {
        stack.push(openMatch[1]);
        indent++;
      }
    }
  }

  if (stack.length > 0) {
    return {
      formatted: lines.join('\n'),
      valid: false,
      error: `Unclosed XML tags: ${stack.join(', ')}`,
    };
  }
  return { formatted: lines.join('\n'), valid: true };
}

export function jsonToYaml(jsonStr: string): string {
  const data = JSON.parse(jsonStr);
  const toYaml = (val: unknown, depth = 0): string => {
    const pad = '  '.repeat(depth);
    if (val === null) return 'null';
    if (typeof val === 'boolean' || typeof val === 'number') return String(val);
    if (typeof val === 'string') {
      return /[:#\n"']/.test(val) || val === '' ? JSON.stringify(val) : val;
    }
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]';
      return val
        .map((item) => {
          if (typeof item === 'object' && item !== null) {
            const nested = toYaml(item, depth + 1).trimStart();
            return `${pad}- ${nested}`;
          }
          return `${pad}- ${toYaml(item, depth + 1)}`;
        })
        .join('\n');
    }
    const entries = Object.entries(val as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return entries
      .map(([k, v]) => {
        if (typeof v === 'object' && v !== null && (!Array.isArray(v) || v.length > 0) && Object.keys(v).length > 0) {
          return `${pad}${k}:\n${toYaml(v, depth + 1)}`;
        }
        return `${pad}${k}: ${toYaml(v, depth + 1)}`;
      })
      .join('\n');
  };
  return toYaml(data, 0);
}

export function yamlToJson(yamlStr: string): string {
  const lines = yamlStr
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+#.*$/, ''))
    .filter((l) => l.trim() && !l.trim().startsWith('#'));

  const parseScalar = (raw: string): unknown => {
    const t = raw.trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null' || t === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1);
    }
    return t;
  };

  const root: Record<string, unknown> = {};
  const stack: { indent: number; target: Record<string, unknown> | unknown[]; lastKey?: string }[] = [
    { indent: -1, target: root },
  ];

  for (const line of lines) {
    const indent = line.search(/\S/);
    const trimmed = line.trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const top = stack[stack.length - 1];
    if (trimmed.startsWith('- ')) {
      const valStr = trimmed.slice(2).trim();
      if (Array.isArray(top.target)) {
        top.target.push(parseScalar(valStr));
      } else if (top.lastKey && typeof top.target === 'object') {
        const currentArr = Array.isArray(top.target[top.lastKey]) ? (top.target[top.lastKey] as unknown[]) : [];
        currentArr.push(parseScalar(valStr));
        top.target[top.lastKey] = currentArr;
      }
      continue;
    }
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 1).trim();
    if (!Array.isArray(top.target)) {
      if (rest === '') {
        const child: Record<string, unknown> = {};
        top.target[key] = child;
        top.lastKey = key;
        stack.push({ indent, target: child });
      } else {
        top.target[key] = parseScalar(rest);
        top.lastKey = key;
      }
    }
  }
  return JSON.stringify(root, null, 2);
}

export function convertHtmlToJsx(html: string): string {
  return html
    .replace(/\bclass=/g, 'className=')
    .replace(/\bfor=/g, 'htmlFor=')
    .replace(/\btabindex=/gi, 'tabIndex=')
    .replace(/\breadonly\b/gi, 'readOnly')
    .replace(/\bmaxlength=/gi, 'maxLength=')
    .replace(/\bonclick=/gi, 'onClick=')
    .replace(/\bonchange=/gi, 'onChange=')
    .replace(/<(input|img|br|hr|meta|link)([^>]*?)(?<!\/)>/gi, '<$1$2 />')
    .replace(/<!--([\s\S]*?)-->/g, '{/*$1*/}');
}

export function convertCssToScssVars(css: string): string {
  const vars: string[] = [];
  let converted = css.replace(/--([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g, (_m, name, val) => {
    vars.push(`$${name}: ${val.trim()};`);
    return '';
  });
  converted = converted.replace(/var\(--([a-zA-Z0-9_-]+)\)/g, (_m, name) => `$${name}`);
  const header = vars.length > 0 ? `${vars.join('\n')}\n\n` : '';
  return `${header}${converted.trim()}`;
}

export interface SecurityFinding {
  severity: 'High' | 'Medium' | 'Low';
  rule: string;
  message: string;
}

export function scanCodeSecurity(code: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  if (/\beval\s*\(/.test(code) || /\bnew\s+Function\s*\(/.test(code)) {
    findings.push({
      severity: 'High',
      rule: 'CODE-INJECTION',
      message: 'eval() or new Function() introduces arbitrary dynamic code injection exposure.',
    });
  }
  if (/\.innerHTML\s*=|dangerouslySetInnerHTML/.test(code)) {
    findings.push({
      severity: 'High',
      rule: 'DOM-XSS',
      message: 'Unsanitized HTML sink (DOM XSS); prefer textContent or strict DOMPurify sanitization.',
    });
  }
  if (/SELECT\s+.+["'`]\s*\+|`SELECT[^`]*\$\{/i.test(code)) {
    findings.push({
      severity: 'High',
      rule: 'SQL-INJECTION',
      message: 'Dynamic SQL string concatenation detected; bind parameters via $1 / ? placeholders.',
    });
  }
  if (/(password|secret|api_?key|token)\s*[:=]\s*["'][^"']{6,}["']/i.test(code)) {
    findings.push({
      severity: 'Medium',
      rule: 'HARDCODED-SECRET',
      message: 'Hardcoded secret or API key literal detected; load via server process.env.',
    });
  }
  if (/http:\/\/(?!localhost|127\.0\.0\.1)/i.test(code)) {
    findings.push({
      severity: 'Low',
      rule: 'INSECURE-TRANSPORT',
      message: 'Plaintext http:// endpoint detected; upgrade to TLS https:// in production.',
    });
  }
  return findings;
}

export function analyzeCodeComplexity(code: string): {
  totalLines: number;
  codeLines: number;
  commentLines: number;
  functionsCount: number;
  branchesCount: number;
  cyclomaticComplexity: number;
  rating: 'Excellent' | 'Moderate' | 'Needs Refactor';
} {
  const lines = code.split(/\r?\n/);
  const commentLines = lines.filter((l) => /^\s*(\/\/|\/\*|\*|#)/.test(l)).length;
  const emptyLines = lines.filter((l) => !l.trim()).length;
  const codeLines = Math.max(0, lines.length - commentLines - emptyLines);
  const functionsCount = (code.match(/\b(function|def|fn|func|class)\b|=>/g) ?? []).length;
  const branchesCount = (code.match(/\b(if|else if|elif|for|while|case|catch|\?\?|\&\&|\|\|)\b/g) ?? []).length;
  const cyclomaticComplexity = 1 + branchesCount;
  const rating = cyclomaticComplexity <= 8 ? 'Excellent' : cyclomaticComplexity <= 16 ? 'Moderate' : 'Needs Refactor';
  return {
    totalLines: lines.length,
    codeLines,
    commentLines,
    functionsCount,
    branchesCount,
    cyclomaticComplexity,
    rating,
  };
}

export function generateFlexGridCss(mode: 'grid' | 'flex', cols = 3, gapPx = 16): string {
  if (mode === 'grid') {
    return `.awe-layout {\n  display: grid;\n  grid-template-columns: repeat(${Math.max(1, Math.min(12, cols))}, minmax(0, 1fr));\n  gap: ${gapPx}px;\n  align-items: stretch;\n}`;
  }
  return `.awe-layout {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  align-items: center;\n  gap: ${gapPx}px;\n}`;
}

export function generateBoilerplateTemplate(
  kind: 'robots' | 'sitemap' | 'gitignore' | 'readme' | 'license',
  projectName = 'PROSCHOOL Project'
): string {
  const cleanName = projectName.trim() || 'PROSCHOOL Project';
  switch (kind) {
    case 'robots':
      return `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: https://example.com/sitemap.xml`;
    case 'sitemap':
      return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://example.com/</loc>\n    <lastmod>2026-12-06</lastmod>\n    <priority>1.0</priority>\n  </url>\n</urlset>`;
    case 'gitignore':
      return `node_modules/\ndist/\nbuild/\n.env\n.env.local\n.DS_Store\n*.log`;
    case 'license':
      return `MIT License\n\nCopyright (c) 2026 ${cleanName}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software...`;
    default:
      return `# ${cleanName}\n\nModern engineering repository scaffolded with PROSCHOOL standards.\n\n## Quick Start\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\``;
  }
}

export function generateApiClientSnippets(method: string, url: string, bodyJson?: string): {
  curl: string;
  fetchJs: string;
  pythonRequests: string;
} {
  const m = method.toUpperCase();
  const safeUrl = url.trim() || 'https://api.example.com/v1/items';
  const hasBody = !['GET', 'HEAD'].includes(m) && bodyJson && bodyJson.trim().length > 0;
  const curl = hasBody
    ? `curl -X ${m} "${safeUrl}" \\\n  -H "Content-Type: application/json" \\\n  -d '${bodyJson!.trim()}'`
    : `curl -X ${m} "${safeUrl}" \\\n  -H "Accept: application/json"`;

  const fetchJs = hasBody
    ? `const response = await fetch("${safeUrl}", {\n  method: "${m}",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(${bodyJson!.trim()})\n});\nconst data = await response.json();`
    : `const response = await fetch("${safeUrl}", { method: "${m}" });\nconst data = await response.json();`;

  const pythonRequests = hasBody
    ? `import requests\n\nres = requests.${m.toLowerCase()}("${safeUrl}", json=${bodyJson!.trim()})\nprint(res.status_code, res.json())`
    : `import requests\n\nres = requests.${m.toLowerCase()}("${safeUrl}")\nprint(res.status_code, res.json())`;

  return { curl, fetchJs, pythonRequests };
}

export interface ShannonEntropyReport {
  byteLength: number;
  uniqueBytes: number;
  entropyBitsPerByte: number;
  redundancyPercent: number;
  classification: 'Plaintext / Low' | 'Structured Code / Medium' | 'Compressed / High-Entropy';
  topBytes: { label: string; count: number; percent: number }[];
}

export function analyzeShannonEntropy(input: string): ShannonEntropyReport {
  const bytes = new TextEncoder().encode(input);
  const total = bytes.length;
  if (total === 0) {
    return {
      byteLength: 0,
      uniqueBytes: 0,
      entropyBitsPerByte: 0,
      redundancyPercent: 100,
      classification: 'Plaintext / Low',
      topBytes: [],
    };
  }

  const freq = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    freq.set(bytes[i], (freq.get(bytes[i]) ?? 0) + 1);
  }

  let entropy = 0;
  for (const count of freq.values()) {
    const p = count / total;
    entropy -= p * Math.log2(p);
  }

  const rounded = Number(entropy.toFixed(4));
  const redundancyPercent = Number((((8 - rounded) / 8) * 100).toFixed(1));
  const classification =
    rounded < 4.2
      ? 'Plaintext / Low'
      : rounded < 6.4
        ? 'Structured Code / Medium'
        : 'Compressed / High-Entropy';

  const topBytes = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([byteVal, count]) => ({
      label:
        byteVal >= 33 && byteVal <= 126
          ? `'${String.fromCharCode(byteVal)}' (0x${byteVal.toString(16).toUpperCase()})`
          : `0x${byteVal.toString(16).toUpperCase().padStart(2, '0')}`,
      count,
      percent: Number(((count / total) * 100).toFixed(1)),
    }));

  return {
    byteLength: total,
    uniqueBytes: freq.size,
    entropyBitsPerByte: rounded,
    redundancyPercent,
    classification,
    topBytes,
  };
}

export interface BTreeNodeView {
  id: string;
  keys: number[];
  isLeaf: boolean;
  children: BTreeNodeView[];
}

export interface QueryCostReport {
  keysInserted: number[];
  treeHeight: number;
  root: BTreeNodeView;
  lookupFound: boolean;
  lookupPath: string[];
  tableRows: number;
  seqScanCost: number;
  indexScanCost: number;
  speedupFactor: number;
  recommendedPlan: string;
}

export function simulateBTreeAndQueryPlan(
  keysInput: string,
  lookupKey = 42,
  tableRows = 250000
): QueryCostReport {
  const parsed = keysInput
    .split(/[\s,;]+/)
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n));
  const keys = Array.from(new Set(parsed.length > 0 ? parsed : [10, 20, 5, 6, 12, 30, 7, 17, 42, 55]));

  // Order-4 B-Tree (max 3 keys per node, split on 4th)
  let seqId = 1;
  const makeNode = (isLeaf: boolean): BTreeNodeView => ({
    id: `N${seqId++}`,
    keys: [],
    isLeaf,
    children: [],
  });

  let root = makeNode(true);

  const splitChild = (parent: BTreeNodeView, childIdx: number) => {
    const full = parent.children[childIdx];
    const right = makeNode(full.isLeaf);
    const midKey = full.keys[1];
    right.keys = full.keys.slice(2);
    full.keys = full.keys.slice(0, 1);
    if (!full.isLeaf) {
      right.children = full.children.slice(2);
      full.children = full.children.slice(0, 2);
    }
    parent.keys.splice(childIdx, 0, midKey);
    parent.children.splice(childIdx + 1, 0, right);
  };

  const insertNonFull = (node: BTreeNodeView, k: number) => {
    let i = node.keys.length - 1;
    if (node.isLeaf) {
      node.keys.push(k);
      node.keys.sort((a, b) => a - b);
    } else {
      while (i >= 0 && k < node.keys[i]) i--;
      i++;
      if (node.children[i].keys.length === 3) {
        splitChild(node, i);
        if (k > node.keys[i]) i++;
      }
      insertNonFull(node.children[i], k);
    }
  };

  for (const k of keys) {
    if (root.keys.length === 3) {
      const s = makeNode(false);
      s.children.push(root);
      splitChild(s, 0);
      root = s;
      insertNonFull(root, k);
    } else {
      insertNonFull(root, k);
    }
  }

  let height = 1;
  let cur = root;
  while (!cur.isLeaf && cur.children.length > 0) {
    height++;
    cur = cur.children[0];
  }

  const lookupPath: string[] = [];
  let searchNode: BTreeNodeView | undefined = root;
  let lookupFound = false;
  while (searchNode) {
    lookupPath.push(`${searchNode.id}[${searchNode.keys.join(',')}]`);
    if (searchNode.keys.includes(lookupKey)) {
      lookupFound = true;
      break;
    }
    if (searchNode.isLeaf) break;
    let idx = 0;
    while (idx < searchNode.keys.length && lookupKey > searchNode.keys[idx]) {
      idx++;
    }
    searchNode = searchNode.children[idx];
  }

  const rows = Math.max(100, tableRows);
  const seqScanCost = Math.round(rows * 0.015 + rows * 0.002);
  const indexScanCost = Number((Math.log2(rows) * 0.45 + height * 1.2).toFixed(2));
  const speedupFactor = Number((seqScanCost / Math.max(1, indexScanCost)).toFixed(1));

  return {
    keysInserted: keys,
    treeHeight: height,
    root,
    lookupFound,
    lookupPath,
    tableRows: rows,
    seqScanCost,
    indexScanCost,
    speedupFactor,
    recommendedPlan: `Index Scan using idx_btree (height=${height}, cost=${indexScanCost} vs SeqScan=${seqScanCost})`,
  };
}


