export type PlatformSection =
  | 'workspace'
  | 'learn'
  | 'books'
  | 'ai'
  | 'arena'
  | 'playground'
  | 'tools'
  | 'security'
  | 'vault'
  | 'labs'
  | 'p2p'
  | 'ecosystem';

export type PlatformLocale = 'hy' | 'en';

export type LanguageCategory =
  | 'web'
  | 'backend'
  | 'systems'
  | 'mobile'
  | 'data'
  | 'automation';

export type VisualizerKind =
  | 'dom-box'
  | 'memory-stack'
  | 'event-loop'
  | 'sorting'
  | 'sql-relational'
  | 'crypto-flow';

export interface VideoChapterFrame {
  timeLabel: string;
  title: string;
  caption: string;
  codeHighlight: string;
  visualState: string;
  diagramNodes: string[];
}

export interface LessonPitfall {
  mistake: string;
  why: string;
  fix: string;
}

export interface LessonPracticeChallenge {
  objective: string;
  acceptanceCriteria: string[];
  starterHint: string;
}

export interface LanguageLesson {
  id: string;
  stepNumber: number;
  title: string;
  durationMinutes: number;
  summary: string;
  explanation: string;
  keyPoints: string[];
  starterCode: string;
  expectedOutputHint: string;
  quizQuestion: string;
  quizOptions: string[];
  quizCorrectIndex: number;
  videoChapters: VideoChapterFrame[];
  bloomLevel?: string;
  ectsCredits?: number;
  studyHours?: number;
  prerequisites?: string;
  timeComplexity?: string;
  memoryModel?: string;
  deepTheory?: string[];
  workedWalkthrough?: string[];
  commonPitfalls?: LessonPitfall[];
  practiceChallenge?: LessonPracticeChallenge;
}

export interface ProgrammingLanguage {
  id: string;
  name: string;
  shortCode: string;
  category: LanguageCategory;
  categoryLabel: string;
  year: number;
  paradigm: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  tagline: string;
  description: string;
  officialDownloadUrl: string;
  repoUrl: string;
  docsUrl: string;
  packageManager: string;
  installCommand: string;
  fileExtension: string;
  visualizerKind: VisualizerKind;
  runnerMode: 'web' | 'sql' | 'script';
  executionSupport?: 'live-runtime' | 'static-analysis';
  lessons: LanguageLesson[];
}

export type ToolCategoryId =
  | 'encoding'
  | 'crypto'
  | 'web-css'
  | 'network'
  | 'data-json'
  | 'regex-text'
  | 'security'
  | 'time-id'
  | 'minifiers'
  | 'seo-qr'
  | 'fonts-type'
  | 'devops'
  | 'validators'
  | 'converters'
  | 'generators';

export type ToolEngineId =
  | 'text-transform'
  | 'hash-digest'
  | 'cipher-studio'
  | 'json-workbench'
  | 'regex-tester'
  | 'css-generator'
  | 'color-contrast'
  | 'subnet-calc'
  | 'chmod-calc'
  | 'jwt-inspector'
  | 'cron-parser'
  | 'timestamp-conv'
  | 'base-converter'
  | 'uuid-keygen'
  | 'diff-checker'
  | 'markdown-html'
  | 'qr-matrix'
  | 'meta-builder'
  | 'sql-formatter'
  | 'unit-converter'
  | 'devops-template'
  | 'http-reference'
  | 'code-converter'
  | 'security-scanner'
  | 'complexity-analyzer'
  | 'grid-flex-builder'
  | 'entropy-analyzer'
  | 'btree-planner';

export interface ToolItem {
  id: string;
  name: string;
  category: ToolCategoryId;
  categoryLabel: string;
  description: string;
  engineId: ToolEngineId;
  operation: string;
  sampleInput: string;
  secondarySample?: string;
  options?: Record<string, string | number | boolean>;
  featured?: boolean;
}

export interface ExecutionStep {
  line: number;
  statement: string;
  variables: Record<string, string>;
  outputAdded?: string;
}

export interface CodeRunResult {
  success: boolean;
  stdout: string[];
  stderr: string[];
  durationMs: number;
  steps: ExecutionStep[];
  sqlTable?: {
    columns: string[];
    rows: Record<string, string | number>[];
  };
}

export interface EmbedPackage {
  id: string;
  name: string;
  provider: string;
  category: 'fonts' | 'css-framework' | 'js-library' | 'icons' | 'security';
  categoryLabel: string;
  version: string;
  homepageUrl: string;
  apiUrl?: string;
  cdnUrls: string[];
  description: string;
  features: string[];
  htmlEmbed: string;
  cssImport?: string;
  jsSnippet?: string;
  previewHtml: string;
  isHighlighted?: boolean;
}

export interface SecurityModule {
  id: string;
  title: string;
  track: string;
  level: 'Foundational' | 'Intermediate' | 'Advanced';
  summary: string;
  attackMechanism: string;
  defenseMechanism: string;
  vulnerableSnippet: string;
  secureSnippet: string;
  interactiveMode: 'sqli' | 'xss' | 'entropy' | 'headers';
}

export interface CtfChallenge {
  id: string;
  title: string;
  category: string;
  points: number;
  prompt: string;
  artifact: string;
  hint: string;
  expectedFlag: string;
}

export interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  section: PlatformSection;
  targetId: string;
  score: number;
}

export interface AweUIComponentSpec {
  id: string;
  name: string;
  category: string;
  description: string;
  accessibility: string;
  props: { name: string; type: string; defaultValue: string; desc: string }[];
  html: string;
  css: string;
  js?: string;
}

export interface BuilderBlock {
  id: string;
  type:
    | 'header'
    | 'hero'
    | 'features'
    | 'pricing'
    | 'faq'
    | 'testimonials'
    | 'contact'
    | 'login'
    | 'dashboard'
    | 'footer';
  title: string;
  subtitle: string;
  ctaText: string;
  accentColor: string;
}

export interface FrameworkSpec {
  id: string;
  name: string;
  side: 'frontend' | 'backend';
  language: string;
  renderingOrRuntime: string;
  bestFor: string;
  installCmd: string;
  stateOrMiddleware: string;
  routingSpec: string;
  performanceScore: string;
  sampleCode: string;
  docsUrl: string;
}

export interface DatabaseEngineSpec {
  id: string;
  name: string;
  model: 'Relational (SQL)' | 'Document (NoSQL)' | 'In-Memory / Cache' | 'Graph / Analytics';
  description: string;
  sampleDdl: string;
  sampleQuery: string;
  supportsAcid: boolean;
  defaultPort: number;
}

export interface ProjectTemplateSpec {
  id: string;
  name: string;
  stack: string;
  category: string;
  description: string;
  files: { path: string; content: string }[];
  runCommands: string[];
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  permissions: string[];
  entryPoint: string;
  enabled: boolean;
  compatibleVersion: string;
}

export interface EcosystemMenuItem {
  id: string;
  title: string;
  group: string;
  section: PlatformSection;
  subTab?: string;
  targetId?: string;
  badge?: string;
}

export type UiAccentPreset = 'emerald' | 'cobalt' | 'amber' | 'violet';
export type UiDensityMode = 'comfortable' | 'compact' | 'focus';
export type UiFontScale = 'sm' | 'md' | 'lg';
export type UiCodeFont = 'jetbrains' | 'fira' | 'system';
export type AweShellDockMode = 'bottom' | 'tall' | 'floating';

export interface UiPreferences {
  accent: UiAccentPreset;
  density: UiDensityMode;
  fontScale: UiFontScale;
  codeFont: UiCodeFont;
  shellDock: AweShellDockMode;
  pinnedMenuIds: string[];
}

