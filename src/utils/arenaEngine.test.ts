import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_PROBLEMS, judgeAlgorithmSolution } from './arenaEngine';

test('Every Algorithm Arena problem optimal solution passes 100% of its test suite', () => {
  assert.equal(ARENA_PROBLEMS.length, 12);
  for (const problem of ARENA_PROBLEMS) {
    const res = judgeAlgorithmSolution(problem, problem.optimalSolution);
    assert.equal(res.accepted, true, `Expected ${problem.id} optimal solution to pass`);
    assert.equal(res.passedCount, problem.testCases.length);
  }
});

test('Algorithm judge catches wrong answers and missing function definitions cleanly', () => {
  const twoSum = ARENA_PROBLEMS[0];
  const wrongRes = judgeAlgorithmSolution(twoSum, 'function twoSum() { return [99, 99]; }');
  assert.equal(wrongRes.accepted, false);
  assert.equal(wrongRes.passedCount, 0);
  assert.equal(wrongRes.outcomes[0].actualStr, '[99,99]');

  const missingFn = judgeAlgorithmSolution(twoSum, 'function wrongName() {}');
  assert.equal(missingFn.accepted, false);
  assert.ok(missingFn.compileError?.includes('twoSum'));
});
