import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleCpuProgram,
  compileAndTraceRegex,
  computeComplexityMetrics,
  createInitialCpuState,
  stepCpu,
  transpileMiniProgram,
} from './innovationLabEngine';

test('PRO-8 CPU assembler and step executor compute loop sum accurately', () => {
  const code = `
    MOV A, 0
    MOV B, 5
    LOOP:
    ADD A, B
    DEC B
    JNZ LOOP
    OUT A
    HLT
  `;
  const prog = assembleCpuProgram(code);
  assert.equal(prog.errors.length, 0);

  let state = createInitialCpuState();
  let guard = 0;
  while (!state.halted && guard < 100) {
    state = stepCpu(state, prog);
    guard++;
  }
  assert.equal(state.halted, true);
  assert.equal(state.A, 15);
  assert.equal(state.B, 0);
  assert.ok(state.stdout.some((line) => line.includes('15')));
});

test('Universal Code Morph parses AST and transpiles into Python, TS, Rust, Go, C++, Java', () => {
  const input = `
    let limit = 4
    for i in range(1, 4):
      print(i)
    if limit >= 3:
      print("OK")
  `;
  const out = transpileMiniProgram(input);
  assert.equal(out.ast.length, 3);
  assert.ok(out.python.includes('for i in range(1, 4):'));
  assert.ok(out.typescript.includes('const limit: number = 4;'));
  assert.ok(out.rust.includes('for i in 1..4'));
  assert.ok(out.go.includes('fmt.Println'));
  assert.ok(out.cpp.includes('std::cout'));
  assert.ok(out.java.includes('System.out.println'));
});

test('Big-O complexity metrics scale orders accurately', () => {
  const metrics = computeComplexityMetrics(1000);
  const o1 = metrics.find((m) => m.id === 'o1')!;
  const logn = metrics.find((m) => m.id === 'ologn')!;
  const n2 = metrics.find((m) => m.id === 'on2')!;

  assert.equal(o1.operations, 1);
  assert.equal(logn.operations, 10);
  assert.equal(n2.operations, 1000000);
});

test('Regex state automaton compiles transitions and captures groups', () => {
  const rep = compileAndTraceRegex('^([a-z]+)_([0-9]{2,4})$', 'proschool_2026');
  assert.equal(rep.valid, true);
  assert.equal(rep.matched, true);
  assert.deepEqual(rep.groups, ['proschool', '2026']);
  assert.ok(rep.states.length >= 4);
  assert.equal(rep.states[rep.states.length - 1].isAccepting, true);
});
