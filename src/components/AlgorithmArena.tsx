import {
  CheckCircle2,
  Code2,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PlatformLocale } from '../types/proschool';
import {
  ARENA_PROBLEMS,
  judgeAlgorithmSolution,
  type ArenaJudgeResult,
  type ProblemDifficulty,
} from '../utils/arenaEngine';

interface AlgorithmArenaProps {
  selectedProblemId?: string | null;
  onOpenInPlayground: (code: string, langId: string) => void;
  locale?: PlatformLocale;
}

const SOLVED_STORAGE_KEY = 'proschool_arena_solved';

export function AlgorithmArena({
  selectedProblemId,
  onOpenInPlayground,
  locale = 'en',
}: AlgorithmArenaProps) {
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | ProblemDifficulty>('All');
  const [selectedId, setSelectedId] = useState<string>(
    selectedProblemId ?? ARENA_PROBLEMS[0].id
  );
  const [code, setCode] = useState<string>(ARENA_PROBLEMS[0].starterCode);
  const [judgeResult, setJudgeResult] = useState<ArenaJudgeResult | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (selectedProblemId) {
      setSelectedId(selectedProblemId);
    }
  }, [selectedProblemId]);

  const [solvedMap, setSolvedMap] = useState<Record<string, { durationMs: number; solvedAt: number }>>(
    () => {
      try {
        const raw = localStorage.getItem(SOLVED_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }
  );

  const filteredProblems = useMemo(() => {
    if (difficultyFilter === 'All') return ARENA_PROBLEMS;
    return ARENA_PROBLEMS.filter((p) => p.difficulty === difficultyFilter);
  }, [difficultyFilter]);

  const activeProblem = useMemo(
    () => ARENA_PROBLEMS.find((p) => p.id === selectedId) ?? ARENA_PROBLEMS[0],
    [selectedId]
  );

  useEffect(() => {
    setCode(activeProblem.starterCode);
    setJudgeResult(null);
    setShowHint(false);
  }, [activeProblem.id]);

  const totalPoints = useMemo(
    () =>
      ARENA_PROBLEMS.reduce((sum, p) => (solvedMap[p.id] ? sum + p.points : sum), 0),
    [solvedMap]
  );

  const solvedCount = useMemo(
    () => ARENA_PROBLEMS.filter((p) => Boolean(solvedMap[p.id])).length,
    [solvedMap]
  );

  const handleRunJudge = () => {
    const result = judgeAlgorithmSolution(activeProblem, code);
    setJudgeResult(result);
    if (result.accepted) {
      setSolvedMap((prev) => {
        const next = {
          ...prev,
          [activeProblem.id]: {
            durationMs: result.durationMs,
            solvedAt: Date.now(),
          },
        };
        try {
          localStorage.setItem(SOLVED_STORAGE_KEY, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('proschool-storage-update'));
        } catch {
          // ignore storage quota
        }
        return next;
      });
    }
  };

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Arena Header & Telemetry */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {locale === 'hy' ? 'Ալգորիթմների Արենա և Թեստավորում' : 'Algorithm Arena & Live Multi-Case Judge'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {locale === 'hy'
              ? 'Լուծեք կառուցվածքային ալգորիթմական խնդիրներ՝ բազմակի թեստային քեյսերի ակնթարթային ստուգումով և բարդության վերլուծությամբ։'
              : 'Solve engineering coding problems in a live JavaScript sandbox with strict multi-case input/output assertions and runtime latency checks.'}
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-emerald-600" />
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Solved</div>
              <div className="font-display text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {solvedCount} / {ARENA_PROBLEMS.length}
              </div>
            </div>
          </div>
          <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Arena Score</div>
            <div className="font-display text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {totalPoints} pts
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Arena Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Problem Directory & Prompt */}
        <div className="space-y-5 lg:col-span-5">
          {/* Difficulty Filter */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
            {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => setDifficultyFilter(diff)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  difficultyFilter === diff
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {diff}
              </button>
            ))}
          </div>

          {/* Problem Index List */}
          <div className="max-h-[260px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {filteredProblems.map((prob) => {
              const isSolved = Boolean(solvedMap[prob.id]);
              const isSelected = prob.id === activeProblem.id;
              return (
                <button
                  key={prob.id}
                  type="button"
                  onClick={() => setSelectedId(prob.id)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {prob.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {prob.category} · {prob.points} pts
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-semibold ${
                        prob.difficulty === 'Easy'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : prob.difficulty === 'Medium'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {prob.difficulty}
                    </span>
                    {isSolved && <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Solved" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Problem Specification Card */}
          <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeProblem.title}
              </h2>
              <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {activeProblem.targetComplexity}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {activeProblem.prompt}
            </p>

            <div className="space-y-2">
              {activeProblem.examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white">Input:</strong> {ex.input}
                  </div>
                  <div className="mt-1 text-emerald-700 dark:text-emerald-400">
                    <strong>Output:</strong> {ex.output}
                  </div>
                  {ex.explanation && (
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {ex.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{showHint ? 'Hide Algorithmic Hint' : 'Reveal Algorithmic Hint'}</span>
              </button>
              {showHint && (
                <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {activeProblem.hints[0]}
                </p>
              )}
            </div>
          </article>
        </div>

        {/* Right Column: Code Editor + Multi-Case Judge Verdicts */}
        <div className="space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                function {activeProblem.functionName}(...) · JavaScript ES2025
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCode(activeProblem.starterCode);
                    setJudgeResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCode(activeProblem.optimalSolution);
                    setJudgeResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-300"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Optimal Solution</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInPlayground(code, 'javascript')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Code Studio</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunJudge}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Run &amp; Judge Suite</span>
                </button>
              </div>
            </div>

            <textarea
              aria-label="Algorithm Arena code editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const nextVal = `${code.slice(0, start)}  ${code.slice(end)}`;
                  setCode(nextVal);
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = start + 2;
                  });
                }
              }}
              rows={13}
              spellCheck={false}
              className="w-full bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200 focus:outline-none"
            />
          </div>

          {/* Judge Verdict Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {!judgeResult ? (
              <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                Click &ldquo;Run &amp; Judge Suite&rdquo; to verify all {activeProblem.testCases.length} test cases and measure runtime execution.
              </div>
            ) : judgeResult.compileError ? (
              <div className="rounded-lg border border-rose-300 bg-rose-50 p-3.5 dark:border-rose-900 dark:bg-rose-950/40">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-300">
                  <XCircle className="h-4 w-4" />
                  <span>COMPILE / DEFINITION ERROR</span>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-rose-700 dark:text-rose-300">
                  {judgeResult.compileError}
                </pre>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 ${
                    judgeResult.accepted
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {judgeResult.accepted ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600" />
                    )}
                    <span>
                      {judgeResult.accepted
                        ? `ACCEPTED (${judgeResult.passedCount}/${judgeResult.totalCount} cases passed)`
                        : `WRONG ANSWER (${judgeResult.passedCount}/${judgeResult.totalCount} cases passed)`}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    Runtime: {judgeResult.durationMs} ms
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {judgeResult.outcomes.map((o, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 font-mono text-xs ${
                        o.passed
                          ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                          : 'border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30'
                      }`}
                    >
                      <div className="flex items-center justify-between font-sans font-semibold">
                        <span className="text-slate-900 dark:text-white">{o.label}</span>
                        <span
                          className={
                            o.passed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {o.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                        Expected: <span className="text-slate-900 dark:text-slate-200">{o.expectedStr}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                        Actual:{' '}
                        <span
                          className={
                            o.passed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'font-semibold text-rose-700 dark:text-rose-300'
                          }
                        >
                          {o.actualStr}
                        </span>
                      </div>
                      {o.error && (
                        <div className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {o.error}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
