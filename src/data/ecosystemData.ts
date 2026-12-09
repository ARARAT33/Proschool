import type {
  AweUIComponentSpec,
  BuilderBlock,
  DatabaseEngineSpec,
  EcosystemMenuItem,
  FrameworkSpec,
  PluginManifest,
  ProjectTemplateSpec,
} from '../types/proschool';

// ---------------------------------------------------------------------------
// 1. AweUI 1.0 — Lightweight Zero-Runtime CSS System (Bootstrap Alternative)
// ---------------------------------------------------------------------------
export const AWEUI_CSS_BUNDLE = `/* AweUI v1.0 — Lightweight Zero-Runtime CSS System by PROSCHOOL */
:root {
  --awe-primary: #059669;
  --awe-primary-hover: #047857;
  --awe-dark: #0f172a;
  --awe-surface: #ffffff;
  --awe-border: #cbd5e1;
  --awe-muted: #64748b;
  --awe-radius: 0.65rem;
}
.awe-container { max-width: 1200px; margin-inline: auto; padding-inline: 1rem; }
.awe-grid-12 { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 1rem; }
.awe-btn { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.55rem 1rem; border-radius: var(--awe-radius); font-weight: 600; font-size: 0.875rem; border: 1px solid var(--awe-border); background: var(--awe-surface); color: var(--awe-dark); cursor: pointer; }
.awe-btn-primary { background: var(--awe-primary); border-color: var(--awe-primary); color: #ffffff; }
.awe-btn-dark { background: var(--awe-dark); border-color: var(--awe-dark); color: #ffffff; }
.awe-card { border: 1px solid var(--awe-border); border-radius: var(--awe-radius); background: var(--awe-surface); padding: 1.25rem; }
.awe-input { width: 100%; border: 1px solid var(--awe-border); border-radius: var(--awe-radius); padding: 0.55rem 0.75rem; font-size: 0.875rem; }
.awe-alert { padding: 0.75rem 1rem; border-radius: var(--awe-radius); border: 1px solid var(--awe-border); font-size: 0.875rem; }
.awe-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.awe-table th, .awe-table td { border-bottom: 1px solid #e2e8f0; padding: 0.65rem 0.75rem; text-align: left; }
`;

const RAW_AWEUI_SPECS: [string, string, string, string, string][] = [
  ['awe-btn-primary', 'Primary Action Button', 'Buttons', '<button class="awe-btn awe-btn-primary">Confirm</button>', 'High-contrast native <button> with focus-visible ring.'],
  ['awe-btn-dark', 'High-Contrast Dark Button', 'Buttons', '<button class="awe-btn awe-btn-dark">Execute</button>', 'Reserved for secondary architectural actions.'],
  ['awe-btn-outline', 'Hairline Outline Button', 'Buttons', '<button class="awe-btn">Inspect</button>', 'Neutral surface with 1px structural border.'],
  ['awe-btn-group', 'Segmented Button Group', 'Buttons', '<div style="display:inline-flex;gap:4px"><button class="awe-btn awe-btn-primary">Yes</button><button class="awe-btn">No</button></div>', 'Uses role="group" with explicit label context.'],
  ['awe-btn-icon', 'Accessible Action Button', 'Buttons', '<button class="awe-btn awe-btn-dark" aria-label="Add item">+ Add Item</button>', 'Requires descriptive aria-label for screen readers.'],
  ['awe-card-basic', 'Structural Surface Card', 'Cards', '<div class="awe-card"><h3>Card Title</h3><p>Clean architectural container block.</p></div>', 'Preserves heading outline hierarchy (h2 -> h3).'],
  ['awe-card-action', 'Actionable Module Card', 'Cards', '<div class="awe-card"><h3>Curriculum</h3><p>TypeScript & React 19</p><button class="awe-btn awe-btn-primary">Open Track</button></div>', 'Primary CTA placed in predictable footer flow.'],
  ['awe-card-pricing', 'Plan Comparison Card', 'Cards', '<div class="awe-card"><strong>Open Spec</strong><p>$0 · MIT License</p><button class="awe-btn awe-btn-dark">Select Plan</button></div>', 'Tabular figure alignment for plan metrics.'],
  ['awe-grid-2col', '2-Column CSS Grid', 'Layout', '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div class="awe-card">Column 1</div><div class="awe-card">Column 2</div></div>', 'Responsive 2-track CSS Grid layout.'],
  ['awe-grid-3col', '3-Column CSS Grid', 'Layout', '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px"><div class="awe-card">1</div><div class="awe-card">2</div><div class="awe-card">3</div></div>', 'Equal minmax track sizing across breakpoints.'],
  ['awe-navbar', 'Horizontal Navigation Bar', 'Navigation', '<nav style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:1px solid #cbd5e1;border-radius:10px"><strong>AweUI</strong><div style="display:flex;gap:12px"><a href="#h">Home</a><a href="#d">Docs</a></div></nav>', 'Wrapped in semantic <nav aria-label="Primary">.'],
  ['awe-breadcrumb', 'Hierarchical Breadcrumb', 'Navigation', '<nav aria-label="Breadcrumb" style="font-size:13px">Home / Academy / <strong>CSS3</strong></nav>', 'Current node marked with aria-current="page".'],
  ['awe-tabs', 'Accessible Tab Strip', 'Navigation', '<div role="tablist" style="display:flex;gap:8px"><button class="awe-btn awe-btn-dark" role="tab">Overview</button><button class="awe-btn" role="tab">Source</button></div>', 'Implements role="tablist" and role="tab" ARIA states.'],
  ['awe-pagination', 'Numeric Pagination Control', 'Navigation', '<div style="display:flex;gap:6px"><button class="awe-btn">Prev</button><button class="awe-btn awe-btn-primary">1</button><button class="awe-btn">2</button><button class="awe-btn">Next</button></div>', 'Explicit button labels for keyboard navigation.'],
  ['awe-input-text', 'Labeled Text Field', 'Forms', '<label style="display:block;font-size:12px;margin-bottom:4px">Module Name</label><input class="awe-input" placeholder="Enter value" />', 'Programmatically associated <label> element.'],
  ['awe-input-search', 'Semantic Search Input', 'Forms', '<input type="search" class="awe-input" placeholder="Search languages or tools..." />', 'Uses semantic type="search" input role.'],
  ['awe-textarea', 'Multiline Code/Notes Input', 'Forms', '<textarea class="awe-input" rows="3" placeholder="Technical notes..."></textarea>', 'Resizable vertical block with explicit row count.'],
  ['awe-select', 'Native Select Control', 'Forms', '<select class="awe-input"><option>TypeScript</option><option>Python</option><option>Rust</option></select>', 'Native OS & keyboard accessible <select>.'],
  ['awe-checkbox', 'Labeled Checkbox', 'Forms', '<label style="display:inline-flex;align-items:center;gap:8px"><input type="checkbox" checked /> Enable strict mode</label>', 'Expanded hit target across label and input.'],
  ['awe-radio', 'Radio Mode Selector', 'Forms', '<div style="display:flex;gap:12px"><label><input type="radio" name="m" checked /> Live</label><label><input type="radio" name="m" /> Static</label></div>', 'Grouped via shared name attribute.'],
  ['awe-switch', 'ARIA Toggle Switch', 'Forms', '<button class="awe-btn awe-btn-primary" role="switch" aria-checked="true">Enabled</button>', 'Exposes role="switch" and aria-checked boolean.'],
  ['awe-range', 'Interactive Range Slider', 'Forms', '<label style="font-size:12px">Playback Speed <input type="range" min="1" max="100" value="65" /></label>', 'Supports arrow-key fine stepping.'],
  ['awe-form-login', 'Authentication Form Card', 'Forms', '<form class="awe-card" style="display:grid;gap:8px"><input class="awe-input" type="email" placeholder="dev@example.com" /><input class="awe-input" type="password" placeholder="Passphrase" /><button class="awe-btn awe-btn-primary" type="submit">Sign In</button></form>', 'Semantic submit handler with typed fields.'],
  ['awe-alert-info', 'Informational Callout', 'Feedback', '<div class="awe-alert" style="background:#f0f9ff;border-color:#bae6fd">Notice: Sandbox running in deterministic Static Mode.</div>', 'Uses role="status" live region semantics.'],
  ['awe-alert-success', 'Verification Pass Banner', 'Feedback', '<div class="awe-alert" style="background:#ecfdf5;border-color:#a7f3d0;color:#065f46">Checksum and schema checks passed.</div>', 'Verified >7:1 foreground-to-surface contrast.'],
  ['awe-alert-warn', 'Caution Callout', 'Feedback', '<div class="awe-alert" style="background:#fffbeb;border-color:#fde68a;color:#92400e">Warning: Verify parameter bounds before deploy.</div>', 'Readable amber contrast without relying on color alone.'],
  ['awe-alert-danger', 'Critical Error Alert', 'Feedback', '<div class="awe-alert" style="background:#fef2f2;border-color:#fecaca;color:#991b1b" role="alert">Error: Invalid JSON syntax at line 4.</div>', 'Uses role="alert" for immediate screen-reader notice.'],
  ['awe-progress', 'Semantic Progress Bar', 'Feedback', '<progress value="78" max="100" style="width:100%;height:10px"></progress>', 'Native HTML5 <progress> element.'],
  ['awe-toast', 'Dismissible Status Toast', 'Feedback', '<div class="awe-card" style="display:flex;justify-content:space-between;align-items:center"><span>Saved to LocalStorage</span><button class="awe-btn">Dismiss</button></div>', 'Keyboard-dismissible status banner.'],
  ['awe-modal-box', 'Confirmation Dialog', 'Overlays', '<div class="awe-card"><h4>Confirm Reset</h4><p>This action clears unsaved scratchpad buffers.</p><div style="display:flex;gap:8px;margin-top:8px"><button class="awe-btn">Cancel</button><button class="awe-btn awe-btn-dark">Confirm</button></div></div>', 'Pair with role="dialog" and aria-modal="true".'],
  ['awe-drawer-panel', 'Contextual Navigation Drawer', 'Overlays', '<aside class="awe-card" style="max-width:260px"><h4>Index Drawer</h4><p>Academy · Tools · Certificate</p></aside>', 'Supports Escape key dismissal and focus return.'],
  ['awe-accordion', 'Disclosure Accordion', 'Overlays', '<details class="awe-card" open><summary style="font-weight:600;cursor:pointer">Architecture Overview</summary><p style="margin-top:8px">Zero-runtime CSS system with semantic primitives.</p></details>', 'Native HTML5 <details>/<summary> semantics.'],
  ['awe-tooltip-note', 'Annotated Trigger', 'Overlays', '<button class="awe-btn" title="Copy snippet to clipboard">Copy Snippet</button>', 'Uses title / aria-describedby attributes.'],
  ['awe-table-striped', 'Tabular Data Grid', 'Data', '<table class="awe-table"><thead><tr><th>Language</th><th>Year</th></tr></thead><tbody><tr><td>Rust</td><td>2010</td></tr><tr><td>TypeScript</td><td>2012</td></tr></tbody></table>', 'Semantic <thead>, <tbody>, and <th> headers.'],
  ['awe-kpi-stat', 'KPI Metric Block', 'Data', '<div class="awe-card"><div style="font-size:12px;color:#64748b">Completed Modules</div><div style="font-size:24px;font-weight:700">128 / 10,200</div></div>', 'Clean numeric hierarchy using tabular figures.'],
  ['awe-list-group', 'Structured Index List', 'Data', '<ul class="awe-card" style="list-style:none;padding:8px;margin:0"><li style="padding:8px;border-bottom:1px solid #e2e8f0">01. HTML5 Semantics</li><li style="padding:8px">02. CSS Grid Layout</li></ul>', 'Semantic <ul> list grouping.'],
  ['awe-timeline', 'Pipeline Execution Steps', 'Data', '<ol style="margin:0;padding-left:20px"><li>Compile — Passed</li><li>Unit Tests — Passed</li></ol>', 'Ordered <ol> sequence semantics.'],
  ['awe-avatar', 'Engineer Profile Chip', 'Data', '<div style="display:inline-flex;align-items:center;gap:8px"><span style="width:32px;height:32px;border-radius:8px;background:#059669;color:#fff;display:grid;place-items:center;font-weight:700">A</span><span>Aram Sargsyan</span></div>', 'High-contrast monogram badge paired with full text.'],
  ['awe-code-block', 'Monospace Code Surface', 'Developer', '<pre style="background:#0f172a;color:#e2e8f0;padding:12px;border-radius:8px;overflow:auto"><code>const ready = true;</code></pre>', 'Semantic <pre><code> container with horizontal overflow scroll.'],
  ['awe-kbd-shortcut', 'Keyboard Keycap Hint', 'Developer', '<span>Quick Search: <kbd style="border:1px solid #cbd5e1;padding:2px 6px;border-radius:4px">Ctrl</kbd> + <kbd style="border:1px solid #cbd5e1;padding:2px 6px;border-radius:4px">K</kbd></span>', 'Native <kbd> element for keybindings.'],
  ['awe-terminal-line', 'CLI Command Block', 'Developer', '<div style="background:#0f172a;color:#34d399;padding:10px 14px;border-radius:8px;font-family:monospace">$ npm run build</div>', 'High-contrast terminal command readout.'],
  ['awe-diff-row', 'Unified Diff Line Pair', 'Developer', '<div style="font-family:monospace;font-size:12px"><div style="background:#fef2f2;color:#991b1b;padding:4px">- const v = 1;</div><div style="background:#ecfdf5;color:#065f46;padding:4px">+ const v = 2;</div></div>', 'Explicit +/- line prefixes alongside color coding.'],
  ['awe-hero-banner', 'Documentation Hero Section', 'Marketing', '<section class="awe-card"><h2>Ship faster with AweUI</h2><p>Accessible zero-runtime CSS components for web engineering.</p><button class="awe-btn awe-btn-primary">Download CSS</button></section>', 'Single dominant focal call to action.'],
  ['awe-feature-row', 'Technical Highlight Block', 'Marketing', '<div class="awe-card"><strong>Zero JS Runtime Overhead</strong><p>2 KB gzipped core design tokens.</p></div>', 'Concise two-line architectural claim.'],
  ['awe-testimonial', 'Engineering Endorsement', 'Marketing', '<blockquote class="awe-card" style="margin:0"><p>"AweUI reduced our design-system bundle footprint by 74%."</p><footer>— Ani, Staff Frontend Engineer</footer></blockquote>', 'Semantic <blockquote> + <footer> citation.'],
  ['awe-cta-strip', 'Call-to-Action Strip', 'Marketing', '<div class="awe-card" style="display:flex;justify-content:space-between;align-items:center"><strong>Ready to prototype?</strong><button class="awe-btn awe-btn-primary">Open Studio</button></div>', 'Balanced horizontal flex distribution.'],
  ['awe-footer-simple', 'Minimal Site Footer', 'Marketing', '<footer style="border-top:1px solid #e2e8f0;padding-top:12px;font-size:12px;color:#64748b">© 2026 AweUI · PROSCHOOL Ecosystem</footer>', 'Semantic <footer> landmark.'],
  ['awe-skeleton', 'Loading Placeholder Bar', 'Status', '<div style="height:18px;background:#e2e8f0;border-radius:6px;width:70%"></div>', 'Annotate parent container with aria-busy="true".'],
  ['awe-empty-state', 'Zero-Results Recovery Block', 'Status', '<div class="awe-card" style="text-align:center"><p>No matching records found</p><button class="awe-btn">Reset Filters</button></div>', 'Includes single-click filter reset recovery.'],
  ['awe-divider', 'Horizontal Rule Divider', 'Status', '<hr style="border:0;border-top:1px solid #cbd5e1;margin:12px 0" />', 'Semantic <hr> section separator.'],
  ['awe-embed-frame', 'Sandboxed Embed Viewport', 'Developer', '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px"><strong>16:9 Sandboxed Viewport</strong></div>', 'Enforces explicit title and sandbox attributes.'],
  ['awe-split-pane', 'Two-Pane IDE Split', 'Layout', '<div style="display:grid;grid-template-columns:200px 1fr;gap:8px"><div class="awe-card">Explorer</div><div class="awe-card">Editor</div></div>', 'File explorer tree paired with primary editor surface.'],
  ['awe-steps-bar', 'Sequential Stepper Indicator', 'Navigation', '<div style="display:flex;gap:12px;font-size:13px"><strong>1. Source</strong><span>2. Verify</span><span>3. Deploy</span></div>', 'Apply aria-current="step" to the active milestone.'],
  ['awe-filter-bar', 'Search & Filter Bar', 'Data', '<div style="display:flex;gap:8px"><input class="awe-input" placeholder="Filter specs..." /><button class="awe-btn awe-btn-dark">Search</button></div>', 'Paired input and submit control.'],
  ['awe-toolbar-pro', 'Studio Action Toolbar', 'Developer', '<div role="toolbar" style="display:flex;gap:6px"><button class="awe-btn">Format</button><button class="awe-btn">Lint</button><button class="awe-btn awe-btn-primary">Run</button></div>', 'Exposes role="toolbar" keyboard focus group.'],
];

export const AWEUI_COMPONENTS: AweUIComponentSpec[] = RAW_AWEUI_SPECS.map(
  ([id, name, category, html, accessibility]) => ({
    id,
    name,
    category,
    description: `AweUI 1.0 ${name} component — verified for light, dark, and WCAG AA contrast themes.`,
    accessibility,
    props: [
      { name: 'class', type: 'string', defaultValue: id, desc: 'Primary AweUI utility/component class' },
      { name: 'variant', type: '"primary" | "dark" | "outline"', defaultValue: '"primary"', desc: 'Visual surface token' },
      { name: 'disabled', type: 'boolean', defaultValue: 'false', desc: 'Non-interactive disabled state' },
    ],
    html,
    css: AWEUI_CSS_BUNDLE,
  })
);

// ---------------------------------------------------------------------------
// 2. Default Visual Page Builder Blocks
// ---------------------------------------------------------------------------
export const INITIAL_BUILDER_BLOCKS: BuilderBlock[] = [
  {
    id: 'blk-1',
    type: 'header',
    title: 'PROSCHOOL Studio',
    subtitle: 'Technical Web Engineering Workspace',
    ctaText: 'Contact Team',
    accentColor: '#059669',
  },
  {
    id: 'blk-2',
    type: 'hero',
    title: 'Engineer Production Systems from First Principles',
    subtitle: 'Interactive programming sandbox, multi-language compiler suite, and clean exportable HTML/JSX code.',
    ctaText: 'Start Free',
    accentColor: '#059669',
  },
  {
    id: 'blk-3',
    type: 'pricing',
    title: 'Transparent Engineering Tiers',
    subtitle: 'Choose the deployment profile that fits your individual lab or engineering team.',
    ctaText: 'Select Tier',
    accentColor: '#0284c7',
  },
  {
    id: 'blk-4',
    type: 'footer',
    title: 'PROSCHOOL Platform',
    subtitle: '© 2026 All rights reserved',
    ctaText: 'Security Spec',
    accentColor: '#0f172a',
  },
];

// ---------------------------------------------------------------------------
// 3. Frontend (18) & Backend (24) Frameworks Explorer & Comparator
// ---------------------------------------------------------------------------
export const FRAMEWORKS_CATALOG: FrameworkSpec[] = [
  // 18 Frontend Frameworks
  { id: 'fw-react', name: 'React 19', side: 'frontend', language: 'TS / JSX', renderingOrRuntime: 'Client + RSC + Actions', bestFor: 'Large interactive apps & SaaS dashboards', installCmd: 'npm create vite@latest -- --template react-ts', stateOrMiddleware: 'Hooks / Zustand / Redux', routingSpec: 'React Router / TanStack', performanceScore: 'Fast (Fiber + Compiler)', sampleCode: 'export function App() { return <h1>PROSCHOOL React</h1>; }', docsUrl: 'https://react.dev' },
  { id: 'fw-nextjs', name: 'Next.js 15', side: 'frontend', language: 'TypeScript', renderingOrRuntime: 'SSR / SSG / Server Actions', bestFor: 'Full-stack web portals & SEO', installCmd: 'npx create-next-app@latest', stateOrMiddleware: 'Server State + React Cache', routingSpec: 'App Router (File-Based)', performanceScore: 'Very High (Edge + Turbopack)', sampleCode: 'export default async function Page() { return <main>Next 15</main>; }', docsUrl: 'https://nextjs.org' },
  { id: 'fw-vue', name: 'Vue 3', side: 'frontend', language: 'TS / SFC', renderingOrRuntime: 'Fine-Grained Proxy Reactivity', bestFor: 'Ergonomic component interfaces', installCmd: 'npm create vue@latest', stateOrMiddleware: 'Pinia Store', routingSpec: 'Vue Router 4', performanceScore: 'Very Fast (Vapor Ready)', sampleCode: '<script setup>const msg = "Hello Vue 3";</script><template><h1>{{ msg }}</h1></template>', docsUrl: 'https://vuejs.org' },
  { id: 'fw-nuxt', name: 'Nuxt 3', side: 'frontend', language: 'TypeScript', renderingOrRuntime: 'Nitro Universal SSR', bestFor: 'Full-stack Vue applications', installCmd: 'npx nuxi@latest init app', stateOrMiddleware: 'useState / Pinia', routingSpec: 'Pages Auto-Routing', performanceScore: 'Excellent', sampleCode: '<template><NuxtPage /></template>', docsUrl: 'https://nuxt.com' },
  { id: 'fw-angular', name: 'Angular 19', side: 'frontend', language: 'TypeScript', renderingOrRuntime: 'Signals + Zoneless Change', bestFor: 'Enterprise banking & internal portals', installCmd: 'npm i -g @angular/cli && ng new app', stateOrMiddleware: 'Signals / NgRx', routingSpec: 'Angular Router', performanceScore: 'Consistently High', sampleCode: '@Component({ selector: "app-root", template: "<h1>Angular</h1>" }) export class App {}', docsUrl: 'https://angular.dev' },
  { id: 'fw-svelte', name: 'Svelte 5 / SvelteKit', side: 'frontend', language: 'TS / Svelte', renderingOrRuntime: 'Compile-Time Runes ($state)', bestFor: 'Tiny bundles & high UI FPS', installCmd: 'npx sv create my-app', stateOrMiddleware: '$state / $derived Runes', routingSpec: 'SvelteKit File Routing', performanceScore: 'Top-Tier (No Virtual DOM)', sampleCode: '<script>let count = $state(0);</script><button onclick={() => count++}>{count}</button>', docsUrl: 'https://svelte.dev' },
  { id: 'fw-solid', name: 'SolidJS', side: 'frontend', language: 'TS / JSX', renderingOrRuntime: 'Zero-Overhead Fine Signals', bestFor: 'Real-time high-frequency UI tables', installCmd: 'npx degit solidjs/templates/ts app', stateOrMiddleware: 'createSignal / createStore', routingSpec: 'Solid Router', performanceScore: 'Top JS-Framework-Bench', sampleCode: 'const [n, setN] = createSignal(0); return <button onClick={() => setN(n()+1)}>{n()}</button>;', docsUrl: 'https://solidjs.com' },
  { id: 'fw-qwik', name: 'Qwik', side: 'frontend', language: 'TS / JSX', renderingOrRuntime: 'Resumable (0 JS Hydration)', bestFor: 'Instant-TTI e-commerce', installCmd: 'npm create qwik@latest', stateOrMiddleware: 'useSignal / useStore', routingSpec: 'Qwik City', performanceScore: 'O(1) TTI', sampleCode: 'export default component$(() => <div>Qwik Resumable</div>);', docsUrl: 'https://qwik.dev' },
  { id: 'fw-astro', name: 'Astro 5', side: 'frontend', language: 'Astro / Multi-UI', renderingOrRuntime: 'Islands Architecture (0-JS Default)', bestFor: 'Docs, content hubs & marketing sites', installCmd: 'npm create astro@latest', stateOrMiddleware: 'Nano Stores', routingSpec: 'Static + SSR Endpoints', performanceScore: '100 Lighthouse', sampleCode: '---\nconst title = "Astro";\n---\n<h1>{title}</h1>', docsUrl: 'https://astro.build' },
  { id: 'fw-remix', name: 'Remix / React Router 7', side: 'frontend', language: 'TypeScript', renderingOrRuntime: 'Web Standards SSR + Loaders', bestFor: 'Mutation-heavy web apps', installCmd: 'npx create-react-router@latest', stateOrMiddleware: 'URL & Server Loaders', routingSpec: 'Nested Route Loaders', performanceScore: 'High', sampleCode: 'export async function loader() { return { ok: true }; }', docsUrl: 'https://remix.run' },
  { id: 'fw-preact', name: 'Preact', side: 'frontend', language: 'JS / TS', renderingOrRuntime: '3KB Virtual DOM', bestFor: 'Embedded widgets & constrained PWAs', installCmd: 'npm init preact', stateOrMiddleware: '@preact/signals', routingSpec: 'preact-iso', performanceScore: '3 KB Ultralight', sampleCode: 'render(<h1>Preact</h1>, document.body);', docsUrl: 'https://preactjs.com' },
  { id: 'fw-lit', name: 'Lit Web Components', side: 'frontend', language: 'TypeScript', renderingOrRuntime: 'Native Custom Elements + Shadow DOM', bestFor: 'Framework-agnostic design systems', installCmd: 'npm install lit', stateOrMiddleware: 'Reactive Properties', routingSpec: '@lit-labs/router', performanceScore: 'Browser Native', sampleCode: '@customElement("awe-tag") class AweTag extends LitElement {}', docsUrl: 'https://lit.dev' },
  { id: 'fw-alpine', name: 'Alpine.js', side: 'frontend', language: 'HTML / JS', renderingOrRuntime: 'Declarative HTML Directives', bestFor: 'Adding reactivity to SSR HTML', installCmd: 'npm install alpinejs', stateOrMiddleware: 'Alpine.store / x-data', routingSpec: 'Multi-Page Server Routes', performanceScore: '15 KB', sampleCode: '<div x-data="{ open: false }"><button @click="open=!open">Toggle</button></div>', docsUrl: 'https://alpinejs.dev' },
  { id: 'fw-htmx', name: 'HTMX', side: 'frontend', language: 'HTML Hypermedia', renderingOrRuntime: 'Server HTML Fragments over AJAX', bestFor: 'Backend-first hypermedia systems', installCmd: 'npm install htmx.org', stateOrMiddleware: 'Server State (HATEOAS)', routingSpec: 'hx-get / hx-post', performanceScore: '14 KB', sampleCode: '<button hx-get="/api/lessons" hx-swap="outerHTML">Fetch</button>', docsUrl: 'https://htmx.org' },
  { id: 'fw-ember', name: 'Ember.js', side: 'frontend', language: 'TS / Glimmer', renderingOrRuntime: 'Octane Tracked State', bestFor: 'Long-lived enterprise SPAs', installCmd: 'npx ember-cli new app', stateOrMiddleware: 'Tracked Services', routingSpec: 'Ember Router', performanceScore: 'Stable', sampleCode: 'export default class Counter extends Component { @tracked n = 0; }', docsUrl: 'https://emberjs.com' },
  { id: 'fw-mithril', name: 'Mithril.js', side: 'frontend', language: 'JS', renderingOrRuntime: '10KB Hyperscript VDOM', bestFor: 'Minimalist SPAs with built-in router', installCmd: 'npm install mithril', stateOrMiddleware: 'Closure Components', routingSpec: 'm.route', performanceScore: 'Very Fast', sampleCode: 'm.render(document.body, m("h1", "Mithril"));', docsUrl: 'https://mithril.js.org' },
  { id: 'fw-marko', name: 'Marko (eBay)', side: 'frontend', language: 'Marko / HTML+', renderingOrRuntime: 'Streaming HTML Compiler', bestFor: 'High-traffic e-commerce SSR', installCmd: 'npx @marko/create', stateOrMiddleware: 'Fine-Grained Tags API', routingSpec: 'Marko Run', performanceScore: 'Streaming SSR', sampleCode: 'class { onCreate() { this.state = { n: 0 }; } }', docsUrl: 'https://markojs.com' },
  { id: 'fw-vanilla', name: 'Vanilla ES2025 + Web Standards', side: 'frontend', language: 'HTML/CSS/JS', renderingOrRuntime: 'Zero-Dependency Native DOM', bestFor: 'Maximum longevity & zero bundle overhead', installCmd: 'No external dependencies', stateOrMiddleware: 'CustomEvent / Proxy', routingSpec: 'Navigation API / History', performanceScore: '0 KB Framework', sampleCode: 'document.querySelector("#app").textContent = "Zero Overhead";', docsUrl: 'https://developer.mozilla.org' },

  // 24 Backend Frameworks
  { id: 'bk-express', name: 'Express.js', side: 'backend', language: 'Node / TS', renderingOrRuntime: 'Middleware HTTP Pipeline', bestFor: 'REST APIs & Node web servers', installCmd: 'npm install express', stateOrMiddleware: 'app.use() Middleware', routingSpec: 'express.Router()', performanceScore: 'Solid (~15k req/s)', sampleCode: 'app.get("/api/health", (req, res) => res.json({ ok: true }));', docsUrl: 'https://expressjs.com' },
  { id: 'bk-fastify', name: 'Fastify', side: 'backend', language: 'Node / TS', renderingOrRuntime: 'JSON Schema Compiled Serializer', bestFor: 'High-throughput Node microservices', installCmd: 'npm install fastify', stateOrMiddleware: 'Encapsulated Plugins', routingSpec: 'find-my-way Radix Tree', performanceScore: 'Very High (~65k req/s)', sampleCode: 'fastify.get("/", async () => ({ status: "ok" }));', docsUrl: 'https://fastify.dev' },
  { id: 'bk-nestjs', name: 'NestJS', side: 'backend', language: 'TypeScript', renderingOrRuntime: 'Angular-Style Enterprise DI', bestFor: 'Structured large-team backends', installCmd: 'npx @nestjs/cli new api', stateOrMiddleware: 'Guards, Pipes & Interceptors', routingSpec: '@Controller / @Get', performanceScore: 'High (Fastify adapter)', sampleCode: '@Controller("courses") export class CoursesController {}', docsUrl: 'https://nestjs.com' },
  { id: 'bk-hono', name: 'Hono', side: 'backend', language: 'TypeScript', renderingOrRuntime: 'Cloudflare Workers / Bun / Node', bestFor: 'Edge-first APIs & typed RPC', installCmd: 'npm install hono', stateOrMiddleware: 'Typed Middleware Context', routingSpec: 'RegExpRouter', performanceScore: 'Excellent Edge', sampleCode: 'app.get("/api", (c) => c.json({ platform: "PROSCHOOL" }));', docsUrl: 'https://hono.dev' },
  { id: 'bk-elysia', name: 'ElysiaJS', side: 'backend', language: 'Bun / TS', renderingOrRuntime: 'Bun Native Static Types', bestFor: 'Maximum speed Bun APIs', installCmd: 'bun add elysia', stateOrMiddleware: 'Eden End-to-End Client', routingSpec: 'Trie Static Router', performanceScore: 'Ultrafast (Bun)', sampleCode: 'new Elysia().get("/", () => "PROSCHOOL").listen(3000);', docsUrl: 'https://elysiajs.com' },
  { id: 'bk-adonis', name: 'AdonisJS 6', side: 'backend', language: 'TypeScript', renderingOrRuntime: 'Lucid ORM + Auth + Mail', bestFor: 'Batteries-included TypeScript MVC', installCmd: 'npm init adonisjs@latest', stateOrMiddleware: 'IoC Container + Middleware', routingSpec: 'router.get("/...", ...)', performanceScore: 'High', sampleCode: 'router.get("/api", async () => ({ ready: true }));', docsUrl: 'https://adonisjs.com' },
  { id: 'bk-fastapi', name: 'FastAPI', side: 'backend', language: 'Python 3.12', renderingOrRuntime: 'ASGI Starlette + Pydantic v2', bestFor: 'AI/ML APIs & OpenAPI services', installCmd: 'pip install fastapi uvicorn', stateOrMiddleware: 'Depends() DI', routingSpec: '@app.get("/items")', performanceScore: 'Very High (Python Async)', sampleCode: '@app.get("/api")\ndef read_root(): return {"ok": True}', docsUrl: 'https://fastapi.tiangolo.com' },
  { id: 'bk-django', name: 'Django 5', side: 'backend', language: 'Python', renderingOrRuntime: 'Batteries-Included MTV + Admin', bestFor: 'Full web portals with rapid Admin UI', installCmd: 'pip install django', stateOrMiddleware: 'Django Middleware & ORM', routingSpec: 'urlpatterns / path()', performanceScore: 'Reliable (Sync + Async)', sampleCode: 'def home(request): return JsonResponse({"ok": True})', docsUrl: 'https://djangoproject.com' },
  { id: 'bk-flask', name: 'Flask', side: 'backend', language: 'Python', renderingOrRuntime: 'Micro WSGI / Werkzeug', bestFor: 'Lightweight microservices & prototypes', installCmd: 'pip install flask', stateOrMiddleware: 'Blueprints + Extensions', routingSpec: '@app.route("/")', performanceScore: 'Moderate', sampleCode: '@app.route("/")\ndef index(): return {"status": "ok"}', docsUrl: 'https://flask.palletsprojects.com' },
  { id: 'bk-gin', name: 'Gin (Go)', side: 'backend', language: 'Go', renderingOrRuntime: 'httprouter Zero-Alloc Mux', bestFor: 'High-load cloud microservices', installCmd: 'go get github.com/gin-gonic/gin', stateOrMiddleware: 'gin.HandlerFunc', routingSpec: 'r.GET("/ping", ...)', performanceScore: 'Ultrafast (>100k req/s)', sampleCode: 'r.GET("/ping", func(c *gin.Context) { c.JSON(200, "pong") })', docsUrl: 'https://gin-gonic.com' },
  { id: 'bk-fiber', name: 'Fiber (Go)', side: 'backend', language: 'Go', renderingOrRuntime: 'fasthttp Engine', bestFor: 'Express ergonomics at Go throughput', installCmd: 'go get github.com/gofiber/fiber/v2', stateOrMiddleware: 'app.Use()', routingSpec: 'app.Get("/", ...)', performanceScore: 'Ultrafast', sampleCode: 'app.Get("/", func(c *fiber.Ctx) error { return c.SendString("OK") })', docsUrl: 'https://gofiber.io' },
  { id: 'bk-echo', name: 'Echo (Go)', side: 'backend', language: 'Go', renderingOrRuntime: 'Zero-Alloc Go HTTP Router', bestFor: 'Idiomatic Go REST + TLS servers', installCmd: 'go get github.com/labstack/echo/v4', stateOrMiddleware: 'echo.MiddlewareFunc', routingSpec: 'e.GET("/", ...)', performanceScore: 'Ultrafast', sampleCode: 'e.GET("/", func(c echo.Context) error { return c.String(200, "OK") })', docsUrl: 'https://echo.labstack.com' },
  { id: 'bk-axum', name: 'Axum (Rust)', side: 'backend', language: 'Rust', renderingOrRuntime: 'Tokio + Hyper + Tower', bestFor: 'Memory-safe ultra-low latency APIs', installCmd: 'cargo add axum tokio', stateOrMiddleware: 'Tower Service Layers', routingSpec: 'Router::new().route(...)', performanceScore: 'Maximum (Native Rust)', sampleCode: 'async fn root() -> &\'static str { "PROSCHOOL Rust" }', docsUrl: 'https://docs.rs/axum' },
  { id: 'bk-actix', name: 'Actix-Web (Rust)', side: 'backend', language: 'Rust', renderingOrRuntime: 'Actor System + Async Rust', bestFor: 'Extreme throughput backend services', installCmd: 'cargo add actix-web', stateOrMiddleware: 'Transform & Extractors', routingSpec: '#[get("/")]', performanceScore: 'Top-3 Global Benchmark', sampleCode: '#[get("/")] async fn index() -> impl Responder { "OK" }', docsUrl: 'https://actix.rs' },
  { id: 'bk-rocket', name: 'Rocket (Rust)', side: 'backend', language: 'Rust', renderingOrRuntime: 'Typed Macro Guards', bestFor: 'Ergonomic type-safe Rust APIs', installCmd: 'cargo add rocket', stateOrMiddleware: 'Request Guards & Fairings', routingSpec: '#[get("/user/<id>")]', performanceScore: 'Very High', sampleCode: '#[get("/")] fn hello() -> &\'static str { "Hello Rocket!" }', docsUrl: 'https://rocket.rs' },
  { id: 'bk-spring', name: 'Spring Boot 3', side: 'backend', language: 'Java / Kotlin', renderingOrRuntime: 'JVM 21 Virtual Threads', bestFor: 'Banking & enterprise distributed systems', installCmd: 'mvn spring-boot:run', stateOrMiddleware: 'Spring IoC + Security Filter', routingSpec: '@RestController @GetMapping', performanceScore: 'High (GraalVM / Loom)', sampleCode: '@GetMapping("/api") public String ok() { return "Spring 3"; }', docsUrl: 'https://spring.io' },
  { id: 'bk-ktor', name: 'Ktor (Kotlin)', side: 'backend', language: 'Kotlin', renderingOrRuntime: 'Netty / CIO Coroutines', bestFor: 'Shared Kotlin mobile & backend stacks', installCmd: 'gradle run', stateOrMiddleware: 'Ktor Plugins (Install)', routingSpec: 'routing { get("/") {} }', performanceScore: 'Very High', sampleCode: 'get("/") { call.respondText("Ktor OK") }', docsUrl: 'https://ktor.io' },
  { id: 'bk-quarkus', name: 'Quarkus', side: 'backend', language: 'Java', renderingOrRuntime: 'Kubernetes-Native Subatomic JVM', bestFor: 'Serverless & container-native Java', installCmd: 'quarkus dev', stateOrMiddleware: 'CDI Build-Time DI', routingSpec: 'JAX-RS @Path', performanceScore: 'Sub-50ms Native Boot', sampleCode: '@Path("/hello") public class HelloResource {}', docsUrl: 'https://quarkus.io' },
  { id: 'bk-laravel', name: 'Laravel 11', side: 'backend', language: 'PHP 8.3', renderingOrRuntime: 'Octane / FrankenPHP / FPM', bestFor: 'Full-featured web products rapidly', installCmd: 'composer create-project laravel/laravel', stateOrMiddleware: 'Eloquent ORM + Queues + Sanctum', routingSpec: 'Route::get("/...", ...)', performanceScore: 'High (Octane)', sampleCode: 'Route::get("/api", fn () => ["status" => "ok"]);', docsUrl: 'https://laravel.com' },
  { id: 'bk-symfony', name: 'Symfony 7', side: 'backend', language: 'PHP 8.3', renderingOrRuntime: 'Modular Enterprise Components', bestFor: 'Long-term enterprise PHP platforms', installCmd: 'symfony new app', stateOrMiddleware: 'DependencyInjection + Messenger', routingSpec: '#[Route("/api")]', performanceScore: 'High', sampleCode: '#[Route("/api")] public function index(): JsonResponse {}', docsUrl: 'https://symfony.com' },
  { id: 'bk-rails', name: 'Ruby on Rails 8', side: 'backend', language: 'Ruby', renderingOrRuntime: 'Convention over Configuration + Hotwire', bestFor: 'Rapid full-stack MVP shipping', installCmd: 'gem install rails && rails new app', stateOrMiddleware: 'ActiveRecord + Solid Queue', routingSpec: 'resources :lessons', performanceScore: 'High (YJIT)', sampleCode: 'render json: { platform: "PROSCHOOL" }', docsUrl: 'https://rubyonrails.org' },
  { id: 'bk-phoenix', name: 'Phoenix (Elixir)', side: 'backend', language: 'Elixir / BEAM', renderingOrRuntime: 'Actor Fault-Tolerant WebSockets', bestFor: 'Millions of concurrent WebSocket clients', installCmd: 'mix phx.new app', stateOrMiddleware: 'Plug Pipeline + GenServer', routingSpec: 'get "/api", ApiController, :index', performanceScore: 'Fault-Tolerant Concurrency', sampleCode: 'json(conn, %{ok: true})', docsUrl: 'https://phoenixframework.org' },
  { id: 'bk-aspnet', name: 'ASP.NET Core 9', side: 'backend', language: 'C# .NET', renderingOrRuntime: 'Kestrel Native AOT', bestFor: 'Enterprise Cloud & Azure services', installCmd: 'dotnet new webapi', stateOrMiddleware: 'DI + SignalR + EF Core', routingSpec: 'app.MapGet("/", ...)', performanceScore: 'Top-5 Web Framework', sampleCode: 'app.MapGet("/health", () => Results.Ok("Healthy"));', docsUrl: 'https://dotnet.microsoft.com' },
  { id: 'bk-strapi', name: 'Strapi Headless CMS', side: 'backend', language: 'TypeScript', renderingOrRuntime: 'API + Admin Panel Generator', bestFor: 'Content-driven REST & GraphQL APIs', installCmd: 'npx create-strapi@latest', stateOrMiddleware: 'Content-Type Plugins', routingSpec: 'Auto REST & GraphQL', performanceScore: 'Production Headless CMS', sampleCode: 'GET /api/articles?populate=*', docsUrl: 'https://strapi.io' },
];

// ---------------------------------------------------------------------------
// 4. 15 Databases Catalog
// ---------------------------------------------------------------------------
export const DATABASES_CATALOG: DatabaseEngineSpec[] = [
  { id: 'db-postgres', name: 'PostgreSQL 17', model: 'Relational (SQL)', description: 'World’s most advanced open-source relational engine with JSONB, pgvector, and full ACID guarantees.', sampleDdl: 'CREATE TABLE courses (\n  id SERIAL PRIMARY KEY,\n  title TEXT NOT NULL,\n  tags JSONB\n);', sampleQuery: 'SELECT id, title FROM courses ORDER BY id DESC LIMIT 10;', supportsAcid: true, defaultPort: 5432 },
  { id: 'db-mysql', name: 'MySQL 8.4', model: 'Relational (SQL)', description: 'High-adoption InnoDB relational database powering web platforms and e-commerce.', sampleDdl: 'CREATE TABLE users (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  email VARCHAR(255) UNIQUE NOT NULL\n);', sampleQuery: 'SELECT id, email FROM users WHERE id > 0;', supportsAcid: true, defaultPort: 3306 },
  { id: 'db-sqlite', name: 'SQLite / LibSQL', model: 'Relational (SQL)', description: 'Zero-config embedded single-file SQL engine ideal for edge, mobile, and local-first apps.', sampleDdl: 'CREATE TABLE notes (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  body TEXT NOT NULL\n);', sampleQuery: 'SELECT * FROM notes LIMIT 20;', supportsAcid: true, defaultPort: 0 },
  { id: 'db-mariadb', name: 'MariaDB 11', model: 'Relational (SQL)', description: 'Community-driven MySQL fork with enhanced query optimizer and ColumnStore engine.', sampleDdl: 'CREATE TABLE orders (\n  id BIGINT PRIMARY KEY,\n  total DECIMAL(10,2)\n);', sampleQuery: 'SELECT COUNT(*) FROM orders;', supportsAcid: true, defaultPort: 3306 },
  { id: 'db-cockroach', name: 'CockroachDB', model: 'Relational (SQL)', description: 'Geo-distributed PostgreSQL-compatible SQL database with Raft consensus survivability.', sampleDdl: 'CREATE TABLE accounts (\n  id UUID PRIMARY KEY,\n  balance INT\n);', sampleQuery: 'SELECT id, balance FROM accounts;', supportsAcid: true, defaultPort: 26257 },
  { id: 'db-mongodb', name: 'MongoDB 8', model: 'Document (NoSQL)', description: 'Flexible JSON/BSON document database with native horizontal sharding and aggregation pipelines.', sampleDdl: 'db.createCollection("lessons", { validator: { $jsonSchema: { bsonType: "object" } } });', sampleQuery: 'db.lessons.find({ level: "beginner" }).limit(10);', supportsAcid: true, defaultPort: 27017 },
  { id: 'db-firestore', name: 'Cloud Firestore', model: 'Document (NoSQL)', description: 'Real-time serverless NoSQL document store with offline persistence and declarative Security Rules.', sampleDdl: 'match /users/{uid} { allow read, write: if request.auth.uid == uid; }', sampleQuery: 'getDocs(query(collection(db, "courses"), limit(10)));', supportsAcid: true, defaultPort: 443 },
  { id: 'db-dynamodb', name: 'AWS DynamoDB', model: 'Document (NoSQL)', description: 'Single-digit millisecond key-value & document store built for predictable hyperscale workloads.', sampleDdl: 'PartitionKey: PK (String), SortKey: SK (String)', sampleQuery: 'SELECT * FROM Orders WHERE PK = "USER#101";', supportsAcid: true, defaultPort: 443 },
  { id: 'db-redis', name: 'Redis 7 / Valkey', model: 'In-Memory / Cache', description: 'Ultra-low latency RAM structure store for caching, Pub/Sub streams, and distributed rate limiting.', sampleDdl: 'HSET session:101 user "Aram" role "admin"', sampleQuery: 'GET course:featured && EXPIRE session:101 3600', supportsAcid: false, defaultPort: 6379 },
  { id: 'db-cassandra', name: 'Apache Cassandra', model: 'Document (NoSQL)', description: 'Masterless wide-column NoSQL ring architecture optimized for massive write throughput.', sampleDdl: 'CREATE TABLE metrics (host text, ts timestamp, cpu float, PRIMARY KEY (host, ts));', sampleQuery: 'SELECT host, cpu FROM metrics WHERE host = \'node-1\';', supportsAcid: false, defaultPort: 9042 },
  { id: 'db-neo4j', name: 'Neo4j (Cypher)', model: 'Graph / Analytics', description: 'Native property-graph engine for dependency traversal, social graphs, and fraud detection.', sampleDdl: 'CREATE CONSTRAINT user_id FOR (u:User) REQUIRE u.id IS UNIQUE;', sampleQuery: 'MATCH (u:User)-[:COMPLETED]->(c:Course) RETURN u.name, c.title;', supportsAcid: true, defaultPort: 7687 },
  { id: 'db-clickhouse', name: 'ClickHouse OLAP', model: 'Graph / Analytics', description: 'Column-oriented OLAP database delivering millisecond aggregations across billions of rows.', sampleDdl: 'CREATE TABLE events (ts DateTime, path String) ENGINE = MergeTree() ORDER BY ts;', sampleQuery: 'SELECT path, count() FROM events GROUP BY path;', supportsAcid: false, defaultPort: 8123 },
  { id: 'db-duckdb', name: 'DuckDB Analytics', model: 'Graph / Analytics', description: 'In-process vectorized OLAP engine for direct SQL queries over Parquet, CSV, and JSON files.', sampleDdl: 'CREATE TABLE sales AS SELECT * FROM read_parquet("sales.parquet");', sampleQuery: 'SUMMARIZE SELECT * FROM sales;', supportsAcid: true, defaultPort: 0 },
  { id: 'db-qdrant', name: 'Qdrant Vector DB', model: 'Graph / Analytics', description: 'Rust-engineered vector similarity search engine with HNSW indexing and payload filtering.', sampleDdl: 'PUT /collections/docs { "vectors": { "size": 768, "distance": "Cosine" } }', sampleQuery: 'POST /collections/docs/points/search { "vector": [0.1, ...], "limit": 5 }', supportsAcid: false, defaultPort: 6333 },
  { id: 'db-supabase', name: 'Supabase (Postgres BaaS)', model: 'Relational (SQL)', description: 'Managed PostgreSQL ecosystem with auto-generated REST endpoints, Auth, and Row-Level Security.', sampleDdl: 'CREATE POLICY "Owner read" ON items FOR SELECT USING (auth.uid() = user_id);', sampleQuery: 'await supabase.from("items").select("*");', supportsAcid: true, defaultPort: 5432 },
];

// ---------------------------------------------------------------------------
// 5. 24 Full-Stack & Frontend Project Templates Library
// ---------------------------------------------------------------------------
const TEMPLATE_SEEDS: [string, string, string, string][] = [
  ['tpl-saas-starter', 'SaaS Dashboard & Workspace', 'React 19 + TypeScript + Tailwind', 'SaaS'],
  ['tpl-ecommerce', 'Storefront & Cart Engine', 'React + AweUI + LocalStorage', 'E-Commerce'],
  ['tpl-blog-cms', 'Technical Blog & Markdown CMS', 'HTML5 + AweUI + PrismJS', 'Content'],
  ['tpl-portfolio', 'Systems Engineer Portfolio', 'HTML5 + Tailwind + SVG Grid', 'Personal'],
  ['tpl-rest-express', 'Express + TypeScript REST API', 'Node.js + Express + Zod', 'Backend'],
  ['tpl-fastapi-ai', 'FastAPI Async Service', 'Python 3.12 + FastAPI + Pydantic', 'Backend'],
  ['tpl-go-microservice', 'Go High-Throughput Service', 'Go 1.23 + Gin + Dockerfile', 'Microservice'],
  ['tpl-rust-axum', 'Rust Axum Hardened API', 'Rust + Axum + Tokio', 'Systems'],
  ['tpl-realtime-chat', 'Real-Time Socket Messaging', 'Node + ws + Vanilla TS', 'Real-Time'],
  ['tpl-auth-jwt', 'JWT & OAuth2 Auth Gateway', 'TypeScript + WebCrypto + Cookies', 'Security'],
  ['tpl-cli-tool', 'Node / Python CLI Utility', 'TypeScript CLI + Arg Parser', 'CLI'],
  ['tpl-chrome-ext', 'Browser Extension (Manifest v3)', 'Manifest V3 + Popup HTML + JS', 'Browser'],
  ['tpl-pwa-offline', 'Offline-First PWA Shell', 'Service Worker + Web Manifest', 'Mobile/Web'],
  ['tpl-webgl-3d', '3D Interactive Viewport', 'Three.js / WebGL2 Shader', 'Graphics'],
  ['tpl-2d-game', 'HTML5 Canvas 2D Arcade Loop', 'Canvas 2D + 60 FPS Loop', 'Games'],
  ['tpl-graphql-api', 'GraphQL Schema & Resolvers', 'TypeScript + GraphQL Yoga', 'API'],
  ['tpl-drizzle-pg', 'PostgreSQL + Drizzle ORM', 'Drizzle ORM + SQL Migrations', 'Data'],
  ['tpl-admin-rbac', 'Role-Based Admin Console', 'React + RBAC Matrix + Tables', 'Enterprise'],
  ['tpl-webhook-worker', 'Signed Webhook & Queue Worker', 'Node Worker + HMAC Verify', 'Infrastructure'],
  ['tpl-landing-aweui', 'Production Landing with AweUI 1.0', 'HTML5 + AweUI CSS Grid', 'Marketing'],
  ['tpl-docs-portal', 'Technical Documentation Portal', 'Searchable Sidebar + Code Blocks', 'Documentation'],
  ['tpl-docker-stack', 'Docker Compose Full-Stack Spec', 'App + Postgres + Redis + Nginx', 'DevOps'],
  ['tpl-testing-suite', 'Automated Unit Test Harness', 'node:test + assert/strict', 'QA / Tests'],
  ['tpl-plugin-sdk', 'PROSCHOOL Extension Plugin SDK', 'JSON Manifest + Pure Module', 'Ecosystem'],
];

export const PROJECT_TEMPLATES: ProjectTemplateSpec[] = TEMPLATE_SEEDS.map(([id, name, stack, category]) => ({
  id,
  name,
  stack,
  category,
  description: `Production-ready project scaffold (${stack}) with structured folder layout, runtime config, and unit smoke tests.`,
  files: [
    {
      path: 'README.md',
      content: `# ${name}\n\nStack: ${stack}\nCategory: ${category}\n\n## Quick Start\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\``,
    },
    {
      path: 'src/index.ts',
      content: `// ${name} (${stack})\nexport function bootstrapApp(env = 'production') {\n  return { name: ${JSON.stringify(name)}, stack: ${JSON.stringify(stack)}, env, ready: true };\n}\nconsole.log(bootstrapApp());`,
    },
    {
      path: 'tests/smoke.test.ts',
      content: `import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { bootstrapApp } from '../src/index';\n\ntest('${name} initializes cleanly', () => {\n  assert.equal(bootstrapApp().ready, true);\n});`,
    },
  ],
  runCommands: ['npm install', 'npm run dev', 'npx tsx --test tests/smoke.test.ts'],
}));

// ---------------------------------------------------------------------------
// 6. Can I Use Web Standards Compatibility Matrix
// ---------------------------------------------------------------------------
export interface WebCompatFeature {
  id: string;
  feature: string;
  category: string;
  chrome: string;
  firefox: string;
  safari: string;
  edge: string;
  supportStatus: 'Full Support' | 'Partial / Emerging';
  notes: string;
}

export const WEB_COMPAT_MATRIX: WebCompatFeature[] = [
  { id: 'c-grid', feature: 'CSS Grid Layout & Subgrid', category: 'CSS', chrome: '57 / 117', firefox: '52 / 71', safari: '10.1 / 16', edge: '16 / 117', supportStatus: 'Full Support', notes: 'Baseline Widely Available across all evergreen browsers.' },
  { id: 'c-has', feature: 'CSS :has() Relational Selector', category: 'CSS', chrome: '105+', firefox: '121+', safari: '15.4+', edge: '105+', supportStatus: 'Full Support', notes: 'Parent/sibling structural selection without JavaScript.' },
  { id: 'c-container', feature: 'CSS Container Queries (@container)', category: 'CSS', chrome: '105+', firefox: '110+', safari: '16+', edge: '105+', supportStatus: 'Full Support', notes: 'Component-level responsive breakpoints independent of viewport.' },
  { id: 'c-popover', feature: 'HTML Popover API (popover)', category: 'HTML', chrome: '114+', firefox: '125+', safari: '17+', edge: '114+', supportStatus: 'Full Support', notes: 'Declarative top-layer menus and tooltips without z-index wars.' },
  { id: 'c-dialog', feature: 'Native <dialog> Element', category: 'HTML', chrome: '37+', firefox: '98+', safari: '15.4+', edge: '79+', supportStatus: 'Full Support', notes: 'Built-in Escape handling, focus trapping, and ::backdrop.' },
  { id: 'c-viewtrans', feature: 'View Transitions API', category: 'DOM/UI', chrome: '111+', firefox: 'Experimental', safari: '18+', edge: '111+', supportStatus: 'Partial / Emerging', notes: 'Feature-detect via `if (document.startViewTransition)`.' },
  { id: 'c-webcrypto', feature: 'WebCrypto SubtleCrypto (SHA/AES)', category: 'Security', chrome: '37+', firefox: '34+', safari: '11+', edge: '79+', supportStatus: 'Full Support', notes: 'Requires secure context (HTTPS or localhost).' },
  { id: 'c-wasm', feature: 'WebAssembly (WASM 2.0)', category: 'Runtime', chrome: '57+', firefox: '52+', safari: '11+', edge: '16+', supportStatus: 'Full Support', notes: 'Near-native sandboxed binary execution inside browsers.' },
  { id: 'c-webgpu', feature: 'WebGPU Hardware Compute API', category: 'Graphics', chrome: '113+', firefox: 'Nightly Flag', safari: 'Tech Preview', edge: '113+', supportStatus: 'Partial / Emerging', notes: 'Retain WebGL2 fallback for broader hardware coverage.' },
  { id: 'c-anchor', feature: 'CSS Anchor Positioning', category: 'CSS', chrome: '125+', firefox: 'In Development', safari: 'In Development', edge: '125+', supportStatus: 'Partial / Emerging', notes: 'Emerging CSS standard for declarative floating positioning.' },
];

// ---------------------------------------------------------------------------
// 7. Built-in Plugins & Architecture Roadmap
// ---------------------------------------------------------------------------
export const INITIAL_PLUGINS: PluginManifest[] = [
  {
    id: 'aweui-tailwind-bridge',
    name: 'AweUI + Tailwind Token Bridge',
    version: '1.2.0',
    author: 'PROSCHOOL Core Team',
    description: 'Automatically exports AweUI CSS custom properties into Tailwind v4 @theme blocks.',
    permissions: ['tokens:read', 'export:css'],
    entryPoint: 'plugins/aweui-tailwind.ts',
    enabled: true,
    compatibleVersion: 'PROSCHOOL >= 1.0',
  },
  {
    id: 'bilingual-glossary-lint',
    name: 'Bilingual Technical Glossary Linter',
    version: '1.0.4',
    author: 'PROSCHOOL Localization',
    description: 'Verifies consistent English & Armenian technical terminology across curriculum specs.',
    permissions: ['i18n:read'],
    entryPoint: 'plugins/i18n-lint.ts',
    enabled: true,
    compatibleVersion: 'PROSCHOOL >= 1.0',
  },
  {
    id: 'security-csp-auditor',
    name: 'CSP & Iframe Sandbox Auditor',
    version: '2.0.1',
    author: 'AppSec Team',
    description: 'Inspects embedded preview documents and validates restrictive iframe sandbox flags.',
    permissions: ['vault:audit', 'sandbox:inspect'],
    entryPoint: 'plugins/csp-auditor.ts',
    enabled: true,
    compatibleVersion: 'PROSCHOOL >= 1.0',
  },
];

// ---------------------------------------------------------------------------
// 8. 120+ Categorized Ecosystem Menu Actions (Self-Extending Navigation Matrix)
// ---------------------------------------------------------------------------
const MENU_GROUPS: { group: string; section: EcosystemMenuItem['section']; subTab?: string; badge?: string; items: string[] }[] = [
  {
    group: 'Zero-Server AI & Neural Studio',
    section: 'ai',
    badge: 'AI',
    items: [
      '2D Decision Boundary MLP Trainer', 'Backpropagation & Gradient Descent', 'Transformer Self-Attention Heatmap',
      'Token Cosine Vector Similarity', 'Deterministic PyTorch Export', 'Deterministic Keras / TF Export',
      'AI Engineering Track (0 → Pro)', 'Softmax Attention Temperature',
    ],
  },
  {
    group: 'Academy & Curricula (1,020+ Languages)',
    section: 'learn',
    badge: '10K+',
    items: [
      '0-to-Pro Engineering Foundations', 'HTML5 & Semantic Accessibility', 'CSS3 Grid, Flexbox & Keyframes',
      'JavaScript ES2025 & Event Loop', 'TypeScript Strict Type Systems', 'React 19 & Component Architecture',
      'Python & Machine Learning Pipelines', 'Rust Memory-Safe Systems', 'Go Concurrent Services',
      'PostgreSQL & Relational Algebra', 'C & C++ Memory Management', 'Java, Kotlin & Mobile Platforms',
      'Interactive Step-by-Step Traces', 'Sealed Final Exam & Verification',
    ],
  },
  {
    group: 'VS Web IDE & Execution Workspace',
    section: 'playground',
    badge: 'IDE',
    items: [
      'VS Explorer File & Folder Tree', 'Quick File Open (Ctrl+P)', 'Live HTML/CSS/JS Preview Pane',
      'Interactive SQL Query Engine', 'Line-by-Line Variable Trace', 'Auto-Indent Code Formatter',
      'Static Syntax Validator', 'Revision Diff Comparator', 'Desktop / Tablet / Mobile Viewport',
      'Project JSON Export & Import', 'VS Status Bar (Ln / Col / UTF-8)', 'Local Snippet Scratchpad Vault',
    ],
  },
  {
    group: 'Web Design, AweUI 1.0 & Embed Vault',
    section: 'vault',
    subTab: 'site-embed',
    badge: 'UI',
    items: [
      'Full Website Embed Constructor', 'Responsive Iframe (16:9 / 4:3 / Fullscreen)', 'Sandboxed SrcDoc HTML Injection',
      'Granular Iframe Sandbox Permissions', 'AweUI 1.0 CSS System (Bootstrap Alt)', 'AweUI 55+ Component Registry',
      'AweConnect Fonts CDN & API', 'Bootstrap 5.3 & W3.CSS Embeds', 'Tailwind CSS v4 & Bulma CDN',
      'HTMX & Alpine.js Hypermedia Embeds', 'Stack Boilerplate Composer', 'Standalone HTML File Download',
    ],
  },
  {
    group: 'Visual Website Builder & Design Tokens',
    section: 'ecosystem',
    subTab: 'builder',
    badge: 'SITE',
    items: [
      'Visual Block Page Composer', 'Header & Navbar Block', 'Hero Banner Configurator',
      'Pricing Tier Grid Block', 'FAQ & Testimonials Section', 'Contact & Auth Form Block',
      'Design Token Theme Tuning', 'Export Clean HTML5 / CSS', 'Export React JSX Component',
      'Export Vue 3 SFC Template', 'Export & Restore JSON Schema',
    ],
  },
  {
    group: 'Frameworks, Databases & API Studio',
    section: 'ecosystem',
    subTab: 'frameworks',
    badge: 'API',
    items: [
      '18 Frontend Frameworks Comparator', '24 Backend Frameworks Comparator', 'React vs Vue vs Svelte vs Solid Matrix',
      'Express vs Fastify vs Go vs Rust Spec', '15 Database Engines Reference', 'Relational Table & ER Designer',
      'SQL DDL CREATE TABLE Generator', 'CRUD Queries & Drizzle TS Export', 'HTTP API Request Workbench',
      'cURL / JS Fetch / Python Requests Gen', 'HTTP Status Code Reference',
    ],
  },
  {
    group: '4.45B+ Blueprints, Git DAG & QA Harness',
    section: 'ecosystem',
    subTab: 'git-templates',
    badge: '4.45B',
    items: [
      '4.45B+ Combinatorial Blueprint Synth', 'Multi-File Scaffold Generator (32 Langs)', 'Zero-Server Deployment Matrix',
      'Interactive Git DAG Graph Simulator', '24 Production Project Scaffolds', 'Deterministic Static Analyzer (8 Modes)',
      'In-Browser Unit Assertion Runner', 'Plugin & Extension Registry', 'Custom Language Registration',
      'Can I Use Web Compat Matrix', 'Bilingual Technical Glossary', 'Platform Architecture Roadmap',
    ],
  },
  {
    group: '1.24B+ Tool Matrix, Utilities & AppSec',
    section: 'tools',
    badge: '1.24B',
    items: [
      '1.24B+ Parametric Kernel Synthesizer', 'SQL Formatter & Syntax Linter', 'JSON Formatter, TypeScript & CSV',
      'YAML <-> JSON & XML Validator', 'HTML -> React JSX & CSS -> SCSS', 'Static SAST Security Scanner',
      'Cyclomatic Complexity Analyzer', 'CSS Grid & Flexbox Layout Builder', 'Base64, Hex, Binary, Morse Encoders',
      'SHA-256 / SHA-512 / CRC32 Digests', 'JWT Claim & Expiration Inspector', 'IPv4 CIDR Subnet Calculator',
      'Linux CHMOD Bitmask Calculator', 'Regex Pattern Capture Tester', 'WCAG AA/AAA Color Contrast Check',
      'SVG QR & SEO Meta Builder', 'SQL Injection & DOM XSS Labs', 'Interactive CTF Challenges',
      'HTTP CSP & HSTS Header Auditor',
    ],
  },
  {
    group: 'P2P Teams, Channels & Voice/Screen Huddles',
    section: 'p2p',
    badge: 'P2P',
    items: [
      'MS Teams–Style Multi-Channel Rooms', 'Live WebRTC Audio & Video Huddles', 'Zero-Server WebRTC Screen Sharing',
      'Live Raise Hand & Peer Badges', 'WebRTC RTCDataChannel SDP Handshake', 'BroadcastChannel Tab Mesh Discovery',
      'Encrypted P2P Chat & Reactions', 'Shared Real-Time Multi-Language IDE', 'Collaborative P2P Vector Whiteboard',
      'Shared Sprint Task Board & File Sync', 'Web Crypto SHA-256 Fingerprints',
    ],
  },
  {
    group: 'Algorithm Arena & AweShell v4.0 (⌘J)',
    section: 'arena',
    badge: 'CLI',
    items: [
      'Two Sum & Hash Lookup Judge', 'Valid Bracket Stack Judge', 'Binary Search Lower-Bound',
      'Kadane Max Subarray DP', 'LRU Cache O(1) LinkedHash', 'Shortest Path Grid BFS',
      'Topological Sort DAG (Kahn)', 'Levenshtein Edit Distance DP', 'AweShell v4.0 Site CLI Console',
      'AweShell Inline AI Trainer (train)', 'AweShell Blueprint & Theme Controls',
    ],
  },
  {
    group: 'Engineering Books & CellKernel OS',
    section: 'books',
    badge: 'BOOK',
    items: [
      'CellKernel OS Microkernel Monograph', 'GitOps DNS & Zero-Cost CDN Systems',
      'Algorithms & Graph Proof Textbook', 'Deep Learning Mathematics & Backprop',
      'Compilers, AST & WebAssembly Guide', 'Database B-Tree & WAL Internals',
      'Applied Cryptography & AppSec', 'WebRTC P2P & CRDT Mesh Theory',
      'Rust Systems & Zero-Cost Abstractions', 'AweUI & TypeScript Clean Architecture',
    ],
  },
  {
    group: 'Architecture Lab, CellKernel OS & Kubernetes',
    section: 'labs',
    badge: 'KERNEL',
    items: [
      'CellKernel OS Capability IPC Simulator', 'AWE OS CellKernel Architecture Course',
      'Kubernetes & Cloud Packet Flow Sim', 'TLS 1.3 + HTTP/2 Wire Inspector',
      'DNS Recursive & gRPC Tracer', 'Chaos Engineering & Pod Kill/Heal',
      'PRO-8 8-Bit Assembly CPU & RAM', 'WASM Binary Compiler & Live VM',
      'Merkle SHA-256 Proof Tree Verifier', 'CRDT Vector Clock Causal Merge Lab',
    ],
  },
  {
    group: 'DevOps, Cloud Infrastructure & Docker',
    section: 'tools',
    badge: 'OPS',
    items: [
      'Dockerfile Node.js Alpine Generator', 'Docker Compose Full-Stack Spec', 'Nginx Reverse Proxy Config',
      'GitHub Actions CI/CD Workflow', 'Systemd Daemon Unit File', 'Kubernetes Deployment YAML',
      'Cron Schedule Expression Parser', '.gitignore Polyglot Template', 'SSL Let’s Encrypt Hardening',
      'Robots.txt & Sitemap.xml Builder', 'OpenGraph & Schema.org Meta Tags', 'OpenAPI 3.1 Spec Reference',
      'SQL DDL -> Drizzle ORM Export', 'WebCrypto SHA-512 Verifier', 'Well-Known TCP/UDP Port Index',
    ],
  },
  {
    group: 'Career Tracks, Glossary & Adaptive UI',
    section: 'ecosystem',
    subTab: 'plugins',
    badge: 'UI/OS',
    items: [
      'Frontend Systems Engineer Path', 'Backend & API Architect Path', 'DevSecOps & AppSec Path',
      'Database Reliability Engineer Path', 'Applied AI & PyTorch Path', 'Systems Programming (Rust/C++) Path',
      'Saved Local Code Vault', 'Sealed Certificate Verification', 'Course Progress Sync State',
      'Global Fuzzy Search (Ctrl+K)', 'Component Accessibility Audit', 'Adaptive Accent & Density Customizer',
    ],
  },
  {
    group: 'Universal AI MCP URL Server & Connector',
    section: 'ecosystem',
    subTab: 'mcp',
    badge: 'MCP',
    items: [
      'Direct Static MCP /mcp & /mcp/sse URLs', 'MCP Discovery Manifest (/.well-known/mcp.json)',
      'Localhost Node.js HTTP MCP Bridge (.mjs)', 'Cursor, VS Code & Gemini HTTP URL Config',
      'ChatGPT Custom Action OpenAPI 3.1', 'Standalone Node.js stdio Server (.mjs)',
      'Live JSON-RPC 2.0 MCP Playground', 'Browser window.PROSCHOOL_MCP Bridge',
    ],
  },
];

export const ECOSYSTEM_MENUS: EcosystemMenuItem[] = MENU_GROUPS.flatMap((grp, gi) =>
  grp.items.map((title, ii) => ({
    id: `menu-${gi + 1}-${ii + 1}`,
    title,
    group: grp.group,
    section: grp.section,
    subTab: grp.subTab,
    badge: grp.badge,
  }))
);

export const PLATFORM_ROADMAP = [
  { phase: 'Phase 1 · Complete', title: '1,020+ Languages & 100,061+ Deterministic Tools', desc: 'Step-by-step zero-to-production curricula, interactive sandbox execution, and cryptographically sealed certificates.' },
  { phase: 'Phase 2 · Complete', title: 'AweUI 1.0 & Sandboxed Full-Site Embed Engine', desc: 'Zero-runtime Bootstrap-alternative CSS design system with 55+ accessible components and embeddable sandbox studio.' },
  { phase: 'Phase 3 · Active', title: 'Self-Extending Engineering Studios & Labs', desc: 'Visual Block Builder, ER/SQL Designer, Git DAG Simulator, API Studio, PRO-8 ISA CPU, and in-browser assertion runner.' },
  { phase: 'Phase 4 · Planned', title: 'Cloud Sync & Multi-Tenant WebContainers', desc: 'Optional backend sync, collaborative workspaces, and full server-side container compilation.' },
];
