import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBO_ARCHITECTURES,
  COMBO_DATABASES,
  COMBO_DEPLOYS,
  COMBO_FRAMEWORKS,
  COMBO_LANGUAGES,
  COMBO_OBSERVABILITY,
  COMBO_SECURITY,
  COMBO_UI_KITS,
  synthesizeCombinatorialProject,
  synthesizeParametricToolCode,
  TOTAL_COMBINATORIAL_TEMPLATES,
  TOTAL_COMBINATORIAL_TOOLS,
} from './combinatorialEngine';

test('Combinatorial engineering matrix exceeds 4.45 billion unique project blueprints', () => {
  const product =
    COMBO_LANGUAGES.length *
    COMBO_FRAMEWORKS.length *
    COMBO_DATABASES.length *
    COMBO_ARCHITECTURES.length *
    COMBO_SECURITY.length *
    COMBO_DEPLOYS.length *
    COMBO_UI_KITS.length *
    COMBO_OBSERVABILITY.length;

  assert.equal(product, TOTAL_COMBINATORIAL_TEMPLATES);
  assert.ok(TOTAL_COMBINATORIAL_TEMPLATES >= 4_000_000_000);
  assert.ok(TOTAL_COMBINATORIAL_TOOLS >= 1_000_000_000);
});

test('synthesizeCombinatorialProject generates distinct deterministic multi-file projects across stacks', () => {
  const zeroServerApp = synthesizeCombinatorialProject({
    languageId: 'typescript',
    frameworkId: 'webrtc-mesh',
    databaseId: 'indexeddb',
    architectureId: 'local-first-crdt',
    securityId: 'webcrypto-e2ee',
    deployId: 'static-zero-cost',
    uiKitId: 'aweui-zero',
    projectName: 'P2P-Canvas-OS',
  });

  assert.equal(zeroServerApp.zeroServerCompatible, true);
  assert.match(zeroServerApp.blueprintCode, /^BP-[0-9A-F]{8}$/);
  assert.equal(zeroServerApp.files.length, 5);
  assert.ok(zeroServerApp.files[0].path.endsWith('.ts'));

  const rustApi = synthesizeCombinatorialProject({
    languageId: 'rust',
    frameworkId: 'axum',
    databaseId: 'postgres',
    architectureId: 'clean-hexagonal',
    securityId: 'ed25519-jwt',
    deployId: 'docker-distroless',
    uiKitId: 'headless-json-api',
    projectName: 'EdgeGateway',
  });

  assert.equal(rustApi.zeroServerCompatible, false);
  assert.notEqual(rustApi.blueprintCode, zeroServerApp.blueprintCode);
  assert.equal(rustApi.files[0].path, 'src/main.rs');
  assert.match(rustApi.files[0].content, /AppManifest/);
});

test('synthesizeParametricToolCode executes cleanly via browser JS runner', async () => {
  const code = synthesizeParametricToolCode({
    domain: 'crypto',
    inputFormat: 'json',
    outputFormat: 'sha256',
    strictness: 'strict',
  });
  const { runMultiLanguageScript } = await import('./codeRunner');
  const res = runMultiLanguageScript(code, 'javascript');
  assert.equal(res.success, true);
  assert.ok(res.stdout.join('\n').includes('"zeroServer": true'));
});
