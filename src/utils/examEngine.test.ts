import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import {
  computeCertificateSeal,
  generateLanguageExam,
  gradeExam,
  verifyCertificateSeal,
} from './examEngine';

test('generateLanguageExam builds 10 valid multi-choice questions for any language', () => {
  const py = LANGUAGES_CATALOG.find((l) => l.id === 'python')!;
  const rust = LANGUAGES_CATALOG.find((l) => l.id === 'rust')!;
  const astro = LANGUAGES_CATALOG.find((l) => l.id === 'astro')!;

  for (const lang of [py, rust, astro]) {
    const qs = generateLanguageExam(lang);
    assert.equal(qs.length, 10);
    for (const q of qs) {
      assert.ok(q.prompt.length > 5);
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    }
  }
});

test('gradeExam accurately distinguishes pass (>=80%) and fail (<80%)', () => {
  const py = LANGUAGES_CATALOG.find((l) => l.id === 'python')!;
  const qs = generateLanguageExam(py);

  const allCorrect: Record<string, number> = {};
  qs.forEach((q) => {
    allCorrect[q.id] = q.correctIndex;
  });
  const passRes = gradeExam(qs, allCorrect);
  assert.equal(passRes.percentage, 100);
  assert.equal(passRes.passed, true);

  const partialAnswers: Record<string, number> = {};
  qs.forEach((q, idx) => {
    partialAnswers[q.id] = idx < 5 ? q.correctIndex : (q.correctIndex + 1) % 4;
  });
  const failRes = gradeExam(qs, partialAnswers);
  assert.equal(failRes.percentage, 50);
  assert.equal(failRes.passed, false);
});

test('computeCertificateSeal and verifyCertificateSeal detect authentic vs tampered records', () => {
  const cert = computeCertificateSeal({
    studentName: 'Ararat Avetisyan',
    languageId: 'python',
    languageName: 'Python',
    shortCode: 'PY',
    scorePercent: 90,
    completedCount: 10,
    totalLessons: 10,
    issuedDate: '2026-12-05',
    examPassed: true,
  });

  assert.ok(cert.serial.startsWith('PS-2026-PY-'));
  assert.equal(verifyCertificateSeal(cert), true);

  // Tamper student score -> must fail seal verification
  const tampered = { ...cert, scorePercent: 100 };
  assert.equal(verifyCertificateSeal(tampered), false);
});
