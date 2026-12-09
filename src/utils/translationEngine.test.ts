import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTranslationText } from './translationEngine';

test('translation chunks respect UTF-8 byte limit and preserve source text', () => {
  const source = ('Բարև աշխարհ — multilingual engineering text. ').repeat(60);
  const chunks = splitTranslationText(source, 450);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(''), source);
  for (const chunk of chunks) {
    assert.ok(new TextEncoder().encode(chunk).length <= 450);
  }
});

test('translation engine enforces the free request-size guard before network access', async () => {
  const { translateWithMyMemory } = await import('./translationEngine');
  await assert.rejects(translateWithMyMemory('x'.repeat(5001), 'en', 'hy'), /5,000 characters/);
});
