import type { CodeRunResult, ExecutionStep } from '../types/proschool';

const SQL_DATASET = {
  languages: [
    { id: 1, name: 'Python', year: 1991, paradigm: 'Multi-paradigm', rank: 1 },
    { id: 2, name: 'JavaScript', year: 1995, paradigm: 'Event-driven', rank: 2 },
    { id: 3, name: 'Rust', year: 2010, paradigm: 'Systems', rank: 3 },
    { id: 4, name: 'Go', year: 2009, paradigm: 'Concurrent', rank: 4 },
    { id: 5, name: 'TypeScript', year: 2012, paradigm: 'Typed JS', rank: 5 },
    { id: 6, name: 'C++', year: 1985, paradigm: 'Systems', rank: 6 },
  ],
  students: [
    { id: 101, name: 'Aram Sargsyan', track: 'Web', score: 96 },
    { id: 102, name: 'Ani Petrosyan', track: 'Security', score: 99 },
    { id: 103, name: 'Davit Hakobyan', track: 'Systems', score: 91 },
    { id: 104, name: 'Mariam Grigoryan', track: 'AI', score: 94 },
  ],
};

function evaluateExpression(expr: string, env: Record<string, unknown>): unknown {
  const trimmed = expr.trim();
  if (trimmed === '') return '';
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  if (/^f["']/.test(trimmed)) {
    const inner = trimmed.slice(2, -1);
    return inner.replace(/\{([^}]+)\}/g, (_, k) => String(evaluateExpression(k, env)));
  }
  if (/^\[.*\]$/.test(trimmed)) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => evaluateExpression(item, env));
  }
  if (trimmed === 'true' || trimmed === 'True') return true;
  if (trimmed === 'false' || trimmed === 'False') return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);

  // Replace identifiers safely using Function sandbox over current scope
  const keys = Object.keys(env);
  const vals = keys.map((k) => env[k]);
  try {
    const jsExpr = trimmed
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\band\b/g, '&&')
      .replace(/\bor\b/g, '||')
      .replace(/\bnot\b/g, '!')
      .replace(/\blen\(([^)]+)\)/g, '($1).length');
    const fn = new Function(...keys, `return (${jsExpr});`);
    return fn(...vals);
  } catch {
    return trimmed;
  }
}

export function runSqlQuery(query: string): CodeRunResult {
  const t0 = performance.now();
  const clean = query.trim().replace(/;+$/, '');
  const selectMatch = clean.match(
    /^SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
  );

  if (!selectMatch) {
    return {
      success: false,
      stdout: [],
      stderr: [
        'SQL syntax error. Try: SELECT * FROM languages WHERE year >= 2005 ORDER BY rank ASC;',
        'Available tables: languages, students',
      ],
      durationMs: Number((performance.now() - t0).toFixed(2)),
      steps: [],
    };
  }

  const [, colsRaw, tableRaw, whereRaw, orderCol, orderDir, limitRaw] = selectMatch;
  const tableKey = tableRaw.toLowerCase() as keyof typeof SQL_DATASET;
  const source = SQL_DATASET[tableKey];

  if (!source) {
    return {
      success: false,
      stdout: [],
      stderr: [`Table "${tableRaw}" not found. Available tables: languages, students`],
      durationMs: Number((performance.now() - t0).toFixed(2)),
      steps: [],
    };
  }

  let rows: Record<string, string | number>[] = source.map((r) => ({ ...r }));

  if (whereRaw) {
    const cond = whereRaw.trim().match(/^(\w+)\s*(=|!=|>=|<=|>|<)\s*(.+)$/);
    if (cond) {
      const [, field, op, valRaw] = cond;
      const targetVal = valRaw.replace(/^['"]|['"]$/g, '');
      rows = rows.filter((row) => {
        const cell = row[field];
        const numCell = Number(cell);
        const numTarget = Number(targetVal);
        const cmpA = !Number.isNaN(numCell) && !Number.isNaN(numTarget) ? numCell : String(cell);
        const cmpB = !Number.isNaN(numCell) && !Number.isNaN(numTarget) ? numTarget : targetVal;
        switch (op) {
          case '=': return cmpA === cmpB;
          case '!=': return cmpA !== cmpB;
          case '>': return cmpA > cmpB;
          case '<': return cmpA < cmpB;
          case '>=': return cmpA >= cmpB;
          case '<=': return cmpA <= cmpB;
          default: return true;
        }
      });
    }
  }

  if (orderCol) {
    const dir = orderDir?.toUpperCase() === 'DESC' ? -1 : 1;
    rows.sort((a, b) => {
      if (a[orderCol] < b[orderCol]) return -1 * dir;
      if (a[orderCol] > b[orderCol]) return 1 * dir;
      return 0;
    });
  }

  if (limitRaw) {
    rows = rows.slice(0, Number(limitRaw));
  }

  const allCols = Object.keys(source[0]);
  const columns =
    colsRaw.trim() === '*'
      ? allCols
      : colsRaw.split(',').map((c) => c.trim()).filter((c) => allCols.includes(c));

  const projected = rows.map((r) => {
    const out: Record<string, string | number> = {};
    for (const col of columns) out[col] = r[col];
    return out;
  });

  return {
    success: true,
    stdout: [`Returned ${projected.length} row(s) from ${tableKey}`],
    stderr: [],
    durationMs: Number((performance.now() - t0).toFixed(2)),
    steps: [
      {
        line: 1,
        statement: clean,
        variables: { table: tableKey, matchedRows: String(projected.length) },
        outputAdded: `${projected.length} row(s) returned`,
      },
    ],
    sqlTable: { columns, rows: projected },
  };
}

function extractPrintArg(line: string): string | null {
  const patterns = [
    /^print\s*\((.+)\)\s*;?$/,
    /^console\.log\s*\((.+)\)\s*;?$/,
    /^fmt\.Println\s*\((.+)\)\s*;?$/,
    /^println!\s*\((.+)\)\s*;?$/,
    /^System\.out\.println\s*\((.+)\)\s*;?$/,
    /^Console\.WriteLine\s*\((.+)\)\s*;?$/,
    /^printf\s*\((.+)\)\s*;?$/,
    /^std::cout\s*<<\s*(.+?)(?:\s*<<\s*std::endl)?\s*;?$/,
    /^echo\s+(.+?)\s*;?$/,
    /^puts\s+(.+?)\s*;?$/,
  ];
  for (const re of patterns) {
    const m = line.match(re);
    if (m) return m[1];
  }
  return null;
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let current = '';
  let inQuote: string | null = null;
  let depth = 0;
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if ((ch === '"' || ch === "'") && argStr[i - 1] !== '\\') {
      inQuote = inQuote === ch ? null : inQuote ?? ch;
    } else if (!inQuote) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) args.push(current.trim());
  return args;
}

function stripTypeScriptAnnotations(src: string): string {
  return src
    .replace(/^\s*interface\s+\w+\s*\{[^}]*\}\s*;?/gm, '')
    .replace(/^\s*type\s+\w+\s*=[^;]+;?/gm, '')
    .replace(/(\b(?:let|const|var)\s+\w+)\s*:\s*[A-Za-z0-9_<>\[\]|&\s]+(?=\s*=)/g, '$1')
    .replace(/(function\s+\w+\s*\([^)]*\))\s*:\s*[A-Za-z0-9_<>\[\]|&\s]+(?=\s*\{)/g, '$1')
    .replace(/\b(\w+)\s*:\s*(?:string|number|boolean|any|unknown|void|never)\b(\[\])?/g, '$1');
}

function runJavaScriptOrTs(code: string, isTs: boolean, t0: number): CodeRunResult {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const steps: ExecutionStep[] = [];
  const prepared = isTs ? stripTypeScriptAnnotations(code) : code;

  const customConsole = {
    log: (...args: unknown[]) => {
      const text = args
        .map((a) => (typeof a === 'object' && a !== null ? JSON.stringify(a) : String(a)))
        .join(' ');
      stdout.push(text);
      steps.push({
        line: steps.length + 1,
        statement: `console.log(${text})`,
        variables: { outputCount: String(stdout.length) },
        outputAdded: text,
      });
    },
    error: (...args: unknown[]) => {
      stderr.push(args.map(String).join(' '));
    },
    warn: (...args: unknown[]) => {
      stdout.push(`[WARN] ${args.map(String).join(' ')}`);
    },
  };

  try {
    const runner = new Function('console', `"use strict";\n${prepared}`);
    const returnVal = runner(customConsole);
    if (returnVal !== undefined && stdout.length === 0) {
      const formatted = typeof returnVal === 'object' ? JSON.stringify(returnVal) : String(returnVal);
      stdout.push(formatted);
      steps.push({
        line: 1,
        statement: 'return',
        variables: { result: formatted },
        outputAdded: formatted,
      });
    }
  } catch (err) {
    stderr.push(err instanceof Error ? err.message : 'JavaScript/TypeScript execution error');
  }

  return {
    success: stderr.length === 0,
    stdout,
    stderr,
    durationMs: Number((performance.now() - t0).toFixed(2)),
    steps,
  };
}

const SQL_FAMILY_IDS = new Set([
  'sql',
  'postgresql',
  'mysql',
  'sqlite',
  'duckdb',
  'clickhouse',
  'snowflake-sql',
  'bigquery',
  'mariadb',
  'cockroachdb',
  'tidb',
  'tsql',
  'plsql',
]);

export function runMultiLanguageScript(code: string, languageId: string): CodeRunResult {
  const t0 = performance.now();
  if (SQL_FAMILY_IDS.has(languageId)) {
    return runSqlQuery(code);
  }
  if (languageId === 'javascript' || languageId === 'typescript' || languageId === 'nodejs') {
    return runJavaScriptOrTs(code, languageId === 'typescript', t0);
  }

  const lines = code.split(/\r?\n/);
  const env: Record<string, unknown> = {};
  const stdout: string[] = [];
  const stderr: string[] = [];
  const steps: ExecutionStep[] = [];

  const snapshotEnv = () => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(env)) {
      out[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
    return out;
  };

  try {
    let i = 0;
    while (i < lines.length) {
      const raw = lines[i];
      const line = raw.trim();
      const lineNum = i + 1;
      i++;

      if (
        !line ||
        line.startsWith('//') ||
        line.startsWith('#') ||
        line.startsWith('/*') ||
        line.startsWith('package ') ||
        line.startsWith('import ') ||
        line.startsWith('using ') ||
        line.startsWith('#include') ||
        line === '{' ||
        line === '}' ||
        /^fn main\(\)/.test(line) ||
        /^func main\(\)/.test(line) ||
        /^int main\(/.test(line) ||
        /^public class /.test(line) ||
        /^public static void main/.test(line)
      ) {
        continue;
      }

      // Compound assignments: x += 5, x -= 2, x *= 3
      const compound = line.match(/^(\$?\w+)\s*(\+=|-=|\*=)\s*(.+?);?$/);
      if (compound) {
        const cleanName = compound[1].replace(/^\$/, '');
        const cur = Number(env[cleanName] ?? 0);
        const rhs = Number(evaluateExpression(compound[3], env));
        if (compound[2] === '+=') env[cleanName] = cur + rhs;
        else if (compound[2] === '-=') env[cleanName] = cur - rhs;
        else env[cleanName] = cur * rhs;
        steps.push({ line: lineNum, statement: line, variables: snapshotEnv() });
        continue;
      }

      // Simple while loop: while x < 5: or while (x < 5) {
      const whileMatch = line.match(/^while\s*\(?(.+?)\)?\s*[:{]$/);
      if (whileMatch) {
        const condExpr = whileMatch[1];
        const bodyLines: string[] = [];
        while (
          i < lines.length &&
          lines[i].trim() !== '}' &&
          (/^\s+/.test(lines[i]) || lines[i].trim() === '' || line.endsWith('{'))
        ) {
          const bTrim = lines[i].trim();
          i++;
          if (bTrim === '}') break;
          if (bTrim) bodyLines.push(bTrim);
        }
        let guard = 0;
        while (Boolean(evaluateExpression(condExpr, env)) && guard < 50) {
          guard++;
          for (const bLine of bodyLines) {
            const bComp = bLine.match(/^(\$?\w+)\s*(\+=|-=|\*=)\s*(.+?);?$/);
            if (bComp) {
              const name = bComp[1].replace(/^\$/, '');
              const cVal = Number(env[name] ?? 0);
              const rVal = Number(evaluateExpression(bComp[3], env));
              env[name] = bComp[2] === '+=' ? cVal + rVal : bComp[2] === '-=' ? cVal - rVal : cVal * rVal;
              steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv() });
              continue;
            }
            const pArg = extractPrintArg(bLine);
            if (pArg !== null) {
              const args = splitTopLevelArgs(pArg).map((a) => evaluateExpression(a, env));
              const outStr = args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
              stdout.push(outStr);
              steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv(), outputAdded: outStr });
            }
          }
        }
        continue;
      }

      // Simple Python/JS/Go/Rust/C style for-loop: `for x in range(N):` or `for (let i = 0; i < N; i++)`
      const pyFor = line.match(/^for\s+(\w+)\s+in\s+range\((\d+)(?:\s*,\s*(\d+))?\)\s*:$/);
      if (pyFor) {
        const varName = pyFor[1];
        const start = pyFor[3] ? Number(pyFor[2]) : 0;
        const end = pyFor[3] ? Number(pyFor[3]) : Number(pyFor[2]);
        const bodyLines: string[] = [];
        while (i < lines.length && (/^\s+/.test(lines[i]) || lines[i].trim() === '')) {
          if (lines[i].trim()) bodyLines.push(lines[i].trim());
          i++;
        }
        for (let val = start; val < Math.min(end, start + 50); val++) {
          env[varName] = val;
          for (const bLine of bodyLines) {
            const printArg = extractPrintArg(bLine);
            if (printArg !== null) {
              const args = splitTopLevelArgs(printArg).map((a) => evaluateExpression(a, env));
              const outStr = args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
              stdout.push(outStr);
              steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv(), outputAdded: outStr });
            } else {
              const bComp = bLine.match(/^(\$?\w+)\s*(\+=|-=|\*=)\s*(.+?);?$/);
              if (bComp) {
                const name = bComp[1].replace(/^\$/, '');
                const cVal = Number(env[name] ?? 0);
                const rVal = Number(evaluateExpression(bComp[3], env));
                env[name] = bComp[2] === '+=' ? cVal + rVal : bComp[2] === '-=' ? cVal - rVal : cVal * rVal;
                steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv() });
              } else {
                const assign = bLine.match(/^(?:let\s+|const\s+|var\s+|mut\s+)?(\w+)\s*=\s*(.+?);?$/);
                if (assign) {
                  env[assign[1]] = evaluateExpression(assign[2], env);
                  steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv() });
                }
              }
            }
          }
        }
        continue;
      }

      // C/JS/Go style loop: for (let i = 0; i < 5; i++) or for i := 0; i < 5; i++
      const cFor = line.match(
        /^for\s*\(?\s*(?:let|var|int)?\s*(\w+)\s*:?=\s*(\d+)\s*;\s*\w+\s*(<|<=)\s*(\d+)\s*;\s*\w+\+\+\s*\)?\s*\{?$/
      );
      if (cFor) {
        const [, varName, startStr, op, endStr] = cFor;
        const start = Number(startStr);
        const end = op === '<=' ? Number(endStr) + 1 : Number(endStr);
        const bodyLines: string[] = [];
        while (i < lines.length && lines[i].trim() !== '}') {
          if (lines[i].trim()) bodyLines.push(lines[i].trim());
          i++;
        }
        if (i < lines.length && lines[i].trim() === '}') i++;
        for (let val = start; val < Math.min(end, start + 50); val++) {
          env[varName] = val;
          for (const bLine of bodyLines) {
            const printArg = extractPrintArg(bLine);
            if (printArg !== null) {
              const args = splitTopLevelArgs(printArg).map((a) => evaluateExpression(a, env));
              const outStr = args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
              stdout.push(outStr);
              steps.push({ line: lineNum, statement: bLine, variables: snapshotEnv(), outputAdded: outStr });
            }
          }
        }
        continue;
      }

      // Print statements across Python, JS, Go, Rust, C/C++, Java, PHP, Ruby
      const printArg = extractPrintArg(line);
      if (printArg !== null) {
        const args = splitTopLevelArgs(printArg);
        let outStr = '';
        if (
          args.length > 1 &&
          typeof args[0] === 'string' &&
          (args[0].includes('{}') || /%[sdf]/.test(args[0]))
        ) {
          let fmt = String(evaluateExpression(args[0], env));
          for (let aIdx = 1; aIdx < args.length; aIdx++) {
            const val = String(evaluateExpression(args[aIdx], env));
            fmt = fmt.replace(/(\{\}|%[sdf])/, val);
          }
          outStr = fmt.replace(/\\n/g, '');
        } else {
          const evaluated = args.map((a) => evaluateExpression(a, env));
          outStr = evaluated.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
        }
        stdout.push(outStr);
        steps.push({ line: lineNum, statement: line, variables: snapshotEnv(), outputAdded: outStr });
        continue;
      }

      // Variable assignments: let/const/var/int/string/mut/$x/Go :=
      const assign = line.match(
        /^(?:let\s+(?:mut\s+)?|const\s+|var\s+|int\s+|double\s+|float\s+|String\s+|string\s+|auto\s+)?(\$?\w+)\s*(?::\s*[\w<>[\]]+\s*)?(?::=|=)\s*(.+?);?$/
      );
      if (assign) {
        const [, varName, expr] = assign;
        const cleanName = varName.replace(/^\$/, '');
        env[cleanName] = evaluateExpression(expr, env);
        steps.push({ line: lineNum, statement: line, variables: snapshotEnv() });
        continue;
      }

      // If statement single-line condition evaluation
      const ifMatch = line.match(/^if\s*\(?(.+?)\)?\s*[:{]$/);
      if (ifMatch) {
        const condResult = Boolean(evaluateExpression(ifMatch[1], env));
        steps.push({
          line: lineNum,
          statement: `if (${ifMatch[1]}) -> ${condResult}`,
          variables: snapshotEnv(),
        });
        if (!condResult) {
          while (
            i < lines.length &&
            lines[i].trim() !== '}' &&
            !lines[i].trim().startsWith('else') &&
            /^\s+/.test(lines[i])
          ) {
            i++;
          }
          if (i < lines.length && lines[i].trim() === '}') i++;
        }
        continue;
      }
    }
  } catch (err) {
    stderr.push(err instanceof Error ? err.message : 'Runtime execution error');
  }

  return {
    success: stderr.length === 0,
    stdout,
    stderr,
    durationMs: Number((performance.now() - t0).toFixed(2)),
    steps,
  };
}

export function verifyClassroomChallenge(
  code: string,
  languageId: string,
  runnerMode: 'web' | 'sql' | 'script'
): { passed: boolean; message: string } {
  const trimmed = code.trim();
  if (trimmed.length < 6) {
    return { passed: false, message: 'Code snippet is too short; write at least one complete statement.' };
  }
  if (runnerMode === 'web') {
    const hasMarkupOrStyle = /<[^>]+>|color\s*:|display\s*:|class=/i.test(trimmed);
    return hasMarkupOrStyle
      ? { passed: true, message: 'Verification passed: valid web structure ready for preview.' }
      : { passed: false, message: 'Add at least one semantic HTML element or CSS rule.' };
  }
  const res = runMultiLanguageScript(trimmed, languageId);
  if (!res.success || res.stderr.length > 0) {
    return { passed: false, message: res.stderr[0] ?? 'Execution error detected.' };
  }
  if (res.sqlTable) {
    return res.sqlTable.rows.length > 0
      ? {
          passed: true,
          message: `Passed: SQL query returned ${res.sqlTable.rows.length} valid row(s).`,
        }
      : { passed: false, message: 'SQL query returned 0 rows. Adjust your WHERE predicate.' };
  }
  if (res.stdout.length === 0 && res.steps.length === 0) {
    return { passed: false, message: 'No stdout emitted; invoke print / console.log or declare a variable.' };
  }
  return {
    passed: true,
    message: `Exercise verified (${res.stdout.length || res.steps.length} execution trace steps).`,
  };
}

export function buildWebPreviewDocument(html: string, css: string, js: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; margin: 16px; color: #0f172a; }
      ${css}
    </style>
  </head>
  <body>
    ${html}
    <script>
      (function () {
        const send = (level, args) => {
          try {
            window.parent.postMessage({
              source: 'proschool-sandbox',
              level,
              text: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
            }, '*');
          } catch {}
        };
        const origLog = console.log;
        const origErr = console.error;
        const origWarn = console.warn;
        console.log = (...args) => { send('log', args); origLog.apply(console, args); };
        console.error = (...args) => { send('error', args); origErr.apply(console, args); };
        console.warn = (...args) => { send('warn', args); origWarn.apply(console, args); };
        window.addEventListener('error', (e) => send('error', [e.message]));
        try {
          ${js}
        } catch (err) {
          send('error', [err && err.message ? err.message : String(err)]);
        }
      })();
    </script>
  </body>
</html>`;
}
