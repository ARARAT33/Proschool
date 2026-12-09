import { ENGINEERING_BOOKS_CATALOG, type EngineeringBook } from '../data/booksCatalog';
import type {
  EmbedPackage,
  ProgrammingLanguage,
  SearchHit,
  SecurityModule,
  ToolItem,
} from '../types/proschool';
import type { AiCurriculumModule } from './aiStudioEngine';
import type { ArenaProblem } from './arenaEngine';

export interface SearchCorpus {
  languages: ProgrammingLanguage[];
  tools: ToolItem[];
  embeds: EmbedPackage[];
  securityModules: SecurityModule[];
  arenaProblems?: ArenaProblem[];
  aiModules?: AiCurriculumModule[];
  books?: EngineeringBook[];
}

export function searchPlatform(query: string, corpus: SearchCorpus, limit = 24): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];

  const scoreText = (fields: string[]): number => {
    const joined = fields.join(' ').toLowerCase();
    let score = 0;
    if (fields[0]?.toLowerCase() === q) score += 100;
    else if (fields[0]?.toLowerCase().startsWith(q)) score += 60;
    for (const token of tokens) {
      if (fields[0]?.toLowerCase().includes(token)) score += 30;
      else if (joined.includes(token)) score += 12;
      else return 0;
    }
    return score;
  };

  for (const lang of corpus.languages) {
    const s = scoreText([lang.name, lang.shortCode, lang.categoryLabel, lang.tagline, lang.paradigm]);
    if (s > 0) {
      hits.push({
        id: `lang-${lang.id}`,
        title: lang.name,
        subtitle: `${lang.categoryLabel} · ${lang.lessons.length} lessons (0->Pro)`,
        section: 'learn',
        targetId: lang.id,
        score: s + 15,
      });
    }
  }

  for (const emb of corpus.embeds) {
    const s = scoreText([emb.name, emb.provider, emb.categoryLabel, emb.description, emb.homepageUrl]);
    if (s > 0) {
      hits.push({
        id: `emb-${emb.id}`,
        title: emb.name,
        subtitle: `Embed Vault · ${emb.provider}`,
        section: 'vault',
        targetId: emb.id,
        score: s + 10,
      });
    }
  }

  for (const sec of corpus.securityModules) {
    const s = scoreText([sec.title, sec.track, sec.summary, sec.attackMechanism]);
    if (s > 0) {
      hits.push({
        id: `sec-${sec.id}`,
        title: sec.title,
        subtitle: `Security Lab · ${sec.track}`,
        section: 'security',
        targetId: sec.id,
        score: s + 8,
      });
    }
  }

  for (const mod of corpus.aiModules ?? []) {
    const s = scoreText([mod.title, mod.track, mod.summary, mod.mathCore]);
    if (s > 0) {
      hits.push({
        id: `ai-${mod.id}`,
        title: mod.title,
        subtitle: `Zero-Server AI Lab · ${mod.track}`,
        section: 'ai',
        targetId: mod.id,
        score: s + 14,
      });
    }
  }

  for (const prob of corpus.arenaProblems ?? []) {
    const s = scoreText([prob.title, prob.category, prob.difficulty, prob.prompt]);
    if (s > 0) {
      hits.push({
        id: `arena-${prob.id}`,
        title: prob.title,
        subtitle: `Algorithm Arena · ${prob.difficulty} · ${prob.category}`,
        section: 'arena',
        targetId: prob.id,
        score: s + 12,
      });
    }
  }

  for (const tool of corpus.tools) {
    const s = scoreText([tool.name, tool.categoryLabel, tool.description, tool.operation]);
    if (s > 0) {
      hits.push({
        id: `tool-${tool.id}`,
        title: tool.name,
        subtitle: `Utility · ${tool.categoryLabel}`,
        section: 'tools',
        targetId: tool.id,
        score: s,
      });
    }
  }

  for (const book of corpus.books ?? ENGINEERING_BOOKS_CATALOG) {
    const chapterText = book.chapters.map((c) => `${c.title} ${c.summary}`).join(' ');
    const s = scoreText([book.title, book.subtitle, book.category, book.description, chapterText]);
    if (s > 0) {
      hits.push({
        id: `book-${book.id}`,
        title: book.title,
        subtitle: `Engineering Book · ${book.category} · ${book.chapters.length} chapters`,
        section: 'books',
        targetId: book.id,
        score: s + 16,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
