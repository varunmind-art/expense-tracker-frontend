import { useEffect, useState } from 'react';

const OfflineBanner = () => {
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-100 dark:bg-amber-900/60 glass:bg-amber-500/20 glass:backdrop-blur-md border-b border-amber-300 dark:border-amber-700 glass:border-amber-300/30 px-4 py-2 text-center text-xs sm:text-sm text-amber-900 dark:text-amber-100 glass:text-amber-100"
    >
      You are offline — showing cached data where available. Saving changes requires an internet connection.
    </div>
  );
};

export default OfflineBanner;
