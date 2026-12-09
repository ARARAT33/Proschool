import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import { runMultiLanguageScript } from './codeRunner';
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
} from './examEngine';

test('generateLanguageExam builds 10 domain-tagged multi-choice questions for any language', () => {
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
      assert.ok(q.domain.length > 2);
      assert.ok(q.bloomLevel.length > 2);
    }
  }
});

test('dense academic lesson architecture supplies 6.0 ECTS, deep theory, pitfalls, and runnable scripts across tracks', () => {
  const py = LANGUAGES_CATALOG.find((l) => l.id === 'python')!;
  const sql = LANGUAGES_CATALOG.find((l) => l.id === 'sql')!;
  const rust = LANGUAGES_CATALOG.find((l) => l.id === 'rust')!;

  for (const lang of [py, sql, rust]) {
    const totalEcts = Number(lang.lessons.reduce((s, l) => s + (l.ectsCredits ?? 0), 0).toFixed(1));
    assert.equal(totalEcts, 6.0);
    for (const lesson of lang.lessons) {
      assert.ok((lesson.deepTheory?.length ?? 0) >= 2);
      assert.ok((lesson.workedWalkthrough?.length ?? 0) >= 4);
      assert.ok((lesson.commonPitfalls?.length ?? 0) >= 2);
      assert.ok(lesson.timeComplexity && lesson.timeComplexity.length > 5);
      assert.ok(lesson.memoryModel && lesson.memoryModel.length > 5);
      assert.ok(lesson.practiceChallenge && lesson.practiceChallenge.acceptanceCriteria.length >= 3);
      if (lang.runnerMode === 'script') {
        const res = runMultiLanguageScript(lesson.starterCode, lang.id);
        assert.equal(res.success, true, `Expected ${lang.id} step ${lesson.stepNumber} to execute cleanly: ${res.stderr.join(', ')}`);
      }
    }
  }
});

test('gradeExam accurately distinguishes Honours tiers and pass (>=80%) vs fail (<80%)', () => {
  const py = LANGUAGES_CATALOG.find((l) => l.id === 'python')!;
  const qs = generateLanguageExam(py);

  const allCorrect: Record<string, number> = {};
  qs.forEach((q) => {
    allCorrect[q.id] = q.correctIndex;
  });
  const passRes = gradeExam(qs, allCorrect);
  assert.equal(passRes.percentage, 100);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.honoursClass, 'First-Class Honours (Distinction)');
  assert.ok(passRes.domainBreakdown.length >= 6);

  const eightCorrect: Record<string, number> = {};
  qs.forEach((q, idx) => {
    eightCorrect[q.id] = idx < 8 ? q.correctIndex : (q.correctIndex + 1) % 4;
  });
  const upperSecond = gradeExam(qs, eightCorrect);
  assert.equal(upperSecond.percentage, 80);
  assert.equal(upperSecond.passed, true);
  assert.equal(upperSecond.honoursClass, 'Upper Second-Class Honours (2:1)');

  const partialAnswers: Record<string, number> = {};
  qs.forEach((q, idx) => {
    partialAnswers[q.id] = idx < 5 ? q.correctIndex : (q.correctIndex + 1) % 4;
  });
  const failRes = gradeExam(qs, partialAnswers);
  assert.equal(failRes.percentage, 50);
  assert.equal(failRes.passed, false);
  assert.equal(classifyHonours(50, false), 'Needs Curriculum Review (<80%)');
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
    issuedDate: '2026-12-08',
    examPassed: true,
    ectsCredits: 6.0,
    studyHours: 42,
  });

  assert.ok(cert.serial.startsWith('PS-2026-PY-'));
  assert.equal(cert.honoursClass, 'First-Class Honours (Distinction)');
  assert.equal(verifyCertificateSeal(cert), true);

  const tampered = { ...cert, scorePercent: 100 };
  assert.equal(verifyCertificateSeal(tampered), false);
});

test('WebCrypto ECDSA P-256 + SHA-256 W3C Verifiable Credential signs cleanly and rejects any tampering', async () => {
  const py = LANGUAGES_CATALOG.find((l) => l.id === 'python')!;
  const keys = await generateSenateSigningKeyPair();
  const cert = computeCertificateSeal({
    studentName: 'Ani Petrosyan',
    languageId: py.id,
    languageName: py.name,
    shortCode: py.shortCode,
    scorePercent: 95,
    completedCount: 10,
    totalLessons: 10,
    issuedDate: '2026-12-08',
    examPassed: true,
    ectsCredits: 6.0,
    studyHours: 42,
    transcriptModules: buildTranscriptFromLanguage(py, true),
  });

  const vc = await issueVerifiableCredential(cert, keys);
  const validAudit = await verifyVerifiableCredentialJson(JSON.stringify(vc));
  assert.equal(validAudit.valid, true);
  assert.equal(validAudit.checks.schemaValid, true);
  assert.equal(validAudit.checks.sealValid, true);
  assert.equal(validAudit.checks.sha256Valid, true);
  assert.equal(validAudit.checks.ecdsaValid, true);

  // Tamper student name -> must fail SHA-256 & ECDSA immediately
  const tamperedName = {
    ...vc,
    credentialSubject: { ...vc.credentialSubject, name: 'Modified Name' },
  };
  const failNameAudit = await verifyVerifiableCredentialJson(tamperedName);
  assert.equal(failNameAudit.valid, false);
  assert.equal(failNameAudit.checks.sha256Valid, false);
  assert.equal(failNameAudit.checks.ecdsaValid, false);

  // Tamper signature only -> SHA-256 matches, ECDSA must fail
  const tamperedSig = {
    ...vc,
    proof: { ...vc.proof, signatureValue: vc.proof.signatureValue.slice(0, -4) + 'AAAA' },
  };
  const failSigAudit = await verifyVerifiableCredentialJson(tamperedSig);
  assert.equal(failSigAudit.valid, false);
  assert.equal(failSigAudit.checks.ecdsaValid, false);
});
