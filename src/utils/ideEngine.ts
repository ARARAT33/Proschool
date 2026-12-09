export interface IdeDiagnostic {
  id: string;
  severity: 'error' | 'warning' | 'info';
  file: string;
  line: number;
  message: string;
  rule: string;
}

export interface IdeLocalCommit {
  hash: string;
  message: string;
  timestamp: string;
  filesCount: number;
  snapshot: Record<string, string>;
}

export interface IdeSearchHit {
  fileId: string;
  fileName: string;
  line: number;
  preview: string;
}

export interface IdeCompletionItem {
  label: string;
  insertText: string;
  detail: string;
  kind: 'snippet' | 'keyword' | 'api';
}

export function runIdeStaticDiagnostics(
  files: { name: string; content: string }[]
): IdeDiagnostic[] {
  const diagnostics: IdeDiagnostic[] = [];
  let diagIdx = 1;

  for (const file of files) {
    const lines = file.content.split('\n');
    const isSql = file.name.endsWith('.sql');
    const isJson = file.name.endsWith('.json');
    const isHtml = file.name.endsWith('.html');
    const isJsLike = /\.(js|jsx|ts|tsx|mjs)$/.test(file.name);

    if (isJson && file.content.trim()) {
      try {
        JSON.parse(file.content);
      } catch (err) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'error',
          file: file.name,
          line: 1,
          message: err instanceof Error ? err.message : 'Invalid JSON syntax',
          rule: 'json/parse',
        });
      }
    }

    // Bracket balance check across code files
    if (!isHtml && !file.name.endsWith('.md')) {
      const stack: { ch: string; line: number }[] = [];
      const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
      lines.forEach((rawLine, i) => {
        for (let c = 0; c < rawLine.length; c++) {
          const ch = rawLine[c];
          if (ch === '(' || ch === '[' || ch === '{') {
            stack.push({ ch, line: i + 1 });
          } else if (ch === ')' || ch === ']' || ch === '}') {
            const top = stack.pop();
            if (!top || top.ch !== pairs[ch]) {
              diagnostics.push({
                id: `diag-${diagIdx++}`,
                severity: 'error',
                file: file.name,
                line: i + 1,
                message: `Unmatched closing delimiter '${ch}'`,
                rule: 'syntax/delimiter-balance',
              });
            }
          }
        }
      });
      if (stack.length > 0) {
        const leftover = stack[stack.length - 1];
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'error',
          file: file.name,
          line: leftover.line,
          message: `Unclosed delimiter '${leftover.ch}'`,
          rule: 'syntax/delimiter-balance',
        });
      }
    }

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (!trimmed) return;

      if (isJsLike && /\beval\s*\(/.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'error',
          file: file.name,
          line: lineNum,
          message: 'Avoid eval() — introduces arbitrary script injection risk.',
          rule: 'security/no-eval',
        });
      }

      if (isJsLike && /\.innerHTML\s*=/.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'warning',
          file: file.name,
          line: lineNum,
          message: 'Direct innerHTML assignment detected; prefer textContent to prevent XSS.',
          rule: 'security/xss-sink',
        });
      }

      if (isJsLike && /\bvar\s+[a-zA-Z_$]/.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'info',
          file: file.name,
          line: lineNum,
          message: "Prefer 'const' or 'let' instead of function-scoped 'var'.",
          rule: 'modern-es/no-var',
        });
      }

      if (isHtml && /<img\b(?![^>]*\balt=)/i.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'warning',
          file: file.name,
          line: lineNum,
          message: '<img> element is missing an accessibility alt attribute.',
          rule: 'a11y/img-alt',
        });
      }

      if (isSql && /^(DELETE|UPDATE)\b/i.test(trimmed) && !/\bWHERE\b/i.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'warning',
          file: file.name,
          line: lineNum,
          message: `${trimmed.split(/\s+/)[0].toUpperCase()} without WHERE clause modifies all rows.`,
          rule: 'sql/safe-mutation',
        });
      }

      if (/TODO|FIXME/.test(line)) {
        diagnostics.push({
          id: `diag-${diagIdx++}`,
          severity: 'info',
          file: file.name,
          line: lineNum,
          message: `Work item comment detected (${trimmed.slice(0, 48)}).`,
          rule: 'workspace/todo',
        });
      }
    });
  }

  return diagnostics;
}

export function searchAcrossWorkspaceFiles(
  files: { id: string; name: string; content: string }[],
  query: string
): IdeSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: IdeSearchHit[] = [];
  for (const file of files) {
    const lines = file.content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        hits.push({
          fileId: file.id,
          fileName: file.name,
          line: i + 1,
          preview: lines[i].trim().slice(0, 120),
        });
        if (hits.length >= 60) return hits;
      }
    }
  }
  return hits;
}

export function evaluateWatchExpression(
  expression: string,
  variables: Record<string, string>
): string {
  const trimmed = expression.trim();
  if (!trimmed) return 'undefined';
  if (Object.prototype.hasOwnProperty.call(variables, trimmed)) {
    return variables[trimmed];
  }
  // Safe arithmetic & variable substitution
  const replaced = trimmed.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (m) => {
    if (Object.prototype.hasOwnProperty.call(variables, m)) {
      const rawVal = variables[m];
      if (/^-?\d+(\.\d+)?$/.test(rawVal)) return rawVal;
      return JSON.stringify(rawVal);
    }
    return m;
  });
  if (/^[0-9+\-*/%().\s<>=!&|]+$/.test(replaced)) {
    try {
      const val = Function(`"use strict"; return (${replaced});`)();
      return String(val);
    } catch {
      return '<eval error>';
    }
  }
  return '<not in frame>';
}

export function getIntelliSenseCompletions(
  langId: string,
  isWebMode: boolean,
  webTab: 'html' | 'css' | 'js'
): IdeCompletionItem[] {
  if (isWebMode) {
    if (webTab === 'html') {
      return [
        {
          label: 'section.hero',
          insertText: '\n<section class="hero">\n  <h2>Section Title</h2>\n  <p>Structured semantic content.</p>\n</section>',
          detail: 'HTML5 semantic section block',
          kind: 'snippet',
        },
        {
          label: 'form.accessible',
          insertText: '\n<form>\n  <label for="email">Email</label>\n  <input id="email" type="email" required />\n  <button type="submit">Submit</button>\n</form>',
          detail: 'Accessible HTML5 form',
          kind: 'snippet',
        },
        {
          label: 'table.data',
          insertText: '\n<table>\n  <thead><tr><th>Item</th><th>Value</th></tr></thead>\n  <tbody><tr><td>Alpha</td><td>100</td></tr></tbody>\n</table>',
          detail: 'Structured data table',
          kind: 'snippet',
        },
      ];
    }
    if (webTab === 'css') {
      return [
        {
          label: 'grid.responsive',
          insertText: '\n.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 1rem;\n}',
          detail: 'Fluid CSS Grid layout',
          kind: 'snippet',
        },
        {
          label: 'flex.center',
          insertText: '\n.center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}',
          detail: 'Flexbox center utility',
          kind: 'snippet',
        },
      ];
    }
    return [
      {
        label: 'addEventListener',
        insertText: `\ndocument.querySelector('button')?.addEventListener('click', (e) => {\n  console.log('Triggered:', e.target);\n});`,
        detail: 'DOM click event binding',
        kind: 'api',
      },
      {
        label: 'crypto.sha256',
        insertText: `\nasync function digest(msg) {\n  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));\n  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');\n}`,
        detail: 'WebCrypto SHA-256 helper',
        kind: 'api',
      },
    ];
  }

  if (langId === 'python') {
    return [
      {
        label: 'def fn',
        insertText: '\ndef compute(items):\n  return sum(items)\nprint("Sum:", compute([2, 4, 6]))',
        detail: 'Python function definition',
        kind: 'snippet',
      },
      {
        label: 'for range',
        insertText: '\nfor idx in range(1, 5):\n  print("Item:", idx)',
        detail: 'Indexed Python loop',
        kind: 'keyword',
      },
    ];
  }

  if (langId === 'sql') {
    return [
      {
        label: 'SELECT GROUP BY',
        insertText: '\nSELECT track, COUNT(*) AS count, AVG(score) AS avg_score FROM students GROUP BY track;',
        detail: 'Aggregate SQL query',
        kind: 'snippet',
      },
    ];
  }

  return [
    {
      label: 'try / catch',
      insertText: `\ntry {\n  console.log("Executing guarded block");\n} catch (err) {\n  console.error(err);\n}`,
      detail: 'Error-safe control block',
      kind: 'snippet',
    },
    {
      label: 'Array.reduce',
      insertText: `\nconst total = [10, 20, 30].reduce((acc, n) => acc + n, 0);\nconsole.log("Total:", total);`,
      detail: 'Pure immutable accumulator',
      kind: 'api',
    },
  ];
}

export function buildStandaloneBundleHtml(
  title: string,
  html: string,
  css: string,
  js: string
): string {
  const safeTitle = title.replace(/[<>&"]/g, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle || 'PROSCHOOL Standalone App'}</title>
  <style>
${css}
  </style>
</head>
<body>
${html}
  <script>
${js}
  </script>
</body>
</html>`;
}

export function deriveCommitHash(seed: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}
