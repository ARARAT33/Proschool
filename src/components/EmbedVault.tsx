import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Layers,
  Monitor,
  Plus,
  Search,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AWEUI_COMPONENTS, AWEUI_CSS_BUNDLE } from '../data/ecosystemData';
import { AWECONNECT_FONT_FAMILIES, EMBED_VAULT_PACKAGES } from '../data/securityAndEmbeds';
import type { EmbedPackage } from '../types/proschool';
import { buildWebsiteEmbedCode } from '../utils/ecosystemEngine';

interface EmbedVaultProps {
  selectedEmbedId: string | null;
  initialTab?: 'vault' | 'site-embed' | 'aweui';
  onOpenInPlayground: (htmlSnippet: string) => void;
}

const VAULT_CATEGORIES = [
  { id: 'all', label: 'All Embed Packages' },
  { id: 'fonts', label: 'Fonts (AweConnect / Google)' },
  { id: 'css-framework', label: 'Bootstrap, W3.CSS & CSS Frameworks' },
  { id: 'js-library', label: 'JS Libraries' },
  { id: 'icons', label: 'Icons' },
] as const;

const COMPONENT_PRESETS: Record<string, { label: string; html: string }[]> = {
  'bootstrap-5': [
    {
      label: 'Hero Card',
      html: `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />\n<div class="p-3 bg-light rounded border"><h4 class="mb-2">Bootstrap 5.3 Live Preview</h4><button class="btn btn-primary me-2">Primary</button><button class="btn btn-outline-success">Confirm</button></div>`,
    },
    {
      label: 'Navbar',
      html: `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />\n<nav class="navbar navbar-dark bg-dark px-3 rounded"><span class="navbar-brand mb-0 h1">PROSCHOOL</span><button class="btn btn-success btn-sm">Sign In</button></nav>`,
    },
    {
      label: 'Login Form',
      html: `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />\n<form class="p-3 border rounded bg-white"><input class="form-control mb-2" placeholder="Email address" /><button class="btn btn-dark btn-sm w-100">Submit</button></form>`,
    },
  ],
  'w3css-embed': [
    {
      label: 'W3 Card',
      html: `<link rel="stylesheet" href="https://www.w3schools.com/w3css/4/w3.css" />\n<div class="w3-card w3-padding w3-white"><h4 class="w3-text-teal">W3.CSS Preview</h4><p>Lightweight, responsive CSS layout.</p><button class="w3-button w3-teal w3-round">Get Started</button></div>`,
    },
    {
      label: 'W3 Panel',
      html: `<link rel="stylesheet" href="https://www.w3schools.com/w3css/4/w3.css" />\n<div class="w3-panel w3-pale-green w3-border w3-round"><p class="w3-margin-top">Ready-to-use W3.CSS notification panel</p></div>`,
    },
  ],
  'bulma-css': [
    {
      label: 'Bulma Box',
      html: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bulma@1.0.2/css/bulma.min.css" />\n<div class="box"><h4 class="title is-5">Bulma 1.0 UI</h4><button class="button is-link">Confirm</button></div>`,
    },
    {
      label: 'Notification',
      html: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bulma@1.0.2/css/bulma.min.css" />\n<div class="notification is-primary">Bulma Clean Notification Banner</div>`,
    },
  ],
};

export function EmbedVault({ selectedEmbedId, initialTab, onOpenInPlayground }: EmbedVaultProps) {
  const [vaultMode, setVaultMode] = useState<'vault' | 'site-embed' | 'aweui'>(initialTab ?? 'vault');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(selectedEmbedId ?? 'aweconnect-fonts');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Sync external initialTab navigation (e.g. from Mega Drawer)
  useEffect(() => {
    if (initialTab) setVaultMode(initialTab);
  }, [initialTab]);

  // Full Website & Responsive Frame Embed Builder state
  const [siteEmbedMode, setSiteEmbedMode] = useState<'url' | 'html-bundle'>('url');
  const [siteUrlOrHtml, setSiteUrlOrHtml] = useState('https://fonts.aweconnect.dpdns.org/');
  const [siteTitle, setSiteTitle] = useState('PROSCHOOL Embedded Site');
  const [siteRatio, setSiteRatio] = useState<'16:9' | '4:3' | 'full'>('16:9');
  const [siteViewport, setSiteViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [allowScripts, setAllowScripts] = useState(true);
  const [allowForms, setAllowForms] = useState(true);
  const [allowSameOrigin, setAllowSameOrigin] = useState(false);

  // AweUI 1.0 Component Library Browser state
  const [aweCategory, setAweCategory] = useState<string>('All');
  const [aweSearch, setAweSearch] = useState('');
  const [selectedAweId, setSelectedAweId] = useState(AWEUI_COMPONENTS[0].id);

  // Interactive AweConnect Font Customizer & 3-Font Pairing state
  const [displayFont, setDisplayFont] = useState('AweDisplay');
  const [bodyFont, setBodyFont] = useState('AweSans');
  const [monoFont, setMonoFont] = useState('AweMono');
  const [fontWeight, setFontWeight] = useState('600');
  const [fontSizePx, setFontSizePx] = useState(24);
  const [specimenText, setSpecimenText] = useState(
    'PROSCHOOL · Modern Engineering & Multilingual Typography 2026'
  );

  // Component preset switcher per active package
  const [componentIdx, setComponentIdx] = useState(0);

  // Custom user embeds persisted in localStorage
  const [customEmbeds, setCustomEmbeds] = useState<EmbedPackage[]>(() => {
    try {
      const raw = localStorage.getItem('proschool_custom_embeds');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [newEmbedName, setNewEmbedName] = useState('');
  const [newEmbedUrl, setNewEmbedUrl] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);

  // User's custom Website Stack Bundle
  const [stackIds, setStackIds] = useState<string[]>(['aweconnect-fonts', 'bootstrap-5']);

  const allPackages = useMemo(
    () => [...EMBED_VAULT_PACKAGES, ...customEmbeds],
    [customEmbeds]
  );

  const filteredPackages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPackages.filter((pkg) => {
      if (catFilter !== 'all' && pkg.category !== catFilter) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.provider.toLowerCase().includes(q) ||
        pkg.description.toLowerCase().includes(q) ||
        pkg.homepageUrl.toLowerCase().includes(q)
      );
    });
  }, [allPackages, catFilter, query]);

  const activePkg: EmbedPackage = useMemo(
    () => allPackages.find((p) => p.id === activeId) ?? allPackages[0],
    [allPackages, activeId]
  );

  const activePresets = COMPONENT_PRESETS[activePkg.id] ?? null;
  const activePreviewHtml =
    activePresets && activePresets[componentIdx]
      ? activePresets[componentIdx].html
      : activePkg.previewHtml;

  const aweconnectHtml = `<link rel="preconnect" href="https://fonts.aweconnect.dpdns.org" />\n<link rel="preconnect" href="https://fonts.api.aweconnect.dpdns.org" crossorigin />\n<link rel="stylesheet" href="https://fonts.api.aweconnect.dpdns.org/css2?family=${displayFont}:wght@700&family=${bodyFont}:wght@${fontWeight}&family=${monoFont}:wght@500&display=swap" />`;
  const aweconnectCss = `@import url('https://fonts.api.aweconnect.dpdns.org/css2?family=${displayFont}:wght@700&family=${bodyFont}:wght@${fontWeight}&family=${monoFont}:wght@500&display=swap');\n\n:root {\n  --font-display: '${displayFont}', 'Noto Sans Armenian', sans-serif;\n  --font-sans: '${bodyFont}', 'Noto Sans Armenian', sans-serif;\n  --font-mono: '${monoFont}', monospace;\n}`;

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleStack = (id: string) => {
    setStackIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAddCustomEmbed = () => {
    const cleanName = newEmbedName.trim();
    const cleanUrl = newEmbedUrl.trim();
    if (!cleanName || !cleanUrl) return;
    const isCss = cleanUrl.endsWith('.css') || cleanUrl.includes('css');
    const htmlEmbed = cleanUrl.startsWith('<')
      ? cleanUrl
      : isCss
        ? `<link rel="stylesheet" href="${cleanUrl}" />`
        : `<script src="${cleanUrl}"></script>`;

    const customPkg: EmbedPackage = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      provider: 'Custom User CDN',
      category: isCss ? 'css-framework' : 'js-library',
      categoryLabel: 'Custom Vault',
      version: 'Custom',
      homepageUrl: cleanUrl.startsWith('http') ? cleanUrl : 'https://fonts.aweconnect.dpdns.org/',
      cdnUrls: [cleanUrl],
      description: 'User-saved custom Embed package.',
      features: ['Saved locally in browser', 'Available in combined website stack bundle'],
      htmlEmbed,
      previewHtml: `<div style="padding:16px;border:1px solid #cbd5e1;border-radius:8px;"><strong>${cleanName}</strong><div style="font-size:12px;color:#475569;">Ready to embed</div></div>`,
    };

    const next = [...customEmbeds, customPkg];
    setCustomEmbeds(next);
    setActiveId(customPkg.id);
    setNewEmbedName('');
    setNewEmbedUrl('');
    setShowCustomForm(false);
    try {
      localStorage.setItem('proschool_custom_embeds', JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const combinedBundleHtml = useMemo(() => {
    return allPackages
      .filter((p) => stackIds.includes(p.id))
      .map(
        (p) =>
          `<!-- ${p.name} (${p.version}) -->\n${p.id === 'aweconnect-fonts' ? aweconnectHtml : p.htmlEmbed}`
      )
      .join('\n\n');
  }, [allPackages, stackIds, aweconnectHtml]);

  const downloadStarterIndexHtml = () => {
    const doc = `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>My Site — PROSCHOOL Embed Bundle</title>\n${combinedBundleHtml
      .split('\n')
      .map((l) => '  ' + l)
      .join('\n')}\n</head>\n<body>\n  <main style="padding: 32px; max-width: 960px; margin: auto;">\n    <h1>Hello World</h1>\n    <p>Generated with the PROSCHOOL Embed Vault.</p>\n  </main>\n</body>\n</html>`;
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Header Split */}
      <div className="mb-6 grid items-stretch gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-center space-y-3 lg:col-span-7">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Archive, CDN Registry, AweUI 1.0 &amp; Full-Site Embed System
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Fonts, AweUI 1.0 &amp; Full-Site Embed Vault
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Combine AweConnect Fonts, Bootstrap 5.3, W3.CSS, and our native AweUI 1.0 (55+ components) design system, or embed complete websites and HTML bundles inside a responsive sandboxed viewport.
          </p>
        </div>
        <div className="lg:col-span-5">
          {!imgFailed ? (
            <img
              src="/src/assets/images/proschool_type_vault_1796505955448.jpg"
              alt="PROSCHOOL typographic and UI design block vault architecture"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-52 w-full rounded-lg border border-slate-200 object-cover lg:h-full dark:border-slate-800"
            />
          ) : (
            <div className="flex h-52 items-center justify-center rounded-lg bg-slate-100 text-slate-700 lg:h-full dark:bg-slate-800 dark:text-slate-200">
              <Layers className="h-10 w-10" />
            </div>
          )}
        </div>
      </div>

      {/* Vault Mode Switcher */}
      <div className="mb-8 flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-slate-800" role="tablist">
        {[
          { id: 'vault', label: `CDN Vault & AweConnect (${allPackages.length})` },
          { id: 'site-embed', label: 'Full-Site Embed Builder' },
          { id: 'aweui', label: `AweUI 1.0 CSS & ${AWEUI_COMPONENTS.length} Components` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={vaultMode === tab.id}
            onClick={() => setVaultMode(tab.id as typeof vaultMode)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              vaultMode === tab.id
                ? 'bg-slate-900 text-white dark:bg-emerald-600'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {vaultMode === 'site-embed' && (() => {
        const result = buildWebsiteEmbedCode({
          mode: siteEmbedMode,
          urlOrCode: siteUrlOrHtml,
          title: siteTitle,
          aspectRatio: siteRatio,
          allowScripts,
          allowForms,
          allowSameOrigin,
        });
        const frameWidth =
          siteViewport === 'mobile' ? '375px' : siteViewport === 'tablet' ? '768px' : '100%';
        const downloadEmbedPage = () => {
          const doc = `<!doctype html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${siteTitle}</title></head>\n<body style="margin:24px;font-family:system-ui,sans-serif">\n${result.embedHtml}\n</body>\n</html>`;
          const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
          const u = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = u;
          a.download = 'embed-site.html';
          a.click();
          URL.revokeObjectURL(u);
        };
        return (
          <div className="space-y-6">
            <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
              <div className="space-y-4 lg:col-span-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Globe className="h-4 w-4" />
                  <span>Full-Site &amp; Responsive Frame Embed Builder</span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSiteEmbedMode('url');
                      setSiteUrlOrHtml('https://fonts.aweconnect.dpdns.org/');
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      siteEmbedMode === 'url'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    External Site URL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSiteEmbedMode('html-bundle');
                      setSiteUrlOrHtml(
                        '<main style="padding:32px;font-family:system-ui;background:#f8fafc;min-height:360px;">\n  <h1 style="color:#0f172a">Complete Embedded Website</h1>\n  <p style="color:#475569">Running safely inside a sandboxed srcdoc viewport.</p>\n  <button onclick="this.textContent=\'Active\'" style="padding:10px 18px;background:#059669;color:#fff;border:0;border-radius:8px;cursor:pointer">Verify</button>\n</main>'
                      );
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      siteEmbedMode === 'html-bundle'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Full HTML Bundle (SrcDoc)
                  </button>
                </div>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Frame Title (for Accessibility)
                  <input
                    type="text"
                    value={siteTitle}
                    onChange={(e) => setSiteTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {siteEmbedMode === 'url' ? 'HTTPS Website URL' : 'HTML/CSS/JS Source (Full Document)'}
                  {siteEmbedMode === 'url' ? (
                    <input
                      type="url"
                      value={siteUrlOrHtml}
                      onChange={(e) => setSiteUrlOrHtml(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  ) : (
                    <textarea
                      rows={5}
                      value={siteUrlOrHtml}
                      onChange={(e) => setSiteUrlOrHtml(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  )}
                </label>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="text-slate-700 dark:text-slate-300">
                    Aspect Ratio
                    <select
                      value={siteRatio}
                      onChange={(e) => setSiteRatio(e.target.value as '16:9' | '4:3' | 'full')}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="16:9">16:9 Widescreen</option>
                      <option value="4:3">4:3 Classic</option>
                      <option value="full">Full Height (760px)</option>
                    </select>
                  </label>
                  <div className="space-y-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Sandbox Permissions</span>
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <input type="checkbox" checked={allowScripts} onChange={(e) => setAllowScripts(e.target.checked)} />
                      <span>allow-scripts</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <input type="checkbox" checked={allowForms} onChange={(e) => setAllowForms(e.target.checked)} />
                      <span>allow-forms</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <input type="checkbox" checked={allowSameOrigin} onChange={(e) => setAllowSameOrigin(e.target.checked)} />
                      <span>allow-same-origin</span>
                    </label>
                  </div>
                </div>

                {!result.valid ? (
                  <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    {result.error}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyText('site-embed-code', result.embedHtml)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        {copiedId === 'site-embed-code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>Copy Embed Code</span>
                      </button>
                      <button
                        type="button"
                        onClick={downloadEmbedPage}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download HTML</span>
                      </button>
                    </div>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                      {result.embedHtml}
                    </pre>
                  </div>
                )}
              </div>

              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Live Responsive Preview ({siteViewport.toUpperCase()})
                  </span>
                  <div className="flex gap-1.5">
                    {[
                      { id: 'desktop', icon: Monitor, label: 'Desktop' },
                      { id: 'tablet', icon: Tablet, label: 'Tablet' },
                      { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                    ].map((vp) => {
                      const VpIcon = vp.icon;
                      return (
                        <button
                          key={vp.id}
                          type="button"
                          onClick={() => setSiteViewport(vp.id as typeof siteViewport)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                            siteViewport === vp.id
                              ? 'bg-slate-900 text-white dark:bg-emerald-600'
                              : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <VpIcon className="h-3.5 w-3.5" />
                          <span>{vp.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
                  {result.valid ? (
                    siteEmbedMode === 'url' ? (
                      <iframe
                        src={siteUrlOrHtml.trim()}
                        title={siteTitle}
                        sandbox={`${allowScripts ? 'allow-scripts ' : ''}${allowForms ? 'allow-forms ' : ''}${allowSameOrigin ? 'allow-same-origin' : ''}`.trim()}
                        style={{ width: frameWidth, height: '420px' }}
                        className="rounded-lg border border-slate-300 bg-white shadow-sm"
                      />
                    ) : (
                      <iframe
                        srcDoc={result.srcDoc}
                        title={siteTitle}
                        sandbox={`${allowScripts ? 'allow-scripts ' : ''}${allowForms ? 'allow-forms ' : ''}${allowSameOrigin ? 'allow-same-origin' : ''}`.trim()}
                        style={{ width: frameWidth, height: '420px' }}
                        className="rounded-lg border border-slate-300 bg-white shadow-sm"
                      />
                    )
                  ) : (
                    <div className="py-20 text-xs text-slate-500">Enter a valid URL to preview.</div>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Note: Some external hosts block iframe embedding via X-Frame-Options or CSP frame-ancestors headers. For those sites, switch to Full HTML Bundle (SrcDoc) mode.
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {vaultMode === 'aweui' && (() => {
        const categories = ['All', ...Array.from(new Set(AWEUI_COMPONENTS.map((c) => c.category)))];
        const qAwe = aweSearch.trim().toLowerCase();
        const visibleAwe = AWEUI_COMPONENTS.filter(
          (c) =>
            (aweCategory === 'All' || c.category === aweCategory) &&
            (!qAwe || c.name.toLowerCase().includes(qAwe) || c.category.toLowerCase().includes(qAwe))
        );
        const currentAwe = AWEUI_COMPONENTS.find((c) => c.id === selectedAweId) ?? visibleAwe[0] ?? AWEUI_COMPONENTS[0];
        const downloadAweCss = () => {
          const blob = new Blob([AWEUI_CSS_BUNDLE], { type: 'text/css;charset=utf-8' });
          const u = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = u;
          a.download = 'aweui-v1.css';
          a.click();
          URL.revokeObjectURL(u);
        };
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  AweUI v1.0 · PROSCHOOL Native CSS Design System ({AWEUI_COMPONENTS.length} Components)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Lightweight, zero-JavaScript-dependency, WAI-ARIA compliant alternative to Bootstrap and W3.CSS.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyText('aweui-css-bundle', AWEUI_CSS_BUNDLE)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  {copiedId === 'aweui-css-bundle' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy AweUI CSS</span>
                </button>
                <button
                  type="button"
                  onClick={downloadAweCss}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download aweui-v1.css</span>
                </button>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <input
                  type="search"
                  value={aweSearch}
                  onChange={(e) => setAweSearch(e.target.value)}
                  placeholder="Search AweUI components (Button, Card, Grid, Form)..."
                  aria-label="Search AweUI components"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setAweCategory(cat)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        aweCategory === cat
                          ? 'bg-slate-900 text-white dark:bg-emerald-600'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                  {visibleAwe.map((comp) => (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => setSelectedAweId(comp.id)}
                      className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
                        comp.id === currentAwe.id
                          ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{comp.name}</div>
                        <div className="text-[11px] text-slate-500">{comp.category}</div>
                      </div>
                      <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">.{comp.id}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{currentAwe.category}</div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{currentAwe.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{currentAwe.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(`awe-${currentAwe.id}`, currentAwe.html)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                    >
                      {copiedId === `awe-${currentAwe.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>Copy HTML</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInPlayground(`<style>\n${AWEUI_CSS_BUNDLE}\n</style>\n${currentAwe.html}`)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-slate-700"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>Studio</span>
                    </button>
                  </div>
                </div>

                <iframe
                  title={`${currentAwe.name} preview`}
                  sandbox="allow-scripts"
                  srcDoc={`<!doctype html><html><head><style>${AWEUI_CSS_BUNDLE} body{margin:16px;font-family:system-ui,sans-serif;}</style></head><body>${currentAwe.html}</body></html>`}
                  className="h-44 w-full rounded-lg border border-slate-200 bg-white"
                />

                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">HTML Markup</div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                    {currentAwe.html}
                  </pre>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">Accessibility (WAI-ARIA)</div>
                  <div className="mt-1 text-slate-600 dark:text-slate-400">{currentAwe.accessibility}</div>
                  <div className="mt-2 font-mono text-[11px] text-slate-500">
                    Props API: {currentAwe.props.map((p) => `${p.name}: ${p.type}`).join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {vaultMode === 'vault' && (
        <>

      {/* Featured AweConnect Fonts 3-Font Pairing Studio */}
      <div className="mb-8 rounded-xl border border-emerald-500/50 bg-white p-6 dark:border-emerald-700/60 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Primary Embed Engine · AweConnect 3-Font Pairing &amp; CSS Tokens
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              AweConnect Fonts CDN Studio
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href="https://fonts.aweconnect.dpdns.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
            >
              <span>fonts.aweconnect.dpdns.org</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="https://fonts.api.aweconnect.dpdns.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
            >
              <span>fonts.api.aweconnect.dpdns.org</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Display Font
                <select
                  value={displayFont}
                  onChange={(e) => setDisplayFont(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {AWECONNECT_FONT_FAMILIES.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Body Font
                <select
                  value={bodyFont}
                  onChange={(e) => setBodyFont(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {AWECONNECT_FONT_FAMILIES.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Mono Code
                <select
                  value={monoFont}
                  onChange={(e) => setMonoFont(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {AWECONNECT_FONT_FAMILIES.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Weight ({fontWeight})
                <select
                  value={fontWeight}
                  onChange={(e) => setFontWeight(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="400">400</option>
                  <option value="500">500</option>
                  <option value="600">600</option>
                  <option value="700">700</option>
                  <option value="400;600;700">400;600;700</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="sm:col-span-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Live Specimen Preview
                <input
                  type="text"
                  value={specimenText}
                  onChange={(e) => setSpecimenText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Size ({fontSizePx}px)
                <input
                  type="range"
                  min={14}
                  max={38}
                  value={fontSizePx}
                  onChange={(e) => setFontSizePx(Number(e.target.value))}
                  className="mt-3 w-full accent-emerald-600"
                />
              </label>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-1 text-[11px] text-slate-500">
                {displayFont} + {bodyFont} + {monoFont} · Weight {fontWeight} · {fontSizePx}px
              </div>
              <p
                style={{
                  fontSize: `${fontSizePx}px`,
                  fontWeight: fontWeight.includes(';') ? 600 : Number(fontWeight),
                  fontFamily:
                    displayFont === 'AweMono' ? 'var(--font-mono)' : 'var(--font-display)',
                }}
                className="leading-snug text-slate-900 dark:text-white"
              >
                {specimenText}
              </p>
              <div className="mt-2 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                const font = &quot;{monoFont}&quot;; // fonts.api.aweconnect.dpdns.org
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>HTML &lt;link&gt; 3-Font Embed Code</span>
                <button
                  type="button"
                  onClick={() => copyText('awe-html', aweconnectHtml)}
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  {copiedId === 'awe-html' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Copy HTML</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                {aweconnectHtml}
              </pre>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>CSS @import &amp; :root Design Tokens</span>
                <button
                  type="button"
                  onClick={() => copyText('awe-css', aweconnectCss)}
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  {copiedId === 'awe-css' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Copy CSS</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-300">
                {aweconnectCss}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Vault Search, Filter & Add Custom Embed */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search vault (AweConnect, Bootstrap, W3.CSS, Google Fonts, HTMX)..."
              aria-label="Search embed vault"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCustomForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-600" />
            <span>Add Custom Embed</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {VAULT_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                catFilter === c.id
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add Custom CDN / Embed Modal Inline Form */}
      {showCustomForm && (
        <div className="mb-6 grid gap-3 rounded-xl border border-emerald-500/40 bg-white p-4 sm:grid-cols-12 dark:bg-slate-900">
          <input
            type="text"
            aria-label="Package name"
            value={newEmbedName}
            onChange={(e) => setNewEmbedName(e.target.value)}
            placeholder="e.g. AweConnect Custom Icons"
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <input
            type="text"
            aria-label="CDN URL or Embed snippet"
            value={newEmbedUrl}
            onChange={(e) => setNewEmbedUrl(e.target.value)}
            placeholder="https://... or <link ... />"
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs sm:col-span-6 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddCustomEmbed}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 sm:col-span-2"
          >
            Save to Vault
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Package Cards List */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {filteredPackages.map((pkg) => {
            const isSelected = pkg.id === activePkg.id;
            const inStack = stackIds.includes(pkg.id);
            return (
              <div
                key={pkg.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {pkg.provider} · {pkg.version}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(pkg.id);
                        setComponentIdx(0);
                      }}
                      className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      View Code
                    </button>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {pkg.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {pkg.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => copyText(pkg.id, pkg.htmlEmbed)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedId === pkg.id ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>Embed</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleStack(pkg.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        inStack
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {inStack ? <Trash2 className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      <span>{inStack ? 'In Bundle' : 'My Site'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInPlayground(`${pkg.htmlEmbed}\n${pkg.previewHtml}`)}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 dark:bg-slate-700"
                    >
                      <Code2 className="h-3 w-3" />
                      <span>Try</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Sticky Inspector & Combined Website Bundle Builder */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Active Package Details */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">{activePkg.categoryLabel}</div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {activePkg.name}
                </h3>
              </div>
              <a
                href={activePkg.homepageUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <span>Official Site</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <ul className="mb-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {activePkg.features.map((f, idx) => (
                <li key={idx}>· {f}</li>
              ))}
            </ul>

            <div className="mb-3">
              <div className="mb-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                CDN Embed Code
              </div>
              <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                {activePkg.htmlEmbed}
              </pre>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Live Preview</span>
                {activePresets && (
                  <div className="flex gap-1">
                    {activePresets.map((preset, idx) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setComponentIdx(idx)}
                        className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                          componentIdx === idx
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <iframe
                title={`${activePkg.name} preview`}
                sandbox="allow-scripts"
                srcDoc={`<!doctype html><html><body style="margin:10px;font-family:system-ui,sans-serif">${activePreviewHtml}</body></html>`}
                className="h-36 w-full rounded-lg border border-slate-200 bg-white"
              />
            </div>
          </div>

          {/* Combined Website Stack Builder */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  My Website Embed Bundle ({stackIds.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Copy or download a starter index.html with your selected dependencies
                </p>
              </div>
            </div>

            <pre className="mb-3 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
              {combinedBundleHtml || '<!-- Select packages from the left panel -->'}
            </pre>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText('bundle-all', combinedBundleHtml)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
              >
                {copiedId === 'bundle-all' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Copy &lt;head&gt; Bundle</span>
              </button>

              <button
                type="button"
                onClick={downloadStarterIndexHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download index.html</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
        </>
      )}
    </section>
  );
}
