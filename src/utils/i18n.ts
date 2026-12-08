import type { PlatformLocale, PlatformSection } from '../types/proschool';

export const UI_TRANSLATIONS: Record<
  PlatformLocale,
  {
    nav: Record<PlatformSection, string>;
    megaMenuBtn: string;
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
      learn: 'Academy',
      playground: 'Code Studio',
      tools: 'Tools 100K+',
      security: 'Security & QA',
      vault: 'UI & Embeds',
      labs: 'Arch Lab',
      p2p: 'P2P Collab',
      ecosystem: 'Ecosystem',
    },
    megaMenuBtn: '120+ Menus',
    searchBtn: 'Search',
    heroKicker: 'Computer Science & Engineering Curriculum · Zero to Production',
    heroTitle: 'Master Programming Languages From First Principles With Live Visualizers',
    heroSubtitle:
      'Explore 1,000+ structured language curricula, a multi-file execution IDE, 100,000+ deterministic engineering utilities, AweUI & CDN embeds, SQL/API/Git workbenches, and verifiable credential exams.',
    heroSearchPlaceholder: 'Search languages, docs, or tools (Python, Rust, React, PostgreSQL, Docker)...',
    heroSearchBtn: 'Search Index',
    darkMode: 'Dark theme',
    lightMode: 'Light theme',
    highContrastOn: 'High contrast',
    footerDesc:
      'Technical programming academy and engineering workbench featuring 1,000+ language tracks, 100,000+ deterministic utilities, AweUI CSS framework, sandboxed embeds, and verifiable exams.',
    glossaryTitle: 'Computer Science Engineering Glossary (EN · HY)',
  },
  hy: {
    nav: {
      learn: 'Ուսուցում',
      playground: 'Կոդի Ստուդիա',
      tools: 'Գործիքներ',
      security: 'Անվտանգություն',
      vault: 'UI և Ներդրում',
      labs: 'Ճարտ. Լաբ',
      p2p: 'P2P Կապ',
      ecosystem: 'Էկոհամակարգ',
    },
    megaMenuBtn: '120+ Մենյու',
    searchBtn: 'Որոնում',
    heroKicker: 'Ծրագրավորման Ամբողջական Էկոհամակարգ · 0-ից Պրոֆեսիոնալ',
    heroTitle: 'Սովորիր աշխարհի բոլոր ծրագրավորման լեզուները 0\u2011ից՝ կենդանի վիզուալներով',
    heroSubtitle:
      'PROSCHOOL-ը միավորում է 1,000+ լեզուների ու կուրսերի 0-ից ուսուցումը, բազմաֆայլ Կոդի Ստուդիան, 100,000+ իրական գործիքներ, AweUI համակարգը, Ամբողջական Կայքերի Embed շարժիչը, Տվյալների Բազաների/API/Git սենյակները և պաշտոնական կնիքով քննությունները։',
    heroSearchPlaceholder: 'Փնտրել լեզու կամ կուրս (Python, Rust, React, PostgreSQL, Docker)...',
    heroSearchBtn: 'Համընդհանուր Որոնում',
    darkMode: 'Մութ թեմա',
    lightMode: 'Լուսավոր թեմա',
    highContrastOn: 'Բարձր կոնտրաստ',
    footerDesc:
      'Հայկական և միջազգային ծրագրավորման լիարժեք էկոհամակարգ՝ 1,000+ կուրս և լեզու, 100,000+ գործիք, AweUI, կայքերի Embed և պաշտոնական կնիքով վկայականներ։',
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
