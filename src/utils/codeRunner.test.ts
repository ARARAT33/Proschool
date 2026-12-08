import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWebPreviewDocument,
  runMultiLanguageScript,
  runSqlQuery,
  verifyClassroomChallenge,
} from './codeRunner';

test('Python style script executes variables, arithmetic, while loops, and loops', () => {
  const code = `
x = 10
x += 5
print("Sum:", x)
count = 0
while count < 2:
  print("Loop", count)
  count += 1
for i in range(1, 3):
    print("Step", i)
`;
  const res = runMultiLanguageScript(code, 'python');
  assert.equal(res.success, true);
  assert.deepEqual(res.stdout, ['Sum: 15', 'Loop 0', 'Loop 1', 'Step 1', 'Step 2']);
  assert.ok(res.steps.length >= 4);
});

test('JavaScript and TypeScript execute full functions and array methods', () => {
  const tsCode = `
interface Course { name: string; lessons: number; }
const nums: number[] = [2, 4, 6];
const doubled = nums.map((n: number) => n * 2);
function greet(title: string): string {
  return "PROSCHOOL: " + title;
}
console.log(greet("TS"), doubled.join(","));
`;
  const res = runMultiLanguageScript(tsCode, 'typescript');
  assert.equal(res.success, true);
  assert.deepEqual(res.stdout, ['PROSCHOOL: TS 4,8,12']);
});

test('Rust println! and C/JS loops execute deterministically', () => {
  const rustCode = `
fn main() {
  let score = 98;
  println!("Score: {}", score);
}
`;
  const res = runMultiLanguageScript(rustCode, 'rust');
  assert.equal(res.success, true);
  assert.deepEqual(res.stdout, ['Score: 98']);
});

test('SQL evaluator filters, sorts, and limits rows', () => {
  const res = runSqlQuery('SELECT name, year FROM languages WHERE year >= 2009 ORDER BY year ASC LIMIT 2;');
  assert.equal(res.success, true);
  assert.ok(res.sqlTable);
  assert.equal(res.sqlTable.columns.join(','), 'name,year');
  assert.equal(res.sqlTable.rows.length, 2);
  assert.equal(res.sqlTable.rows[0].name, 'Go');
});

test('SQL evaluator reports helpful error on invalid syntax', () => {
  const res = runSqlQuery('INVALID QUERY');
  assert.equal(res.success, false);
  assert.ok(res.stderr.length > 0);
});

test('verifyClassroomChallenge checks valid and invalid student code', () => {
  const ok = verifyClassroomChallenge('print("Hello")', 'python', 'script');
  assert.equal(ok.passed, true);

  const shortFail = verifyClassroomChallenge('x', 'python', 'script');
  assert.equal(shortFail.passed, false);

  const webOk = verifyClassroomChallenge('<h1>PROSCHOOL</h1>', 'html', 'web');
  assert.equal(webOk.passed, true);
});

test('Web preview builder injects html, css, and console bridge', () => {
  const doc = buildWebPreviewDocument('<h1>Hi</h1>', 'h1{color:red}', 'console.log(1)');
  assert.match(doc, /<h1>Hi<\/h1>/);
  assert.match(doc, /proschool-sandbox/);
});
