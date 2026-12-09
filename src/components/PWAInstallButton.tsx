import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PlatformLocale } from '../types/proschool';

export function PWAInstallButton({ locale = 'en' }: { locale?: PlatformLocale }) {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      aria-label={locale === 'hy' ? 'Տեղադրել PWA հավելված' : 'Install PROSCHOOL App'}
      className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:bg-emerald-950/60 dark:text-emerald-300"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{locale === 'hy' ? 'Տեղադրել' : 'Install'}</span>
    </button>
  );
}
