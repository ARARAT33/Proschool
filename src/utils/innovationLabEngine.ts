export interface CpuRegisterState {
  A: number;
  B: number;
  C: number;
  D: number;
  PC: number;
  ZERO: boolean;
  CARRY: boolean;
  halted: boolean;
  cycle: number;
  stage: 'READY' | 'FETCH' | 'DECODE' | 'EXECUTE' | 'HALTED';
  activeInstruction: string;
  ram: number[]; // 64 bytes
  lastMemAddr: number | null;
  stdout: string[];
  error?: string;
}

export interface AssembledInstruction {
  address: number;
  opcode: string;
  arg1?: string;
  arg2?: string;
  raw: string;
}

export interface AssemblyProgram {
  instructions: AssembledInstruction[];
  labels: Record<string, number>;
  errors: string[];
}

export function createInitialCpuState(): CpuRegisterState {
  return {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    PC: 0,
    ZERO: false,
    CARRY: false,
    halted: false,
    cycle: 0,
    stage: 'READY',
    activeInstruction: 'IDLE',
    ram: Array(64).fill(0),
    lastMemAddr: null,
    stdout: [],
  };
}

export function assembleCpuProgram(source: string): AssemblyProgram {
  const lines = source.split(/\r?\n/);
  const labels: Record<string, number> = {};
  const instructions: AssembledInstruction[] = [];
  const errors: string[] = [];

  // First pass: labels
  let addr = 0;
  for (const rawLine of lines) {
    const clean = rawLine.split(';')[0].split('#')[0].trim();
    if (!clean) continue;
    if (clean.endsWith(':')) {
      const label = clean.slice(0, -1).trim().toUpperCase();
      labels[label] = addr;
      continue;
    }
    addr++;
  }

  // Second pass: instructions
  addr = 0;
  for (let idx = 0; idx < lines.length; idx++) {
    const clean = lines[idx].split(';')[0].split('#')[0].trim();
    if (!clean || clean.endsWith(':')) continue;
    const parts = clean.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    const opcode = parts[0].toUpperCase();
    const arg1 = parts[1];
    const arg2 = parts[2];

    const validOpcodes = new Set([
      'MOV', 'ADD', 'SUB', 'MUL', 'INC', 'DEC', 'CMP', 'JMP', 'JZ', 'JNZ', 'STORE', 'LOAD', 'OUT', 'HLT',
    ]);
    if (!validOpcodes.has(opcode)) {
      errors.push(`Line ${idx + 1}: Unknown opcode "${opcode}"`);
    }
    instructions.push({ address: addr, opcode, arg1, arg2, raw: clean });
    addr++;
  }

  return { instructions, labels, errors };
}

function readOperand(val: string | undefined, state: CpuRegisterState): number {
  if (!val) return 0;
  const up = val.toUpperCase();
  if (up === 'A') return state.A;
  if (up === 'B') return state.B;
  if (up === 'C') return state.C;
  if (up === 'D') return state.D;
  const n = up.startsWith('0X') ? parseInt(up.slice(2), 16) : Number(up);
  return Number.isNaN(n) ? 0 : n & 0xff;
}

function writeReg(state: CpuRegisterState, reg: string | undefined, value: number): void {
  const byteVal = ((value % 256) + 256) % 256;
  const up = (reg ?? '').toUpperCase();
  state.ZERO = byteVal === 0;
  state.CARRY = value > 255 || value < 0;
  if (up === 'A') state.A = byteVal;
  else if (up === 'B') state.B = byteVal;
  else if (up === 'C') state.C = byteVal;
  else if (up === 'D') state.D = byteVal;
}

export function stepCpu(prev: CpuRegisterState, program: AssemblyProgram): CpuRegisterState {
  if (prev.halted) return prev;
  if (prev.PC < 0 || prev.PC >= program.instructions.length) {
    return { ...prev, halted: true, stage: 'HALTED' };
  }

  const instr = program.instructions[prev.PC];
  const next: CpuRegisterState = {
    ...prev,
    ram: [...prev.ram],
    stdout: [...prev.stdout],
    cycle: prev.cycle + 1,
    stage: 'EXECUTE',
    activeInstruction: instr.raw,
    lastMemAddr: null,
  };

  let nextPc = prev.PC + 1;

  switch (instr.opcode) {
    case 'MOV': {
      writeReg(next, instr.arg1, readOperand(instr.arg2, next));
      break;
    }
    case 'ADD': {
      const lhs = readOperand(instr.arg1, next);
      const rhs = readOperand(instr.arg2, next);
      writeReg(next, instr.arg1, lhs + rhs);
      break;
    }
    case 'SUB': {
      const lhs = readOperand(instr.arg1, next);
      const rhs = readOperand(instr.arg2, next);
      writeReg(next, instr.arg1, lhs - rhs);
      break;
    }
    case 'MUL': {
      const lhs = readOperand(instr.arg1, next);
      const rhs = readOperand(instr.arg2, next);
      writeReg(next, instr.arg1, lhs * rhs);
      break;
    }
    case 'INC': {
      writeReg(next, instr.arg1, readOperand(instr.arg1, next) + 1);
      break;
    }
    case 'DEC': {
      writeReg(next, instr.arg1, readOperand(instr.arg1, next) - 1);
      break;
    }
    case 'CMP': {
      const diff = readOperand(instr.arg1, next) - readOperand(instr.arg2, next);
      next.ZERO = diff === 0;
      next.CARRY = diff < 0;
      break;
    }
    case 'JMP': {
      const target = (instr.arg1 ?? '').toUpperCase();
      if (target in program.labels) nextPc = program.labels[target];
      break;
    }
    case 'JZ': {
      const target = (instr.arg1 ?? '').toUpperCase();
      if (next.ZERO && target in program.labels) nextPc = program.labels[target];
      break;
    }
    case 'JNZ': {
      const target = (instr.arg1 ?? '').toUpperCase();
      if (!next.ZERO && target in program.labels) nextPc = program.labels[target];
      break;
    }
    case 'STORE': {
      const val = readOperand(instr.arg1, next);
      const memIdx = readOperand(instr.arg2, next) % 64;
      next.ram[memIdx] = val;
      next.lastMemAddr = memIdx;
      break;
    }
    case 'LOAD': {
      const memIdx = readOperand(instr.arg2, next) % 64;
      writeReg(next, instr.arg1, next.ram[memIdx]);
      next.lastMemAddr = memIdx;
      break;
    }
    case 'OUT': {
      const val = readOperand(instr.arg1, next);
      next.stdout.push(`OUT ${instr.arg1?.toUpperCase() ?? 'A'} = ${val} (0x${val.toString(16).toUpperCase().padStart(2, '0')})`);
      break;
    }
    case 'HLT': {
      next.halted = true;
      next.stage = 'HALTED';
      break;
    }
  }

  next.PC = next.halted ? prev.PC : nextPc;
  if (!next.halted && next.PC >= program.instructions.length) {
    next.halted = true;
    next.stage = 'HALTED';
  }
  return next;
}

// ------------------------------------------------------------
// 2. AST & Multi-Language Universal Code Morph Transpiler
// ------------------------------------------------------------

export type AstStatementNode =
  | { kind: 'VarDecl'; name: string; value: string; inferredType: 'number' | 'string' }
  | { kind: 'LoopRange'; variable: string; start: number; end: number; bodyPrint: string }
  | { kind: 'ConditionalPrint'; condition: string; message: string }
  | { kind: 'Print'; expr: string };

export interface TranspiledOutputs {
  ast: AstStatementNode[];
  python: string;
  typescript: string;
  rust: string;
  go: string;
  cpp: string;
  java: string;
}

function inferType(expr: string): 'number' | 'string' {
  const t = expr.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return 'string';
  return 'number';
}

export function parseMiniAst(code: string): AstStatementNode[] {
  const lines = code.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('#'));
  const nodes: AstStatementNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const forPy = line.match(/^for\s+(\w+)\s+in\s+range\((\d+)\s*,\s*(\d+)\)\s*:?$/);
    if (forPy) {
      const nextLine = lines[i + 1] ?? '';
      const pMatch = nextLine.match(/(?:print|console\.log|println!|fmt\.Println)\s*\((.+)\)/);
      if (pMatch) i++;
      nodes.push({
        kind: 'LoopRange',
        variable: forPy[1],
        start: Number(forPy[2]),
        end: Number(forPy[3]),
        bodyPrint: pMatch ? pMatch[1].trim() : forPy[1],
      });
      continue;
    }

    const ifMatch = line.match(/^if\s*\(?(.+?)\)?\s*[:{]?$/);
    if (ifMatch) {
      const nextLine = lines[i + 1] ?? '';
      const pMatch = nextLine.match(/(?:print|console\.log|println!|fmt\.Println)\s*\((.+)\)/);
      if (pMatch) i++;
      nodes.push({
        kind: 'ConditionalPrint',
        condition: ifMatch[1].replace(/[:{]$/, '').trim(),
        message: pMatch ? pMatch[1].trim().replace(/;$/, '') : '"Condition satisfied"',
      });
      continue;
    }

    const printMatch = line.match(/^(?:print|console\.log|fmt\.Println|println!)\s*\((.+)\)\s*;?$/);
    if (printMatch) {
      nodes.push({ kind: 'Print', expr: printMatch[1].trim() });
      continue;
    }

    const varMatch = line.match(/^(?:let\s+(?:mut\s+)?|const\s+|var\s+|int\s+|string\s+|auto\s+)?(\w+)\s*(?::\s*[\w<>[\]]+\s*)?(?::=|=)\s*(.+?);?$/);
    if (varMatch) {
      const val = varMatch[2].trim();
      nodes.push({
        kind: 'VarDecl',
        name: varMatch[1],
        value: val,
        inferredType: inferType(val),
      });
    }
  }

  return nodes;
}

export function transpileMiniProgram(source: string): TranspiledOutputs {
  const ast = parseMiniAst(source);

  const python = ast
    .map((n) => {
      if (n.kind === 'VarDecl') return `${n.name} = ${n.value}`;
      if (n.kind === 'LoopRange') return `for ${n.variable} in range(${n.start}, ${n.end}):\n    print(${n.bodyPrint})`;
      if (n.kind === 'ConditionalPrint') return `if ${n.condition}:\n    print(${n.message})`;
      return `print(${n.expr})`;
    })
    .join('\n');

  const typescript = ast
    .map((n) => {
      if (n.kind === 'VarDecl') return `const ${n.name}: ${n.inferredType} = ${n.value};`;
      if (n.kind === 'LoopRange') return `for (let ${n.variable} = ${n.start}; ${n.variable} < ${n.end}; ${n.variable}++) {\n  console.log(${n.bodyPrint});\n}`;
      if (n.kind === 'ConditionalPrint') return `if (${n.condition}) {\n  console.log(${n.message});\n}`;
      return `console.log(${n.expr});`;
    })
    .join('\n');

  const rust = [
    'fn main() {',
    ...ast.map((n) => {
      if (n.kind === 'VarDecl') return `    let ${n.name} = ${n.value};`;
      if (n.kind === 'LoopRange') return `    for ${n.variable} in ${n.start}..${n.end} {\n        println!("{}", ${n.bodyPrint});\n    }`;
      if (n.kind === 'ConditionalPrint') return `    if ${n.condition} {\n        println!("{}", ${n.message});\n    }`;
      return `    println!("{}", ${n.expr});`;
    }),
    '}',
  ].join('\n');

  const go = [
    'package main\nimport "fmt"\nfunc main() {',
    ...ast.map((n) => {
      if (n.kind === 'VarDecl') return `    ${n.name} := ${n.value}`;
      if (n.kind === 'LoopRange') return `    for ${n.variable} := ${n.start}; ${n.variable} < ${n.end}; ${n.variable}++ {\n        fmt.Println(${n.bodyPrint})\n    }`;
      if (n.kind === 'ConditionalPrint') return `    if ${n.condition} {\n        fmt.Println(${n.message})\n    }`;
      return `    fmt.Println(${n.expr})`;
    }),
    '}',
  ].join('\n');

  const cpp = [
    '#include <iostream>\n#include <string>\nint main() {',
    ...ast.map((n) => {
      if (n.kind === 'VarDecl') return `    ${n.inferredType === 'string' ? 'std::string' : 'auto'} ${n.name} = ${n.value};`;
      if (n.kind === 'LoopRange') return `    for (int ${n.variable} = ${n.start}; ${n.variable} < ${n.end}; ${n.variable}++) {\n        std::cout << ${n.bodyPrint} << std::endl;\n    }`;
      if (n.kind === 'ConditionalPrint') return `    if (${n.condition}) {\n        std::cout << ${n.message} << std::endl;\n    }`;
      return `    std::cout << ${n.expr} << std::endl;`;
    }),
    '    return 0;\n}',
  ].join('\n');

  const java = [
    'public class ProSchoolApp {\n  public static void main(String[] args) {',
    ...ast.map((n) => {
      if (n.kind === 'VarDecl') return `    ${n.inferredType === 'string' ? 'String' : 'int'} ${n.name} = ${n.value};`;
      if (n.kind === 'LoopRange') return `    for (int ${n.variable} = ${n.start}; ${n.variable} < ${n.end}; ${n.variable}++) {\n      System.out.println(${n.bodyPrint});\n    }`;
      if (n.kind === 'ConditionalPrint') return `    if (${n.condition}) {\n      System.out.println(${n.message});\n    }`;
      return `    System.out.println(${n.expr});`;
    }),
    '  }\n}',
  ].join('\n');

  return { ast, python, typescript, rust, go, cpp, java };
}

// ------------------------------------------------------------
// 3. Big-O Algorithmic Complexity & Operation Counter
// ------------------------------------------------------------

export interface ComplexityMetric {
  id: 'o1' | 'ologn' | 'on' | 'onlogn' | 'on2';
  name: string;
  notation: string;
  operations: number;
  estimatedTimeLabel: string;
  relativeBarPercent: number;
}

export function computeComplexityMetrics(n: number): ComplexityMetric[] {
  const safeN = Math.max(2, Math.min(100000, n));
  const o1Ops = 1;
  const oLogNOps = Math.max(1, Math.round(Math.log2(safeN)));
  const oNOps = safeN;
  const oNLogNOps = Math.round(safeN * Math.log2(safeN));
  const oN2Ops = safeN * safeN;

  const fmtTime = (ops: number) => {
    const us = ops * 0.005; // 5ns/op model
    if (us < 1) return `${Math.round(us * 1000)} ns`;
    if (us < 1000) return `${us.toFixed(1)} µs`;
    if (us < 1000000) return `${(us / 1000).toFixed(2)} ms`;
    return `${(us / 1000000).toFixed(2)} sec`;
  };

  const maxLog = Math.log10(oN2Ops + 1);
  const toBar = (ops: number) => Math.max(4, Math.min(100, Math.round((Math.log10(ops + 1) / maxLog) * 100)));

  return [
    {
      id: 'o1',
      name: 'Hash Map Lookup',
      notation: 'O(1)',
      operations: o1Ops,
      estimatedTimeLabel: fmtTime(o1Ops),
      relativeBarPercent: toBar(o1Ops),
    },
    {
      id: 'ologn',
      name: 'Binary Search',
      notation: 'O(log n)',
      operations: oLogNOps,
      estimatedTimeLabel: fmtTime(oLogNOps),
      relativeBarPercent: toBar(oLogNOps),
    },
    {
      id: 'on',
      name: 'Linear Array Scan',
      notation: 'O(n)',
      operations: oNOps,
      estimatedTimeLabel: fmtTime(oNOps),
      relativeBarPercent: toBar(oNOps),
    },
    {
      id: 'onlogn',
      name: 'QuickSort / MergeSort',
      notation: 'O(n log n)',
      operations: oNLogNOps,
      estimatedTimeLabel: fmtTime(oNLogNOps),
      relativeBarPercent: toBar(oNLogNOps),
    },
    {
      id: 'on2',
      name: 'Nested Bubble / Pairwise',
      notation: 'O(n²)',
      operations: oN2Ops,
      estimatedTimeLabel: fmtTime(oN2Ops),
      relativeBarPercent: 100,
    },
  ];
}

// ------------------------------------------------------------
// 4. Regex Finite Automaton (State Graph + Step Debugger)
// ------------------------------------------------------------

export interface RegexStateNode {
  id: number;
  label: string;
  token: string;
  quantifier: string;
  isAccepting?: boolean;
}

export interface RegexTraceReport {
  valid: boolean;
  error?: string;
  states: RegexStateNode[];
  matched: boolean;
  matchedSlice: string;
  matchedIndex: number;
  groups: string[];
}

export function compileAndTraceRegex(pattern: string, input: string): RegexTraceReport {
  const states: RegexStateNode[] = [];
  let idx = 0;
  let stateId = 0;

  while (idx < pattern.length && stateId < 12) {
    let token = pattern[idx];
    if (token === '[' && pattern.indexOf(']', idx) !== -1) {
      const close = pattern.indexOf(']', idx);
      token = pattern.slice(idx, close + 1);
      idx = close + 1;
    } else if (token === '\\' && idx + 1 < pattern.length) {
      token = pattern.slice(idx, idx + 2);
      idx += 2;
    } else if (token === '(' && pattern.indexOf(')', idx) !== -1) {
      const close = pattern.indexOf(')', idx);
      token = pattern.slice(idx, close + 1);
      idx = close + 1;
    } else {
      idx++;
    }

    let quant = '1';
    if (pattern[idx] === '+' || pattern[idx] === '*' || pattern[idx] === '?') {
      quant = pattern[idx];
      idx++;
    } else if (pattern[idx] === '{' && pattern.indexOf('}', idx) !== -1) {
      const close = pattern.indexOf('}', idx);
      quant = pattern.slice(idx, close + 1);
      idx = close + 1;
    }

    states.push({
      id: stateId,
      label: `S${stateId}`,
      token,
      quantifier: quant,
    });
    stateId++;
  }

  states.push({
    id: stateId,
    label: 'ACCEPT',
    token: 'END',
    quantifier: '✓',
    isAccepting: true,
  });

  try {
    const re = new RegExp(pattern);
    const m = re.exec(input);
    return {
      valid: true,
      states,
      matched: Boolean(m),
      matchedSlice: m ? m[0] : '',
      matchedIndex: m ? m.index : -1,
      groups: m ? m.slice(1).map((g) => g ?? '') : [],
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid regular expression',
      states,
      matched: false,
      matchedSlice: '',
      matchedIndex: -1,
      groups: [],
    };
  }
}
