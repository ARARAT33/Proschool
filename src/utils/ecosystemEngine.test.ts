import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWebsiteEmbedCode,
  createInitialGitRepo,
  executeUnitAssertions,
  exportBuilderToHtml,
  exportBuilderToReact,
  exportBuilderToVue,
  generateDatabaseArtifacts,
  gitCommit,
  gitCreateBranch,
  gitMergeInto,
  runDeterministicCodeAssistant,
  validatePluginManifest,
} from './ecosystemEngine';
import {
  AWEUI_COMPONENTS,
  DATABASES_CATALOG,
  ECOSYSTEM_MENUS,
  FRAMEWORKS_CATALOG,
  INITIAL_BUILDER_BLOCKS,
  PROJECT_TEMPLATES,
} from '../data/ecosystemData';

test('Ecosystem data meets exact scale & quality thresholds', () => {
  assert.ok(AWEUI_COMPONENTS.length >= 55, `Expected 55+ AweUI components, got ${AWEUI_COMPONENTS.length}`);
  assert.ok(
    FRAMEWORKS_CATALOG.filter((f) => f.side === 'frontend').length >= 18,
    'Expected 18+ frontend frameworks'
  );
  assert.ok(
    FRAMEWORKS_CATALOG.filter((f) => f.side === 'backend').length >= 24,
    'Expected 24+ backend frameworks'
  );
  assert.ok(DATABASES_CATALOG.length >= 15, 'Expected 15+ database specs');
  assert.ok(PROJECT_TEMPLATES.length >= 24, 'Expected 24+ project templates');
  assert.ok(ECOSYSTEM_MENUS.length >= 120, `Expected 120+ menu items, got ${ECOSYSTEM_MENUS.length}`);
});

test('Visual Website Builder exports valid HTML, React JSX, and Vue SFC', () => {
  const html = exportBuilderToHtml(INITIAL_BUILDER_BLOCKS, '#059669');
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /PROSCHOOL Studio/);

  const jsx = exportBuilderToReact(INITIAL_BUILDER_BLOCKS);
  assert.match(jsx, /export function GeneratedProSchoolPage/);
  assert.match(jsx, /className=/);

  const vue = exportBuilderToVue(INITIAL_BUILDER_BLOCKS);
  assert.match(vue, /<template>/);
  assert.match(vue, /<style scoped>/);
});

test('Full Website Embed Engine validates protocols and builds sandboxed iframe', () => {
  const bad = buildWebsiteEmbedCode({
    mode: 'url',
    urlOrCode: 'javascript:alert(1)',
    title: 'Bad',
    aspectRatio: '16:9',
    allowScripts: true,
    allowForms: false,
    allowSameOrigin: false,
  });
  assert.equal(bad.valid, false);

  const okUrl = buildWebsiteEmbedCode({
    mode: 'url',
    urlOrCode: 'https://fonts.aweconnect.dpdns.org/',
    title: 'AweConnect',
    aspectRatio: '16:9',
    allowScripts: true,
    allowForms: true,
    allowSameOrigin: false,
  });
  assert.equal(okUrl.valid, true);
  assert.match(okUrl.embedHtml, /sandbox="allow-scripts allow-forms"/);
  assert.match(okUrl.embedHtml, /aspect-ratio: 16 \/ 9/);

  const okBundle = buildWebsiteEmbedCode({
    mode: 'html-bundle',
    urlOrCode: '<h1>Hello PROSCHOOL Site</h1>',
    title: 'HTML Site',
    aspectRatio: 'full',
    allowScripts: true,
    allowForms: false,
    allowSameOrigin: false,
  });
  assert.equal(okBundle.valid, true);
  assert.match(okBundle.embedHtml, /srcdoc=/);
});

test('Database Schema Designer produces SQL DDL, CRUD queries, and Drizzle TS', () => {
  const artifacts = generateDatabaseArtifacts('students', [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'full_name', type: 'TEXT', notNull: true },
    { name: 'active', type: 'BOOLEAN', notNull: true },
  ]);
  assert.match(artifacts.ddl, /CREATE TABLE IF NOT EXISTS students/);
  assert.match(artifacts.ddl, /id INTEGER PRIMARY KEY/);
  assert.match(artifacts.crudSql, /INSERT INTO students/);
  assert.match(artifacts.drizzleTs, /pgTable\('students'/);
});

test('Git DAG Simulator creates branches, commits, and two-parent merges cleanly', () => {
  let repo = createInitialGitRepo();
  assert.equal(repo.headBranch, 'main');
  repo = gitCreateBranch(repo, 'feature/aweui');
  assert.equal(repo.headBranch, 'feature/aweui');
  repo = gitCommit(repo, 'Add AweUI components');
  const featHash = repo.branches['feature/aweui'];
  assert.equal(repo.commits.length, 2);

  repo = { ...repo, headBranch: 'main' };
  repo = gitMergeInto(repo, 'feature/aweui');
  const headCommit = repo.commits[repo.commits.length - 1];
  assert.equal(headCommit.parentHashes.length, 2);
  assert.equal(headCommit.parentHashes[1], featHash);
});

test('Deterministic static code analyzer and unit assertion runner report accurate results', () => {
  const assistant = runDeterministicCodeAssistant('element.innerHTML = userText; eval(x);', 'security');
  assert.equal(assistant.isExternalAiConnected, false);
  assert.match(assistant.output, /XSS/);
  assert.match(assistant.output, /eval/);

  const suite = executeUnitAssertions(`
    expect(2 + 3) === 5
    expect("PROSCHOOL".length) === 9
    expect(10 * 2) === 99
  `);
  assert.equal(suite.passedCount, 2);
  assert.equal(suite.failedCount, 1);
});

test('Plugin manifest validator validates JSON schema cleanly', () => {
  const bad = validatePluginManifest('{"name":"Test"}');
  assert.equal(bad.valid, false);
  const ok = validatePluginManifest(
    JSON.stringify({ id: 'my-ext', name: 'My Ext', version: '1.0.0', entryPoint: 'index.ts' })
  );
  assert.equal(ok.valid, true);
  assert.equal(ok.manifest?.id, 'my-ext');
});
