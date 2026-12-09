import { ENGINEERING_BOOKS_CATALOG, type BookChapter, type EngineeringBook } from '../data/booksCatalog';

export interface BookProgressState {
  readChapters: Record<string, boolean>;
  bookmarks: Record<string, boolean>;
  notes: Record<string, string>;
}

export function searchEngineeringBooks(
  query: string,
  category: string = 'all'
): { book: EngineeringBook; matchedChapters: BookChapter[] }[] {
  const q = query.trim().toLowerCase();
  const pool =
    category === 'all'
      ? ENGINEERING_BOOKS_CATALOG
      : ENGINEERING_BOOKS_CATALOG.filter((b) => b.category === category);

  if (!q) {
    return pool.map((book) => ({ book, matchedChapters: book.chapters }));
  }

  const results: { book: EngineeringBook; matchedChapters: BookChapter[] }[] = [];
  for (const book of pool) {
    const bookHit =
      book.title.toLowerCase().includes(q) ||
      book.titleHy.toLowerCase().includes(q) ||
      book.subtitle.toLowerCase().includes(q) ||
      book.description.toLowerCase().includes(q) ||
      book.category.toLowerCase().includes(q);

    const matchedChapters = book.chapters.filter(
      (ch) =>
        ch.title.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q) ||
        (ch.formula?.toLowerCase().includes(q) ?? false) ||
        ch.sections.some(
          (s) =>
            s.heading.toLowerCase().includes(q) ||
            s.body.some((p) => p.toLowerCase().includes(q))
        )
    );

    if (bookHit || matchedChapters.length > 0) {
      results.push({
        book,
        matchedChapters: matchedChapters.length > 0 ? matchedChapters : book.chapters,
      });
    }
  }
  return results;
}

export function computeBookCompletionStats(
  book: EngineeringBook,
  readChapters: Record<string, boolean>
): { readCount: number; totalChapters: number; percent: number; remainingMinutes: number } {
  const totalChapters = book.chapters.length;
  let readCount = 0;
  let remainingMinutes = 0;
  for (const ch of book.chapters) {
    if (readChapters[ch.id]) {
      readCount += 1;
    } else {
      remainingMinutes += ch.readingMinutes;
    }
  }
  const percent = totalChapters > 0 ? Math.round((readCount / totalChapters) * 100) : 0;
  return { readCount, totalChapters, percent, remainingMinutes };
}

export function exportBookToMarkdown(book: EngineeringBook): string {
  const lines: string[] = [
    `# ${book.title}`,
    `> ${book.subtitle}`,
    `- **Edition**: ${book.edition}`,
    `- **Category**: ${book.category} · ${book.difficulty}`,
    `- **Reference**: ${book.isbnRef}`,
    '',
    book.description,
    '',
    '---',
    '',
  ];

  for (const ch of book.chapters) {
    lines.push(`## Chapter ${ch.chapterNumber}: ${ch.title} (${ch.readingMinutes} min)`);
    if (ch.formula) {
      lines.push('', `**Formal Invariant:** \`${ch.formula}\``);
    }
    lines.push('', ch.summary, '');
    for (const sec of ch.sections) {
      lines.push(`### ${sec.heading}`);
      for (const p of sec.body) lines.push(p, '');
      if (sec.callout) lines.push(`> **Note:** ${sec.callout}`, '');
    }
    lines.push('```' + ch.codeSample.languageId, ch.codeSample.code, '```', '');
  }
  return lines.join('\n');
}

export function getBookForMcp(bookIdOrQuery: string, chapterNum?: number): Record<string, unknown> {
  const q = bookIdOrQuery.trim().toLowerCase();
  const book =
    ENGINEERING_BOOKS_CATALOG.find((b) => b.id.toLowerCase() === q) ??
    ENGINEERING_BOOKS_CATALOG.find(
      (b) => b.title.toLowerCase().includes(q) || b.description.toLowerCase().includes(q)
    ) ??
    ENGINEERING_BOOKS_CATALOG[0];

  if (chapterNum && chapterNum >= 1 && chapterNum <= book.chapters.length) {
    const ch = book.chapters[chapterNum - 1];
    return {
      bookId: book.id,
      bookTitle: book.title,
      chapter: ch,
    };
  }

  return {
    totalCatalogBooks: ENGINEERING_BOOKS_CATALOG.length,
    selectedBook: {
      id: book.id,
      title: book.title,
      titleHy: book.titleHy,
      category: book.category,
      chapters: book.chapters.map((c) => ({
        chapterNumber: c.chapterNumber,
        id: c.id,
        title: c.title,
        formula: c.formula,
        summary: c.summary,
      })),
    },
    allBookIds: ENGINEERING_BOOKS_CATALOG.map((b) => ({ id: b.id, title: b.title })),
  };
}
