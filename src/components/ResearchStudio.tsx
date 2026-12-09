import { ExternalLink, FileText, Globe, LoaderCircle, Search, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PlatformLocale } from '../types/proschool';

type ResearchProvider = 'openlibrary' | 'googlebooks' | 'crossref' | 'wikipedia' | 'custom';
type ResearchResult = {
  id: string;
  title: string;
  authors: string;
  year: string;
  source: string;
  url: string;
  description: string;
  languages?: string[];
};
type FileMatch = { line: number; excerpt: string };

interface ResearchStudioProps {
  locale?: PlatformLocale;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function cleanText(value: unknown): string {
  if (typeof value === 'string') return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (Array.isArray(value)) return value.map(cleanText).filter(Boolean).join(', ');
  if (value && typeof value === 'object') {
    const item = value as Record<string, unknown>;
    return cleanText(item.name ?? item.given ?? item.family ?? '');
  }
  return '';
}

function normalizeCustomItems(payload: unknown): ResearchResult[] {
  const root = payload as Record<string, unknown>;
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(root?.items)
      ? root.items
      : Array.isArray(root?.results)
        ? root.results
        : Array.isArray((root?.data as Record<string, unknown> | undefined)?.items)
          ? ((root.data as Record<string, unknown>).items as unknown[])
          : [];
  return items.slice(0, 30).map((raw, index) => {
    const item = raw as Record<string, unknown>;
    return {
      id: String(item.id ?? item.key ?? item.url ?? index),
      title: cleanText(item.title ?? item.name ?? item.label) || 'Untitled result',
      authors: cleanText(item.authors ?? item.author ?? item.creator),
      year: cleanText(item.year ?? item.published ?? item.date),
      source: 'Custom source',
      url: String(item.url ?? item.link ?? item.web_url ?? ''),
      description: cleanText(item.description ?? item.summary ?? item.abstract),
      languages: Array.isArray(item.languages) ? item.languages.map(String) : undefined,
    };
  });
}

export function ResearchStudio({ locale = 'en' }: ResearchStudioProps) {
  const isHy = locale === 'hy';
  const [query, setQuery] = useState('');
  const [provider, setProvider] = useState<ResearchProvider>('openlibrary');
  const [customUrl, setCustomUrl] = useState('');
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileText, setFileText] = useState('');
  const [fileError, setFileError] = useState('');
  const [fileMatches, setFileMatches] = useState<FileMatch[]>([]);

  const labels = isHy
    ? { title: 'Աղբյուրներով հետազոտություն', subtitle: 'Որոնիր բաց գրադարաններում, գիտական աղբյուրներում կամ քո ավելացրած ֆայլում։', query: 'Ի՞նչ ես փնտրում', source: 'Աղբյուր', search: 'Որոնել', custom: 'Քո JSON աղբյուրի հասցեն', file: 'Ավելացնել տեղային ֆայլ', searchFile: 'Որոնել նաև ֆայլում', clear: 'Հեռացնել ֆայլը', loading: 'Որոնում է…', noResults: 'Այս հարցմամբ արդյունք չի գտնվել։', open: 'Բացել աղբյուրը', fileReady: 'Ֆայլը կարդացված է տեղային եղանակով․ այն չի վերբեռնվել։', fileHint: 'Ֆայլեր՝ TXT, MD, JSON, CSV և կոդի ձևաչափերով՝ մինչև 10 ՄԲ։ PDF-ը դեռ չի մշակվում։', }
    : { title: 'Source research', subtitle: 'Search open book catalogs, scholarly indexes, or a file you add.', query: 'What are you researching?', source: 'Source', search: 'Search', custom: 'Your custom JSON source URL', file: 'Add a local file', searchFile: 'Search this file too', clear: 'Remove file', loading: 'Searching…', noResults: 'No results found for this query.', open: 'Open source', fileReady: 'File indexed locally. It has not been uploaded.', fileHint: 'TXT, MD, JSON, CSV and source-code files up to 10 MB.', };

  const localMatches = useMemo(() => fileMatches, [fileMatches]);

  const handleFile = async (file?: File) => {
    setFileError('');
    setFileMatches([]);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError(isHy ? 'Ֆայլը գերազանցում է 10 ՄԲ սահմանաչափը։' : 'File exceeds the 10 MB limit.');
      return;
    }
    try {
      const text = await file.text();
      setFileName(file.name);
      setFileText(text);
    } catch {
      setFileError(isHy ? 'Չհաջողվեց կարդալ ֆայլը։' : 'Could not read this file.');
    }
  };

  const searchLocalFile = () => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle || !fileText) return;
    const lines = fileText.split(/\r?\n/);
    const matches: FileMatch[] = [];
    lines.forEach((line, index) => {
      if (line.toLocaleLowerCase().includes(needle) && matches.length < 30) {
        const at = line.toLocaleLowerCase().indexOf(needle);
        const start = Math.max(0, at - 90);
        matches.push({ line: index + 1, excerpt: line.slice(start, Math.min(line.length, at + needle.length + 110)).trim() });
      }
    });
    setFileMatches(matches);
  };

  const runSearch = async () => {
    const term = query.trim();
    if (!term) return;
    setLoading(true);
    setError('');
    setResults([]);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      let next: ResearchResult[] = [];
      try {
        if (provider === 'openlibrary') {
          const url = new URL('https://openlibrary.org/search.json');
          url.searchParams.set('q', term);
          url.searchParams.set('limit', '24');
          url.searchParams.set('fields', 'key,title,author_name,first_publish_year,language,edition_count,subject');
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error(`Open Library returned HTTP ${response.status}`);
          const data = await response.json();
          next = (data.docs ?? []).map((item: any, index: number) => ({
            id: String(item.key ?? index),
            title: String(item.title ?? 'Untitled'),
            authors: cleanText(item.author_name ?? []),
            year: String(item.first_publish_year ?? ''),
            source: 'Open Library',
            url: item.key ? `https://openlibrary.org${item.key}` : 'https://openlibrary.org',
            description: cleanText((item.subject ?? []).slice?.(0, 5) ?? ''),
            languages: item.language ?? [],
          }));
        } else if (provider === 'googlebooks') {
          const url = new URL('https://www.googleapis.com/books/v1/volumes');
          url.searchParams.set('q', term);
          url.searchParams.set('maxResults', '24');
          url.searchParams.set('printType', 'books');
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error(`Google Books returned HTTP ${response.status}`);
          const data = await response.json();
          next = (data.items ?? []).map((item: any) => {
            const info = item.volumeInfo ?? {};
            return { id: String(item.id), title: String(info.title ?? 'Untitled'), authors: cleanText(info.authors ?? []), year: String(info.publishedDate ?? ''), source: 'Google Books', url: String(info.infoLink ?? `https://books.google.com/books?id=${item.id}`), description: cleanText(info.description ?? ''), languages: info.language ? [String(info.language)] : [] };
          });
        } else if (provider === 'wikipedia') {
          const url = new URL('https://en.wikipedia.org/w/api.php');
          url.searchParams.set('action', 'query');
          url.searchParams.set('list', 'search');
          url.searchParams.set('srsearch', term);
          url.searchParams.set('srlimit', '24');
          url.searchParams.set('format', 'json');
          url.searchParams.set('origin', '*');
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error(`Wikipedia returned HTTP ${response.status}`);
          const data = await response.json();
          next = (data.query?.search ?? []).map((item: any) => ({
            id: String(item.pageid),
            title: String(item.title ?? 'Untitled'),
            authors: 'Wikipedia contributors',
            year: item.timestamp ? String(item.timestamp).slice(0, 10) : '',
            source: 'Wikipedia',
            url: `https://en.wikipedia.org/?curid=${item.pageid}`,
            description: cleanText(item.snippet ?? ''),
            languages: ['en'],
          }));
        } else if (provider === 'crossref') {
          const url = new URL('https://api.crossref.org/works');
          url.searchParams.set('query.bibliographic', term);
          url.searchParams.set('rows', '24');
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error(`Crossref returned HTTP ${response.status}`);
          const data = await response.json();
          next = (data.message?.items ?? []).map((item: any, index: number) => ({
            id: String(item.DOI ?? index), title: cleanText(item.title?.[0]) || 'Untitled publication', authors: cleanText((item.author ?? []).map((a: any) => [a.given, a.family].filter(Boolean).join(' '))), year: String(item.published?.['date-parts']?.[0]?.[0] ?? ''), source: 'Crossref', url: String(item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : 'https://search.crossref.org')), description: cleanText(item.abstract ?? ''), languages: item.language ? [String(item.language)] : [],
          }));
        } else {
          const raw = customUrl.trim();
          if (!raw) throw new Error(isHy ? 'Նախ նշիր JSON աղբյուրի URL-ը։' : 'Enter a custom JSON source URL first.');
          const url = new URL(raw);
          if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS source URLs are supported.');
          if (url.searchParams.has('q')) url.searchParams.set('q', term);
          else url.searchParams.append('q', term);
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error(`Custom source returned HTTP ${response.status}`);
          next = normalizeCustomItems(await response.json());
        }
      } finally {
        window.clearTimeout(timeout);
      }
      setResults(next);
      if (fileText) searchLocalFile();
      if (!next.length) setError(labels.noResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed. Check the source URL and browser CORS permissions.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"><Globe className="h-5 w-5" /></div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{labels.title}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{labels.subtitle}</p>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">{labels.query}</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void runSearch(); }} placeholder={isHy ? 'Օրինակ՝ operating systems, Python, algebra…' : 'e.g. operating systems, Python, algebra…'} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">{labels.source}</span>
          <select value={provider} onChange={(e) => setProvider(e.target.value as ResearchProvider)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white">
            <option value="openlibrary">Open Library · books</option>
            <option value="googlebooks">Google Books</option>
            <option value="crossref">Crossref · research</option>
            <option value="wikipedia">Wikipedia · web articles</option>
            <option value="custom">{isHy ? 'Իմ աղբյուրը (JSON API)' : 'My source (JSON API)'}</option>
          </select>
        </label>
        <div className="flex items-end">
          <button type="button" onClick={() => void runSearch()} disabled={loading || !query.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}{loading ? labels.loading : labels.search}
          </button>
        </div>
      </div>
      {provider === 'custom' && <label className="mt-3 block"><span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">{labels.custom}</span><input value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} placeholder="https://example.org/api/search" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></label>}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200">
          <Upload className="h-4 w-4" />{labels.file}
          <input type="file" className="sr-only" accept=".txt,.md,.json,.csv,.html,.xml,.ts,.tsx,.js,.jsx,.py,.rs,.go,.java,.cpp,.c,.h,.css,.scss,.yaml,.yml,.toml,.sql" onChange={(e) => void handleFile(e.target.files?.[0])} />
        </label>
        {fileName && <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300"><FileText className="h-4 w-4 shrink-0" /><span className="max-w-[220px] truncate">{fileName}</span><button type="button" aria-label={labels.clear} onClick={() => { setFileName(''); setFileText(''); setFileMatches([]); }}><X className="h-3.5 w-3.5" /></button></span>}
        <span className="text-xs text-slate-500 dark:text-slate-400">{labels.fileHint}</span>
      </div>
      {fileName && <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">{labels.fileReady} <button type="button" className="ml-2 underline" onClick={searchLocalFile}>{labels.searchFile}</button></p>}
      {fileError && <p role="alert" className="mt-2 text-xs text-red-600">{fileError}</p>}
      {error && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">{error}</p>}
      {results.length > 0 && <div className="mt-4 grid gap-3 md:grid-cols-2">{results.map((item) => <article key={item.id} className="min-w-0 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h3><span className="shrink-0 text-[10px] text-slate-500">{item.source}</span></div><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{[item.authors, item.year, item.languages?.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</p>{item.description && <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-600 dark:text-slate-300">{item.description}</p>}{item.url && <a href={item.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">{labels.open}<ExternalLink className="h-3 w-3" /></a>}</article>)}</div>}
      {localMatches.length > 0 && <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900 dark:bg-sky-950/20"><h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">{isHy ? `Ֆայլի համընկնումներ · ${localMatches.length}` : `Local file matches · ${localMatches.length}`}</h3><ul className="space-y-2">{localMatches.map((match) => <li key={match.line} className="text-xs text-slate-700 dark:text-slate-300"><span className="mr-2 font-mono text-slate-500">L{match.line}</span>{match.excerpt}</li>)}</ul></div>}
    </section>
  );
}
