import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPlatform } from './searchEngine';
import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { EMBED_VAULT_PACKAGES, SECURITY_MODULES } from '../data/securityAndEmbeds';

test('Catalog completeness meets 1,000+ languages (10,000+ lessons) & 100,000+ tools scale requirements', () => {
  assert.ok(LANGUAGES_CATALOG.length >= 1000, `Expected 1,000+ languages, got ${LANGUAGES_CATALOG.length}`);
  assert.ok(
    LANGUAGES_CATALOG.every((l) => l.lessons.length === 10),
    'Expected every language to contain 10 step-by-step lessons (10,000+ total)'
  );
  assert.ok(TOOLS_CATALOG.length >= 100000, `Expected 100,000+ tools, got ${TOOLS_CATALOG.length}`);
  assert.ok(EMBED_VAULT_PACKAGES.some((e) => e.homepageUrl.includes('fonts.aweconnect.dpdns.org')));
  assert.ok(EMBED_VAULT_PACKAGES.some((e) => e.apiUrl?.includes('fonts.api.aweconnect.dpdns.org')));
  assert.ok(EMBED_VAULT_PACKAGES.some((e) => e.id === 'bootstrap-5'));
  assert.ok(EMBED_VAULT_PACKAGES.some((e) => e.id === 'w3css-embed'));
});

test('Unified search finds languages (including extended catalog), AweConnect fonts, and tools', () => {
  const corpus = {
    languages: LANGUAGES_CATALOG,
    tools: TOOLS_CATALOG,
    embeds: EMBED_VAULT_PACKAGES,
    securityModules: SECURITY_MODULES,
  };

  const rustHits = searchPlatform('Rust', corpus);
  assert.equal(rustHits[0].section, 'learn');
  assert.equal(rustHits[0].targetId, 'rust');

  const nuxtHits = searchPlatform('Nuxt 3', corpus);
  assert.ok(nuxtHits.some((h) => h.section === 'learn' && h.targetId === 'nuxt'));

  const wgslHits = searchPlatform('WGSL', corpus);
  assert.ok(wgslHits.some((h) => h.section === 'learn' && h.targetId === 'wgsl'));

  const pytorchHits = searchPlatform('PyTorch', corpus);
  assert.ok(pytorchHits.some((h) => h.section === 'learn' && h.targetId === 'pytorch'));

  const fontHits = searchPlatform('aweconnect', corpus);
  assert.ok(fontHits.some((h) => h.section === 'vault' && h.targetId === 'aweconnect-fonts'));

  const sqlHits = searchPlatform('SQL Injection', corpus);
  assert.ok(sqlHits.some((h) => h.section === 'security'));
});
