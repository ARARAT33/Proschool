export interface TranslationResult {
  translatedText: string;
  chunks: number;
  averageMatch: number | null;
}

const MAX_QUERY_BYTES = 450;

export function splitTranslationText(text: string, maxBytes = MAX_QUERY_BYTES): string[] {
  if (!text) return [];
  const encoder = new TextEncoder();
  const tokens = text.match(/\s+|\S+/gu) ?? [text];
  const chunks: string[] = [];
  let current = '';
  const pushLongToken = (token: string) => {
    let part = '';
    for (const char of Array.from(token)) {
      if (encoder.encode(part + char).length > maxBytes && part) {
        chunks.push(part);
        part = char;
      } else part += char;
    }
    current = part;
  };
  for (const token of tokens) {
    if (encoder.encode(current + token).length <= maxBytes) {
      current += token;
      continue;
    }
    if (current) {
      chunks.push(current);
      current = '';
    }
    if (encoder.encode(token).length <= maxBytes) current = token;
    else pushLongToken(token);
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function translateWithMyMemory(
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
  onProgress?: (completed: number, total: number) => void
): Promise<TranslationResult> {
  if (!text.trim()) throw new Error('Enter text to translate.');
  if (text.length > 5000) throw new Error('A single translation request is limited to 5,000 characters. Split larger documents into smaller sections.');
  if (!sourceLanguage || !targetLanguage || sourceLanguage === targetLanguage) {
    throw new Error('Choose two different languages.');
  }
  const chunks = splitTranslationText(text);
  const translated: string[] = [];
  const matches: number[] = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const url = new URL('https://api.mymemory.translated.net/get');
    url.searchParams.set('q', chunks[i]);
    url.searchParams.set('langpair', `${sourceLanguage}|${targetLanguage}`);
    url.searchParams.set('mt', '1');
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Translation service returned HTTP ${response.status}.`);
    const data = await response.json();
    if (data.quotaFinished) throw new Error('MyMemory daily free translation allowance has been reached. Try again after the daily reset.');
    if (Number(data.responseStatus) !== 200) {
      throw new Error(String(data.responseDetails ?? data.responseData?.translatedText ?? 'Translation was not available for this language pair.'));
    }
    const segment = String(data.responseData?.translatedText ?? '');
    if (!segment) throw new Error('The translation service returned an empty result for one segment.');
    translated.push(segment);
    const match = Number(data.responseData?.match);
    if (Number.isFinite(match)) matches.push(match);
    onProgress?.(i + 1, chunks.length);
  }
  return {
    translatedText: translated.join(''),
    chunks: chunks.length,
    averageMatch: matches.length ? matches.reduce((sum, value) => sum + value, 0) / matches.length : null,
  };
}
