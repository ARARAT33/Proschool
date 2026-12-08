import { AlertTriangle, CheckCircle2, Flag, Lock, Shield, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CTF_CHALLENGES, SECURITY_MODULES } from '../data/securityAndEmbeds';
import { calculatePasswordEntropy, encodeHtmlEntities } from '../utils/toolEngine';
import { auditSecurityHeaders, buildDemoJwt } from '../utils/visualizerEngine';

interface CybersecurityLabProps {
  selectedModuleId: string | null;
}

export function CybersecurityLab({ selectedModuleId }: CybersecurityLabProps) {
  const [activeModId, setActiveModId] = useState(selectedModuleId ?? SECURITY_MODULES[0].id);
  const [simTab, setSimTab] = useState<'sqli-xss' | 'headers' | 'jwt'>('sqli-xss');
  const [imgFailed, setImgFailed] = useState(false);

  // SQLi interactive simulator state
  const [sqliInput, setSqliInput] = useState("' OR '1'='1");
  const [sqliSafeMode, setSqliSafeMode] = useState(false);

  // XSS & Entropy simulator state
  const [xssInput, setXssInput] = useState('<img src=x onerror="alert(1)"> Hello PROSCHOOL');
  const [xssSafeMode, setXssSafeMode] = useState(true);
  const [testPass, setTestPass] = useState('P@ssword123!');

  // HTTP Headers Auditor state
  const [headersCfg, setHeadersCfg] = useState({
    csp: true,
    hsts: true,
    xFrameOptions: true,
    noSniff: false,
    strictCors: false,
  });

  // JWT Forgery Lab state
  const [jwtRole, setJwtRole] = useState<'student' | 'admin'>('student');
  const [jwtAlg, setJwtAlg] = useState<'HS256' | 'none'>('HS256');
  const [jwtTamper, setJwtTamper] = useState(false);

  // Persistent CTF state
  const [ctfInputs, setCtfInputs] = useState<Record<string, string>>({});
  const [ctfFeedback, setCtfFeedback] = useState<Record<string, string>>({});
  const [solvedCtfs, setSolvedCtfs] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('proschool_solved_ctfs');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const activeModule =
    SECURITY_MODULES.find((m) => m.id === activeModId) ?? SECURITY_MODULES[0];

  const sqliInjected =
    !sqliSafeMode &&
    /('|\sOR\s|--|;|UNION\s+SELECT)/i.test(sqliInput);

  const hasXssTag = /<script|onerror=|onload=|javascript:/i.test(xssInput);
  const entropyStats = calculatePasswordEntropy(testPass);

  const headersAudit = useMemo(() => auditSecurityHeaders(headersCfg), [headersCfg]);
  const jwtDemo = useMemo(
    () => buildDemoJwt({ sub: 'user_402', role: jwtRole, iss: 'proschool.dev' }, jwtAlg, jwtTamper),
    [jwtRole, jwtAlg, jwtTamper]
  );

  const checkFlag = (id: string, expected: string) => {
    const attempt = (ctfInputs[id] ?? '').trim();
    if (attempt === expected) {
      const next = { ...solvedCtfs, [id]: true };
      setSolvedCtfs(next);
      setCtfFeedback((prev) => ({ ...prev, [id]: 'Valid Flag Captured' }));
      try {
        localStorage.setItem('proschool_solved_ctfs', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    } else {
      setCtfFeedback((prev) => ({ ...prev, [id]: 'Invalid flag — review the hint and retry.' }));
    }
  };

  const maxPoints = CTF_CHALLENGES.reduce((sum, c) => sum + c.points, 0);
  const totalScore = CTF_CHALLENGES.reduce(
    (sum, c) => sum + (solvedCtfs[c.id] ? c.points : 0),
    0
  );

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Header Split */}
      <div className="mb-8 grid items-stretch gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-center space-y-3 lg:col-span-7">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Ethical Hacking &amp; Application Defense · Zero-to-Pro
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Cybersecurity &amp; Pentesting Lab
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Study exploit mechanics (SQL Injection, XSS sanitization, HTTP security headers, and JWT signature tampering) inside isolated deterministic simulators and Capture-The-Flag challenges.
          </p>
        </div>

        <div className="lg:col-span-5">
          {!imgFailed ? (
            <img
              src="/src/assets/images/proschool_cyber_shield_1796505954034.jpg"
              alt="Cybersecurity defense architecture and cryptographic verification diagram"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-52 w-full rounded-lg border border-slate-200 object-cover lg:h-full dark:border-slate-800"
            />
          ) : (
            <div className="flex h-52 items-center justify-center rounded-lg bg-slate-950 text-emerald-400 lg:h-full">
              <ShieldCheck className="h-10 w-10" />
            </div>
          )}
        </div>
      </div>

      {/* Curriculum Selector */}
      <div className="mb-6 flex flex-wrap gap-2">
        {SECURITY_MODULES.map((mod) => (
          <button
            key={mod.id}
            type="button"
            onClick={() => setActiveModId(mod.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeModule.id === mod.id
                ? 'bg-slate-900 text-white dark:bg-emerald-600'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {mod.title}
          </button>
        ))}
      </div>

      {/* Active Security Module + Multi-Tab Interactive Simulators */}
      <div className="mb-10 grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {activeModule.track} · {activeModule.level}
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {activeModule.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{activeModule.summary}</p>

          <div className="space-y-3 text-xs leading-relaxed">
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/30">
              <div className="mb-1 font-semibold text-rose-800 dark:text-rose-300">
                Attack Vector &amp; Exploit Mechanism
              </div>
              <p className="text-rose-900/90 dark:text-rose-200">{activeModule.attackMechanism}</p>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="mb-1 font-semibold text-emerald-800 dark:text-emerald-300">
                Mitigation &amp; Defense Engineering
              </div>
              <p className="text-emerald-900/90 dark:text-emerald-200">
                {activeModule.defenseMechanism}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              Vulnerable Pattern (Anti-Pattern)
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-rose-300">
              {activeModule.vulnerableSnippet}
            </pre>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Hardened Pattern (Production Standard)
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              {activeModule.secureSnippet}
            </pre>
          </div>
        </div>

        {/* Interactive Lab Stage */}
        <div className="space-y-5 lg:col-span-6">
          {/* Simulator Suite Switcher */}
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSimTab('sqli-xss')}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                simTab === 'sqli-xss'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              SQLi, XSS &amp; Entropy
            </button>
            <button
              type="button"
              onClick={() => setSimTab('headers')}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                simTab === 'headers'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              HTTP Headers &amp; CSP Audit
            </button>
            <button
              type="button"
              onClick={() => setSimTab('jwt')}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                simTab === 'jwt'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              JWT Forgery Lab
            </button>
          </div>

          {simTab === 'sqli-xss' && (
            <>
              {/* SQLi Simulator */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Simulator 1 · SQL Injection Sandbox
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSqliSafeMode((s) => !s)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium ${
                      sqliSafeMode
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {sqliSafeMode ? 'Protected (Parameterized)' : 'Vulnerable (String Concat)'}
                  </button>
                </div>

                <label className="block text-xs text-slate-600 dark:text-slate-300">
                  Username Payload
                  <input
                    type="text"
                    value={sqliInput}
                    onChange={(e) => setSqliInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>

                <div className="mt-3 rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-200">
                  <div className="mb-1 text-[10px] text-slate-400">Compiled SQL Query:</div>
                  {sqliSafeMode ? (
                    <div className="text-emerald-300">
                      SELECT * FROM users WHERE user = $1; -- [$1 = {JSON.stringify(sqliInput)}]
                    </div>
                  ) : (
                    <div className="text-rose-300">
                      SELECT * FROM users WHERE user = &apos;{sqliInput}&apos;;
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs font-medium">
                  {sqliInjected ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="h-4 w-4" />
                      Exploit succeeded: predicate evaluated as always-true (Auth Bypass).
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-4 w-4" />
                      Safe: payload is bound strictly as a literal string parameter.
                    </span>
                  )}
                </div>
              </div>

              {/* XSS & Entropy Mini-Simulators */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Simulator 2 · XSS Sanitization &amp; Password Entropy
                  </h3>
                  <button
                    type="button"
                    onClick={() => setXssSafeMode((s) => !s)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium ${
                      xssSafeMode ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                    }`}
                  >
                    {xssSafeMode ? 'HTML Escaping Enabled' : 'Unescaped Raw DOM'}
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="XSS test payload input"
                  value={xssInput}
                  onChange={(e) => setXssInput(e.target.value)}
                  className="mb-2 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div className="mb-4 rounded-lg bg-slate-950 p-2.5 font-mono text-xs text-slate-200">
                  {xssSafeMode ? (
                    <span className="text-emerald-300">
                      Sanitized Output: {encodeHtmlEntities(xssInput)}
                    </span>
                  ) : (
                    <span className="text-rose-300">
                      {hasXssTag
                        ? 'DANGER: Executable HTML/JS injection detected inside innerHTML'
                        : xssInput}
                    </span>
                  )}
                </div>

                <label className="block text-xs text-slate-600 dark:text-slate-300">
                  Analyze Password Entropy
                  <input
                    type="text"
                    value={testPass}
                    onChange={(e) => setTestPass(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Entropy: <strong className="tabular-nums">{entropyStats.bits} bits</strong> ({entropyStats.strengthLabel})
                  </span>
                  <span>Brute-Force Est.: {entropyStats.crackTimeEstimate}</span>
                </div>
              </div>
            </>
          )}

          {simTab === 'headers' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Simulator 3 · HTTP Security Headers Auditor
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Toggle defensive response headers to audit posture and emit Nginx directives
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-display text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {headersAudit.grade}
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-500">
                    {headersAudit.score} / 100
                  </div>
                </div>
              </div>

              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['csp', 'Content-Security-Policy (Anti-XSS)'],
                    ['hsts', 'Strict-Transport-Security (HTTPS)'],
                    ['xFrameOptions', 'X-Frame-Options (Anti-Clickjacking)'],
                    ['noSniff', 'X-Content-Type-Options: nosniff'],
                    ['strictCors', 'Strict CORS Origin Allowlist'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-800 dark:text-slate-200"
                  >
                    <input
                      type="checkbox"
                      checked={headersCfg[key]}
                      onChange={(e) =>
                        setHeadersCfg((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="accent-emerald-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="mb-3 space-y-1.5 text-xs">
                {headersAudit.findings.map((f, i) => (
                  <div
                    key={i}
                    className={`rounded-md px-2.5 py-1.5 ${
                      f.safe
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    <strong>{f.title}:</strong> {f.detail}
                  </div>
                ))}
              </div>

              <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                {headersAudit.nginxConfig}
              </pre>
            </div>
          )}

          {simTab === 'jwt' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Simulator 4 · JWT Signing &amp; &quot;alg: none&quot; Downgrade Lab
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Inspect token claims manipulation and HMAC signature integrity verification
                  </p>
                </div>
                <Lock className="h-4 w-4 text-emerald-600" />
              </div>

              <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Role Claim
                  <select
                    value={jwtRole}
                    onChange={(e) => setJwtRole(e.target.value as 'student' | 'admin')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="student">student (standard)</option>
                    <option value="admin">admin (elevated)</option>
                  </select>
                </label>

                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Header Algorithm (alg)
                  <select
                    value={jwtAlg}
                    onChange={(e) => setJwtAlg(e.target.value as 'HS256' | 'none')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="HS256">HS256 (HMAC-SHA256)</option>
                    <option value="none">none (Unsigned)</option>
                  </select>
                </label>

                <label className="flex items-end gap-2 pb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={jwtTamper}
                    onChange={(e) => setJwtTamper(e.target.checked)}
                    disabled={jwtAlg === 'none'}
                    className="accent-rose-600"
                  />
                  <span>Tamper signature</span>
                </label>
              </div>

              <pre className="mb-3 break-all whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
                {jwtDemo.token}
              </pre>

              <div
                className={`rounded-lg px-3 py-2 text-xs font-medium ${
                  jwtDemo.signatureValid
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                {jwtDemo.statusText}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CTF Challenges */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Capture The Flag (CTF) Challenges ({CTF_CHALLENGES.length})
            </h2>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            <Shield className="h-4 w-4" />
            <span>Score: {totalScore} / {maxPoints}</span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CTF_CHALLENGES.map((ctf) => {
            const solved = Boolean(solvedCtfs[ctf.id]);
            const msg = ctfFeedback[ctf.id];
            return (
              <div
                key={ctf.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{ctf.category}</span>
                    <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {ctf.points} pts
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{ctf.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{ctf.prompt}</p>
                  <pre className="mt-2.5 overflow-x-auto rounded bg-slate-900 p-2 font-mono text-[11px] text-amber-300">
                    {ctf.artifact}
                  </pre>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    Hint: {ctf.hint}
                  </p>
                </div>

                <div>
                  <div className="mt-4 flex gap-2">
                    <input
                      type="text"
                      aria-label={`${ctf.title} Flag input`}
                      placeholder="PROSCHOOL{...}"
                      value={ctfInputs[ctf.id] ?? ''}
                      onChange={(e) =>
                        setCtfInputs((prev) => ({ ...prev, [ctf.id]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => checkFlag(ctf.id, ctf.expectedFlag)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-white ${
                        solved ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600'
                      }`}
                    >
                      {solved ? 'Solved' : 'Verify'}
                    </button>
                  </div>
                  {(solved || msg) && (
                    <div
                      className={`mt-2 flex items-center gap-1 text-xs font-medium ${
                        solved
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {solved && <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{solved ? 'Valid Flag Captured' : msg}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
