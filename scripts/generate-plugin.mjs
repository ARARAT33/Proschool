import fs from 'node:fs/promises';

const registryPath = new URL('../public/plugins/registry.json', import.meta.url);
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.log('Plugin factory skipped: add GEMINI_API_KEY to repository Actions secrets to enable hourly generation.');
  process.exit(0);
}

const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const allowed = new Set([
  'trim','normalize-newlines','remove-empty-lines','uppercase','lowercase','title-case','slugify',
  'dedupe-lines','sort-lines','word-report','extract-urls','extract-emails','markdown-toc',
  'extract-markdown-links','json-pretty','json-minify','json-keys','json-flatten','csv-to-json',
  'json-to-csv','base64-encode','base64-decode','url-encode','url-decode','html-escape',
  'strip-html','reverse','unique-words','number-lines','markdown-checklist','query-to-json',
  'json-to-query','sha256','wrap-80'
]);

const registry = JSON.parse(await fs.readFile(registryPath, 'utf8'));
if (!Array.isArray(registry.plugins)) throw new Error('Invalid plugin registry format.');
if (registry.plugins.length >= 5000) {
  console.log('Plugin registry reached the configured 5,000-plugin cap.');
  process.exit(0);
}

const existing = registry.plugins.map((p) => p.name).join('\n');
const prompt = `Create exactly one genuinely useful, original PROSCHOOL local plugin. Return JSON only with keys: name, category, description, inputLabel, steps. No markdown fences and no source code.
The plugin runs in a browser and must be a deterministic text/data workflow. It cannot use network, shell, filesystem, eval, dynamic imports, secrets, or arbitrary JavaScript. Compose 1 to 6 steps using only this allowlist: ${[...allowed].join(', ')}.
Each step is {"op":"allowed-operation"}. Optional supported step parameters: value, find, replace, width. Do not invent operation names.
Name must be distinct from this existing catalog and must not repeat the same purpose:
${existing}
Choose a narrow, practical workflow (for example, convert a specific data shape, clean a document, generate a safe report, or prepare developer content). Keep description factual and under 180 characters. Category should be one of Text, Data, Web, Writing, Encoding, Security, Developer.
Avoid plugins that are merely a one-step rename of an existing plugin. Return valid JSON only.`;

const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
const response = await fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
  body: JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.8, maxOutputTokens: 1200 }
  })
});
if (!response.ok) {
  const detail = (await response.text()).slice(0, 900);
  throw new Error(`Gemini API returned HTTP ${response.status}: ${detail}`);
}
const payload = await response.json();
const generatedText = payload.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
if (!generatedText) throw new Error('Gemini returned no plugin manifest.');
const manifest = JSON.parse(generatedText.replace(/^\u0060\u0060\u0060(?:json)?\s*/i, '').replace(/\s*\u0060\u0060\u0060$/, ''));

const name = String(manifest.name || '').trim();
const category = String(manifest.category || 'Developer').trim();
const description = String(manifest.description || '').trim();
const inputLabel = String(manifest.inputLabel || 'Input text').trim();
const steps = manifest.steps;
if (name.length < 4 || name.length > 64) throw new Error('Generated plugin name is outside the allowed length.');
if (description.length < 20 || description.length > 180) throw new Error('Generated plugin description is outside the allowed length.');
if (!['Text','Data','Web','Writing','Encoding','Security','Developer'].includes(category)) throw new Error('Generated plugin category is invalid.');
if (!Array.isArray(steps) || steps.length < 1 || steps.length > 6) throw new Error('Generated plugin must contain 1–6 steps.');
for (const step of steps) {
  if (!step || !allowed.has(step.op)) throw new Error(`Blocked generated operation: ${step?.op}`);
  for (const key of ['value','find','replace']) {
    if (step[key] !== undefined && (typeof step[key] !== 'string' || step[key].length > 500)) throw new Error(`Invalid step parameter: ${key}`);
  }
  if (step.width !== undefined && (!Number.isInteger(step.width) || step.width < 20 || step.width > 200)) throw new Error('Invalid wrap width.');
}
if (registry.plugins.some((p) => p.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
  console.log(`Duplicate plugin "${name}" was rejected; registry unchanged.`);
  process.exit(0);
}
const slug = name.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
if (!slug || registry.plugins.some((p) => p.id === slug)) {
  console.log(`Duplicate or invalid plugin id "${slug}" was rejected; registry unchanged.`);
  process.exit(0);
}

registry.plugins.push({
  id: slug,
  name,
  category,
  description,
  inputLabel: inputLabel.slice(0, 48),
  version: 1,
  steps,
  generatedBy: model,
  createdAt: new Date().toISOString()
});
registry.updatedAt = new Date().toISOString();
await fs.writeFile(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');
console.log(`Added "${name}" using ${model}. Total plugins: ${registry.plugins.length}.`);
