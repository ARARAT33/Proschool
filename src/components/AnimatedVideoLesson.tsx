import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { VideoChapterFrame } from '../types/proschool';

interface AnimatedVideoLessonProps {
  lessonTitle: string;
  chapters: VideoChapterFrame[];
}

export function AnimatedVideoLesson({ lessonTitle, chapters }: AnimatedVideoLessonProps) {
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setActiveChapter(0);
    setProgress(0);
    setIsPlaying(false);
  }, [lessonTitle]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + 2 * speed;
        if (next >= 100) {
          if (activeChapter < chapters.length - 1) {
            setActiveChapter((c) => c + 1);
            return 0;
          }
          setIsPlaying(false);
          return 100;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isPlaying, speed, activeChapter, chapters.length]);

  // Animated Canvas Walkthrough Frame Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const frame = chapters[activeChapter] ?? chapters[0];

    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Header badge inside video frame
    ctx.fillStyle = '#10b981';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`VIDEO LESSON · ${frame.timeLabel} · ${frame.visualState}`, 24, 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(frame.title, 24, 58);

    // Animated pipeline nodes
    const nodes = frame.diagramNodes;
    const startX = 28;
    const nodeW = Math.min(150, (w - 80 - (nodes.length - 1) * 28) / Math.max(1, nodes.length));
    const nodeY = 92;

    nodes.forEach((nodeLabel, idx) => {
      const x = startX + idx * (nodeW + 28);
      const activeRatio = (progress / 100) * nodes.length;
      const isLit = activeRatio >= idx;

      ctx.fillStyle = isLit ? '#065f46' : '#1e293b';
      ctx.strokeStyle = isLit ? '#34d399' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, nodeY, nodeW, 44, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 12px "DM Sans", sans-serif';
      ctx.fillText(nodeLabel.slice(0, 16), x + 12, nodeY + 26);

      if (idx < nodes.length - 1) {
        const ax1 = x + nodeW + 4;
        const ax2 = x + nodeW + 24;
        ctx.strokeStyle = isLit ? '#34d399' : '#475569';
        ctx.beginPath();
        ctx.moveTo(ax1, nodeY + 22);
        ctx.lineTo(ax2, nodeY + 22);
        ctx.stroke();

        // Moving signal pulse dot when playing
        const pulseX = ax1 + ((progress % 35) / 35) * (ax2 - ax1);
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(pulseX, nodeY + 22, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Code block area inside video frame
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(24, 158, w - 48, 86, 8);
    ctx.fill();
    ctx.stroke();

    const codeLines = frame.codeHighlight.split('\n').slice(0, 3);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    codeLines.forEach((line, li) => {
      ctx.fillText(line.slice(0, 74), 38, 184 + li * 22);
    });
  }, [activeChapter, chapters, progress]);

  const currentFrame = chapters[activeChapter] ?? chapters[0];

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-white dark:border-slate-800">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={760}
          height={264}
          data-testid="animated-video-canvas"
          className="block h-auto w-full"
        />
      </div>

      {/* Synchronized Caption Bar */}
      <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-200">
        {currentFrame.caption}
      </div>

      {/* Video Transport & Chapter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Watch Lesson'}</span>
          </button>

          <button
            type="button"
            aria-label="Next chapter"
            onClick={() => {
              setActiveChapter((c) => (c + 1) % chapters.length);
              setProgress(0);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>Chapter</span>
          </button>

          <button
            type="button"
            aria-label="Restart lesson"
            onClick={() => {
              setIsPlaying(false);
              setActiveChapter(0);
              setProgress(0);
            }}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-1 items-center gap-2 px-2">
          <input
            type="range"
            aria-label="Video lesson timeline"
            min={0}
            max={100}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {currentFrame.timeLabel}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {([1, 1.5, 2] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setSpeed(spd)}
              className={`rounded px-2 py-1 font-mono text-[11px] ${
                speed === spd
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Chapter selector */}
      <div className="grid divide-y divide-slate-800 border-t border-slate-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {chapters.map((ch, idx) => (
          <button
            key={ch.timeLabel}
            type="button"
            onClick={() => {
              setActiveChapter(idx);
              setProgress(0);
            }}
            className={`px-3 py-2 text-left text-xs transition-colors ${
              activeChapter === idx
                ? 'bg-emerald-950/60 text-emerald-300'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
            }`}
          >
            <div className="font-mono text-[11px] opacity-80">{ch.timeLabel}</div>
            <div className="truncate font-medium">{ch.title}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
