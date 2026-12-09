import { Check, Copy, Play, RotateCcw, Search, Sparkles, Wrench } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { TOOL_CATEGORIES } from '../data/toolsCatalog';
import { PluginMarketplace } from './PluginMarketplace';
import { TranslatorStudio } from './TranslatorStudio';
import type { ToolCategoryId, ToolItem } from '../types/proschool';
import { runMultiLanguageScript } from '../utils/codeRunner';
import { synthesizeParametricToolCode, TOTAL_COMBINATORIAL_TOOLS } from '../utils/combinatorialEngine';
import {
  analyzeCodeComplexity,
  analyzeShannonEntropy,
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
  decodeJwtToken,
  explainCronExpression,
  fnv1a64Hex,
  formatJsonToTypeScript,
  formatSqlQuery,
  formatXmlDocument,
  generateDeterministicQrMatrix,
  generateFlexGridCss,
  jsonToCsv,
  jsonToYaml,
  parseChmodOctal,
  runTextTransform,
  scanCodeSecurity,
  shaHex,
  simulateBTreeAndQueryPlan,
  textToMorse,
  vigenereCipher,
  xorCipherHex,
  yamlToJson,
} from '../utils/toolEngine';

interface ToolsHubProps {
  tools: ToolItem[];
  selectedToolId: string | null;
  onSelectTool: (id: string) => void;
}

const PAGE_SIZE = 30;

export function ToolsHub({ tools, selectedToolId, onSelectTool }: ToolsHubProps) {
  const [category, setCategory] = useState<ToolCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const activeTool = useMemo(
    () => tools.find((t) => t.id === selectedToolId) ?? tools[0],
    [tools, selectedToolId]
  );

  // Workbench state
  const [inputA, setInputA] = useState(activeTool.sampleInput);
  const [inputB, setInputB] = useState(activeTool.secondarySample ?? '');
  const [subOp, setSubOp] = useState(activeTool.operation);
  const [asyncHash, setAsyncHash] = useState('');
  const [copiedOut, setCopiedOut] = useState(false);

  // CSS generator controls
  const [cssAngle, setCssAngle] = useState(135);
  const [cssRadius, setCssRadius] = useState(14);
  const [cssShadowBlur, setCssShadowBlur] = useState(24);

  // Base converter controls
  const [fromBase, setFromBase] = useState(10);
  const [toBase, setToBase] = useState(16);

  // UUID list state
  // UUID list state + Parametric Tool Synthesizer state
  const [paramDomain, setParamDomain] = useState<'crypto' | 'parser' | 'network' | 'validator' | 'ai-math' | 'css-layout'>('crypto');
  const [paramInFmt, setParamInFmt] = useState<'json' | 'csv' | 'hex' | 'utf8' | 'sql'>('json');
  const [paramOutFmt, setParamOutFmt] = useState<'json' | 'ts-type' | 'base64' | 'sha256' | 'min-css'>('sha256');
  const [paramStrict, setParamStrict] = useState<'strict' | 'permissive'>('strict');
  const [paramKernelOutput, setParamKernelOutput] = useState<string[]>([]);
  const synthesizedKernelCode = useMemo(
    () =>
      synthesizeParametricToolCode({
        domain: paramDomain,
        inputFormat: paramInFmt,
        outputFormat: paramOutFmt,
        strictness: paramStrict,
      }),
    [paramDomain, paramInFmt, paramOutFmt, paramStrict]
  );

  const [generatedUuid, setGeneratedUuid] = useState<string>(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : '550e8400-e29b-41d4-a716-446655440000'
  );

  useEffect(() => {
    setInputA(activeTool.sampleInput);
    setInputB(activeTool.secondarySample ?? '');
    setSubOp(activeTool.operation);
  }, [activeTool.id]);

  // Compute async SHA hashes when in hash-digest engine
  useEffect(() => {
    if (activeTool.engineId !== 'hash-digest') return;
    let cancelled = false;
    const algo =
      subOp === 'SHA-1' || subOp === 'SHA-384' || subOp === 'SHA-512' ? subOp : 'SHA-256';
    shaHex(inputA, algo)
      .then((res) => {
        if (!cancelled) setAsyncHash(res);
      })
      .catch(() => {
        if (!cancelled) setAsyncHash('Hash calculation error');
      });
    return () => {
      cancelled = true;
    };
  }, [activeTool.engineId, inputA, subOp]);

  const deferredQuery = useDeferredValue(query);

  const filteredTools = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return tools.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [tools, category, deferredQuery]);

  const visibleTools = filteredTools.slice(0, visibleLimit);

  const renderWorkbenchOutput = () => {
    switch (activeTool.engineId) {
      case 'text-transform': {
        const res = runTextTransform(subOp, inputA);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                ['base64-encode', 'Base64 Encode'],
                ['base64-decode', 'Base64 Decode'],
                ['hex-encode', 'Hex Encode'],
                ['binary-encode', 'Binary'],
                ['url-encode', 'URL Encode'],
                ['html-encode', 'HTML Escape'],
                ['slugify', 'Slugify'],
                ['word-stats', 'Word Stats'],
                ['minify-css', 'Minify CSS'],
              ].map(([op, lbl]) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setSubOp(op)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    subOp === op
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {res.error ? (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {res.error}
              </div>
            ) : (
              <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs whitespace-pre-wrap text-emerald-300">
                {res.output}
              </pre>
            )}
          </div>
        );
      }

      case 'hash-digest': {
        const crc = crc32Hash(inputA);
        const fnv = fnv1a64Hex(inputA);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(['SHA-256', 'SHA-512', 'SHA-384', 'SHA-1'] as const).map((alg) => (
                <button
                  key={alg}
                  type="button"
                  onClick={() => setSubOp(alg)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    subOp === alg
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {alg}
                </button>
              ))}
            </div>
            <div className="space-y-2 rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              <div>
                <span className="text-slate-400">{subOp}: </span>
                <span className="break-all">{asyncHash || 'Computing...'}</span>
              </div>
              <div>
                <span className="text-slate-400">CRC32: </span>
                <span>{crc}</span>
              </div>
              <div>
                <span className="text-slate-400">FNV-1a 64-bit: </span>
                <span>{fnv}</span>
              </div>
            </div>
          </div>
        );
      }

      case 'cipher-studio': {
        const keyVal = inputB || 'KEY';
        const caesar3 = caesarCipher(inputA, 3);
        const rot13 = caesarCipher(inputA, 13);
        const vig = vigenereCipher(inputA, keyVal, false);
        const xorHex = xorCipherHex(inputA, keyVal);
        const morse = textToMorse(inputA);
        return (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Password / Key (Vigenère &amp; XOR)
              <input
                type="text"
                value={inputB}
                onChange={(e) => setInputB(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <div className="space-y-2 rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              <div><span className="text-slate-400">Caesar (+3): </span>{caesar3}</div>
              <div><span className="text-slate-400">ROT13: </span>{rot13}</div>
              <div><span className="text-slate-400">Vigenère: </span>{vig}</div>
              <div><span className="text-slate-400">XOR Hex: </span>{xorHex}</div>
              <div><span className="text-slate-400">Morse: </span>{morse}</div>
            </div>
          </div>
        );
      }

      case 'subnet-calc': {
        try {
          const info = calculateSubnet(inputA);
          return (
            <div className="grid gap-2 sm:grid-cols-2 font-mono text-xs">
              {[
                ['Network Address', info.networkAddress],
                ['Broadcast Address', info.broadcastAddress],
                ['Subnet Mask', info.subnetMask],
                ['First / Last Host', `${info.firstHost} – ${info.lastHost}`],
                ['Usable Hosts', String(info.usableHosts)],
                ['IP Class', info.ipClass],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-slate-950 p-2.5 text-emerald-300">
                  <div className="text-[10px] text-slate-400">{k}</div>
                  <div className="font-semibold tabular-nums">{v}</div>
                </div>
              ))}
              <div className="sm:col-span-2 rounded-lg bg-slate-950 p-2.5 text-sky-300">
                <div className="text-[10px] text-slate-400">Binary Subnet Mask</div>
                <div>{info.binaryMask}</div>
              </div>
            </div>
          );
        } catch (err) {
          return (
            <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {err instanceof Error ? err.message : 'Invalid CIDR notation'}
            </div>
          );
        }
      }

      case 'json-workbench': {
        let output = '';
        let error = '';
        try {
          if (subOp === 'minify') output = JSON.stringify(JSON.parse(inputA));
          else if (subOp === 'ts') output = formatJsonToTypeScript(inputA, 'ProSchoolData');
          else if (subOp === 'csv') output = jsonToCsv(inputA);
          else if (subOp === 'from-csv') output = csvToJson(inputA);
          else output = JSON.stringify(JSON.parse(inputA), null, 2);
        } catch (err) {
          error = err instanceof Error ? err.message : 'JSON parse error';
        }
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                ['pretty', 'Format JSON'],
                ['minify', 'Minify JSON'],
                ['ts', 'JSON -> TypeScript'],
                ['csv', 'JSON -> CSV'],
                ['from-csv', 'CSV -> JSON'],
              ].map(([op, lbl]) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setSubOp(op)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    subOp === op
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {error ? (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            ) : (
              <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                {output}
              </pre>
            )}
          </div>
        );
      }

      case 'regex-tester': {
        let matches: string[] = [];
        let err = '';
        try {
          const re = new RegExp(inputA, 'g');
          matches = Array.from((inputB || '').matchAll(re), (m) => m[0]);
        } catch (e) {
          err = e instanceof Error ? e.message : 'Invalid Regex';
        }
        return (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Test String
              <textarea
                rows={3}
                value={inputB}
                onChange={(e) => setInputB(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            {err ? (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {err}
              </div>
            ) : (
              <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                <div className="mb-1.5 text-slate-400">
                  Matches found: <span className="tabular-nums text-white">{matches.length}</span>
                </div>
                <div>{matches.length ? matches.join('  |  ') : 'No matches'}</div>
              </div>
            )}
          </div>
        );
      }

      case 'css-generator': {
        const c1 = inputA.startsWith('#') ? inputA : '#059669';
        const c2 = inputB.startsWith('#') ? inputB : '#0284c7';
        const cssSnippet = `background: linear-gradient(${cssAngle}deg, ${c1}, ${c2});\nborder-radius: ${cssRadius}px;\nbox-shadow: 0 10px ${cssShadowBlur}px -4px rgba(15, 23, 42, 0.25);`;
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Color 1
                <input
                  type="color"
                  value={c1}
                  onChange={(e) => setInputA(e.target.value)}
                  className="mt-1 block h-8 w-full cursor-pointer rounded"
                />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Color 2
                <input
                  type="color"
                  value={c2}
                  onChange={(e) => setInputB(e.target.value)}
                  className="mt-1 block h-8 w-full cursor-pointer rounded"
                />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Angle ({cssAngle}deg)
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={cssAngle}
                  onChange={(e) => setCssAngle(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-600"
                />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Radius ({cssRadius}px)
                <input
                  type="range"
                  min={0}
                  max={36}
                  value={cssRadius}
                  onChange={(e) => setCssRadius(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-600"
                />
              </label>
            </div>
            <div
              className="flex h-24 items-center justify-center font-display text-sm font-semibold text-white"
              style={{
                background: `linear-gradient(${cssAngle}deg, ${c1}, ${c2})`,
                borderRadius: `${cssRadius}px`,
                boxShadow: `0 10px ${cssShadowBlur}px -4px rgba(15, 23, 42, 0.25)`,
              }}
            >
              Live CSS Preview
            </div>
            <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              {cssSnippet}
            </pre>
          </div>
        );
      }

      case 'color-contrast': {
        try {
          const res = contrastRatio(inputA || '#0f172a', inputB || '#f8fafc');
          return (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  Background
                  <input
                    type="text"
                    value={inputB}
                    onChange={(e) => setInputB(e.target.value)}
                    className="mt-1 block w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {res.ratio}:1
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  WCAG AA: {res.aaNormal ? 'Pass' : 'Fail'} · AAA:{' '}
                  {res.aaaNormal ? 'Pass' : 'Fail'}
                </div>
              </div>
              <div
                className="rounded-lg border border-slate-200 p-4 text-sm font-semibold"
                style={{ color: inputA, backgroundColor: inputB || '#f8fafc' }}
              >
                Sample contrast &amp; readability check in PROSCHOOL
              </div>
            </div>
          );
        } catch (err) {
          return (
            <div className="text-xs text-rose-600">
              {err instanceof Error ? err.message : 'Invalid color'}
            </div>
          );
        }
      }

      case 'jwt-inspector': {
        try {
          const decoded = decodeJwtToken(inputA);
          return (
            <div className="space-y-2 rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              <div className="text-amber-300">Status: {decoded.expiredStatus}</div>
              <div>Header: {JSON.stringify(decoded.header, null, 2)}</div>
              <div>Payload: {JSON.stringify(decoded.payload, null, 2)}</div>
            </div>
          );
        } catch (err) {
          return (
            <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {err instanceof Error ? err.message : 'Invalid JWT'}
            </div>
          );
        }
      }

      case 'chmod-calc': {
        try {
          const info = parseChmodOctal(inputA);
          return (
            <div className="space-y-2 rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              <div>Symbolic: {info.symbolic}</div>
              <div>Command: {info.command}</div>
              {info.breakdown.map((b) => (
                <div key={b.role} className="text-slate-300">
                  {b.role}: Read={b.read ? '✓' : '×'} · Write={b.write ? '✓' : '×'} · Exec=
                  {b.exec ? '✓' : '×'}
                </div>
              ))}
            </div>
          );
        } catch (err) {
          return (
            <div className="text-xs text-rose-600">
              {err instanceof Error ? err.message : 'Enter 3 octal digits (e.g., 755)'}
            </div>
          );
        }
      }

      case 'cron-parser': {
        const exp = explainCronExpression(inputA);
        return (
          <div className="space-y-2 rounded-lg bg-slate-950 p-3.5 text-xs text-emerald-300">
            <div className="font-semibold">{exp.summary}</div>
            {exp.fields.map((f) => (
              <div key={f.name} className="font-mono text-slate-300">
                {f.name} [{f.value}] → {f.meaning}
              </div>
            ))}
          </div>
        );
      }

      case 'uuid-keygen': {
        const ent = calculatePasswordEntropy(inputA);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              <span>UUID v4: {generatedUuid}</span>
              <button
                type="button"
                onClick={() =>
                  setGeneratedUuid(
                    typeof crypto !== 'undefined' && 'randomUUID' in crypto
                      ? crypto.randomUUID()
                      : `${Date.now().toString(16)}-4000-8000-${Math.random().toString(16).slice(2, 14)}`
                  )
                }
                className="rounded bg-emerald-600 px-2.5 py-1 text-white hover:bg-emerald-500"
              >
                New UUID
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div>
                Password Entropy: <strong className="tabular-nums">{ent.bits} bits</strong> ·{' '}
                {ent.strengthLabel}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Estimated crack time: {ent.crackTimeEstimate}
              </div>
            </div>
          </div>
        );
      }

      case 'qr-matrix': {
        const grid = generateDeterministicQrMatrix(inputA || 'PROSCHOOL');
        return (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <svg
              width={148}
              height={148}
              viewBox="0 0 21 21"
              className="rounded-lg border border-slate-200 bg-white p-2"
              aria-label="Generated QR matrix"
            >
              {grid.map((row, r) =>
                row.map((cell, c) =>
                  cell ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
                )
              )}
            </svg>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Deterministic 21x21 vector matrix for &ldquo;{inputA}&rdquo;.
            </div>
          </div>
        );
      }

      case 'diff-checker': {
        const diff = computeLineDiff(inputA, inputB);
        return (
          <div className="space-y-3">
            <textarea
              rows={3}
              aria-label="Comparison target text"
              value={inputB}
              onChange={(e) => setInputB(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="rounded-lg bg-slate-950 p-3 font-mono text-xs">
              {diff.map((d, i) => (
                <div
                  key={i}
                  className={
                    d.type === 'added'
                      ? 'text-emerald-400'
                      : d.type === 'removed'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }
                >
                  {d.type === 'added' ? '+ ' : d.type === 'removed' ? '- ' : '  '}
                  {d.line}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'base-converter': {
        try {
          const out = convertNumberBase(inputA, fromBase, toBase);
          return (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label>
                  Source Base:
                  <select
                    value={fromBase}
                    onChange={(e) => setFromBase(Number(e.target.value))}
                    className="ml-2 rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                  >
                    {[2, 8, 10, 16, 36].map((b) => (
                      <option key={b} value={b}>Base {b}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Target Base:
                  <select
                    value={toBase}
                    onChange={(e) => setToBase(Number(e.target.value))}
                    className="ml-2 rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                  >
                    {[2, 8, 10, 16, 36].map((b) => (
                      <option key={b} value={b}>Base {b}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-sm font-bold text-emerald-300">
                Result: {out}
              </div>
            </div>
          );
        } catch (err) {
          return (
            <div className="text-xs text-rose-600">
              {err instanceof Error ? err.message : 'Invalid number'}
            </div>
          );
        }
      }

      case 'timestamp-conv': {
        const num = Number(inputA.trim());
        const d = !Number.isNaN(num) && inputA.trim() !== ''
          ? new Date(num > 1e12 ? num : num * 1000)
          : new Date(inputA);
        return (
          <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            {Number.isNaN(d.getTime()) ? (
              'Invalid timestamp'
            ) : (
              <>
                <div>ISO-8601 UTC: {d.toISOString()}</div>
                <div>Unix Seconds: {Math.floor(d.getTime() / 1000)}</div>
                <div>Local Time: {d.toLocaleString('en-US')}</div>
              </>
            )}
          </div>
        );
      }

      case 'unit-converter': {
        const px = Number(inputA) || 16;
        return (
          <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
            {[
              ['PX', `${px}px`],
              ['REM (16px root)', `${(px / 16).toFixed(4)}rem`],
              ['PT', `${(px * 0.75).toFixed(2)}pt`],
              ['Bytes -> KiB', `${(px / 1024).toFixed(4)} KiB`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-950 p-2.5 text-emerald-300">
                <div className="text-[10px] text-slate-400">{k}</div>
                <div className="tabular-nums">{v}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'markdown-html': {
        const html = inputA
          .replace(/^### (.+)$/gm, '<h3>$1</h3>')
          .replace(/^## (.+)$/gm, '<h2>$1</h2>')
          .replace(/^# (.+)$/gm, '<h1>$1</h1>')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/^- (.+)$/gm, '<li>$1</li>');
        return (
          <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            {html}
          </pre>
        );
      }

      case 'meta-builder': {
        const title = inputA || 'PROSCHOOL';
        const url = inputB || 'https://proschool.dev/';
        const metaCode = `<title>${title}</title>\n<meta property="og:title" content="${title}" />\n<meta property="og:url" content="${url}" />\n<meta name="twitter:card" content="summary_large_image" />`;
        return (
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            {metaCode}
          </pre>
        );
      }

      case 'devops-template': {
        const tpl = inputA.toLowerCase().includes('nginx')
          ? `server {\n  listen 80;\n  server_name proschool.dev;\n  location / {\n    proxy_pass http://127.0.0.1:3000;\n  }\n}`
          : `FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nEXPOSE 3000\nCMD ["npm", "start"]`;
        return (
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            {tpl}
          </pre>
        );
      }

      case 'sql-formatter': {
        const sqlRes = formatSqlQuery(inputA);
        return (
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Statements: {sqlRes.statementCount} · Syntax:{' '}
              <span className={sqlRes.valid ? 'text-emerald-600' : 'text-amber-600'}>
                {sqlRes.valid ? 'Valid SQL' : sqlRes.warning}
              </span>
            </div>
            <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              {sqlRes.formatted || 'Enter a SQL query'}
            </pre>
          </div>
        );
      }

      case 'code-converter': {
        let out = '';
        let err = '';
        try {
          if (subOp === 'css-to-scss') out = convertCssToScssVars(inputA);
          else if (subOp === 'json-to-yaml') out = jsonToYaml(inputA);
          else if (subOp === 'yaml-to-json') out = yamlToJson(inputA);
          else if (subOp === 'xml-format') {
            const x = formatXmlDocument(inputA);
            out = x.formatted;
            if (!x.valid && x.error) err = x.error;
          } else out = convertHtmlToJsx(inputA);
        } catch (e) {
          err = e instanceof Error ? e.message : 'Conversion error';
        }
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                ['html-to-jsx', 'HTML -> JSX'],
                ['css-to-scss', 'CSS -> SCSS'],
                ['json-to-yaml', 'JSON -> YAML'],
                ['yaml-to-json', 'YAML -> JSON'],
                ['xml-format', 'XML Format & Validate'],
              ].map(([op, lbl]) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setSubOp(op)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    subOp === op
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {err && (
              <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {err}
              </div>
            )}
            <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
              {out}
            </pre>
          </div>
        );
      }

      case 'security-scanner': {
        const findings = scanCodeSecurity(inputA);
        return (
          <div className="space-y-2">
            {findings.length === 0 ? (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                No obvious vulnerabilities detected (XSS, eval, SQLi, or exposed secrets).
              </div>
            ) : (
              findings.map((f, idx) => (
                <div
                  key={`${f.rule}-${idx}`}
                  className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/50"
                >
                  <div className="font-semibold text-rose-800 dark:text-rose-300">
                    [{f.severity}] {f.rule}
                  </div>
                  <div className="mt-0.5 text-rose-700 dark:text-rose-200">{f.message}</div>
                </div>
              ))
            )}
          </div>
        );
      }

      case 'complexity-analyzer': {
        const m = analyzeCodeComplexity(inputA);
        return (
          <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-3">
            {[
              ['Total Lines', String(m.totalLines)],
              ['Source Lines (SLOC)', String(m.codeLines)],
              ['Functions', String(m.functionsCount)],
              ['Branches', String(m.branchesCount)],
              ['Cyclomatic Complexity', String(m.cyclomaticComplexity)],
              ['Rating', m.rating],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-950 p-2.5 text-emerald-300">
                <div className="text-[10px] text-slate-400">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'grid-flex-builder': {
        const cols = Math.max(1, Math.min(12, Number(inputA) || 3));
        const gap = Math.max(0, Math.min(64, Number(inputB) || 16));
        const mode = subOp === 'flex' ? 'flex' : 'grid';
        const cssCode = generateFlexGridCss(mode, cols, gap);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['grid', 'flex'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSubOp(m)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    mode === m
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {m === 'grid' ? 'CSS Grid' : 'Flexbox'}
                </button>
              ))}
              <label className="ml-2 text-xs text-slate-600 dark:text-slate-300">
                Gap (px):
                <input
                  type="number"
                  value={gap}
                  onChange={(e) => setInputB(e.target.value)}
                  className="ml-1.5 w-16 rounded border border-slate-300 px-2 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
            </div>
            <div
              className="rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950"
              style={
                mode === 'grid'
                  ? { display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: `${gap}px` }
                  : { display: 'flex', flexWrap: 'wrap', gap: `${gap}px` }
              }
            >
              {Array.from({ length: cols }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded bg-emerald-600/90 px-3 py-2 text-center text-xs font-semibold text-white"
                >
                  Block {idx + 1}
                </div>
              ))}
            </div>
            <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">{cssCode}</pre>
          </div>
        );
      }

      case 'entropy-analyzer': {
        const rep = analyzeShannonEntropy(inputA);
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] text-slate-500">Shannon H(X)</div>
                <div className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {rep.entropyBitsPerByte} / 8.0 bits
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] text-slate-500">Redundancy</div>
                <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {rep.redundancyPercent}%
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] text-slate-500">Unique Bytes</div>
                <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {rep.uniqueBytes} / {rep.byteLength}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] text-slate-500">Signal Profile</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{rep.classification}</div>
              </div>
            </div>
            <div className="space-y-1.5 rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              <div className="text-[11px] text-slate-400">Top Byte Frequencies</div>
              {rep.topBytes.map((b) => (
                <div key={b.label} className="flex items-center justify-between tabular-nums">
                  <span>{b.label}</span>
                  <span>
                    {b.count} hits ({b.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'btree-planner': {
        const lookup = Number.parseInt(inputB, 10);
        const plan = simulateBTreeAndQueryPlan(inputA, Number.isNaN(lookup) ? 42 : lookup, 250000);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Lookup Key:
                <input
                  type="number"
                  value={inputB}
                  onChange={(e) => setInputB(e.target.value)}
                  className="ml-2 w-24 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <span className="font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                Speedup: {plan.speedupFactor}x over SeqScan
              </span>
            </div>
            <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
              <div>Plan: {plan.recommendedPlan}</div>
              <div>
                Lookup Key {Number.isNaN(lookup) ? 42 : lookup}:{' '}
                <strong>{plan.lookupFound ? 'FOUND' : 'NOT PRESENT'}</strong> · Path:{' '}
                {plan.lookupPath.join(' -> ')}
              </div>
              <div className="mt-1.5 text-slate-300">
                Root Keys: [{plan.root.keys.join(', ')}] · Child Buckets: {plan.root.children.length}
              </div>
              {plan.root.children.length > 0 && (
                <div className="mt-1 text-[11px] text-sky-300">
                  Subtrees: {plan.root.children.map((c) => `${c.id}[${c.keys.join(',')}]`).join(' | ')}
                </div>
              )}
            </div>
          </div>
        );
      }

      default: {
        return (
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            {`200 OK · Standard HTTP success response\n401 Unauthorized · Authentication credentials required\n403 Forbidden · Insufficient permissions\n404 Not Found · Requested resource not found\n429 Too Many Requests · Rate limit exceeded\n500 Internal Server Error`}
          </pre>
        );
      }
    }
  };

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Developer Tools Studio ({tools.length.toLocaleString('en-US')} Browser Utilities)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Select any engineering tool — encoding, cryptography, subnetting, JSON/CSV, CSS generators, SQL, or DevOps templates. Everything runs locally.
          </p>
        </div>
      </div>

      <PluginMarketplace />
      <TranslatorStudio />

      {/* Active Interactive Tool Workbench */}
      <div className="mb-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs text-emerald-700 dark:text-emerald-400">
              Active Tool · {activeTool.categoryLabel}
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {activeTool.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{activeTool.description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setInputA(activeTool.sampleInput);
                setInputB(activeTool.secondarySample ?? '');
                setSubOp(activeTool.operation);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(inputA);
                setCopiedOut(true);
                setTimeout(() => setCopiedOut(false), 1500);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedOut ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>Copy Input</span>
            </button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <label
              htmlFor="tool-primary-input"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Input Data
            </label>
            <textarea
              id="tool-primary-input"
              rows={6}
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              Tool Output
            </div>
            {renderWorkbenchOutput()}
          </div>
        </div>
      </div>

      {/* Parameterized Tool Kernel Synthesizer */}
      <div className="mb-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Parametric Utility Kernel Synthesizer ({TOTAL_COMBINATORIAL_TOOLS.toLocaleString('en-US')} theoretical combinations)</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Compose custom zero-dependency utility scripts on demand across Domain × Input × Output × Validation strictness.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const res = runMultiLanguageScript(synthesizedKernelCode, 'javascript');
              setParamKernelOutput(res.stderr.length > 0 ? res.stderr : res.stdout);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run Synthesized Kernel</span>
          </button>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Domain</span>
            <select
              value={paramDomain}
              onChange={(e) => setParamDomain(e.target.value as typeof paramDomain)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="crypto">Crypto &amp; Hashing</option>
              <option value="parser">AST / Data Parser</option>
              <option value="network">Network &amp; CIDR</option>
              <option value="validator">Schema Validator</option>
              <option value="ai-math">Tensor / AI Math</option>
              <option value="css-layout">CSS Grid / Tokens</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Input Format</span>
            <select
              value={paramInFmt}
              onChange={(e) => setParamInFmt(e.target.value as typeof paramInFmt)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
              <option value="hex">Hexadecimal</option>
              <option value="utf8">UTF-8 Text</option>
              <option value="sql">SQL</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Output Format</span>
            <select
              value={paramOutFmt}
              onChange={(e) => setParamOutFmt(e.target.value as typeof paramOutFmt)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="sha256">SHA-256 Digest</option>
              <option value="ts-type">TypeScript Interface</option>
              <option value="base64">Base64 URL</option>
              <option value="json">Formatted JSON</option>
              <option value="min-css">Minified CSS</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Validation</span>
            <select
              value={paramStrict}
              onChange={(e) => setParamStrict(e.target.value as typeof paramStrict)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="strict">Strict Zero-Trust</option>
              <option value="permissive">Permissive Coercion</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
            {synthesizedKernelCode}
          </pre>
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
            {paramKernelOutput.length > 0
              ? paramKernelOutput.join('\n')
              : 'Click "Run Synthesized Kernel" to execute generated JavaScript locally.'}
          </pre>
        </div>
      </div>

      {/* Search & Category Filter for available utilities */}
      <div className="mb-5 space-y-3">
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            placeholder={`Search ${tools.length.toLocaleString('en-US')}+ tools (Base64, SQL, SHA, JWT)...`}
            aria-label="Search developer tools catalog"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setVisibleLimit(PAGE_SIZE);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tools Grid */}
      {visibleTools.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No matching tools found.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTools.map((tool) => {
              const isSelected = tool.id === activeTool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    onSelectTool(tool.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{tool.categoryLabel}</span>
                    <Wrench className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {tool.name}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </button>
              );
            })}
          </div>

          {visibleTools.length < filteredTools.length && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                Showing {visibleTools.length.toLocaleString('en-US')} / {filteredTools.length.toLocaleString('en-US')}
              </span>
              <button
                type="button"
                onClick={() => setVisibleLimit((l) => l + PAGE_SIZE)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Load {PAGE_SIZE} more tools
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit((l) => l + 120)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Load +120
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
