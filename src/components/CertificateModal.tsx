import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileImage,
  RotateCcw,
  ShieldCheck,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProgrammingLanguage } from '../types/proschool';
import {
  computeCertificateSeal,
  generateLanguageExam,
  gradeExam,
  verifyCertificateSeal,
  type CertificateRecord,
  type ExamGradeResult,
} from '../utils/examEngine';
import { generateDeterministicQrMatrix } from '../utils/toolEngine';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: ProgrammingLanguage;
  completedCount: number;
  allLanguages?: ProgrammingLanguage[];
  initialTab?: 'exam' | 'certificate' | 'verify';
}

const STORAGE_KEY_CERTS = 'proschool_issued_certificates';

export function CertificateModal({
  isOpen,
  onClose,
  language,
  completedCount,
  allLanguages,
  initialTab = 'exam',
}: CertificateModalProps) {
  const [activeTab, setActiveTab] = useState<'exam' | 'certificate' | 'verify'>(initialTab);
  const [selectedLangId, setSelectedLangId] = useState(language.id);
  const [studentName, setStudentName] = useState('Ararat Avetisyan');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [examResult, setExamResult] = useState<ExamGradeResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [verifySerialInput, setVerifySerialInput] = useState('');
  const [issuedRegistry, setIssuedRegistry] = useState<CertificateRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CERTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setSelectedLangId(language.id);
  }, [language.id]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setAnswers({});
      setExamResult(null);
      setSecondsLeft(600);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'exam' || examResult) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, activeTab, examResult]);

  const activeLang = useMemo(() => {
    if (!allLanguages) return language;
    return allLanguages.find((l) => l.id === selectedLangId) ?? language;
  }, [allLanguages, selectedLangId, language]);

  const examQuestions = useMemo(() => generateLanguageExam(activeLang), [activeLang]);

  const passedRecord = useMemo(
    () =>
      issuedRegistry.find(
        (c) => c.languageId === activeLang.id && c.examPassed
      ) ?? null,
    [issuedRegistry, activeLang.id]
  );

  const issuedDate = '2026-12-05';
  const effectiveExamPassed = Boolean(examResult?.passed || passedRecord?.examPassed);
  const effectiveScore = examResult?.passed
    ? examResult.percentage
    : passedRecord?.scorePercent ?? Math.round((completedCount / activeLang.lessons.length) * 100);

  const certificateRecord = useMemo(
    () =>
      computeCertificateSeal({
        studentName,
        languageId: activeLang.id,
        languageName: activeLang.name,
        shortCode: activeLang.shortCode,
        scorePercent: effectiveScore,
        completedCount: activeLang.id === language.id ? completedCount : activeLang.lessons.length,
        totalLessons: activeLang.lessons.length,
        issuedDate,
        examPassed: effectiveExamPassed,
      }),
    [studentName, activeLang, effectiveScore, language.id, completedCount, effectiveExamPassed]
  );

  const qrMatrix = useMemo(
    () => generateDeterministicQrMatrix(`${certificateRecord.serial}|${certificateRecord.sealSignature}`),
    [certificateRecord.serial, certificateRecord.sealSignature]
  );

  if (!isOpen) return null;

  const handleSubmitExam = () => {
    const grade = gradeExam(examQuestions, answers);
    setExamResult(grade);
    if (grade.passed) {
      const signed = computeCertificateSeal({
        studentName,
        languageId: activeLang.id,
        languageName: activeLang.name,
        shortCode: activeLang.shortCode,
        scorePercent: grade.percentage,
        completedCount: activeLang.lessons.length,
        totalLessons: activeLang.lessons.length,
        issuedDate,
        examPassed: true,
      });
      setIssuedRegistry((prev) => {
        const filtered = prev.filter((item) => item.serial !== signed.serial);
        const next = [signed, ...filtered].slice(0, 25);
        try {
          localStorage.setItem(STORAGE_KEY_CERTS, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    }
  };

  const resetExam = () => {
    setAnswers({});
    setExamResult(null);
    setSecondsLeft(600);
  };

  const escSvg = (s: string) => s.replace(/[<>&"']/g, '');
  const safeName = escSvg(studentName) || 'Engineering Student';
  const safeLangName = escSvg(activeLang.name);
  const safeCategoryLabel = escSvg(activeLang.categoryLabel);
  const qrRectsSvg = qrMatrix
    .flatMap((row, r) =>
      row.map((cell, c) =>
        cell ? `<rect x="${c * 4}" y="${r * 4}" width="4" height="4" fill="#0f172a" />` : ''
      )
    )
    .join('');

  // Official Embossed Seal + QR + Security Frame SVG (1040 x 680)
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="680" viewBox="0 0 1040 680">
  <defs>
    <linearGradient id="certBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="100%" stop-color="#ecfdf5" />
    </linearGradient>
    <path id="sealRingTextPath" d="M 850,485 m 0,63 a 63,63 0 1,1 0,-126 a 63,63 0 1,1 0,126" />
  </defs>
  <rect width="1040" height="680" fill="url(#certBg)" />
  <rect x="20" y="20" width="1000" height="640" rx="16" fill="#ffffff" stroke="#0f172a" stroke-width="3.5" />
  <rect x="34" y="34" width="972" height="612" rx="12" fill="none" stroke="#059669" stroke-width="1.5" stroke-dasharray="6 4" />
  <rect x="44" y="44" width="952" height="592" rx="8" fill="none" stroke="#b45309" stroke-width="1" opacity="0.45" />

  <text x="520" y="96" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#059669" letter-spacing="3.5">PROSCHOOL ACADEMY · OFFICIAL CREDENTIAL</text>
  <text x="520" y="156" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="40" font-weight="800" fill="#0f172a">CERTIFICATE OF COMPLETION</text>
  <text x="520" y="198" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="16" fill="#475569">${effectiveExamPassed ? 'Verified by official assessment and presented to' : 'Curriculum completion preview presented to'}</text>

  <text x="520" y="266" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="36" font-weight="700" fill="#0f172a">${safeName}</text>
  <line x1="220" y1="286" x2="820" y2="286" stroke="#cbd5e1" stroke-width="2" />

  <text x="520" y="342" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#059669">${safeLangName} — Complete Engineering Track</text>
  <text x="520" y="378" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="15" fill="#475569">Track: ${safeCategoryLabel} · Exam Score: ${certificateRecord.scorePercent}% · ${effectiveExamPassed ? 'OFFICIAL EMBOSSED SEAL' : 'PREVIEW DRAFT'}</text>

  <!-- Scannable QR Verification Matrix -->
  <g transform="translate(86, 444)">
    <rect x="-8" y="-8" width="100" height="100" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" />
    ${qrRectsSvg}
    <text x="42" y="112" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#64748b">VERIFY SEAL</text>
  </g>

  <!-- Rector Signature & Metadata -->
  <g transform="translate(260, 468)">
    <path d="M 10 38 Q 40 10 68 35 T 135 28 Q 165 22 195 36" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round" />
    <line x1="0" y1="48" x2="220" y2="48" stroke="#94a3b8" stroke-width="1.5" />
    <text x="0" y="68" font-family="DM Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">A. Sargsyan · PROSCHOOL Dean</text>
    <text x="0" y="90" font-family="JetBrains Mono, monospace" font-size="11" fill="#475569">Issued: ${issuedDate}</text>
    <text x="0" y="108" font-family="JetBrains Mono, monospace" font-size="11" fill="#059669">ID: ${certificateRecord.serial}</text>
    <text x="0" y="124" font-family="JetBrains Mono, monospace" font-size="10" fill="#64748b">Seal Hash: ${certificateRecord.sealSignature}</text>
  </g>

  <!-- Authentic Multi-Ring Embossed Seal -->
  <g>
    <circle cx="850" cy="485" r="84" fill="#ecfdf5" stroke="${effectiveExamPassed ? '#059669' : '#64748b'}" stroke-width="3" />
    <circle cx="850" cy="485" r="76" fill="none" stroke="${effectiveExamPassed ? '#b45309' : '#94a3b8'}" stroke-width="1.8" stroke-dasharray="4 3" />
    <circle cx="850" cy="485" r="50" fill="#ffffff" stroke="${effectiveExamPassed ? '#059669' : '#64748b'}" stroke-width="1.5" />
    <text font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="8.6" font-weight="700" fill="${effectiveExamPassed ? '#047857' : '#475569'}" letter-spacing="1.1">
      <textPath href="#sealRingTextPath" startOffset="50%" text-anchor="middle">PROSCHOOL ACADEMY · OFFICIAL SEAL · 2026 ·</textPath>
    </text>
    <rect x="786" y="472" width="128" height="26" rx="4" fill="${effectiveExamPassed ? '#059669' : '#475569'}" />
    <text x="850" y="489" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10.5" font-weight="800" fill="#ffffff" letter-spacing="0.8">${effectiveExamPassed ? 'VERIFIED' : 'PREVIEW'}</text>
    <text x="850" y="460" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#0f172a">★ PROSCHOOL ★</text>
    <text x="850" y="514" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#b45309">${certificateRecord.scorePercent}% VERIFIED</text>
  </g>
</svg>`;

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-certificate-${activeLang.id}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const img = new Image();
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2080;
      canvas.height = 1360;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `proschool-certificate-${activeLang.id}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(pngUrl);
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const answeredCount = Object.keys(answers).length;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const verifyTargetRecord = issuedRegistry.find(
    (c) => c.serial.toLowerCase() === verifySerialInput.trim().toLowerCase()
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <dialog
        open
        aria-modal="true"
        aria-label={`${activeLang.name} Exam and Official Sealed Certificate`}
        onClick={(e) => e.stopPropagation()}
        className="relative m-0 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        {/* Top Modal Header + Language Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Certification Exam &amp; Embossed Credential
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pass the 10-question assessment (≥80%) to earn a cryptographically sealed certificate with QR hash
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {allLanguages && allLanguages.length > 1 && (
              <select
                aria-label="Select exam language"
                value={activeLang.id}
                onChange={(e) => {
                  setSelectedLangId(e.target.value);
                  resetExam();
                }}
                className="max-w-[200px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {allLanguages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate modal"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setActiveTab('exam')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'exam'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Certification Exam (10 Questions)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('certificate')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'certificate'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-amber-600" />
              <span>Sealed Certificate</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'verify'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
              <span>Verify Seal ({issuedRegistry.length})</span>
            </button>
          </div>

          {activeTab === 'exam' && (
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              <span>Answered: {answeredCount}/10</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <Timer className="h-3.5 w-3.5" />
                {mins}:{secs}
              </span>
            </div>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'exam' && (
            <div className="space-y-5">
              {examResult ? (
                <div className="space-y-4">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${
                      examResult.passed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100'
                        : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold tracking-wide uppercase">
                        {examResult.gradeLabel}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                        Score: {examResult.correctCount} / {examResult.total} ({examResult.percentage}%)
                      </div>
                      <p className="mt-1 text-xs">
                        {examResult.passed
                          ? 'Congratulations! Your cryptographically signed certificate is issued and recorded in the registry.'
                          : 'A minimum score of 80% (8/10 correct answers) is required to unlock the official embossed seal.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={resetExam}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retake Exam</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('certificate')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <Award className="h-3.5 w-3.5" />
                        <span>View Sealed Certificate</span>
                      </button>
                    </div>
                  </div>

                  {/* Detailed Breakdown */}
                  <div className="space-y-3">
                    {examQuestions.map((q, idx) => {
                      const detail = examResult.details[idx];
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950"
                        >
                          <div className="mb-1.5 flex items-start justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                            <span>
                              {idx + 1}. {q.prompt}
                            </span>
                            {detail?.isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                            )}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400">
                            Correct answer: <strong className="text-emerald-700 dark:text-emerald-400">{q.options[q.correctIndex]}</strong>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">{q.explanation}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Candidate Full Name (printed on credential)
                      <input
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </label>
                    <div className="flex items-end justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {activeLang.name} Assessment
                        </div>
                        <div className="text-slate-500">Passing threshold: ≥ 80% (8/10)</div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSubmitExam}
                        className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
                      >
                        Submit Exam
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {examQuestions.map((q, qIdx) => {
                      const chosen = answers[q.id];
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="mb-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                            {qIdx + 1}. {q.prompt}
                          </div>
                          {q.codeSnippet && (
                            <pre className="mb-3 max-h-32 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                              {q.codeSnippet}
                            </pre>
                          )}
                          <div className="grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt, oIdx) => (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                                className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                                  chosen === oIdx
                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleSubmitExam}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      <span>Finish &amp; Grade Exam ({answeredCount}/10)</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'certificate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <label className="min-w-[240px] flex-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Recipient Name on Certificate
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>

                {!effectiveExamPassed && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('exam')}
                    className="rounded-lg border border-amber-500 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200"
                  >
                    Pass Certification Exam to Unlock Official Verified Seal
                  </button>
                )}
              </div>

              {/* Crisp Vector SVG Certificate Preview with Embossed Seal & QR */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2 dark:border-slate-800 dark:bg-slate-950">
                <div
                  className="mx-auto max-w-[660px] [&>svg]:max-h-[410px] [&>svg]:w-full [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  ID: <span className="font-semibold text-slate-900 dark:text-white">{certificateRecord.serial}</span> · Hash: {certificateRecord.sealSignature}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <FileImage className="h-3.5 w-3.5" />
                    <span>Download PNG (HD)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'verify' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Verify Certificate Seal &amp; Serial ID
                  <input
                    type="text"
                    value={verifySerialInput}
                    onChange={(e) => setVerifySerialInput(e.target.value)}
                    placeholder="e.g., PS-2026-PY-..."
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </label>

                {verifySerialInput.trim() && (
                  <div className="mt-3">
                    {verifyTargetRecord ? (
                      <div
                        className={`rounded-lg border p-3 text-xs ${
                          verifyCertificateSeal(verifyTargetRecord)
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-rose-300 bg-rose-50 text-rose-900'
                        }`}
                      >
                        <div className="font-bold">
                          {verifyCertificateSeal(verifyTargetRecord)
                            ? 'VALID CREDENTIAL · Cryptographic seal signature verified'
                            : 'WARNING · Seal signature mismatch detected'}
                        </div>
                        <div className="mt-1">
                          Candidate: {verifyTargetRecord.studentName} · Track: {verifyTargetRecord.languageName} · Score: {verifyTargetRecord.scorePercent}% · Date: {verifyTargetRecord.issuedDate}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                        No certificate matching that serial ID was found in the local registry.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Issued Official Credentials Registry ({issuedRegistry.length})
                </h3>
                {issuedRegistry.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                    No exam-verified certificates issued yet. Complete the 10-question assessment (≥80%) to earn an officially sealed credential.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {issuedRegistry.map((item) => (
                      <button
                        key={item.serial}
                        type="button"
                        onClick={() => setVerifySerialInput(item.serial)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.studentName} — {item.languageName} ({item.scorePercent}%)
                          </div>
                          <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                            {item.serial} · {item.sealSignature}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500">{item.issuedDate}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
