import type { ProgrammingLanguage } from '../types/proschool';
import { crc32Hash, fnv1a64Hex } from './toolEngine';

export interface ExamQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExamDetail {
  questionId: string;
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
  details: ExamDetail[];
}

export interface CertificateRecord {
  serial: string;
  studentName: string;
  languageId: string;
  languageName: string;
  scorePercent: number;
  completedCount: number;
  totalLessons: number;
  issuedDate: string;
  examPassed: boolean;
  sealSignature: string;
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
  const newCorrect = ((correctIndex - shift) % len + len) % len;
  return { options: rotated, correctIndex: newCorrect };
}

export function generateLanguageExam(language: ProgrammingLanguage): ExamQuestion[] {
  const questions: ExamQuestion[] = [];
  const baseSeed = language.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);

  // 5 questions from the curriculum lessons (rotated cleanly so answers aren't predictable)
  const sampleIndices = [0, 2, 4, 6, 8];
  sampleIndices.forEach((idx, qNum) => {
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
      explanation: `Lesson ${lesson.stepNumber}: ${lesson.summary}`,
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
      prompt: `Which source file extension and package/toolchain manager are standard for ${language.name}?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `${language.name} projects use the .${language.fileExtension} file extension and ${language.packageManager} toolchain.`,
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
      prompt: `Inspect the ${language.name} snippet below. What computational task does it perform?`,
      codeSnippet: snippet,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: 'This snippet demonstrates controlled iteration and structured data evaluation.',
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
      prompt: `Which programming paradigm and engineering domain define ${language.name} (${language.year})?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `${language.name} belongs to ${language.categoryLabel} using the ${language.paradigm} paradigm.`,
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
      prompt: `Which CLI command safely installs or initializes the ${language.name} environment?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: `The official safe setup command is: ${language.installCommand}`,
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
      prompt: `Which engineering discipline is mandatory for production ${language.name} applications?`,
      options: rot.options,
      correctIndex: rot.correctIndex,
      explanation: 'Input validation, automated testing, and secret isolation form the baseline of production reliability.',
    });
  }

  return questions;
}

export function gradeExam(
  questions: ExamQuestion[],
  answers: Record<string, number>
): ExamGradeResult {
  let correctCount = 0;
  const details: ExamDetail[] = questions.map((q) => {
    const chosen = answers[q.id] ?? null;
    const isCorrect = chosen !== null && chosen === q.correctIndex;
    if (isCorrect) correctCount++;
    return {
      questionId: q.id,
      chosenIndex: chosen,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const total = questions.length || 1;
  const percentage = Math.round((correctCount / total) * 100);
  const passed = percentage >= 80;
  const gradeLabel =
    percentage >= 90
      ? 'With Distinction'
      : passed
        ? 'Verified Pass'
        : 'Needs Review (<80%)';

  return {
    total,
    correctCount,
    percentage,
    passed,
    gradeLabel,
    details,
  };
}

const SEAL_SALT = 'PROSCHOOL-ACADEMY-SEAL-V2-2026';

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
}): CertificateRecord {
  const cleanName = params.studentName.trim() || 'Learner';
  const canonicalPayload = [
    cleanName,
    params.languageId,
    params.scorePercent,
    params.completedCount,
    params.issuedDate,
    params.examPassed ? 'OFFICIAL' : 'PRACTICE',
    SEAL_SALT,
  ].join('|');

  const crc = crc32Hash(canonicalPayload).toUpperCase();
  const fnv = fnv1a64Hex(canonicalPayload).toUpperCase();
  const serial = `PS-2026-${params.shortCode.toUpperCase()}-${crc}`;
  const sealSignature = `${crc}-${fnv.slice(0, 12)}`;

  return {
    serial,
    studentName: cleanName,
    languageId: params.languageId,
    languageName: params.languageName,
    scorePercent: params.scorePercent,
    completedCount: params.completedCount,
    totalLessons: params.totalLessons,
    issuedDate: params.issuedDate,
    examPassed: params.examPassed,
    sealSignature,
  };
}

export function verifyCertificateSeal(record: CertificateRecord): boolean {
  const canonicalPayload = [
    record.studentName.trim() || 'Learner',
    record.languageId,
    record.scorePercent,
    record.completedCount,
    record.issuedDate,
    record.examPassed ? 'OFFICIAL' : 'PRACTICE',
    SEAL_SALT,
  ].join('|');

  const expectedCrc = crc32Hash(canonicalPayload).toUpperCase();
  const expectedFnv = fnv1a64Hex(canonicalPayload).toUpperCase();
  const expectedSig = `${expectedCrc}-${expectedFnv.slice(0, 12)}`;
  return record.sealSignature === expectedSig;
}
