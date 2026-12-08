import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import type { ProgrammingLanguage } from '../types/proschool';

interface RoadmapTrack {
  id: string;
  title: string;
  role: string;
  durationLabel: string;
  description: string;
  languageIds: string[];
}

const ROADMAP_TRACKS: RoadmapTrack[] = [
  {
    id: 'fullstack-web',
    title: '01. Full-Stack Web Engineer',
    role: 'Frontend + Backend + SQL',
    durationLabel: '6 Tracks · Zero-to-Production',
    description:
      'Master modern web architecture from semantic HTML5/CSS3 and Bootstrap/Tailwind to TypeScript, React, Node.js, and PostgreSQL databases.',
    languageIds: ['html', 'css', 'bootstrap', 'javascript', 'typescript', 'sql'],
  },
  {
    id: 'systems-rust',
    title: '02. Systems & High-Performance Engineer',
    role: 'Memory Safety & Concurrency',
    durationLabel: '5 Tracks · Low-Level',
    description:
      'Build memory-safe binaries, low-level pointers, lock-free concurrency, and OS primitives with C, C++, Rust, Go, and Bash.',
    languageIds: ['c', 'cpp', 'rust', 'go', 'bash'],
  },
  {
    id: 'data-ai',
    title: '03. Data Science & AI Systems',
    role: 'Analytics, ML & Pipelines',
    durationLabel: '5 Tracks · Scientific Computing',
    description:
      'Engineer numerical pipelines, statistical modeling, vectorized workloads, and SQL analytics using Python, R, Julia, and MATLAB.',
    languageIds: ['python', 'sql', 'r', 'julia', 'matlab'],
  },
  {
    id: 'mobile-architect',
    title: '04. Mobile Application Architect',
    role: 'iOS, Android & Cross-Platform',
    durationLabel: '4 Tracks · Mobile Native',
    description:
      'Ship native and cross-platform mobile apps with Swift, Kotlin, and Dart/Flutter backed by strictly typed TypeScript APIs.',
    languageIds: ['dart', 'kotlin', 'swift', 'typescript'],
  },
];

interface LearningRoadmapsProps {
  languages: ProgrammingLanguage[];
  completedLessons: Record<string, boolean>;
  onSelectLanguage: (id: string) => void;
}

export function LearningRoadmaps({
  languages,
  completedLessons,
  onSelectLanguage,
}: LearningRoadmapsProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Compass className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Engineering Career Roadmaps
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Structured step-by-step curricula from zero fundamentals to production engineering
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {ROADMAP_TRACKS.map((track) => {
          const trackLangs = track.languageIds
            .map((id) => languages.find((l) => l.id === id))
            .filter((l): l is ProgrammingLanguage => Boolean(l));

          const totalLessons = trackLangs.reduce((sum, l) => sum + l.lessons.length, 0);
          const doneLessons = trackLangs.reduce(
            (sum, l) => sum + l.lessons.filter((ls) => completedLessons[ls.id]).length,
            0
          );
          const pct = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

          return (
            <article
              key={track.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {track.role} · {track.durationLabel}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {pct}% ({doneLessons}/{totalLessons})
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {track.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {track.description}
                </p>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {trackLangs.map((lang, idx) => {
                  const langDone = lang.lessons.filter((ls) => completedLessons[ls.id]).length;
                  const finished = langDone === lang.lessons.length;
                  return (
                    <div key={lang.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectLanguage(lang.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          finished
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                        }`}
                      >
                        {finished && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        <span>{lang.name}</span>
                      </button>
                      {idx < trackLangs.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
