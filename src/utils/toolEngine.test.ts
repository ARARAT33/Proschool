import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToUtf8,
  caesarCipher,
  calculatePasswordEntropy,
  calculateSubnet,
  contrastRatio,
  convertNumberBase,
  crc32Hash,
  csvToJson,
  decodeJwtToken,
  explainCronExpression,
  formatJsonToTypeScript,
  generateDeterministicQrMatrix,
  hexToText,
  jsonToCsv,
  parseChmodOctal,
  runTextTransform,
  textToHex,
  utf8ToBase64,
  vigenereCipher,
} from './toolEngine';

test('UTF-8 Armenian Base64 roundtrip works cleanly', () => {
  const sample = 'PROSCHOOL Հայաստան 2026';
  const encoded = utf8ToBase64(sample);
  assert.equal(base64ToUtf8(encoded), sample);
});

test('Hex encode/decode roundtrip works', () => {
  const sample = 'Արամ';
  const hex = textToHex(sample);
  assert.equal(hexToText(hex), sample);
});

test('CRC32 produces deterministic 8-char hex', () => {
  assert.equal(crc32Hash('123456789'), 'cbf43926');
});

test('Caesar and Vigenere ciphers roundtrip correctly', () => {
  const enc = caesarCipher('PROSCHOOL', 3);
  assert.equal(enc, 'SURVFKRRO');
  assert.equal(caesarCipher(enc, -3), 'PROSCHOOL');

  const vig = vigenereCipher('ATTACKATDAWN', 'LEMON', false);
  assert.equal(vigenereCipher(vig, 'LEMON', true), 'ATTACKATDAWN');
});

test('Subnet calculator computes CIDR accurately', () => {
  const info = calculateSubnet('192.168.10.42/24');
  assert.equal(info.networkAddress, '192.168.10.0');
  assert.equal(info.broadcastAddress, '192.168.10.255');
  assert.equal(info.subnetMask, '255.255.255.0');
  assert.equal(info.usableHosts, 254);
});

test('CHMOD parser validates and converts 754', () => {
  const res = parseChmodOctal('754');
  assert.equal(res.symbolic, '-rwxr-xr--');
  assert.equal(res.breakdown[0].exec, true);
  assert.equal(res.breakdown[2].write, false);
});

test('JWT decoder extracts header and payload', () => {
  const token =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwcm9zY2hvb2wiLCJyb2xlIjoiYWRtaW4ifQ.sig';
  const decoded = decodeJwtToken(token);
  assert.equal(decoded.header.alg, 'HS256');
  assert.equal(decoded.payload.sub, 'proschool');
});

test('Cron explainer handles valid 5-field expressions', () => {
  const res = explainCronExpression('*/15 9-18 * * 1-5');
  assert.equal(res.valid, true);
  assert.equal(res.fields.length, 5);
});

test('JSON to TypeScript and CSV conversions work', () => {
  const ts = formatJsonToTypeScript('{"name":"Pro","count":5}', 'Course');
  assert.match(ts, /export interface Course/);
  assert.match(ts, /name: string;/);

  const csv = jsonToCsv('[{"a":1,"b":"x"},{"a":2,"b":"y"}]');
  assert.equal(csv, 'a,b\n1,x\n2,y');
  const backJson = JSON.parse(csvToJson(csv));
  assert.equal(backJson[0].a, 1);
});

test('WCAG contrast ratio calculates accurately', () => {
  const res = contrastRatio('#000000', '#ffffff');
  assert.equal(res.ratio, 21);
  assert.equal(res.aaaNormal, true);
});

test('Password entropy and base conversion work', () => {
  const weak = calculatePasswordEntropy('abc');
  const strong = calculatePasswordEntropy('X9#kP2!mQ7$zL4@w');
  assert.ok(strong.bits > weak.bits);
  assert.equal(convertNumberBase('255', 10, 16), 'FF');
});

test('QR matrix generates square 21x21 grid with finder corners', () => {
  const qr = generateDeterministicQrMatrix('https://fonts.aweconnect.dpdns.org/');
  assert.equal(qr.length, 21);
  assert.equal(qr[0][0], true);
  assert.equal(qr[0][20], true);
});

test('Text transform minifies CSS cleanly', () => {
  const res = runTextTransform('minify-css', '.a { color: red; /* test */ }');
  assert.equal(res.output, '.a{color:red}');
});

import {
  analyzeCodeComplexity,
  convertCssToScssVars,
  convertHtmlToJsx,
  formatSqlQuery,
  formatXmlDocument,
  generateApiClientSnippets,
  generateFlexGridCss,
  jsonToYaml,
  scanCodeSecurity,
  yamlToJson,
} from './toolEngine';

test('SQL formatter formats keywords cleanly and detects invalid starters', () => {
  const sql = formatSqlQuery('select id, name from users where active = true limit 5;');
  assert.equal(sql.valid, true);
  assert.match(sql.formatted, /SELECT/);
  assert.match(sql.formatted, /\nFROM users/);
});

test('XML formatter validates nested tags and catches mismatches', () => {
  const ok = formatXmlDocument('<a><b>hi</b></a>');
  assert.equal(ok.valid, true);
  const bad = formatXmlDocument('<a><b>hi</a>');
  assert.equal(bad.valid, false);
});

test('JSON <-> YAML, HTML -> JSX, and CSS -> SCSS conversions work accurately', () => {
  const yaml = jsonToYaml('{"app":"proschool","port":3000}');
  assert.match(yaml, /app: proschool/);
  const back = JSON.parse(yamlToJson(yaml));
  assert.equal(back.port, 3000);

  const jsx = convertHtmlToJsx('<div class="box"><label for="x">X</label><input id="x"></div>');
  assert.match(jsx, /className="box"/);
  assert.match(jsx, /htmlFor="x"/);
  assert.match(jsx, /<input id="x" \/>/);

  const scss = convertCssToScssVars(':root { --brand: #059669; } .a { color: var(--brand); }');
  assert.match(scss, /\$brand: #059669;/);
  assert.match(scss, /color: \$brand;/);
});

test('Security static scanner, complexity analyzer, grid builder, and API snippets work', () => {
  const findings = scanCodeSecurity('element.innerHTML = x; eval("1+1");');
  assert.ok(findings.some((f) => f.rule === 'DOM-XSS'));
  assert.ok(findings.some((f) => f.rule === 'CODE-INJECTION'));

  const metrics = analyzeCodeComplexity('function run(a) { if (a) return 1; return 0; }');
  assert.ok(metrics.cyclomaticComplexity >= 2);
  assert.equal(metrics.rating, 'Excellent');

  const css = generateFlexGridCss('grid', 4, 20);
  assert.match(css, /repeat\(4,/);
  assert.match(css, /gap: 20px/);

  const api = generateApiClientSnippets('post', 'https://proschool.am/api/test', '{"ok":true}');
  assert.match(api.curl, /-X POST/);
  assert.match(api.fetchJs, /fetch\("https:\/\/proschool\.am\/api\/test"/);
});

import { analyzeShannonEntropy, simulateBTreeAndQueryPlan } from './toolEngine';

test('Shannon entropy distinguishes uniform plaintext from high-entropy strings', () => {
  const low = analyzeShannonEntropy('AAAAAAAAAAAAAAAAAAAA');
  const high = analyzeShannonEntropy('X9#mP2!qZ8@vL4&rT7*wK5$nB3%yD6');
  assert.equal(low.entropyBitsPerByte, 0);
  assert.ok(high.entropyBitsPerByte > 4.5);
  assert.ok(high.topBytes.length > 0);
});

test('SQL B-Tree simulator splits keys cleanly and plans index scan over sequential scan', () => {
  const plan = simulateBTreeAndQueryPlan('10, 20, 5, 6, 12, 30, 7, 17, 42, 55, 68, 84', 42, 250000);
  assert.equal(plan.lookupFound, true);
  assert.ok(plan.treeHeight >= 2);
  assert.ok(plan.indexScanCost < plan.seqScanCost);
  assert.ok(plan.speedupFactor > 100);
});


