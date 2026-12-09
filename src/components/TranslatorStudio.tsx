import { ArrowLeftRight, Copy, Languages, LoaderCircle, WandSparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { translateWithMyMemory } from '../utils/translationEngine';

const LANGUAGES = [
  ['en','English'],['hy','Armenian'],['ru','Russian'],['fr','French'],['de','German'],['es','Spanish'],
  ['it','Italian'],['pt','Portuguese'],['pt-BR','Portuguese (Brazil)'],['tr','Turkish'],['ar','Arabic'],
  ['fa','Persian'],['zh-CN','Chinese (Simplified)'],['zh-TW','Chinese (Traditional)'],['ja','Japanese'],
  ['ko','Korean'],['hi','Hindi'],['bn','Bengali'],['ka','Georgian'],['uk','Ukrainian'],['el','Greek'],
  ['nl','Dutch'],['pl','Polish'],['cs','Czech'],['sv','Swedish'],['no','Norwegian'],['fi','Finnish'],
  ['he','Hebrew'],['ro','Romanian'],['hu','Hungarian'],['th','Thai'],['vi','Vietnamese'],['id','Indonesian'],
  ['ms','Malay'],['sw','Swahili'],['ur','Urdu'],['pa','Punjabi'],['sr','Serbian'],['hr','Croatian'],
  ['bg','Bulgarian'],['lt','Lithuanian'],['lv','Latvian'],['et','Estonian'],['da','Danish'],['sk','Slovak'],
  ['sl','Slovenian'],['sq','Albanian'],['az','Azerbaijani'],['kk','Kazakh'],['uz','Uzbek'],['ne','Nepali'],
  ['ta','Tamil'],['te','Telugu'],['mr','Marathi'],['gu','Gujarati'],['ps','Pashto'],['am','Amharic'],
] as const;

export function TranslatorStudio() {
  const [source, setSource] = useState('en');
  const [target, setTarget] = useState('hy');
  const [customSource, setCustomSource] = useState('');
  const [customTarget, setCustomTarget] = useState('');
  const [text, setText] = useState('');
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState('');
  const [match, setMatch] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const sourceCode = source === 'other' ? customSource.trim() : source;
  const targetCode = target === 'other' ? customTarget.trim() : target;
  const sourceLabel = useMemo(() => LANGUAGES.find(([code]) => code === source)?.[1] ?? 'Custom language', [source]);
  const targetLabel = useMemo(() => LANGUAGES.find(([code]) => code === target)?.[1] ?? 'Custom language', [target]);

  const translate = async () => {
    setLoading(true);
    setError('');
    setTranslated('');
    setMatch(null);
    setProgress({ done: 0, total: 0 });
    try {
      const result = await translateWithMyMemory(text, sourceCode, targetCode, (done,total) => setProgress({done,total}));
      setTranslated(result.translatedText);
      setMatch(result.averageMatch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  const swap = () => {
    setSource(target);
    setTarget(source);
    setCustomSource(customTarget);
    setCustomTarget(customSource);
    setText(translated);
    setTranslated(text);
    setError('');
  };

  const copy = async () => {
    if (!translated) return;
    try {
      await navigator.clipboard.writeText(translated);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setError('Clipboard access was denied. Select and copy the translated text manually.');
    }
  };

  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-sky-50 p-2.5 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300"><Languages className="h-5 w-5" /></div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Multilingual Translator</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Browser-based translation for available MyMemory language pairs. No API key or card required.</p>
        </div>
      </div>
      <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
        <label className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Translate from
          <select value={source} onChange={(e) => setSource(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white">
            {LANGUAGES.map(([code,name]) => <option key={code} value={code}>{name}</option>)}
            <option value="other">Other ISO language code…</option>
          </select>
          {source === 'other' && <input value={customSource} onChange={(e) => setCustomSource(e.target.value)} placeholder="e.g. es" className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white" />}
        </label>
        <button type="button" onClick={swap} aria-label="Swap languages and text" className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-sky-500 dark:border-slate-700 dark:text-slate-300"><ArrowLeftRight className="h-4 w-4" /></button>
        <label className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Translate to
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white">
            {LANGUAGES.map(([code,name]) => <option key={code} value={code}>{name}</option>)}
            <option value="other">Other ISO language code…</option>
          </select>
          {target === 'other' && <input value={customTarget} onChange={(e) => setCustomTarget(e.target.value)} placeholder="e.g. es" className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white" />}
        </label>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {sourceLabel} · Source text
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder="Enter text to translate…" className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-normal leading-6 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
          <span className="mt-1 block text-[11px] font-normal text-slate-500">{text.length.toLocaleString()} characters</span>
        </label>
        <div className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {targetLabel} · Translation
          <div className="mt-1 min-h-[190px] whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-normal leading-6 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">{translated || 'Your translated text will appear here.'}</div>
          {match !== null && <span className="mt-1 block text-[11px] font-normal text-slate-500">Average translation-memory match score: {(match * 100).toFixed(0)}%</span>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void translate()} disabled={loading || !text.trim() || !sourceCode || !targetCode || sourceCode === targetCode} className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50">
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <WandSparkles className="h-4 w-4" />}{loading ? `Translating ${progress.done}/${progress.total || '…'}` : 'Translate'}
        </button>
        <button type="button" onClick={() => void copy()} disabled={!translated} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"><Copy className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy translation'}</button>
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-rose-600 dark:text-rose-300">{error}</p>}
      <p className="mt-3 text-[11px] leading-5 text-slate-500 dark:text-slate-400">MyMemory's anonymous free quota is 5,000 characters per day. Language-pair coverage and quality vary. Text is sent to MyMemory for translation; do not submit confidential content.</p>
    </section>
  );
}
