import type {
  EmbedPackage,
  ProgrammingLanguage,
  SearchHit,
  SecurityModule,
  ToolItem,
} from '../types/proschool';

export interface SearchCorpus {
  languages: ProgrammingLanguage[];
  tools: ToolItem[];
  embeds: EmbedPackage[];
  securityModules: SecurityModule[];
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

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
