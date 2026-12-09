import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PlatformLocale } from '../types/proschool';

export function OfflineIndicator({ locale = 'en' }: { locale?: PlatformLocale }) {
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {locale === 'hy'
          ? 'Օֆլայն ռեժիմ — Աշխատում են բրաուզերային գործիքները, գրքերը, կոդի ստուդիան և պահպանված նախագծերը։'
          : 'Offline mode active — Local Workspace, Books, IDE Studio, and deterministic tools continue working from browser storage.'}
      </span>
    </div>
  );
}
