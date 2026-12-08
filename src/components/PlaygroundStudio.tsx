import {
  BookmarkPlus,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitCompare,
  History,
  Monitor,
  PanelLeft,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  StepForward,
  Tablet,
  Terminal,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { type SyntheticEvent, useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_CATEGORIES } from '../data/languagesCatalog';
import type { CodeRunResult, ProgrammingLanguage } from '../types/proschool';
import { buildWebPreviewDocument, runMultiLanguageScript } from '../utils/codeRunner';
import { computeLineDiff, formatSqlQuery, formatXmlDocument } from '../utils/toolEngine';

interface WorkspaceExtraFile {
  id: string;
  name: string;
  content: string;
}

interface PlaygroundStudioProps {
  languages: ProgrammingLanguage[];
  initialLanguageId?: string;
  initialCode?: string;
}

interface ProTemplate {
  id: string;
  label: string;
  langId: string;
  html?: string;
  css?: string;
  js?: string;
  script?: string;
}

interface SavedProject {
  id: string;
  title: string;
  langId: string;
  html: string;
  css: string;
  js: string;
  script: string;
  savedAt: string;
}

interface ExecHistoryItem {
  id: string;
  langId: string;
  langName: string;
  code: string;
  preview: string;
  durationMs: number;
  success: boolean;
  timeLabel: string;
}

const DEFAULT_HTML = `<main class="card">
  <h1>PROSCHOOL Studio</h1>
  <p>Write HTML, CSS, and JavaScript and inspect live output immediately.</p>
  <button id="demo-btn">Clicks (0)</button>
</main>`;

const DEFAULT_CSS = `.card {
  max-width: 460px;
  margin: 24px auto;
  padding: 24px;
  border-radius: 14px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
}
h1 { margin: 0 0 8px; font-size: 22px; color: #0f172a; }
p { margin: 0 0 16px; color: #475569; font-size: 14px; }
button {
  padding: 10px 18px;
  border: 0;
  border-radius: 8px;
  background: #059669;
  color: #ffffff;
  font-weight: 600;
  cursor: pointer;
}`;

const DEFAULT_JS = `let clicks = 0;
const btn = document.getElementById('demo-btn');
if (btn) {
  btn.addEventListener('click', () => {
    clicks++;
    btn.textContent = 'Clicks (' + clicks + ')';
    console.log('Button clicked', clicks, 'times');
  });
}
console.log('Web Sandbox ready');`;

const PRO_TEMPLATES: ProTemplate[] = [
  {
    id: 'tpl-aweconnect',
    label: 'AweConnect Fonts Hero',
    langId: 'html',
    html: `<link rel="preconnect" href="https://fonts.aweconnect.dpdns.org" />\n<link rel="stylesheet" href="https://fonts.api.aweconnect.dpdns.org/css2?family=AweSans:wght@400;600;700&display=swap" />\n<section class="hero">\n  <div class="kicker">AweConnect Fonts CDN · Live Embed</div>\n  <h1>Modern Engineering Typography</h1>\n  <p>Fast, crisp type delivery via single-line HTML stylesheet embed.</p>\n</section>`,
    css: `.hero { max-width: 520px; margin: 16px auto; padding: 24px; border-radius: 12px; border: 1px solid #cbd5e1; font-family: 'AweSans', system-ui, sans-serif; }\n.kicker { font-size: 12px; color: #059669; font-weight: 600; margin-bottom: 6px; }\nh1 { margin: 0 0 8px; font-size: 24px; color: #0f172a; }\np { margin: 0; color: #475569; font-size: 14px; }`,
    js: `console.log('AweConnect Template Loaded');`,
  },
  {
    id: 'tpl-bootstrap',
    label: 'Bootstrap 5 Card',
    langId: 'bootstrap',
    html: `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />\n<div class="container py-3">\n  <div class="card shadow-sm">\n    <div class="card-body">\n      <h5 class="card-title">Bootstrap 5.3 · PROSCHOOL</h5>\n      <p class="card-text text-muted">Responsive UI grid and utility components from a single CDN line.</p>\n      <button class="btn btn-success btn-sm" id="bs-btn">Verify</button>\n    </div>\n  </div>\n</div>`,
    css: '',
    js: `document.getElementById('bs-btn')?.addEventListener('click', () => console.log('Bootstrap Button Clicked!'));`,
  },
  {
    id: 'tpl-w3css',
    label: 'W3.CSS Card',
    langId: 'w3css',
    html: `<link rel="stylesheet" href="https://www.w3schools.com/w3css/4/w3.css" />\n<div class="w3-card-4 w3-white w3-round-large w3-margin">\n  <header class="w3-container w3-teal">\n    <h3>W3.CSS Studio</h3>\n  </header>\n  <div class="w3-container w3-padding">\n    <p>Zero JavaScript dependencies with clean responsive utility classes.</p>\n  </div>\n</div>`,
    css: '',
    js: `console.log('W3.CSS Ready');`,
  },
  {
    id: 'tpl-ts-pipeline',
    label: 'TypeScript Pipeline',
    langId: 'typescript',
    script: `interface Student {\n  name: string;\n  score: number;\n}\n\nconst group: number[] = [82, 91, 96, 74, 99];\nconst topScores = group.filter((s: number) => s >= 90);\nconst avg = Math.round(group.reduce((a: number, b: number) => a + b, 0) / group.length);\n\nconsole.log("Top scores:", topScores.join(", "));\nconsole.log("Average score:", avg);`,
  },
  {
    id: 'tpl-python-while',
    label: 'Python Loop & Sum',
    langId: 'python',
    script: `total = 0\ni = 1\nwhile i <= 4:\n  total += i * 10\n  print("Step", i, "Total:", total)\n  i += 1\nprint("Final result:", total)`,
  },
  {
    id: 'tpl-sql-report',
    label: 'SQL Analytics',
    langId: 'sql',
    script: `SELECT id, name, track, score FROM students WHERE score >= 94 ORDER BY score DESC LIMIT 3;`,
  },
];

export function PlaygroundStudio({
  languages,
  initialLanguageId = 'html',
  initialCode,
}: PlaygroundStudioProps) {
  const [selectedLangId, setSelectedLangId] = useState(initialLanguageId);
  const [langFilter, setLangFilter] = useState('');
  const [webTab, setWebTab] = useState<'html' | 'css' | 'js'>('html');
  const [htmlCode, setHtmlCode] = useState(DEFAULT_HTML);
  const [cssCode, setCssCode] = useState(DEFAULT_CSS);
  const [jsCode, setJsCode] = useState(DEFAULT_JS);
  const [scriptCode, setScriptCode] = useState(
    initialCode ??
      languages.find((l) => l.id === initialLanguageId)?.lessons[0]?.starterCode ??
      'print("Hello PROSCHOOL")'
  );
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [webConsoleLogs, setWebConsoleLogs] = useState<{ level: string; text: string }[]>([]);
  const [runResult, setRunResult] = useState<CodeRunResult | null>(null);
  const [activeTraceIdx, setActiveTraceIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const [extraFiles, setExtraFiles] = useState<WorkspaceExtraFile[]>([
    { id: 'file-readme', name: 'README.md', content: '# PROSCHOOL Workspace Project\nDocument notes, architecture decisions, or API schemas here.' },
  ]);
  const [activeExtraFileId, setActiveExtraFileId] = useState<string | null>(null);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [editorMode, setEditorMode] = useState<'edit' | 'diff'>('edit');
  const [baselineText, setBaselineText] = useState(DEFAULT_HTML);
  const [syntaxNotice, setSyntaxNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [jsonImportOpen, setJsonImportOpen] = useState(false);
  const [jsonImportInput, setJsonImportInput] = useState('');

  const [explorerOpen, setExplorerOpen] = useState(true);
  const [quickOpenBar, setQuickOpenBar] = useState(false);
  const [quickOpenQuery, setQuickOpenQuery] = useState('');
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [folders, setFolders] = useState<string[]>(['src', 'docs']);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const [projectTitle, setProjectTitle] = useState('My Project');
  const [execHistory, setExecHistory] = useState<ExecHistoryItem[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    try {
      const raw = localStorage.getItem('proschool_saved_snippets');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const selectedLang = useMemo(
    () => languages.find((l) => l.id === selectedLangId) ?? languages[0],
    [languages, selectedLangId]
  );

  const isWebMode = selectedLang.runnerMode === 'web';

  useEffect(() => {
    if (initialLanguageId) {
      setSelectedLangId(initialLanguageId);
      const target = languages.find((l) => l.id === initialLanguageId);
      if (target) {
        if (target.runnerMode === 'web' && initialCode) {
          setHtmlCode(initialCode);
          setCssCode('');
          setJsCode('');
          setWebTab('html');
        } else if (initialCode) {
          setScriptCode(initialCode);
        }
      }
    }
  }, [initialLanguageId, initialCode, languages]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.source === 'proschool-sandbox') {
        setWebConsoleLogs((prev) => [
          ...prev.slice(-29),
          { level: e.data.level, text: e.data.text },
        ]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const srcDoc = useMemo(() => {
    if (!isWebMode) return '';
    return buildWebPreviewDocument(htmlCode, cssCode, jsCode);
  }, [isWebMode, htmlCode, cssCode, jsCode, previewNonce]);

  const handleLanguageChange = (id: string) => {
    setSelectedLangId(id);
    setActiveExtraFileId(null);
    setSyntaxNotice(null);
    const next = languages.find((l) => l.id === id);
    if (!next) return;
    setRunResult(null);
    setActiveTraceIdx(0);
    if (next.runnerMode === 'web') {
      if (id === 'bootstrap' || id === 'w3css' || id === 'react' || id === 'tailwind') {
        const starter = next.lessons[0]?.starterCode ?? DEFAULT_HTML;
        setHtmlCode(starter);
        setBaselineText(starter);
        setCssCode('');
        setJsCode('');
      } else if (id === 'css') {
        setHtmlCode('<div class="card">PROSCHOOL CSS3</div>');
        setCssCode(DEFAULT_CSS);
        setBaselineText(DEFAULT_CSS);
        setJsCode('');
        setWebTab('css');
      } else {
        setHtmlCode(DEFAULT_HTML);
        setBaselineText(DEFAULT_HTML);
        setCssCode(DEFAULT_CSS);
        setJsCode(DEFAULT_JS);
      }
    } else {
      const starter = next.lessons[2]?.starterCode ?? next.lessons[0]?.starterCode ?? '';
      setScriptCode(starter);
      setBaselineText(starter);
    }
  };

  const applyTemplate = (tpl: ProTemplate) => {
    setSelectedLangId(tpl.langId);
    setActiveExtraFileId(null);
    setSyntaxNotice(null);
    setRunResult(null);
    setActiveTraceIdx(0);
    setWebConsoleLogs([]);
    if (tpl.html !== undefined) {
      setHtmlCode(tpl.html);
      setBaselineText(tpl.html);
      setCssCode(tpl.css ?? '');
      setJsCode(tpl.js ?? '');
      setWebTab('html');
      setPreviewNonce((n) => n + 1);
    } else if (tpl.script !== undefined) {
      setScriptCode(tpl.script);
      setBaselineText(tpl.script);
      const res = runMultiLanguageScript(tpl.script, tpl.langId);
      setRunResult(res);
    }
  };

  const handleSaveProject = () => {
    const cleanTitle = projectTitle.trim() || `${selectedLang.name} Script`;
    const entry: SavedProject = {
      id: `proj-${Date.now()}`,
      title: cleanTitle,
      langId: selectedLang.id,
      html: htmlCode,
      css: cssCode,
      js: jsCode,
      script: scriptCode,
      savedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [entry, ...savedProjects].slice(0, 10);
    setSavedProjects(next);
    try {
      localStorage.setItem('proschool_saved_snippets', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleLoadProject = (proj: SavedProject) => {
    setSelectedLangId(proj.langId);
    setHtmlCode(proj.html);
    setCssCode(proj.css);
    setJsCode(proj.js);
    setScriptCode(proj.script);
    setRunResult(null);
    setPreviewNonce((n) => n + 1);
  };

  const handleDeleteProject = (id: string) => {
    const next = savedProjects.filter((p) => p.id !== id);
    setSavedProjects(next);
    try {
      localStorage.setItem('proschool_saved_snippets', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleRunCode = () => {
    if (isWebMode) {
      setWebConsoleLogs([]);
      setPreviewNonce((n) => n + 1);
      return;
    }
    const res = runMultiLanguageScript(scriptCode, selectedLang.id);
    setRunResult(res);
    setActiveTraceIdx(0);
    const previewText =
      res.stderr[0] ??
      res.stdout[0] ??
      (res.sqlTable ? `${res.sqlTable.rows.length} rows returned` : 'Completed');
    const historyEntry: ExecHistoryItem = {
      id: `run-${Date.now()}`,
      langId: selectedLang.id,
      langName: selectedLang.name,
      code: scriptCode,
      preview: previewText,
      durationMs: res.durationMs,
      success: res.success,
      timeLabel: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setExecHistory((prev) => [historyEntry, ...prev].slice(0, 6));
  };

  const insertScriptSnippet = (kind: 'loop' | 'func' | 'condition' | 'sql') => {
    if (selectedLang.runnerMode === 'sql') {
      const sqlSnippet =
        kind === 'sql'
          ? `SELECT track, COUNT(*) AS total FROM students GROUP BY track;`
          : `SELECT id, name, score FROM students WHERE score >= 90 ORDER BY score DESC;`;
      setScriptCode(sqlSnippet);
      return;
    }
    const isPyStyle = ['python', 'ruby', 'elixir', 'nim'].includes(selectedLang.id);
    let snippet = '';
    if (kind === 'loop') {
      snippet = isPyStyle
        ? `\nfor i in range(1, 5):\n  print("Step:", i)`
        : `\nfor (let i = 1; i <= 4; i++) {\n  console.log("Step:", i);\n}`;
    } else if (kind === 'func') {
      snippet = isPyStyle
        ? `\ndef greet(name):\n  return "Hello " + name\nprint(greet("PROSCHOOL"))`
        : `\nfunction greet(name) {\n  return "Hello " + name;\n}\nconsole.log(greet("PROSCHOOL"));`;
    } else {
      snippet = isPyStyle
        ? `\nscore = 95\nif score >= 90:\n  print("Excellent result")`
        : `\nconst score = 95;\nif (score >= 90) {\n  console.log("Excellent result");\n}`;
    }
    setScriptCode((prev) => (prev.trim() ? `${prev.trimEnd()}${snippet}` : snippet.trimStart()));
  };

  const injectEmbedSnippet = (kind: 'aweconnect' | 'bootstrap' | 'w3css') => {
    if (kind === 'aweconnect') {
      const tag = `<link rel="stylesheet" href="https://fonts.api.aweconnect.dpdns.org/css2?family=AweSans:wght@400;600;700&display=swap" />\n`;
      setHtmlCode((prev) => (prev.includes('aweconnect') ? prev : tag + prev));
    } else if (kind === 'bootstrap') {
      const tag = `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />\n`;
      setHtmlCode((prev) => (prev.includes('bootstrap') ? prev : tag + prev));
    } else {
      const tag = `<link rel="stylesheet" href="https://www.w3schools.com/w3css/4/w3.css" />\n`;
      setHtmlCode((prev) => (prev.includes('w3.css') ? prev : tag + prev));
    }
    setSelectedLangId('html');
    setWebTab('html');
  };

  const activeExtraFile = useMemo(
    () => extraFiles.find((f) => f.id === activeExtraFileId) ?? null,
    [extraFiles, activeExtraFileId]
  );

  const currentEditableText = activeExtraFile
    ? activeExtraFile.content
    : isWebMode
      ? webTab === 'html'
        ? htmlCode
        : webTab === 'css'
          ? cssCode
          : jsCode
      : scriptCode;

  const setCurrentEditableText = (nextVal: string) => {
    if (activeExtraFile) {
      setExtraFiles((prev) =>
        prev.map((f) => (f.id === activeExtraFile.id ? { ...f, content: nextVal } : f))
      );
      return;
    }
    if (isWebMode) {
      if (webTab === 'html') setHtmlCode(nextVal);
      else if (webTab === 'css') setCssCode(nextVal);
      else setJsCode(nextVal);
    } else {
      setScriptCode(nextVal);
    }
  };

  const lineCount = currentEditableText.split('\n').length;

  const updateCursorFromEvent = (e: SyntheticEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const pos = el.selectionStart ?? 0;
    const upToCursor = el.value.slice(0, pos);
    const parts = upToCursor.split('\n');
    setCursorPos({ line: parts.length, col: (parts[parts.length - 1]?.length ?? 0) + 1 });
  };

  const allWorkspaceFileEntries = useMemo(() => {
    const core = isWebMode
      ? [
          { id: '__web_html', name: 'src/index.html', kind: 'web-html' as const },
          { id: '__web_css', name: 'src/styles.css', kind: 'web-css' as const },
          { id: '__web_js', name: 'src/app.js', kind: 'web-js' as const },
        ]
      : [{ id: '__script_main', name: `src/main.${selectedLang.fileExtension}`, kind: 'script' as const }];
    const extras = extraFiles.map((f) => ({ id: f.id, name: f.name, kind: 'extra' as const }));
    return [...core, ...extras];
  }, [isWebMode, selectedLang.fileExtension, extraFiles]);

  const selectWorkspaceEntry = (entry: (typeof allWorkspaceFileEntries)[number]) => {
    if (entry.kind === 'web-html') {
      setActiveExtraFileId(null);
      setWebTab('html');
    } else if (entry.kind === 'web-css') {
      setActiveExtraFileId(null);
      setWebTab('css');
    } else if (entry.kind === 'web-js') {
      setActiveExtraFileId(null);
      setWebTab('js');
    } else if (entry.kind === 'script') {
      setActiveExtraFileId(null);
    } else {
      setActiveExtraFileId(entry.id);
    }
    setQuickOpenBar(false);
    setQuickOpenQuery('');
  };

  const diffRows = useMemo(
    () => (editorMode === 'diff' ? computeLineDiff(baselineText, currentEditableText) : []),
    [editorMode, baselineText, currentEditableText]
  );

  const handleAutoFormat = () => {
    const raw = currentEditableText;
    let formatted = raw;
    if (!activeExtraFile && selectedLang.runnerMode === 'sql') {
      formatted = formatSqlQuery(raw).formatted || raw;
    } else if ((isWebMode && webTab === 'html') || activeExtraFile?.name.endsWith('.xml')) {
      const xmlTry = formatXmlDocument(raw);
      formatted = xmlTry.valid ? xmlTry.formatted : raw.split('\n').map((l) => l.trimEnd()).join('\n');
    } else if (activeExtraFile?.name.endsWith('.json')) {
      try {
        formatted = JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        formatted = raw;
      }
    } else {
      let indent = 0;
      formatted = raw
        .split('\n')
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return '';
          if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
            indent = Math.max(0, indent - 1);
          }
          const padded = `${'  '.repeat(indent)}${trimmed}`;
          if (trimmed.endsWith('{') || trimmed.endsWith('[') || trimmed.endsWith('(')) {
            indent += 1;
          }
          return padded;
        })
        .join('\n');
    }
    setCurrentEditableText(formatted);
    setSyntaxNotice({ ok: true, msg: 'Code formatted cleanly (Auto-Formatted).' });
  };

  const handleSyntaxCheck = () => {
    const code = currentEditableText;
    if (activeExtraFile?.name.endsWith('.json')) {
      try {
        JSON.parse(code);
        setSyntaxNotice({ ok: true, msg: 'JSON syntax is 100% valid.' });
      } catch (err) {
        setSyntaxNotice({ ok: false, msg: err instanceof Error ? err.message : 'JSON parse error' });
      }
      return;
    }
    if (!activeExtraFile && selectedLang.runnerMode === 'sql') {
      const res = formatSqlQuery(code);
      setSyntaxNotice({
        ok: res.valid,
        msg: res.valid ? `SQL syntax is valid (${res.statementCount} statement(s)).` : res.warning ?? 'SQL syntax error',
      });
      return;
    }
    const stack: string[] = [];
    const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
      else if (ch === ')' || ch === ']' || ch === '}') {
        if (stack.pop() !== pairs[ch]) {
          setSyntaxNotice({ ok: false, msg: `Bracket mismatch near "${ch}".` });
          return;
        }
      }
    }
    if (stack.length > 0) {
      setSyntaxNotice({ ok: false, msg: `Unclosed bracket "${stack[stack.length - 1]}".` });
      return;
    }
    setSyntaxNotice({ ok: true, msg: 'Syntax check passed — no unclosed brackets or structural errors.' });
  };

  const handleAddExtraFile = () => {
    const clean = newFileName.trim();
    if (!clean) return;
    const newEntry: WorkspaceExtraFile = {
      id: `file-${Date.now()}`,
      name: clean,
      content: `// ${clean} · PROSCHOOL Workspace\n`,
    };
    setExtraFiles((prev) => [...prev, newEntry]);
    setActiveExtraFileId(newEntry.id);
    setNewFileName('');
    setNewFileOpen(false);
  };

  const handleExportProjectJson = () => {
    const payload = {
      platform: 'PROSCHOOL',
      title: projectTitle,
      langId: selectedLang.id,
      html: htmlCode,
      css: cssCode,
      js: jsCode,
      script: scriptCode,
      extraFiles,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-project-${selectedLang.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportProjectJson = () => {
    try {
      const parsed = JSON.parse(jsonImportInput);
      if (typeof parsed.langId === 'string') setSelectedLangId(parsed.langId);
      if (typeof parsed.title === 'string') setProjectTitle(parsed.title);
      if (typeof parsed.html === 'string') setHtmlCode(parsed.html);
      if (typeof parsed.css === 'string') setCssCode(parsed.css);
      if (typeof parsed.js === 'string') setJsCode(parsed.js);
      if (typeof parsed.script === 'string') setScriptCode(parsed.script);
      if (Array.isArray(parsed.extraFiles)) setExtraFiles(parsed.extraFiles);
      setJsonImportOpen(false);
      setJsonImportInput('');
      setSyntaxNotice({ ok: true, msg: 'Project JSON imported successfully.' });
    } catch {
      setSyntaxNotice({ ok: false, msg: 'Invalid JSON structure for project import.' });
    }
  };

  const handleDownloadFile = () => {
    const content = isWebMode ? buildWebPreviewDocument(htmlCode, cssCode, jsCode) : scriptCode;
    const ext = isWebMode ? 'html' : selectedLang.fileExtension;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-playground.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const onIdeShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setQuickOpenBar((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRunCode();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject();
        setSaveToast('Saved to LocalStorage');
        setTimeout(() => setSaveToast(null), 1500);
      }
    };
    window.addEventListener('keydown', onIdeShortcut);
    return () => window.removeEventListener('keydown', onIdeShortcut);
  });

  const activeFilePathLabel = activeExtraFile
    ? activeExtraFile.name
    : isWebMode
      ? webTab === 'html'
        ? 'src/index.html'
        : webTab === 'css'
          ? 'src/styles.css'
          : 'src/app.js'
      : `src/main.${selectedLang.fileExtension}`;

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Studio Top Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            VS Web IDE &amp; Multi-Language Studio
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Visual Studio–grade Explorer tree, Quick Open (Ctrl+P), Diff view, Ln/Col telemetry &amp; live execution ({languages.length.toLocaleString('en-US')} languages)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Filter language selector in Playground"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            placeholder={`Filter (${languages.length})...`}
            className="w-36 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <label className="sr-only" htmlFor="pg-lang-select">
            Select programming language
          </label>
          <select
            id="pg-lang-select"
            value={selectedLangId}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="max-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {LANGUAGE_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
              const q = langFilter.trim().toLowerCase();
              const catLangs = languages.filter(
                (l) =>
                  l.category === cat.id &&
                  (!q ||
                    l.name.toLowerCase().includes(q) ||
                    l.fileExtension.toLowerCase().includes(q) ||
                    l.id === selectedLangId)
              );
              if (catLangs.length === 0) return null;
              return (
                <optgroup key={cat.id} label={`${cat.label} (${catLangs.length})`}>
                  {catLangs.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.name} (.{lang.fileExtension})
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleRunCode}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(currentEditableText);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadFile}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={handleExportProjectJson}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setJsonImportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
        </div>
      </div>

      {jsonImportOpen && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
            <span>Import Project JSON</span>
            <button
              type="button"
              onClick={() => setJsonImportOpen(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              Close
            </button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <textarea
              rows={3}
              aria-label="Project JSON input"
              value={jsonImportInput}
              onChange={(e) => setJsonImportInput(e.target.value)}
              placeholder="Paste an exported PROSCHOOL project JSON payload..."
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={handleImportProjectJson}
              className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Apply JSON
            </button>
          </div>
        </div>
      )}

      {/* Pro Templates & Local Save Strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
            Starter Templates:
          </span>
          {PRO_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Project name"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project name..."
            className="w-40 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="button"
            onClick={handleSaveProject}
            className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Saved User Snippets Row (when present) */}
      {savedProjects.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <FolderOpen className="h-3.5 w-3.5 text-emerald-600" />
            Saved projects ({savedProjects.length}):
          </span>
          {savedProjects.map((proj) => (
            <div
              key={proj.id}
              className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <button
                type="button"
                onClick={() => handleLoadProject(proj)}
                className="px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {proj.title} ({proj.langId})
              </button>
              <button
                type="button"
                aria-label={`Delete saved project ${proj.title}`}
                onClick={() => handleDeleteProject(proj.id)}
                className="border-l border-slate-200 px-2 py-1 text-slate-400 hover:text-rose-600 dark:border-slate-800"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Main Split VS Code IDE */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Editor Panel with Collapsible Explorer Sidebar */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 lg:col-span-6 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-label="Toggle Explorer sidebar"
                onClick={() => setExplorerOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                  explorerOpen ? 'bg-slate-800 text-emerald-300' : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Explorer</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickOpenBar((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-emerald-500"
              >
                <Search className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>Ctrl+P</span>
              </button>
              {isWebMode ? (
                (['html', 'css', 'js'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setActiveExtraFileId(null);
                      setWebTab(tab);
                    }}
                    className={`rounded-md px-3 py-1 font-mono text-xs transition-colors ${
                      !activeExtraFileId && webTab === tab
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {tab === 'html' ? 'index.html' : tab === 'css' ? 'styles.css' : 'app.js'}
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveExtraFileId(null)}
                  className={`rounded-md px-3 py-1 font-mono text-xs transition-colors ${
                    !activeExtraFileId
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-400 hover:bg-slate-800'
                  }`}
                >
                  main.{selectedLang.fileExtension}
                </button>
              )}

              {extraFiles.map((file) => (
                <div key={file.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setActiveExtraFileId(file.id)}
                    className={`rounded-l-md px-2.5 py-1 font-mono text-xs transition-colors ${
                      activeExtraFileId === file.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    {file.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete file ${file.name}`}
                    onClick={() => {
                      setExtraFiles((prev) => prev.filter((f) => f.id !== file.id));
                      if (activeExtraFileId === file.id) setActiveExtraFileId(null);
                    }}
                    className="rounded-r-md bg-slate-800/70 px-1.5 py-1 text-[10px] text-slate-400 hover:text-rose-400"
                  >
                    ×
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setNewFileOpen((v) => !v)}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded border border-slate-700 px-2 py-1 text-[11px] text-emerald-300 hover:border-emerald-500"
              >
                <FilePlus2 className="h-3 w-3" />
                <span>+ New File</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={handleAutoFormat}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <Wand2 className="h-3 w-3 text-emerald-400" />
                <span>Format</span>
              </button>
              <button
                type="button"
                onClick={handleSyntaxCheck}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <ShieldCheck className="h-3 w-3 text-sky-400" />
                <span>Syntax</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode((m) => (m === 'edit' ? 'diff' : 'edit'))}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] ${
                  editorMode === 'diff'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <GitCompare className="h-3 w-3" />
                <span>Diff</span>
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange(selectedLangId)}
                aria-label="Reset editor code"
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {newFileOpen && (
            <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs">
              <input
                type="text"
                aria-label="New filename"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="Filename (e.g., utils.js, schema.sql)"
                className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddExtraFile}
                className="whitespace-nowrap shrink-0 rounded bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
              >
                Create
              </button>
            </div>
          )}

          {syntaxNotice && (
            <div
              className={`border-b px-4 py-1.5 text-xs font-medium ${
                syntaxNotice.ok
                  ? 'border-emerald-900 bg-emerald-950/60 text-emerald-300'
                  : 'border-rose-900 bg-rose-950/60 text-rose-300'
              }`}
            >
              {syntaxNotice.msg}
            </div>
          )}

          {/* Quick Embed / Code Snippet Injectors */}
          {isWebMode ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-2 text-[11px]">
              <span className="text-slate-400">Quick Embed:</span>
              <button
                type="button"
                onClick={() => injectEmbedSnippet('aweconnect')}
                className="rounded border border-slate-700 px-2 py-0.5 text-emerald-300 hover:border-emerald-500"
              >
                + AweConnect Fonts
              </button>
              <button
                type="button"
                onClick={() => injectEmbedSnippet('bootstrap')}
                className="rounded border border-slate-700 px-2 py-0.5 text-sky-300 hover:border-sky-500"
              >
                + Bootstrap 5
              </button>
              <button
                type="button"
                onClick={() => injectEmbedSnippet('w3css')}
                className="rounded border border-slate-700 px-2 py-0.5 text-amber-300 hover:border-amber-500"
              >
                + W3.CSS
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-2 text-[11px]">
              <span className="text-slate-400">Snippets:</span>
              <button
                type="button"
                onClick={() => insertScriptSnippet('loop')}
                className="rounded border border-slate-700 px-2 py-0.5 text-emerald-300 hover:border-emerald-500"
              >
                + Loop
              </button>
              <button
                type="button"
                onClick={() => insertScriptSnippet('func')}
                className="rounded border border-slate-700 px-2 py-0.5 text-sky-300 hover:border-sky-500"
              >
                + Function
              </button>
              <button
                type="button"
                onClick={() => insertScriptSnippet('condition')}
                className="rounded border border-slate-700 px-2 py-0.5 text-amber-300 hover:border-amber-500"
              >
                + Condition
              </button>
              {selectedLang.runnerMode === 'sql' && (
                <button
                  type="button"
                  onClick={() => insertScriptSnippet('sql')}
                  className="rounded border border-slate-700 px-2 py-0.5 text-purple-300 hover:border-purple-500"
                >
                  + SQL Group
                </button>
              )}
            </div>
          )}

          {/* Ctrl+P Quick Open Bar */}
          {quickOpenBar && (
            <div className="border-b border-slate-800 bg-slate-900/95 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <input
                  type="text"
                  autoFocus
                  aria-label="Quick open workspace file"
                  value={quickOpenQuery}
                  onChange={(e) => setQuickOpenQuery(e.target.value)}
                  placeholder="Quick Open file by path (e.g. src/main, styles.css, README)..."
                  className="flex-1 bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuickOpenBar(false)}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Esc
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allWorkspaceFileEntries
                  .filter((f) => !quickOpenQuery.trim() || f.name.toLowerCase().includes(quickOpenQuery.toLowerCase()))
                  .map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => selectWorkspaceEntry(entry)}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-emerald-300 hover:border-emerald-500"
                    >
                      {entry.name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {newFolderOpen && (
            <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs">
              <input
                type="text"
                aria-label="New folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name (e.g., utils, components)"
                className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newFolderName.trim().replace(/^\/+|\/+$/g, '');
                  if (clean && !folders.includes(clean)) setFolders((prev) => [...prev, clean]);
                  setNewFolderName('');
                  setNewFolderOpen(false);
                }}
                className="whitespace-nowrap shrink-0 rounded bg-emerald-600 px-3 py-1 font-semibold text-white"
              >
                Add Folder
              </button>
            </div>
          )}

          {/* Explorer Sidebar + Code Editor Surface */}
          <div className="flex min-h-[380px] flex-1">
            {explorerOpen && (
              <aside
                aria-label="Workspace File Explorer"
                className="hidden w-44 shrink-0 flex-col justify-between border-r border-slate-800 bg-slate-900/70 p-2.5 sm:flex"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    <span>Explorer</span>
                    <button
                      type="button"
                      aria-label="Create new workspace folder"
                      onClick={() => setNewFolderOpen((v) => !v)}
                      className="text-slate-400 hover:text-emerald-300"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 font-mono text-[11px]">
                    {folders.map((folder) => (
                      <div key={folder} className="flex items-center gap-1.5 px-1 py-0.5 text-slate-400">
                        <ChevronRight className="h-3 w-3 shrink-0" />
                        <Folder className="h-3 w-3 shrink-0 text-amber-400" />
                        <span className="truncate">{folder}/</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-0.5 border-t border-slate-800 pt-2 font-mono text-[11px]">
                    {allWorkspaceFileEntries.map((entry) => {
                      const isCurrent =
                        (entry.kind === 'extra' && activeExtraFileId === entry.id) ||
                        (!activeExtraFileId &&
                          ((entry.kind === 'web-html' && webTab === 'html') ||
                            (entry.kind === 'web-css' && webTab === 'css') ||
                            (entry.kind === 'web-js' && webTab === 'js') ||
                            entry.kind === 'script'));
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => selectWorkspaceEntry(entry)}
                          className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left transition-colors ${
                            isCurrent
                              ? 'bg-emerald-600/20 font-semibold text-emerald-300'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <FileCode2 className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
                          <span className="truncate">{entry.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-2 font-mono text-[10px] text-slate-500">
                  Ctrl+Enter: Run
                  <br />
                  Ctrl+S: Save Snapshot
                </div>
              </aside>
            )}

            {editorMode === 'diff' ? (
              <div className="flex-1 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-6">
                {diffRows.map((row, idx) => (
                  <div
                    key={idx}
                    className={`rounded px-2 ${
                      row.type === 'added'
                        ? 'bg-emerald-950/70 text-emerald-300'
                        : row.type === 'removed'
                          ? 'bg-rose-950/70 text-rose-300'
                          : 'text-slate-400'
                    }`}
                  >
                    <span className="mr-2 inline-block w-3 font-bold">
                      {row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '}
                    </span>
                    {row.line || ' '}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-1">
                <div
                  aria-hidden="true"
                  className="select-none border-r border-slate-800 bg-slate-950 px-3 py-4 text-right font-mono text-xs leading-6 text-slate-600 tabular-nums"
                >
                  {Array.from({ length: Math.max(14, lineCount) }).map((_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  ref={editorRef}
                  aria-label="Playground code editor"
                  value={currentEditableText}
                  onChange={(e) => {
                    setCurrentEditableText(e.target.value);
                    updateCursorFromEvent(e);
                  }}
                  onClick={updateCursorFromEvent}
                  onKeyUp={updateCursorFromEvent}
                  onSelect={updateCursorFromEvent}
                  spellCheck={false}
                  className="w-full resize-none bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-100 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* VS Code Bottom IDE Status Bar */}
          <div
            data-testid="ide-status-bar"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-emerald-950/70 px-3 py-1.5 font-mono text-[11px] tabular-nums text-emerald-200"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 font-semibold">
                <GitBranch className="h-3 w-3" aria-hidden="true" />
                <span>main</span>
              </span>
              <span className="truncate text-slate-300">{activeFilePathLabel}</span>
              {saveToast && <span className="text-emerald-300">{saveToast}</span>}
            </div>
            <div className="flex items-center gap-3 text-slate-300">
              <span>Ln {cursorPos.line}, Col {cursorPos.col}</span>
              <span>Spaces: 2</span>
              <span>UTF-8</span>
              <span className="text-emerald-300">{selectedLang.name}</span>
            </div>
          </div>
        </div>

        {/* Right Output / Preview / Tracer Panel */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          {isWebMode ? (
            <>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Live Web Preview
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                    <button
                      type="button"
                      aria-label="Desktop viewport"
                      onClick={() => setPreviewViewport('desktop')}
                      className={`rounded p-1.5 ${
                        previewViewport === 'desktop'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Tablet viewport"
                      onClick={() => setPreviewViewport('tablet')}
                      className={`rounded p-1.5 ${
                        previewViewport === 'tablet'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      <Tablet className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Mobile viewport"
                      onClick={() => setPreviewViewport('mobile')}
                      className={`rounded p-1.5 ${
                        previewViewport === 'mobile'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex justify-center overflow-x-auto bg-slate-100 p-3 dark:bg-slate-950">
                  <iframe
                    key={previewNonce}
                    title="Playground live web preview"
                    sandbox="allow-scripts"
                    srcDoc={srcDoc}
                    className={`h-[260px] rounded-lg border border-slate-200 bg-white transition-all ${
                      previewViewport === 'mobile'
                        ? 'w-[340px]'
                        : previewViewport === 'tablet'
                          ? 'w-[768px] max-w-full'
                          : 'w-full'
                    }`}
                  />
                </div>
              </div>

              {/* Console Output */}
              <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 text-slate-200 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                    Browser Console
                  </span>
                  <button
                    type="button"
                    onClick={() => setWebConsoleLogs([])}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto font-mono text-xs">
                  {webConsoleLogs.length === 0 ? (
                    <div className="text-slate-500">console.log() output will appear here...</div>
                  ) : (
                    webConsoleLogs.map((entry, idx) => (
                      <div
                        key={idx}
                        className={entry.level === 'error' ? 'text-rose-400' : 'text-emerald-300'}
                      >
                        &gt; {entry.text}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Terminal / SQL Table Result */}
              <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 text-slate-100 dark:border-slate-800">
                <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <Terminal className="h-4 w-4" />
                    Execution Terminal ({selectedLang.name})
                  </span>
                  {runResult && (
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      {runResult.durationMs} ms
                    </span>
                  )}
                </div>

                {!runResult ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Click &ldquo;Run&rdquo; to execute your {selectedLang.name} code.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {runResult.stderr.length > 0 && (
                      <pre className="rounded-lg bg-rose-950/60 p-3 font-mono text-xs text-rose-300">
                        {runResult.stderr.join('\n')}
                      </pre>
                    )}

                    {runResult.stdout.length > 0 && (
                      <pre className="max-h-48 overflow-auto font-mono text-xs leading-6 text-emerald-300">
                        {runResult.stdout.join('\n')}
                      </pre>
                    )}

                    {runResult.sqlTable && (
                      <div className="overflow-x-auto rounded-lg border border-slate-800">
                        <table className="w-full text-left font-mono text-xs">
                          <thead className="bg-slate-900 text-slate-300">
                            <tr>
                              {runResult.sqlTable.columns.map((col) => (
                                <th key={col} className="px-3 py-2 font-semibold">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {runResult.sqlTable.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-900/50">
                                {runResult.sqlTable!.columns.map((col) => (
                                  <td key={col} className="px-3 py-2 tabular-nums text-slate-200">
                                    {String(row[col] ?? '')}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Step-by-Step Variable & Memory Execution Tracer */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    Step-by-Step Memory &amp; Variable Tracer
                  </span>
                  {runResult && runResult.steps.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTraceIdx((i) => (i + 1) % runResult.steps.length)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <StepForward className="h-3 w-3" />
                      <span>
                        Step {activeTraceIdx + 1}/{runResult.steps.length}
                      </span>
                    </button>
                  )}
                </div>

                {!runResult || runResult.steps.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Run your code to inspect variable mutations and runtime state step by step.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-slate-950 dark:text-emerald-300">
                      Line {runResult.steps[activeTraceIdx].line}:{' '}
                      {runResult.steps[activeTraceIdx].statement}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {Object.entries(runResult.steps[activeTraceIdx].variables).map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-slate-800"
                        >
                          <div className="text-[10px] text-slate-500">{k}</div>
                          <div className="truncate font-semibold text-slate-900 dark:text-white">
                            {v}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Execution History */}
              {execHistory.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                      <History className="h-3.5 w-3.5 text-emerald-600" />
                      Execution History ({execHistory.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setExecHistory([])}
                      className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {execHistory.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedLangId(item.langId);
                          setScriptCode(item.code);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {item.langName}
                            </span>
                            <span
                              className={`font-mono text-[10px] ${
                                item.success ? 'text-emerald-600' : 'text-rose-500'
                              }`}
                            >
                              {item.success ? 'OK' : 'ERR'}
                            </span>
                          </div>
                          <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.preview}
                          </div>
                        </div>
                        <div className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400">
                          <Clock className="h-3 w-3" />
                          <span>{item.durationMs}ms</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
