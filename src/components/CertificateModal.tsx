import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileUp,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProgrammingLanguage } from '../types/proschool';
import {
  buildTranscriptFromLanguage,
  classifyHonours,
  computeCertificateSeal,
  generateLanguageExam,
  generateSenateSigningKeyPair,
  gradeExam,
  issueVerifiableCredential,
  verifyCertificateSeal,
  verifyVerifiableCredentialJson,
  type AcademicVerifiableCredential,
  type CertificateRecord,
  type ExamGradeResult,
  type SenateSigningKeys,
  type VerifiableCredentialAuditResult,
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
const STORAGE_KEY_VCS = 'proschool_issued_vcs_v1';
const STORAGE_KEY_SENATE_KEYS = 'proschool_senate_ecdsa_keys_v1';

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
  const [honorCodeAccepted, setHonorCodeAccepted] = useState(true);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [examResult, setExamResult] = useState<ExamGradeResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [verifySerialInput, setVerifySerialInput] = useState('');
  const [verifyVcInput, setVerifyVcInput] = useState('');
  const [vcAuditResult, setVcAuditResult] = useState<VerifiableCredentialAuditResult | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [copiedVc, setCopiedVc] = useState(false);

  const [senateKeys, setSenateKeys] = useState<SenateSigningKeys | null>(null);
  const [activeVc, setActiveVc] = useState<AcademicVerifiableCredential | null>(null);
  const printFrameRef = useRef<HTMLIFrameElement | null>(null);

  const [issuedRegistry, setIssuedRegistry] = useState<CertificateRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CERTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [vcRegistry, setVcRegistry] = useState<Record<string, AcademicVerifiableCredential>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_VCS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;
    const loadOrCreateKeys = async () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_SENATE_KEYS);
        if (raw) {
          const parsed = JSON.parse(raw) as SenateSigningKeys;
          if (parsed?.publicKeyJwk && parsed?.privateKeyJwk) {
            if (active) setSenateKeys(parsed);
            return;
          }
        }
        const generated = await generateSenateSigningKeyPair();
        try {
          localStorage.setItem(STORAGE_KEY_SENATE_KEYS, JSON.stringify(generated));
        } catch {
          // ignore storage quota errors
        }
        if (active) setSenateKeys(generated);
      } catch {
        // WebCrypto unavailable fallback handled gracefully
      }
    };
    loadOrCreateKeys();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSelectedLangId(language.id);
  }, [language.id]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setAnswers({});
      setExamResult(null);
      setSecondsLeft(900);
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
    () => issuedRegistry.find((c) => c.languageId === activeLang.id && c.examPassed) ?? null,
    [issuedRegistry, activeLang.id]
  );

  const issuedDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const totalEcts = useMemo(
    () => Number(activeLang.lessons.reduce((s, l) => s + (l.ectsCredits ?? 0.6), 0).toFixed(1)),
    [activeLang]
  );
  const totalStudyHours = useMemo(
    () => activeLang.lessons.reduce((s, l) => s + (l.studyHours ?? 4), 0),
    [activeLang]
  );

  const effectiveExamPassed = Boolean(examResult?.passed || passedRecord?.examPassed);
  const effectiveScore = examResult?.passed
    ? examResult.percentage
    : passedRecord?.scorePercent ?? Math.round((completedCount / activeLang.lessons.length) * 100);
  const effectiveHonours = classifyHonours(effectiveScore, effectiveExamPassed);

  const transcriptModules = useMemo(
    () => buildTranscriptFromLanguage(activeLang, effectiveExamPassed),
    [activeLang, effectiveExamPassed]
  );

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
        issuedDate: passedRecord?.issuedDate ?? issuedDate,
        examPassed: effectiveExamPassed,
        ectsCredits: totalEcts,
        studyHours: totalStudyHours,
        transcriptModules,
      }),
    [
      studentName,
      activeLang,
      effectiveScore,
      language.id,
      completedCount,
      passedRecord?.issuedDate,
      issuedDate,
      effectiveExamPassed,
      totalEcts,
      totalStudyHours,
      transcriptModules,
    ]
  );

  // Maintain live ECDSA P-256 W3C Verifiable Credential for active record
  useEffect(() => {
    if (!isOpen || !senateKeys) return;
    const stored = vcRegistry[certificateRecord.serial];
    if (stored && stored.credentialSubject.name === certificateRecord.studentName) {
      setActiveVc(stored);
      return;
    }
    let cancelled = false;
    issueVerifiableCredential(certificateRecord, senateKeys)
      .then((vc) => {
        if (!cancelled) setActiveVc(vc);
      })
      .catch(() => {
        // ignore if subtle crypto unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, senateKeys, certificateRecord, vcRegistry]);

  const qrMatrix = useMemo(
    () =>
      generateDeterministicQrMatrix(
        `${certificateRecord.serial}|${certificateRecord.sealSignature}|${activeVc?.proof.sha256Digest.slice(0, 16) ?? 'SENATE'}`
      ),
    [certificateRecord.serial, certificateRecord.sealSignature, activeVc?.proof.sha256Digest]
  );

  useEffect(() => {
    if (!verifyVcInput.trim()) {
      setVcAuditResult(null);
      return;
    }
    let cancelled = false;
    verifyVerifiableCredentialJson(verifyVcInput).then((res) => {
      if (!cancelled) setVcAuditResult(res);
    });
    return () => {
      cancelled = true;
    };
  }, [verifyVcInput]);

  if (!isOpen) return null;

  const handleSubmitExam = async () => {
    if (!honorCodeAccepted) return;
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
        ectsCredits: totalEcts,
        studyHours: totalStudyHours,
        transcriptModules: buildTranscriptFromLanguage(activeLang, true),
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

      if (senateKeys) {
        try {
          const vc = await issueVerifiableCredential(signed, senateKeys);
          setActiveVc(vc);
          setVcRegistry((prev) => {
            const next = { ...prev, [signed.serial]: vc };
            try {
              localStorage.setItem(STORAGE_KEY_VCS, JSON.stringify(next));
            } catch {
              // ignore storage quota errors
            }
            return next;
          });
        } catch {
          // ignore WebCrypto fallback errors
        }
      }
    }
  };

  const resetExam = () => {
    setAnswers({});
    setExamResult(null);
    setSecondsLeft(900);
  };

  const escSvg = (s: string) => s.replace(/[<>&"']/g, '');
  const safeName = escSvg(studentName) || 'Engineering Scholar';
  const safeLangName = escSvg(activeLang.name);
  const safeCategoryLabel = escSvg(activeLang.categoryLabel);
  const safeHonours = escSvg(effectiveHonours.toUpperCase());
  const digestPreview = activeVc?.proof.sha256Digest.slice(0, 20) ?? certificateRecord.sealSignature;
  const keyFingerprint = activeVc?.proof.publicKeyFingerprint ?? 'ECDSA-P256-WEBCRYPTO';

  const qrRectsSvg = qrMatrix
    .flatMap((row, r) =>
      row.map((cell, c) =>
        cell ? `<rect x="${c * 4}" y="${r * 4}" width="4" height="4" fill="#0f172a" />` : ''
      )
    )
    .join('');

  // Guilloché security rosette repeating arcs along the border corners
  const rosetteRings = (cx: number, cy: number) =>
    [0, 30, 60, 90, 120, 150]
      .map(
        (deg) =>
          `<ellipse cx="${cx}" cy="${cy}" rx="20" ry="7" fill="none" stroke="#b45309" stroke-width="0.7" opacity="0.45" transform="rotate(${deg} ${cx} ${cy})" />`
      )
      .join('');

  // Bespoke Oxbridge/Cambridge-Inspired Academic Senate Diploma SVG (1120 x 790)
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="790" viewBox="0 0 1120 790">
  <defs>
    <linearGradient id="parchmentBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fdfbf7" />
      <stop offset="55%" stop-color="#f9f5eb" />
      <stop offset="100%" stop-color="#f2ead9" />
    </linearGradient>
    <linearGradient id="crimsonBand" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#881337" />
      <stop offset="50%" stop-color="#9f1239" />
      <stop offset="100%" stop-color="#881337" />
    </linearGradient>
    <linearGradient id="goldFoil" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#d97706" />
      <stop offset="50%" stop-color="#fde68a" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <path id="sealRingTextPath" d="M 940,596 m 0,63 a 63,63 0 1,1 0,-126 a 63,63 0 1,1 0,126" />
  </defs>

  <!-- Ivory Academic Parchment Canvas -->
  <rect width="1120" height="790" fill="url(#parchmentBg)" />

  <!-- Outer Collegiate Navy & Inner Guilloché Border -->
  <rect x="22" y="22" width="1076" height="746" rx="10" fill="none" stroke="#0f172a" stroke-width="4" />
  <rect x="33" y="33" width="1054" height="724" rx="7" fill="none" stroke="#881337" stroke-width="2" />
  <rect x="42" y="42" width="1036" height="706" rx="5" fill="none" stroke="#b45309" stroke-width="1" stroke-dasharray="5 3" />
  <rect x="50" y="50" width="1020" height="690" rx="4" fill="#fffdf9" fill-opacity="0.72" stroke="#065f46" stroke-width="0.9" opacity="0.75" />

  <!-- Corner Security Rosettes -->
  ${rosetteRings(72, 72)}
  ${rosetteRings(1048, 72)}
  ${rosetteRings(72, 718)}
  ${rosetteRings(1048, 718)}

  <!-- Original PROSCHOOL Academic Senate Heraldic Crest -->
  <g transform="translate(560, 108)">
    <!-- Laurel Wreath Arcs -->
    <path d="M -52 14 C -58 -12, -44 -34, -22 -40" fill="none" stroke="#b45309" stroke-width="2.2" />
    <path d="M 52 14 C 58 -12, 44 -34, 22 -40" fill="none" stroke="#b45309" stroke-width="2.2" />
    <!-- Heraldic Quartered Shield -->
    <path d="M -30 -34 L 30 -34 L 30 4 C 30 26, 0 40, 0 40 C 0 40, -30 26, -30 4 Z" fill="#0f172a" stroke="url(#goldFoil)" stroke-width="2.5" />
    <line x1="0" y1="-34" x2="0" y2="39" stroke="#d97706" stroke-width="1.3" />
    <line x1="-30" y1="-4" x2="30" y2="-4" stroke="#d97706" stroke-width="1.3" />
    <path d="M -30 -34 L 0 -34 L 0 -4 L -30 -4 Z" fill="#881337" />
    <path d="M 0 -4 L 30 -4 L 30 4 C 30 18, 12 31, 0 38 Z" fill="#065f46" />
    <!-- Code & Book Emblem inside Shield -->
    <text x="-15" y="-14" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="800" fill="#fde68a">&lt;/&gt;</text>
    <text x="15" y="-14" text-anchor="middle" font-family="Georgia, serif" font-size="12" font-weight="700" fill="#ffffff">I</text>
    <text x="-15" y="16" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="#fde68a">CS</text>
    <text x="14" y="16" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="#ffffff">★</text>
  </g>

  <!-- Academic Heading -->
  <text x="560" y="176" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="13.5" font-weight="700" fill="#881337" letter-spacing="3.5">SENATUS ACADEMICUS · PROSCHOOL FACULTY OF COMPUTER SCIENCE</text>
  <text x="560" y="224" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="38" font-weight="700" fill="#0f172a" letter-spacing="1.2">ACADEMIC DIPLOMA OF HONOURS</text>
  <text x="560" y="252" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="13.5" fill="#475569" letter-spacing="0.4">${effectiveExamPassed ? 'Bologna ECTS (6.0 Credits) &amp; Oxbridge Honours Standard · ECDSA P-256 Signed Credential' : 'Provisional Curriculum Preview · Pass 80% Examination to Unlock Cryptographic Seal'}</text>

  <!-- Honours Ribbon -->
  <rect x="330" y="272" width="460" height="28" rx="4" fill="${effectiveExamPassed ? 'url(#crimsonBand)' : '#475569'}" />
  <text x="560" y="290" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#fef3c7" letter-spacing="1.8">${safeHonours}</text>

  <!-- Candidate Citation -->
  <text x="560" y="330" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-style="italic" font-size="16" fill="#334155">Be it known to all scholars and institutions that</text>
  <text x="560" y="382" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="40" font-weight="700" fill="#0f172a">${safeName}</text>
  <line x1="210" y1="398" x2="910" y2="398" stroke="#b45309" stroke-width="1.5" opacity="0.7" />

  <text x="560" y="424" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="15.5" fill="#334155">has fulfilled the rigorous theoretical &amp; laboratory examination requirements in</text>
  <text x="560" y="462" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="27" font-weight="700" fill="#065f46">${safeLangName} — Systems &amp; Software Engineering</text>
  <text x="560" y="492" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600" fill="#334155">Track: ${safeCategoryLabel} · Assessment: ${certificateRecord.scorePercent}% · Credit Weight: ${totalEcts.toFixed(1)} ECTS (${totalStudyHours} Study Hours)</text>

  <!-- Scannable QR Verification Matrix -->
  <g transform="translate(86, 550)">
    <rect x="-10" y="-10" width="104" height="104" rx="6" fill="#ffffff" stroke="#0f172a" stroke-width="1.5" />
    ${qrRectsSvg}
    <text x="42" y="114" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#0f172a">QR CRYPTO AUDIT</text>
  </g>

  <!-- Dual Academic Signatures & Cryptographic Attestation Block -->
  <g transform="translate(230, 566)">
    <path d="M 8 34 Q 36 8 64 31 T 128 24 Q 155 18 182 32" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" />
    <line x1="0" y1="44" x2="210" y2="44" stroke="#94a3b8" stroke-width="1.4" />
    <text x="0" y="61" font-family="Georgia, serif" font-size="12.5" font-weight="700" fill="#0f172a">Prof. A. Sargsyan, PhD</text>
    <text x="0" y="77" font-family="DM Sans, Arial, sans-serif" font-size="11" fill="#475569">Dean of Computer Science</text>

    <g transform="translate(255, 0)">
      <path d="M 6 32 Q 42 12 78 29 T 145 21 Q 172 28 190 20" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" />
      <line x1="0" y1="44" x2="210" y2="44" stroke="#94a3b8" stroke-width="1.4" />
      <text x="0" y="61" font-family="Georgia, serif" font-size="12.5" font-weight="700" fill="#0f172a">Dr. E. Hakobyan</text>
      <text x="0" y="77" font-family="DM Sans, Arial, sans-serif" font-size="11" fill="#475569">Chief Cryptographic Registrar</text>
    </g>

    <text x="0" y="109" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#0f172a">Credential Serial: ${certificateRecord.serial} · Issued: ${certificateRecord.issuedDate}</text>
    <text x="0" y="126" font-family="JetBrains Mono, monospace" font-size="10" fill="#065f46">SHA-256 Digest: ${digestPreview}... · P-256 Key: ${keyFingerprint.slice(0, 16)}</text>
    <text x="0" y="142" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#64748b">Independent W3C Verifiable Credential · Senate Seal: ${certificateRecord.sealSignature}</text>
  </g>

  <!-- Multi-Ring Embossed Crimson & Gold Academic Seal -->
  <g>
    <circle cx="940" cy="596" r="84" fill="#fdf6e7" stroke="${effectiveExamPassed ? '#881337' : '#64748b'}" stroke-width="3" />
    <circle cx="940" cy="596" r="76" fill="none" stroke="${effectiveExamPassed ? '#b45309' : '#94a3b8'}" stroke-width="1.8" stroke-dasharray="4 3" />
    <circle cx="940" cy="596" r="49" fill="#ffffff" stroke="${effectiveExamPassed ? '#065f46' : '#64748b'}" stroke-width="1.6" />
    <text font-family="Georgia, serif" font-size="8.2" font-weight="700" fill="${effectiveExamPassed ? '#881337' : '#475569'}" letter-spacing="1.1">
      <textPath href="#sealRingTextPath" startOffset="50%" text-anchor="middle">SENATUS ACADEMICUS · ECDSA P-256 · 6.0 ECTS ·</textPath>
    </text>
    <rect x="875" y="583" width="130" height="25" rx="4" fill="${effectiveExamPassed ? '#881337' : '#475569'}" />
    <text x="940" y="599" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10" font-weight="800" fill="#fef3c7" letter-spacing="1">${effectiveExamPassed ? 'SENATE SEALED' : 'AUDIT DRAFT'}</text>
    <text x="940" y="570" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#0f172a">★ PROSCHOOL ★</text>
    <text x="940" y="625" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#b45309">${certificateRecord.scorePercent}% · ${totalEcts.toFixed(1)} ECTS</text>
  </g>
</svg>`;

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-diploma-${activeLang.id}.svg`;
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
      canvas.width = 2240;
      canvas.height = 1580;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fdfbf7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `proschool-diploma-${activeLang.id}.png`;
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

  const handleDownloadVcJson = () => {
    if (!activeVc) return;
    const blob = new Blob([JSON.stringify(activeVc, null, 2)], {
      type: 'application/ld+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-credential-${activeLang.id}.vc.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const frame = printFrameRef.current;
    if (!frame || !frame.contentWindow) return;
    const doc = frame.contentDocument;
    if (!doc) return;
    const transcriptRows = transcriptModules
      .map(
        (m) =>
          `<tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">${String(m.stepNumber).padStart(2, '0')}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">${escSvg(m.title)}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;">${escSvg(m.bloomLevel)}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${m.ectsCredits.toFixed(1)}</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;color:#065f46;font-weight:700;">${m.status}</td></tr>`
      )
      .join('');
    doc.open();
    doc.write(`<!doctype html><html><head><title>${safeName} - ${safeLangName} Diploma</title><style>body{font-family:Georgia,serif;margin:24px;color:#0f172a;} @page{size:landscape;margin:12mm;}</style></head><body><div>${svgMarkup}</div><div style="page-break-before:always;padding-top:20px;"><h2>Official Academic Transcript Supplement</h2><p><strong>Candidate:</strong> ${safeName} · <strong>Course:</strong> ${safeLangName} · <strong>Serial:</strong> ${certificateRecord.serial}</p><table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:12px;"><thead><tr style="background:#f8fafc;text-align:left;"><th style="padding:8px;">Unit</th><th style="padding:8px;">Module Title</th><th style="padding:8px;">Bloom Tier</th><th style="padding:8px;text-align:right;">ECTS</th><th style="padding:8px;">Status</th></tr></thead><tbody>${transcriptRows}</tbody></table></div></body></html>`);
    doc.close();
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };

  const handleUploadVcFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVerifyVcInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const answeredCount = Object.keys(answers).length;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const verifyTargetRecord = issuedRegistry.find(
    (c) => c.serial.toLowerCase() === verifySerialInput.trim().toLowerCase()
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <dialog
        open
        aria-modal="true"
        aria-label={`${activeLang.name} Academic Examination & Verifiable Diploma`}
        onClick={(e) => e.stopPropagation()}
        className="relative m-0 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        <iframe ref={printFrameRef} title="Print diploma" className="hidden" />

        {/* Top Modal Header + Language Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Academic Honors Examination &amp; Cryptographic Diploma
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bologna {totalEcts.toFixed(1)} ECTS &amp; Oxbridge Honors Aligned · Signed with WebCrypto ECDSA P-256 &amp; SHA-256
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
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-900">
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
              <span>Honors Exam (10 Questions)</span>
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
              <span>Sealed Diploma &amp; Transcript</span>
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
              <span>Crypto Verification ({issuedRegistry.length})</span>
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
                      <div className="font-mono text-xs font-bold tracking-wide uppercase">
                        {examResult.honoursClass}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                        Score: {examResult.correctCount} / {examResult.total} ({examResult.percentage}%)
                      </div>
                      <p className="mt-1 text-xs">
                        {examResult.passed
                          ? 'Your ECDSA P-256 Verifiable Credential and Academic Senate Diploma have been minted and sealed.'
                          : 'A minimum score of 80% (Upper Second-Class Honours threshold) is required for cryptographic Senate sealing.'}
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
                        <span>Inspect Sealed Diploma</span>
                      </button>
                    </div>
                  </div>

                  {/* Competency Domain Breakdown */}
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {examResult.domainBreakdown.map((d) => (
                      <div
                        key={d.domain}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                          {d.domain}
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {d.correct}/{d.total} correct
                        </div>
                      </div>
                    ))}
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
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
                            <span>{q.domain}</span>
                            <span>{q.bloomLevel}</span>
                          </div>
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
                            Correct answer:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-400">
                              {q.options[q.correctIndex]}
                            </strong>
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
                      Candidate Full Legal Name (printed on Diploma &amp; signed into ECDSA payload)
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
                          {activeLang.name} · {totalEcts.toFixed(1)} ECTS Honors Assessment
                        </div>
                        <div className="text-slate-500">
                          80% = Upper Second · ≥90% = First-Class Honours
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!honorCodeAccepted}
                        onClick={handleSubmitExam}
                        className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Submit Exam
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={honorCodeAccepted}
                      onChange={(e) => setHonorCodeAccepted(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                    <span>
                      <strong>Academic Integrity &amp; Senate Honor Code:</strong> I attest that I am completing this {activeLang.name} assessment independently and understand that any post-issuance edits to the exported diploma invalidates its cryptographic ECDSA P-256 seal.
                    </span>
                  </label>

                  <div className="space-y-4">
                    {examQuestions.map((q, qIdx) => {
                      const chosen = answers[q.id];
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{q.domain}</span>
                            <span>{q.bloomLevel}</span>
                          </div>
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
                      disabled={!honorCodeAccepted}
                      onClick={handleSubmitExam}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      <span>Finish &amp; Seal Credential ({answeredCount}/10)</span>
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
                  Scholar Full Name on Academic Diploma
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
                    Pass Honors Exam (≥80%) to Unlock Crimson Senate Seal
                  </button>
                )}
              </div>

              {/* Bespoke Parchment Diploma Preview */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
                <div
                  className="mx-auto max-w-[760px] [&>svg]:max-h-[500px] [&>svg]:w-full [&>svg]:h-auto shadow-lg"
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
              </div>

              {/* Export & Cryptographic Digest Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="min-w-0 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  <div>
                    Serial: <span className="font-semibold text-slate-900 dark:text-white">{certificateRecord.serial}</span> · Issued: {certificateRecord.issuedDate}
                  </div>
                  <div className="truncate">
                    ECDSA P-256 Digest: {digestPreview}... · Key: {keyFingerprint.slice(0, 16)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <FileImage className="h-3.5 w-3.5" />
                    <span>PNG (HD)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print / PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeVc}
                    onClick={handleDownloadVcJson}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>Export W3C Credential (.vc.json)</span>
                  </button>
                </div>
              </div>

              {/* Official Academic Transcript of Completed Curriculum Modules */}
              <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Official Academic Transcript Supplement · {totalEcts.toFixed(1)} ECTS ({totalStudyHours} Hours)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Itemized syllabus units verified for university admissions &amp; employer evaluation
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
                  </button>
                </div>
                {showTranscript && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 font-mono text-[10px] uppercase text-slate-500 dark:bg-slate-900">
                        <tr>
                          <th className="px-4 py-2">Unit</th>
                          <th className="px-4 py-2">Module Title</th>
                          <th className="px-4 py-2">Bloom Level</th>
                          <th className="px-4 py-2 text-right">ECTS</th>
                          <th className="px-4 py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {transcriptModules.map((mod) => (
                          <tr key={mod.stepNumber}>
                            <td className="px-4 py-2 font-mono text-slate-500">
                              {String(mod.stepNumber).padStart(2, '0')}
                            </td>
                            <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-200">
                              {mod.title}
                            </td>
                            <td className="px-4 py-2 text-slate-500 dark:text-slate-400">
                              {mod.bloomLevel}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              {mod.ectsCredits.toFixed(1)}
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                              {mod.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'verify' && (
            <div className="space-y-5">
              {/* Cryptographic W3C Verifiable Credential Audit Desk */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Stateless Cryptographic Credential Verifier (W3C ECDSA P-256 + SHA-256)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Paste or upload any exported `.vc.json` diploma to verify mathematical authenticity independently without a central server
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeVc && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const jsonStr = JSON.stringify(activeVc, null, 2);
                            setVerifyVcInput(jsonStr);
                            navigator.clipboard?.writeText(jsonStr)?.catch(() => {});
                            setCopiedVc(true);
                            setTimeout(() => setCopiedVc(false), 1500);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/40 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedVc ? 'Loaded & Copied' : 'Load Active Credential'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const tampered = {
                              ...activeVc,
                              credentialSubject: {
                                ...activeVc.credentialSubject,
                                scorePercent: 100,
                                name: `${activeVc.credentialSubject.name} (Tampered)`,
                              },
                            };
                            setVerifyVcInput(JSON.stringify(tampered, null, 2));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          <span>Simulate Tamper Attack</span>
                        </button>
                      </>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                      <FileUp className="h-3 w-3" />
                      <span>Upload .vc.json</span>
                      <input type="file" accept=".json" onChange={handleUploadVcFile} className="hidden" />
                    </label>
                  </div>
                </div>

                <textarea
                  aria-label="Paste W3C Verifiable Credential JSON"
                  rows={5}
                  value={verifyVcInput}
                  onChange={(e) => setVerifyVcInput(e.target.value)}
                  placeholder='Paste full W3C Verifiable Credential JSON-LD here (e.g., {"@context": [...], "credentialSubject": {...}, "proof": {...}})'
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300"
                />

                {vcAuditResult && (
                  <div
                    className={`mt-3 rounded-lg border p-3.5 text-xs ${
                      vcAuditResult.valid
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100'
                        : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100'
                    }`}
                  >
                    <div className="font-bold">{vcAuditResult.reason}</div>
                    <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                      <div>Schema JSON-LD: {vcAuditResult.checks.schemaValid ? '✓ PASS' : '✕ FAIL'}</div>
                      <div>Senate Checksum: {vcAuditResult.checks.sealValid ? '✓ PASS' : '✕ FAIL'}</div>
                      <div>SHA-256 Digest: {vcAuditResult.checks.sha256Valid ? '✓ PASS' : '✕ FAIL'}</div>
                      <div>ECDSA P-256 Sig: {vcAuditResult.checks.ecdsaValid ? '✓ PASS' : '✕ FAIL'}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Local Serial Registry Search */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quick Lookup by Serial Number (Local Senate Registry)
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
                            ? `VALID CREDENTIAL · ${verifyTargetRecord.honoursClass}`
                            : 'WARNING · Seal signature mismatch detected'}
                        </div>
                        <div className="mt-1">
                          Candidate: {verifyTargetRecord.studentName} · Track: {verifyTargetRecord.languageName} · Score: {verifyTargetRecord.scorePercent}% · {verifyTargetRecord.ectsCredits} ECTS · Date: {verifyTargetRecord.issuedDate}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                        No certificate matching that serial ID was found in this browser’s local registry. Paste its `.vc.json` payload above for stateless cryptographic verification.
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
                    No exam-verified diplomas issued yet. Complete the 10-question Honors assessment (≥80%) to mint an ECDSA P-256 verifiable credential.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {issuedRegistry.map((item) => (
                      <button
                        key={item.serial}
                        type="button"
                        onClick={() => {
                          setVerifySerialInput(item.serial);
                          const matchVc = vcRegistry[item.serial];
                          if (matchVc) setVerifyVcInput(JSON.stringify(matchVc, null, 2));
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.studentName} — {item.languageName} ({item.scorePercent}% · {item.honoursClass})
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
