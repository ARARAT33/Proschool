import type { PlatformLocale, PlatformSection } from '../types/proschool';

export const UI_TRANSLATIONS: Record<
  PlatformLocale,
  {
    nav: Record<PlatformSection, string>;
    megaMenuBtn: string;
    terminalBtn: string;
    searchBtn: string;
    heroKicker: string;
    heroTitle: string;
    heroSubtitle: string;
    heroSearchPlaceholder: string;
    heroSearchBtn: string;
    darkMode: string;
    lightMode: string;
    highContrastOn: string;
    footerDesc: string;
    glossaryTitle: string;
  }
> = {
  en: {
    nav: {
      workspace: 'Workspace',
      learn: 'Academy',
      books: 'Books',
      ai: 'AI Lab',
      arena: 'Arena',
      playground: 'IDE Studio',
      tools: 'Tools 100K+',
      security: 'Security',
      vault: 'UI Vault',
      labs: 'Arch & Cloud',
      p2p: 'P2P Teams',
      ecosystem: 'Ecosystem',
    },
    megaMenuBtn: '145+ Menus',
    terminalBtn: 'AweShell',
    searchBtn: 'Search',
    heroKicker: 'Zero-Server Full-Stack OS · AI Lab, VS IDE, P2P Teams & 4.45B+ Scaffolds',
    heroTitle: 'Learn, Train Neural AI, Code in a Web IDE & Collaborate Zero-Server',
    heroSubtitle:
      'Explore 1,020+ language tracks, zero-server Neural Network & Attention training, a VS-grade multi-file IDE, Microsoft Teams–style P2P channels & voice/screen mesh, 100,000+ tools, and 4.45B+ combinatorial project scaffolds.',
    heroSearchPlaceholder: 'Search languages, AI modules, algorithms, tools, or cloud labs (Python, Attention, K8s)...',
    heroSearchBtn: 'Search Index',
    darkMode: 'Dark theme',
    lightMode: 'Light theme',
    highContrastOn: 'High contrast',
    footerDesc:
      'Zero-server engineering OS with 1,020+ language tracks, browser-native AI Neural Lab, VS Web IDE, Algorithm Arena, POSIX shell, Cloud & K8s simulator, 100,000+ tools, 4.45B+ scaffolds, and WebRTC P2P Teams.',
    glossaryTitle: 'Computer Science Engineering Glossary (EN · HY)',
  },
  hy: {
    nav: {
      workspace: 'Աշխատատեղ',
      learn: 'Ուսուցում',
      books: 'Գրքեր',
      ai: 'ԱԲ Լաբ',
      arena: 'Արենա',
      playground: 'IDE Ստուդիա',
      tools: 'Գործիքներ',
      security: 'Անվտանգություն',
      vault: 'UI Պահոց',
      labs: 'Ամպ և Լաբ',
      p2p: 'P2P Թիմեր',
      ecosystem: 'Էկոհամակարգ',
    },
    megaMenuBtn: '145+ Մենյու',
    terminalBtn: 'AweShell',
    searchBtn: 'Որոնում',
    heroKicker: 'Առանց Սերվերի Ծրագրավորման OS · ԱԲ Լաբ, Web IDE, P2P Թիմեր և 4.45Մլրդ+ Շաբլոն',
    heroTitle: 'Սովորիր, Ստեղծիր ԱԲ Մոդելներ, Ծրագրավորիր Web IDE-ում և Համագործակցիր P2P',
    heroSubtitle:
      'PROSCHOOL-ը միավորում է 1,020+ լեզուների ուսուցում, 100% բրաուզերային ԱԲ նեյրոնային լաբորատորիա, VS Code մակարդակի IDE, MS Teams տիպի P2P ալիքներ և զանգեր, 100,000+ գործիք և 4.45 միլիարդ+ համակցային շաբլոն։',
    heroSearchPlaceholder: 'Փնտրել լեզու, ԱԲ մոդուլ, խնդիր կամ գործիք (Python, Attention, K8s)...',
    heroSearchBtn: 'Համընդհանուր Որոնում',
    darkMode: 'Մութ թեմա',
    lightMode: 'Լուսավոր թեմա',
    highContrastOn: 'Բարձր կոնտրաստ',
    footerDesc:
      'Առանց սերվերի և ծախսի ծրագրավորման էկոհամակարգ՝ 1,020+ լեզու, ԱԲ Լաբ, VS Web IDE, Ալգորիթմական Արենա, POSIX տերմինալ, 100,000+ գործիք, 4.45Մլրդ+ շաբլոն և WebRTC P2P Թիմեր։',
    glossaryTitle: 'Ծրագրավորման Հայերեն-Անգլերեն Բառարան',
  },
};

export interface GlossaryEntry {
  termEn: string;
  termHy: string;
  explanation: string;
  category: string;
}

export const TECHNICAL_GLOSSARY: GlossaryEntry[] = [
  {
    termEn: 'Variable / Constant',
    termHy: 'Փոփոխական / Հաստատուն',
    explanation: 'Named memory binding storing mutable state or immutable constants within lexical or block scope.',
    category: 'Fundamentals',
  },
  {
    termEn: 'Abstract Syntax Tree (AST)',
    termHy: 'Վերացական Սինտակտիկ Ծառ',
    explanation: 'Hierarchical tree representation of source code grammar produced by a parser prior to semantic analysis or codegen.',
    category: 'Compilers',
  },
  {
    termEn: 'Middleware',
    termHy: 'Միջանկյալ Մշակիչ (Շերտ)',
    explanation: 'Composable request/response handler executed in an HTTP pipeline for auth, validation, logging, or compression.',
    category: 'Backend Systems',
  },
  {
    termEn: 'Prepared Statement',
    termHy: 'Պարամետրացված Հարցում',
    explanation: 'Parameterized SQL query structure separating SQL syntax from user-supplied data bindings to eliminate SQL Injection.',
    category: 'Security',
  },
  {
    termEn: 'Responsive Grid',
    termHy: 'Ադապտիվ Ցանցային Համակարգ',
    explanation: 'Fluid 12-column or CSS Grid layout system adapting tracks and breakpoints seamlessly across viewport widths.',
    category: 'UI & CSS',
  },
  {
    termEn: 'Idempotency',
    termHy: 'Նույնարժեք Կրկնելիություն',
    explanation: 'Property of an operation where repeated identical invocations produce the exact same state side effect (e.g., PUT, DELETE).',
    category: 'Distributed APIs',
  },
  {
    termEn: 'Sandbox Isolation',
    termHy: 'Ավազատուփային Մեկուսացում',
    explanation: 'Capability-restricted execution boundary running untrusted scripts or embeds without host DOM/cookie privileges.',
    category: 'Security',
  },
  {
    termEn: 'Tree Shaking',
    termHy: 'Չօգտագործված Կոդի Մաքրում',
    explanation: 'Dead-code elimination phase during bundling that strips unreferenced ES module exports from production builds.',
    category: 'Build & Optimization',
  },
];
