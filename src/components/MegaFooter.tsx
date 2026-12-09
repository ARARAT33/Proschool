import { ArrowUp, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import type { PlatformLocale, PlatformSection } from '../types/proschool';
import { UI_TRANSLATIONS } from '../utils/i18n';
import type { EcosystemSubTab } from './EcosystemHub';

interface MegaFooterProps {
  onNavigateSection: (section: PlatformSection) => void;
  onSelectLanguage: (langId: string) => void;
  onSelectTool: (toolId: string) => void;
  onSelectEmbed: (embedId: string) => void;
  onOpenSearch: () => void;
  onOpenVaultSubTab?: (tab: 'vault' | 'site-embed' | 'aweui') => void;
  onOpenEcosystemSubTab?: (tab: EcosystemSubTab) => void;
  onOpenTerminal?: () => void;
  onOpenCloudLab?: () => void;
  locale?: PlatformLocale;
}

export function MegaFooter({
  onNavigateSection,
  onSelectLanguage,
  onSelectTool,
  onSelectEmbed,
  onOpenSearch,
  onOpenVaultSubTab,
  onOpenEcosystemSubTab,
  onOpenTerminal,
  onOpenCloudLab,
  locale = 'en',
}: MegaFooterProps) {
  const [copiedAwe, setCopiedAwe] = useState(false);
  const t = UI_TRANSLATIONS[locale];

  const quickAweEmbed = `<link rel="stylesheet" href="https://fonts.api.aweconnect.dpdns.org/css2?family=AweSans:wght@400;600;700&display=swap" />`;

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          {/* Column 1: Brand & Core Navigation */}
          <div className="space-y-3 lg:col-span-1">
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
              PROSCHOOL
            </div>
            <p className="text-xs leading-relaxed">
              {t.footerDesc}
            </p>
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:text-slate-200"
            >
              {locale === 'hy' ? 'Որոնել հարթակում (⌘K)' : 'Search Platform (⌘K)'}
            </button>
          </div>

          {/* Column 2: Core Languages */}
          <div>
            <h3 className="mb-3 text-xs font-semibold text-slate-900 dark:text-white">
              {locale === 'hy' ? 'Ծրագրավորման Լեզուներ (1,020+)' : 'Programming Languages (1,020+)'}
            </h3>
            <ul className="space-y-2 text-xs">
              {[
                ['python', 'Python Zero-to-Pro'],
                ['javascript', 'JavaScript ES2025'],
                ['typescript', 'TypeScript'],
                ['rust', 'Rust Systems'],
                ['go', 'Go (Golang)'],
                ['cpp', 'C++20 & Algorithms'],
                ['sql', 'SQL & PostgreSQL'],
                ['html', 'HTML5 & CSS3'],
              ].map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectLanguage(id)}
                    className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Tools, Ecosystem & Security */}
          <div>
            <h3 className="mb-3 text-xs font-semibold text-slate-900 dark:text-white">
              {locale === 'hy' ? 'Գործիքներ և Էկոհամակարգ' : 'Tools & Ecosystem'}
            </h3>
            <ul className="space-y-2 text-xs">
              {[
                ['base64-encode', 'Base64 UTF-8 Encoder'],
                ['sha256-hash', 'SHA-256 / SHA-512 Hash'],
                ['jwt-debugger', 'JWT Token Inspector'],
                ['subnet-cidr', 'IPv4 CIDR Subnet Calculator'],
                ['json-workbench', 'JSON -> TypeScript / CSV'],
                ['shannon-entropy-analyzer', 'Shannon Entropy Analyzer'],
                ['sql-btree-planner', 'SQL B-Tree Cost Planner'],
              ].map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectTool(id)}
                    className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                  >
                    {label}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('ai')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Zero-Server AI &amp; Neural Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('playground')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  VS Code Web IDE
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('p2p')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Zero-Server P2P Teams &amp; Call
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('books')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Engineering Books &amp; Monographs (12)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectLanguage('cellkernel-os-arch')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  AWE OS CellKernel Architecture Course
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenEcosystemSubTab ? onOpenEcosystemSubTab('mcp') : onNavigateSection('ecosystem')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  AI MCP URL Server (/mcp &amp; OpenAPI)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenEcosystemSubTab ? onOpenEcosystemSubTab('git-templates') : onNavigateSection('ecosystem')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  4.45B+ Combinatorial Blueprints
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenEcosystemSubTab ? onOpenEcosystemSubTab('builder') : onNavigateSection('ecosystem')}
                  className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                >
                  Visual Website Builder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenEcosystemSubTab ? onOpenEcosystemSubTab('databases') : onNavigateSection('ecosystem')}
                  className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                >
                  Databases & ER Schema
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenEcosystemSubTab ? onOpenEcosystemSubTab('plugins') : onNavigateSection('ecosystem')}
                  className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                >
                  Glossary & Roadmap
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('arena')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Algorithm Arena (12 Live Problems)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => (onOpenCloudLab ? onOpenCloudLab() : onNavigateSection('labs'))}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Cloud, K8s &amp; CellKernel OS Labs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTerminal?.()}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  POSIX Linux Terminal (⌘J)
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Embed Vault, AweUI & Site Embeds */}
          <div>
            <h3 className="mb-3 text-xs font-semibold text-slate-900 dark:text-white">
              {locale === 'hy' ? 'AweUI, Embed Պահոց և CDN' : 'AweUI, Embed Vault & CDN'}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="https://fonts.aweconnect.dpdns.org/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  AweConnect Fonts CDN
                </a>
              </li>
              <li>
                <a
                  href="https://fonts.api.aweconnect.dpdns.org/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  AweConnect Fonts API
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenVaultSubTab ? onOpenVaultSubTab('aweui') : onNavigateSection('vault')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  AweUI 1.0 (55 Components)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenVaultSubTab ? onOpenVaultSubTab('site-embed') : onNavigateSection('vault')}
                  className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Full-Site Embed Engine
                </button>
              </li>
              {[
                ['bootstrap-5', 'Bootstrap 5.3'],
                ['w3css-embed', 'W3.CSS (W3Schools)'],
                ['tailwind-cdn', 'Tailwind CSS Play CDN'],
                ['htmx-lib', 'HTMX & Alpine.js'],
              ].map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectEmbed(id)}
                    className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Quick Copy AweConnect Snippet */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              {locale === 'hy' ? 'Արագ AweConnect Font Embed' : 'Quick AweConnect Font Embed'}
            </h3>
            <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-3 font-mono text-[10px] leading-relaxed text-emerald-300">
              {quickAweEmbed}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(quickAweEmbed);
                setCopiedAwe(true);
                setTimeout(() => setCopiedAwe(false), 1500);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {copiedAwe ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAwe ? 'Copied' : 'Copy Embed Code'}</span>
            </button>
          </div>
        </div>

        {/* Bottom Copyright & Top Jump */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs dark:border-slate-800">
          <div>
            © {new Date().getFullYear()} PROSCHOOL · 1,020+ Languages, Zero-Server AI Lab, VS Web IDE, 4.45B+ Blueprints &amp; P2P Teams
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>{locale === 'hy' ? 'Վերև' : 'Top'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
