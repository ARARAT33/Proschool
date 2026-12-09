import type { ProgrammingLanguage } from '../types/proschool';
import { crc32Hash, fnv1a64Hex } from './toolEngine';

export interface ExamQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  domain: string;
  bloomLevel: string;
  weightPoints: number;
}

export interface ExamDetail {
  questionId: string;
  domain: string;
  chosenIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface ExamGradeResult {
  total: number;
  correctCount: number;
  percentage: number;
  passed: boolean;
  gradeLabel: string;
  honoursClass: string;
  domainBreakdown: { domain: string; correct: number; total: number }[];
  details: ExamDetail[];
}

export interface TranscriptModuleEntry {
  stepNumber: number;
  title: string;
  ectsCredits: number;
  bloomLevel: string;
  status: 'Verified' | 'Completed';
}

export interface CertificateRecord {
  serial: string;
  credentialId: string;
  studentName: string;
  languageId: string;
  languageName: string;
  scorePercent: number;
  honoursClass: string;
  ectsCredits: number;
  studyHours: number;
  completedCount: number;
  totalLessons: number;
  issuedDate: string;
  examPassed: boolean;
  sealSignature: string;
  transcriptModules?: TranscriptModuleEntry[];
}

export interface AcademicVerifiableCredential {
  '@context': string[];
  id: string;
  type: string[];
  issuer: {
    id: string;
    name: string;
    standardAlignment: string;
    cryptographicSuite: string;
  };
  issuanceDate: string;
  credentialSubject: {
    id: string;
    name: string;
    courseId: string;
    courseName: string;
    scorePercent: number;
    honoursClassification: string;
    ectsCredits: number;
    guidedStudyHours: number;
    completedModules: number;
    totalModules: number;
    examPassed: boolean;
    serialNumber: string;
    transcript: TranscriptModuleEntry[];
  };
  proof: {
    type: 'EcdsaSecp256r1Signature2019';
    created: string;
    proofPurpose: 'assertionMethod';
    sealSignature: string;
    sha256Digest: string;
    publicKeyFingerprint: string;
    publicKeyJwk: JsonWebKey;
    signatureValue: string;
  };
}

export interface VerifiableCredentialAuditResult {
  valid: boolean;
  reason: string;
  checks: {
    schemaValid: boolean;
    sealValid: boolean;
    sha256Valid: boolean;
    ecdsaValid: boolean;
  };
  credential?: AcademicVerifiableCredential;
}

function rotateOptions(
  options: string[],
  correctIndex: number,
  seedShift: number
): { options: string[]; correctIndex: number } {
  const len = options.length;
  if (len <= 1) return { options, correctIndex };
  const shift = ((seedShift % len) + len) % len;
  const rotated = options.map((_, i) => options[(i + shift) % len]);
  const newCorrect = (((correctIndex - shift) % len) + len) % len;
  return { options: rotated, correctIndex: newCorrect };
}

export function classifyHonours(percentage: number, passed: boolean): string {
  if (passed && percentage >= 90) return 'First-Class Honours (Distinction)';
  if (passed && percentage >= 80) return 'Upper Second-Class Honours (2:1)';
  if (percentage >= 70) return 'Merit Review (<80% Exam Threshold)';
  return 'Needs Curriculum Review (<80%)';
}

export function generateLanguageExam(language: ProgrammingLanguage): ExamQuestion[] {
  const questions: ExamQuestion[] = [];
  const baseSeed = language.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);

  const sampleMeta: { idx: number; domain: string; bloom: string }[] = [
    { idx: 0, domain: 'Toolchain & Execution', bloom: 'Level 1 · Remember' },
    { idx: 2, domain: 'Control Flow & Invariants', bloom: 'Level 3 · Apply' },
    { idx: 4, domain: 'Data Structures & Big-O', bloom: 'Level 4 · Analyze' },
    { idx: 6, domain: 'I/O & Wire Serialization', bloom: 'Level 4 · Integrate' },
    { idx: 8, domain: 'Testing & AppSec', bloom: 'Level 5 · Evaluate' },
  ];

  sampleMeta.forEach(({ idx, domain, bloom }, qNum) => {
    const lesson = language.lessons[idx] ?? language.lessons[0];
    if (!lesson) return;
    const rotated = rotateOptions(
      lesson.quizOptions,
      lesson.quizCorrectIndex,
      baseSeed + qNum + 1
    );
    questions.push({
      id: `${language.id}-exam-lesson-${qNum + 1}`,
      prompt: lesson.quizQuestion,
      options: rotated.options,
      correctIndex: rotated.correctIndex,
      explanation: `Module ${lesson.stepNumber} (${lesson.ectsCredits ?? 0.6} ECTS): ${lesson.summary}`,
      domain,
      bloomLevel: lesson.bloomLevel ?? bloom,
      weightPoints: 10,
    });
  });

  // Q6: Extension & package manager
  {
    const correct = `.${language.fileExtension} · ${language.packageManager}`;
    const rawOpts = [
      correct,
      '.bin · WinRAR CLI',
      '.tmp · Notepad Build',
      '.dat · FTP Transfer',
    ];
    const rot = rotateOptions(rawOpts, 0, baseSeed + 2);
    questions.push({
      id: `${language.id}-exam-toolchain`,
      prompt: `Which source file extension and package/toolchain manager are canonical for ${language.name}?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `${language.name} units resolve via .${language.fileExtension} files and the ${language.packageManager} ecosystem.`,
      domain: 'Toolchain & Environment',
      bloomLevel: 'Level 2 · Understand',
      weightPoints: 10,
    });
  }

  // Q7: Code Snippet Analysis
  {
    const snippet = language.lessons[2]?.starterCode ?? language.lessons[0]?.starterCode ?? '';
    const rawOpts = [
      'Executes structured iteration or deterministic state transformation',
      'Formats the host machine hard drive partition',
      'Disables all active network interfaces',
      'Compiles exclusively binary JPEG image files',
    ];
    const rot = rotateOptions(rawOpts, 0, baseSeed + 3);
    questions.push({
      id: `${language.id}-exam-code`,
      prompt: `Inspect the ${language.name} program fragment below. What deterministic behavior does it execute?`,
      codeSnippet: snippet,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: 'Demonstrates bounded iteration invariants and deterministic runtime evaluation.',
      domain: 'Code Trace & Semantics',
      bloomLevel: 'Level 4 · Analyze',
      weightPoints: 10,
    });
  }

  // Q8: Paradigm & Category
  {
    const correct = `${language.paradigm} (${language.categoryLabel})`;
    const rawOpts = [
      correct,
      'Mechanical dot-matrix printer ink control only',
      'Analog AM/FM radio frequency modulation exclusively',
      'Manual bitmap raster brush painting utility',
    ];
    const rot = rotateOptions(rawOpts, 0, baseSeed + 1);
    questions.push({
      id: `${language.id}-exam-paradigm`,
      prompt: `Which computational paradigm and engineering track define ${language.name} (${language.year})?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `${language.name} is classified under ${language.categoryLabel} employing ${language.paradigm}.`,
      domain: 'Language Architecture',
      bloomLevel: 'Level 2 · Classify',
      weightPoints: 10,
    });
  }

  // Q9: CLI Install / Run Command
  {
    const rawOpts = [
      language.installCommand,
      'rm -rf / --no-preserve-root',
      'format c: /q /y',
      'chmod 000 /etc/shadow',
    ];
    const rot = rotateOptions(rawOpts, 0, baseSeed + 2);
    questions.push({
      id: `${language.id}-exam-cli`,
      prompt: `Which CLI command safely initializes or installs the ${language.name} environment?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `Verified non-destructive setup command: ${language.installCommand}`,
      domain: 'Environment Provisioning',
      bloomLevel: 'Level 3 · Apply',
      weightPoints: 10,
    });
  }

  // Q10: AppSec & Production Engineering
  {
    const rawOpts = [
      'Strict input validation, automated unit tests, and dependency auditing',
      'Hardcoding credentials and API keys directly in source files',
      'Swallowing exceptions silently and disabling TLS/HTTPS verification',
      'Running production daemons as root without firewall rules',
    ];
    const rot = rotateOptions(rawOpts, 0, baseSeed + 3);
    questions.push({
      id: `${language.id}-exam-security`,
      prompt: `Which engineering discipline is mandatory for production-grade ${language.name} services?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: 'Boundary validation, automated AAA testing, and secret isolation form the production security baseline.',
      domain: 'Production Reliability & AppSec',
      bloomLevel: 'Level 5 · Evaluate',
      weightPoints: 10,
    });
  }

  return questions;
}

export function gradeExam(
  questions: ExamQuestion[],
  answers: Record<string, number>
): ExamGradeResult {
  let correctCount = 0;
  const domainMap = new Map<string, { correct: number; total: number }>();

  const details: ExamDetail[] = questions.map((q) => {
    const chosen = answers[q.id] ?? null;
    const isCorrect = chosen !== null && chosen === q.correctIndex;
    if (isCorrect) correctCount++;

    const entry = domainMap.get(q.domain) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (isCorrect) entry.correct += 1;
    domainMap.set(q.domain, entry);

    return {
      questionId: q.id,
      domain: q.domain,
      chosenIndex: chosen,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const total = questions.length || 1;
  const percentage = Math.round((correctCount / total) * 100);
  const passed = percentage >= 80;
  const honoursClass = classifyHonours(percentage, passed);
  const gradeLabel = honoursClass;

  return {
    total,
    correctCount,
    percentage,
    passed,
    gradeLabel,
    honoursClass,
    domainBreakdown: Array.from(domainMap.entries()).map(([domain, counts]) => ({
      domain,
      correct: counts.correct,
      total: counts.total,
    })),
    details,
  };
}

const SEAL_SALT = 'PROSCHOOL-ACADEMIC-SENATE-SEAL-V3-2026';

export function buildTranscriptFromLanguage(
  language: ProgrammingLanguage,
  examPassed: boolean
): TranscriptModuleEntry[] {
  return language.lessons.map((l) => ({
    stepNumber: l.stepNumber,
    title: l.title,
    ectsCredits: l.ectsCredits ?? 0.6,
    bloomLevel: l.bloomLevel ?? 'Core Engineering',
    status: examPassed ? 'Verified' : 'Completed',
  }));
}

export function computeCertificateSeal(params: {
  studentName: string;
  languageId: string;
  languageName: string;
  shortCode: string;
  scorePercent: number;
  completedCount: number;
  totalLessons: number;
  issuedDate: string;
  examPassed: boolean;
  ectsCredits?: number;
  studyHours?: number;
  transcriptModules?: TranscriptModuleEntry[];
}): CertificateRecord {
  const cleanName = params.studentName.trim() || 'Learner';
  const ectsCredits = Number((params.ectsCredits ?? 6.0).toFixed(1));
  const studyHours = params.studyHours ?? 42;
  const honoursClass = classifyHonours(params.scorePercent, params.examPassed);

  const canonicalPayload = [
    cleanName,
    params.languageId,
    params.scorePercent,
    params.completedCount,
    params.issuedDate,
    ectsCredits.toFixed(1),
    params.examPassed ? 'OFFICIAL' : 'PRACTICE',
    SEAL_SALT,
  ].join('|');

  const crc = crc32Hash(canonicalPayload).toUpperCase();
  const fnv = fnv1a64Hex(canonicalPayload).toUpperCase();
  const serial = `PS-2026-${params.shortCode.toUpperCase()}-${crc}`;
  const sealSignature = `${crc}-${fnv.slice(0, 12)}`;
  const credentialId = `urn:uuid:proschool-${crc.toLowerCase()}-${fnv.slice(0, 8).toLowerCase()}`;

  return {
    serial,
    credentialId,
    studentName: cleanName,
    languageId: params.languageId,
    languageName: params.languageName,
    scorePercent: params.scorePercent,
    honoursClass,
    ectsCredits,
    studyHours,
    completedCount: params.completedCount,
    totalLessons: params.totalLessons,
    issuedDate: params.issuedDate,
    examPassed: params.examPassed,
    sealSignature,
    transcriptModules: params.transcriptModules,
  };
}

export function verifyCertificateSeal(record: CertificateRecord): boolean {
  const ects = Number((record.ectsCredits ?? 6.0).toFixed(1));
  const canonicalPayload = [
    record.studentName.trim() || 'Learner',
    record.languageId,
    record.scorePercent,
    record.completedCount,
    record.issuedDate,
    ects.toFixed(1),
    record.examPassed ? 'OFFICIAL' : 'PRACTICE',
    SEAL_SALT,
  ].join('|');

  const expectedCrc = crc32Hash(canonicalPayload).toUpperCase();
  const expectedFnv = fnv1a64Hex(canonicalPayload).toUpperCase();
  const expectedSig = `${expectedCrc}-${expectedFnv.slice(0, 12)}`;
  return record.sealSignature === expectedSig;
}

// ---------- W3C Verifiable Credential + Real WebCrypto ECDSA P-256 / SHA-256 ----------

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(bin);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest)).toUpperCase();
}

export interface SenateSigningKeys {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

export async function generateSenateSigningKeyPair(): Promise<SenateSigningKeys> {
  const pair = await globalThis.crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const publicKeyJwk = await globalThis.crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateKeyJwk = await globalThis.crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKeyJwk, privateKeyJwk };
}

export function canonicalVcSubjectString(subject: AcademicVerifiableCredential['credentialSubject'], issuanceDate: string): string {
  return JSON.stringify({
    name: subject.name,
    courseId: subject.courseId,
    courseName: subject.courseName,
    scorePercent: subject.scorePercent,
    honoursClassification: subject.honoursClassification,
    ectsCredits: Number(subject.ectsCredits.toFixed(1)),
    guidedStudyHours: subject.guidedStudyHours,
    completedModules: subject.completedModules,
    totalModules: subject.totalModules,
    examPassed: subject.examPassed,
    serialNumber: subject.serialNumber,
    issuanceDate,
  });
}

export async function issueVerifiableCredential(
  record: CertificateRecord,
  keys: SenateSigningKeys
): Promise<AcademicVerifiableCredential> {
  const issuanceIso = `${record.issuedDate}T00:00:00Z`;
  const subject: AcademicVerifiableCredential['credentialSubject'] = {
    id: `urn:proschool:scholar:${crc32Hash(record.studentName).toLowerCase()}`,
    name: record.studentName,
    courseId: record.languageId,
    courseName: record.languageName,
    scorePercent: record.scorePercent,
    honoursClassification: record.honoursClass,
    ectsCredits: record.ectsCredits,
    guidedStudyHours: record.studyHours,
    completedModules: record.completedCount,
    totalModules: record.totalLessons,
    examPassed: record.examPassed,
    serialNumber: record.serial,
    transcript: record.transcriptModules ?? [],
  };

  const canonicalMessage = canonicalVcSubjectString(subject, issuanceIso);
  const sha256Digest = await sha256Hex(canonicalMessage);
  const pubFingerprint = (await sha256Hex(JSON.stringify({ x: keys.publicKeyJwk.x, y: keys.publicKeyJwk.y, crv: keys.publicKeyJwk.crv }))).slice(0, 24);

  const privKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    keys.privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await globalThis.crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privKey,
    new TextEncoder().encode(canonicalMessage)
  );
  const signatureValue = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return {
    '@context': [
      'https://www.w3.org/2018/credentials/v1',
      'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json',
    ],
    id: record.credentialId,
    type: ['VerifiableCredential', 'OpenBadgeCredential', 'AcademicEngineeringDiploma'],
    issuer: {
      id: 'did:web:senate.proschool.academy',
      name: 'PROSCHOOL Academic Senate · Faculty of Computer Science & Engineering',
      standardAlignment: 'Bologna ECTS (6.0 Credits) & Oxbridge Honours Grading Alignment (Independent Open Credential)',
      cryptographicSuite: 'ECDSA P-256 + SHA-256 (WebCrypto W3C Standard)',
    },
    issuanceDate: issuanceIso,
    credentialSubject: subject,
    proof: {
      type: 'EcdsaSecp256r1Signature2019',
      created: new Date().toISOString(),
      proofPurpose: 'assertionMethod',
      sealSignature: record.sealSignature,
      sha256Digest,
      publicKeyFingerprint: pubFingerprint,
      publicKeyJwk: {
        kty: keys.publicKeyJwk.kty,
        crv: keys.publicKeyJwk.crv,
        x: keys.publicKeyJwk.x,
        y: keys.publicKeyJwk.y,
        ext: true,
        key_ops: ['verify'],
      },
      signatureValue,
    },
  };
}

export async function verifyVerifiableCredentialJson(
  rawInput: string | AcademicVerifiableCredential
): Promise<VerifiableCredentialAuditResult> {
  let vc: AcademicVerifiableCredential;
  try {
    vc = typeof rawInput === 'string' ? (JSON.parse(rawInput) as AcademicVerifiableCredential) : rawInput;
  } catch {
    return {
      valid: false,
      reason: 'Malformed JSON payload — unable to parse Verifiable Credential.',
      checks: { schemaValid: false, sealValid: false, sha256Valid: false, ecdsaValid: false },
    };
  }

  const schemaValid = Boolean(
    vc &&
      Array.isArray(vc['@context']) &&
      vc.credentialSubject &&
      vc.credentialSubject.serialNumber &&
      vc.proof &&
      vc.proof.publicKeyJwk &&
      vc.proof.signatureValue &&
      vc.proof.sha256Digest &&
      vc.issuanceDate
  );

  if (!schemaValid) {
    return {
      valid: false,
      reason: 'Incomplete W3C Verifiable Credential structure or missing cryptographic proof block.',
      checks: { schemaValid: false, sealValid: false, sha256Valid: false, ecdsaValid: false },
    };
  }

  const s = vc.credentialSubject;
  const issuedDate = vc.issuanceDate.slice(0, 10);
  const sealValid = verifyCertificateSeal({
    serial: s.serialNumber,
    credentialId: vc.id,
    studentName: s.name,
    languageId: s.courseId,
    languageName: s.courseName,
    scorePercent: s.scorePercent,
    honoursClass: s.honoursClassification,
    ectsCredits: s.ectsCredits,
    studyHours: s.guidedStudyHours,
    completedCount: s.completedModules,
    totalLessons: s.totalModules,
    issuedDate,
    examPassed: s.examPassed,
    sealSignature: vc.proof.sealSignature,
  });

  const canonicalMessage = canonicalVcSubjectString(s, vc.issuanceDate);
  let sha256Valid = false;
  let ecdsaValid = false;

  try {
    const computedSha = await sha256Hex(canonicalMessage);
    sha256Valid = computedSha === vc.proof.sha256Digest;

    const pubKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      vc.proof.publicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlToBytes(vc.proof.signatureValue);
    const payloadBytes = new TextEncoder().encode(canonicalMessage);
    ecdsaValid = await globalThis.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      payloadBytes
    );
  } catch {
    ecdsaValid = false;
  }

  const valid = schemaValid && sealValid && sha256Valid && ecdsaValid;
  const reason = valid
    ? 'CRYPTOGRAPHICALLY VERIFIED · SHA-256 Digest, Senate Seal & ECDSA P-256 Signature are 100% authentic.'
    : !sha256Valid
      ? 'TAMPER ALERT · SHA-256 payload digest mismatch — credential subject fields were altered after issuance.'
      : !ecdsaValid
        ? 'TAMPER ALERT · ECDSA P-256 asymmetric signature verification failed.'
        : 'TAMPER ALERT · Academic Senate Seal checksum mismatch.';

  return {
    valid,
    reason,
    checks: { schemaValid, sealValid, sha256Valid, ecdsaValid },
    credential: vc,
  };
}
