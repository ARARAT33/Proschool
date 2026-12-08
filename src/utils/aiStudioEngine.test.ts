import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_CURRICULUM_MODULES,
  computeSelfAttentionMatrix,
  cosineSimilarity,
  createMlpNetwork,
  evaluateMlpGrid,
  exportMlpCode,
  generateAiDataset,
  trainMlpBatch,
} from './aiStudioEngine';

test('MLP trains deterministically on XOR and linear datasets and reduces loss', () => {
  const linearData = generateAiDataset('linear', 80, 101);
  const net0 = createMlpNetwork([6, 4], 'tanh', 0.18, 99);
  const net1 = trainMlpBatch(net0, linearData, 1);
  const netTrained = trainMlpBatch(net1, linearData, 60);

  assert.equal(netTrained.epoch, 61);
  assert.ok(netTrained.lossHistory[netTrained.lossHistory.length - 1] < net1.lossHistory[0]);
  assert.ok(netTrained.accuracy >= 0.85, `Expected accuracy >= 0.85, got ${netTrained.accuracy}`);

  const xorData = generateAiDataset('xor', 80, 202);
  const xorTrained = trainMlpBatch(createMlpNetwork([6, 4], 'tanh', 0.25, 42), xorData, 180);
  assert.ok(xorTrained.accuracy >= 0.8, `Expected XOR accuracy >= 0.8, got ${xorTrained.accuracy}`);

  const grid = evaluateMlpGrid(xorTrained, 10);
  assert.equal(grid.length, 10);
  assert.equal(grid[0].length, 10);
  assert.ok(grid[0][0] >= 0 && grid[0][0] <= 1);
});

test('Self-Attention produces row-normalized softmax weights and semantic similarity works', () => {
  const res = computeSelfAttentionMatrix(['Neural', 'Attention', 'Browser', 'P2P']);
  assert.equal(res.tokens.length, 4);
  assert.equal(res.weights.length, 4);

  for (const row of res.weights) {
    const sum = row.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 0.01, `Row weights must sum to ~1, got ${sum}`);
  }

  const simSame = cosineSimilarity(res.embeddings[0], res.embeddings[0]);
  assert.ok(Math.abs(simSame - 1) < 0.001);
});

test('Code export generates valid PyTorch, Keras, and JS code and curriculum scripts run', async () => {
  const cfg = { dataset: 'spiral' as const, hiddenSizes: [8, 4], activation: 'relu' as const, learningRate: 0.05 };
  assert.match(exportMlpCode(cfg, 'pytorch'), /nn\.Sequential/);
  assert.match(exportMlpCode(cfg, 'keras'), /tf\.keras\.Sequential/);
  assert.match(exportMlpCode(cfg, 'vanilla-js'), /predictPoint/);

  const { runMultiLanguageScript } = await import('./codeRunner');
  assert.equal(AI_CURRICULUM_MODULES.length, 6);
  for (const mod of AI_CURRICULUM_MODULES) {
    const res = runMultiLanguageScript(mod.starterCode, mod.starterLanguage);
    assert.equal(res.success, true, `AI curriculum module ${mod.id} failed: ${res.stderr.join(', ')}`);
    assert.ok(res.stdout.length > 0, `AI curriculum module ${mod.id} produced no stdout`);
  }
});
