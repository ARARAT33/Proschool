export interface SqlLanguageRow {
  id: number;
  name: string;
  paradigm: string;
}

export interface SqlFrameworkRow {
  id: number;
  langId: number;
  framework: string;
  purpose: string;
}

export interface SqlJoinResultRow {
  langName: string;
  paradigm: string;
  framework: string | null;
  purpose: string | null;
  matched: boolean;
}

export const SAMPLE_SQL_LANGUAGES: SqlLanguageRow[] = [
  { id: 1, name: 'Python', paradigm: 'Data / Backend' },
  { id: 2, name: 'JavaScript', paradigm: 'Web Full-Stack' },
  { id: 3, name: 'Rust', paradigm: 'Systems' },
  { id: 4, name: 'Go', paradigm: 'Cloud / Microservices' },
];

export const SAMPLE_SQL_FRAMEWORKS: SqlFrameworkRow[] = [
  { id: 10, langId: 1, framework: 'FastAPI', purpose: 'Async API server' },
  { id: 11, langId: 2, framework: 'React', purpose: 'UI component runtime' },
  { id: 12, langId: 3, framework: 'Actix Web', purpose: 'High-throughput service' },
  { id: 13, langId: 99, framework: 'Phoenix', purpose: 'Elixir (Unmatched orphan)' },
];

export function computeSqlJoinPreview(
  joinType: 'INNER' | 'LEFT' | 'RIGHT'
): SqlJoinResultRow[] {
  const results: SqlJoinResultRow[] = [];

  if (joinType === 'INNER') {
    for (const lang of SAMPLE_SQL_LANGUAGES) {
      for (const fw of SAMPLE_SQL_FRAMEWORKS) {
        if (fw.langId === lang.id) {
          results.push({
            langName: lang.name,
            paradigm: lang.paradigm,
            framework: fw.framework,
            purpose: fw.purpose,
            matched: true,
          });
        }
      }
    }
    return results;
  }

  if (joinType === 'LEFT') {
    for (const lang of SAMPLE_SQL_LANGUAGES) {
      const matches = SAMPLE_SQL_FRAMEWORKS.filter((fw) => fw.langId === lang.id);
      if (matches.length === 0) {
        results.push({
          langName: lang.name,
          paradigm: lang.paradigm,
          framework: null,
          purpose: null,
          matched: false,
        });
      } else {
        for (const fw of matches) {
          results.push({
            langName: lang.name,
            paradigm: lang.paradigm,
            framework: fw.framework,
            purpose: fw.purpose,
            matched: true,
          });
        }
      }
    }
    return results;
  }

  // RIGHT JOIN
  for (const fw of SAMPLE_SQL_FRAMEWORKS) {
    const lang = SAMPLE_SQL_LANGUAGES.find((l) => l.id === fw.langId);
    results.push({
      langName: lang ? lang.name : 'NULL',
      paradigm: lang ? lang.paradigm : 'NULL',
      framework: fw.framework,
      purpose: fw.purpose,
      matched: Boolean(lang),
    });
  }
  return results;
}

export interface SortStep {
  array: number[];
  activeIndices: [number, number];
  swapped: boolean;
  comparisons: number;
  swaps: number;
}

export function generateSortingTrace(
  initial: number[],
  algorithm: 'bubble' | 'selection' | 'insertion'
): SortStep[] {
  const arr = [...initial];
  const steps: SortStep[] = [];
  let comparisons = 0;
  let swaps = 0;

  if (algorithm === 'bubble') {
    for (let i = 0; i < arr.length - 1; i++) {
      for (let j = 0; j < arr.length - i - 1; j++) {
        comparisons++;
        let swapped = false;
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps++;
          swapped = true;
        }
        steps.push({
          array: [...arr],
          activeIndices: [j, j + 1],
          swapped,
          comparisons,
          swaps,
        });
      }
    }
  } else if (algorithm === 'selection') {
    for (let i = 0; i < arr.length - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < arr.length; j++) {
        comparisons++;
        if (arr[j] < arr[minIdx]) {
          minIdx = j;
        }
        steps.push({
          array: [...arr],
          activeIndices: [minIdx, j],
          swapped: false,
          comparisons,
          swaps,
        });
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps++;
        steps.push({
          array: [...arr],
          activeIndices: [i, minIdx],
          swapped: true,
          comparisons,
          swaps,
        });
      }
    }
  } else {
    // insertion sort
    for (let i = 1; i < arr.length; i++) {
      let j = i;
      while (j > 0) {
        comparisons++;
        if (arr[j - 1] > arr[j]) {
          [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
          swaps++;
          steps.push({
            array: [...arr],
            activeIndices: [j - 1, j],
            swapped: true,
            comparisons,
            swaps,
          });
          j--;
        } else {
          steps.push({
            array: [...arr],
            activeIndices: [j - 1, j],
            swapped: false,
            comparisons,
            swaps,
          });
          break;
        }
      }
    }
  }

  return steps;
}

export function computeBitAvalanchePercent(hexA: string, hexB: string): number {
  const len = Math.min(hexA.length, hexB.length);
  if (len === 0) return 0;
  let totalBits = len * 4;
  let diffBits = 0;
  for (let i = 0; i < len; i++) {
    const nibA = parseInt(hexA[i], 16) || 0;
    const nibB = parseInt(hexB[i], 16) || 0;
    let xor = nibA ^ nibB;
    while (xor > 0) {
      diffBits += xor & 1;
      xor >>= 1;
    }
  }
  return Number(((diffBits / totalBits) * 100).toFixed(1));
}

export interface SecurityHeadersConfig {
  csp: boolean;
  hsts: boolean;
  xFrameOptions: boolean;
  noSniff: boolean;
  strictCors: boolean;
}

export interface SecurityHeadersAudit {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  findings: { title: string; safe: boolean; detail: string }[];
  nginxConfig: string;
}

export function auditSecurityHeaders(cfg: SecurityHeadersConfig): SecurityHeadersAudit {
  let score = 0;
  const findings: { title: string; safe: boolean; detail: string }[] = [];

  if (cfg.csp) {
    score += 30;
    findings.push({
      title: 'Content-Security-Policy (CSP)',
      safe: true,
      detail: 'Restricts inline scripts and third-party resource injection vectors (mitigates XSS).',
    });
  } else {
    findings.push({
      title: 'Missing Content-Security-Policy',
      safe: false,
      detail: 'Browser permits arbitrary inline scripts and unverified external script origins.',
    });
  }

  if (cfg.hsts) {
    score += 20;
    findings.push({
      title: 'Strict-Transport-Security (HSTS)',
      safe: true,
      detail: 'Enforces HTTPS transport layer and blocks SSL-stripping downgrade attacks.',
    });
  } else {
    findings.push({
      title: 'Missing HSTS Policy',
      safe: false,
      detail: 'Initial connections remain exposed to MITM plaintext HTTP downgrade interception.',
    });
  }

  if (cfg.xFrameOptions) {
    score += 20;
    findings.push({
      title: 'X-Frame-Options: DENY',
      safe: true,
      detail: 'Prevents unauthorized embedding inside invisible iframes (Clickjacking defense).',
    });
  } else {
    findings.push({
      title: 'No Clickjacking Defense',
      safe: false,
      detail: 'Third-party origins may frame this document to hijack user pointer actions.',
    });
  }

  if (cfg.noSniff) {
    score += 15;
    findings.push({
      title: 'X-Content-Type-Options: nosniff',
      safe: true,
      detail: 'Disables browser MIME-type sniffing so plain text payloads cannot execute as JS.',
    });
  } else {
    findings.push({
      title: 'MIME Sniffing Exposure',
      safe: false,
      detail: 'Uploaded or malformed assets may be interpreted as executable scripts.',
    });
  }

  if (cfg.strictCors) {
    score += 15;
    findings.push({
      title: 'Strict CORS Allowlist',
      safe: true,
      detail: 'Restricts cross-origin API reads strictly to explicitly trusted origin hosts.',
    });
  } else {
    findings.push({
      title: 'Access-Control-Allow-Origin: *',
      safe: false,
      detail: 'Any external origin can read public API responses across origins.',
    });
  }

  const grade: SecurityHeadersAudit['grade'] =
    score >= 95 ? 'A+' : score >= 80 ? 'A' : score >= 60 ? 'B' : score >= 35 ? 'C' : 'F';

  const lines: string[] = [];
  if (cfg.csp) {
    lines.push(`add_header Content-Security-Policy "default-src 'self'; frame-ancestors 'none';" always;`);
  }
  if (cfg.hsts) {
    lines.push(`add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`);
  }
  if (cfg.xFrameOptions) {
    lines.push(`add_header X-Frame-Options "DENY" always;`);
  }
  if (cfg.noSniff) {
    lines.push(`add_header X-Content-Type-Options "nosniff" always;`);
  }
  if (cfg.strictCors) {
    lines.push(`add_header Access-Control-Allow-Origin "https://app.proschool.dev" always;`);
  } else {
    lines.push(`add_header Access-Control-Allow-Origin "*" always; # WARNING: WILDCARD`);
  }

  return {
    score,
    grade,
    findings,
    nginxConfig: lines.join('\n'),
  };
}

export function buildDemoJwt(
  payloadObj: Record<string, unknown>,
  alg: 'HS256' | 'none',
  tamperedSignature: boolean
): { token: string; signatureValid: boolean; statusText: string } {
  const b64url = (str: string) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const header = b64url(JSON.stringify({ alg, typ: 'JWT' }));
  const payload = b64url(JSON.stringify(payloadObj));

  if (alg === 'none') {
    return {
      token: `${header}.${payload}.`,
      signatureValid: false,
      statusText:
        'Critical vulnerability: "alg: none" header permits forged payloads with an empty signature if the verifier fails to pin expected algorithms.',
    };
  }

  const sig = tamperedSignature
    ? 'FORGED_SIGNATURE_XYZ_INVALID'
    : 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  return {
    token: `${header}.${payload}.${sig}`,
    signatureValid: !tamperedSignature,
    statusText: tamperedSignature
      ? 'Signature rejected (401 Unauthorized): modified payload digest mismatches server HMAC-SHA256 secret.'
      : 'Signature verified (200 OK): HMAC-SHA256 digest confirms header and claims integrity.',
  };
}
