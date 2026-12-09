import { Check, ChevronDown, ChevronUp, Copy, Play, Puzzle, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { runLocalPlugin, type LocalPlugin } from '../utils/pluginEngine';

export function PluginMarketplace() {
  const [plugins, setPlugins] = useState<LocalPlugin[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [input, setInput] = useState('Paste or type text here to run the selected plugin.');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/plugins/registry.json', { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error('Plugin registry is not available.');
        return response.json();
      })
      .then((registry) => {
        if (!active) return;
        const valid = Array.isArray(registry?.plugins) ? registry.plugins.filter((p: any) => p && typeof p.id === 'string' && Array.isArray(p.steps)) as LocalPlugin[] : [];
        setPlugins(valid);
        setSelectedId(valid[0]?.id ?? '');
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load plugin registry.');
      });
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return plugins.filter((p) => !q || [p.name,p.category,p.description].some((v) => v.toLocaleLowerCase().includes(q)));
  }, [plugins, query]);
  const selected = plugins.find((p) => p.id === selectedId) ?? visible[0];

  const run = async () => {
    if (!selected) return;
    setLoading(true);
    setError('');
    try {
      setOutput(await runLocalPlugin(selected, input));
    } catch (err) {
      setOutput('');
      setError(err instanceof Error ? err.message : 'Plugin execution failed.');
    } finally {
      setLoading(false);
    }
  };

  const copyOutput = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setError('Clipboard permission was denied. Select and copy the output manually.');
    }
  };

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300"><Puzzle className="h-5 w-5" /></div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Plugin marketplace</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{plugins.length} local, declarative plugins · no server required</p>
          </div>
        </div>
        <button type="button" onClick={() => setCollapsed((v) => !v)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-violet-500 dark:border-slate-700 dark:text-slate-200">
          {collapsed ? 'Open marketplace' : 'Collapse'} {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>
      {!collapsed && <div className="border-t border-slate-100 p-4 sm:p-5 dark:border-slate-800">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a plugin by name or task…" className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </div>
          <span className="text-xs tabular-nums text-slate-500">{visible.length} / {plugins.length}</span>
        </div>
        {plugins.length === 0 ? <p role={error ? 'alert' : 'status'} className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">{error || 'Loading plugin registry…'}</p> : <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {visible.length === 0 && <p className="col-span-full rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">No plugins match this search.</p>}
          {visible.map((plugin) => <button key={plugin.id} type="button" onClick={() => { setSelectedId(plugin.id); setOutput(''); setError(''); }} className={`min-w-0 rounded-xl border p-3 text-left transition-colors ${selected?.id === plugin.id ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30' : 'border-slate-200 hover:border-slate-400 dark:border-slate-700'}`}>
            <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">{plugin.category}</span>{selected?.id === plugin.id && <Check className="h-4 w-4 text-violet-600" />}</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{plugin.name}</div>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{plugin.description}</p>
          </button>)}
        </div>}
        {selected && <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="plugin-input" className="text-xs font-semibold text-slate-700 dark:text-slate-200">{selected.inputLabel ?? 'Input'}</label><span className="text-[10px] text-slate-400">{selected.steps.length} safe steps</span></div>
            <textarea id="plugin-input" value={input} onChange={(e) => setInput(e.target.value)} rows={7} spellCheck={false} className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            <button type="button" onClick={() => void run()} disabled={loading} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><Play className="h-3.5 w-3.5" />{loading ? 'Running…' : 'Run plugin'}</button>
          </div>
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Result</span><button type="button" onClick={() => void copyOutput()} disabled={!output} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"><Copy className="h-3 w-3" />{copied ? 'Copied' : 'Copy'}</button></div>
            <pre className="min-h-[190px] max-h-[320px] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-3 font-mono text-xs leading-5 text-emerald-300">{output || 'Run the selected plugin to see its result.'}</pre>
            {error && <p role="alert" className="mt-2 text-xs text-rose-600 dark:text-rose-300">{error}</p>}
          </div>
        </div>}
      </div>}
    </section>
  );
}
