import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditSecurityHeaders,
  buildDemoJwt,
  computeBitAvalanchePercent,
  computeSqlJoinPreview,
  generateSortingTrace,
} from './visualizerEngine';

test('computeSqlJoinPreview produces accurate INNER, LEFT, and RIGHT joins', () => {
  const inner = computeSqlJoinPreview('INNER');
  assert.equal(inner.length, 3);
  assert.ok(inner.every((r) => r.matched));

  const left = computeSqlJoinPreview('LEFT');
  assert.equal(left.length, 4);
  const goRow = left.find((r) => r.langName === 'Go');
  assert.equal(goRow?.framework, null);
  assert.equal(goRow?.matched, false);

  const right = computeSqlJoinPreview('RIGHT');
  assert.equal(right.length, 4);
  const elixirRow = right.find((r) => r.framework === 'Phoenix');
  assert.equal(elixirRow?.langName, 'NULL');
});

test('generateSortingTrace sorts array completely for bubble, selection, insertion', () => {
  const input = [42, 12, 88, 7, 25];
  for (const algo of ['bubble', 'selection', 'insertion'] as const) {
    const trace = generateSortingTrace(input, algo);
    assert.ok(trace.length > 0);
    const finalArr = trace[trace.length - 1].array;
    assert.deepEqual(finalArr, [7, 12, 25, 42, 88]);
  }
});

test('computeBitAvalanchePercent computes differing bit ratio', () => {
  assert.equal(computeBitAvalanchePercent('ff', 'ff'), 0);
  assert.equal(computeBitAvalanchePercent('00', 'ff'), 100);
  const mid = computeBitAvalanchePercent('a5', '5a');
  assert.equal(mid, 100);
});

test('auditSecurityHeaders scores A+ when all protections are enabled and F when disabled', () => {
  const strong = auditSecurityHeaders({
    csp: true,
    hsts: true,
    xFrameOptions: true,
    noSniff: true,
    strictCors: true,
  });
  assert.equal(strong.grade, 'A+');
  assert.equal(strong.score, 100);

  const weak = auditSecurityHeaders({
    csp: false,
    hsts: false,
    xFrameOptions: false,
    noSniff: false,
    strictCors: false,
  });
  assert.equal(weak.grade, 'F');
  assert.equal(weak.score, 0);
});

test('buildDemoJwt detects alg:none and tampered HS256 tokens', () => {
  const valid = buildDemoJwt({ sub: '101', role: 'student' }, 'HS256', false);
  assert.equal(valid.signatureValid, true);

  const forged = buildDemoJwt({ sub: '101', role: 'admin' }, 'HS256', true);
  assert.equal(forged.signatureValid, false);

  const noneAlg = buildDemoJwt({ sub: '101', role: 'admin' }, 'none', false);
  assert.equal(noneAlg.signatureValid, false);
  assert.ok(noneAlg.token.endsWith('.'));
});
