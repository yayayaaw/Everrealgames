import React, { useEffect } from 'react';

/** Tanpa halaman "putar HP": ketukan pertama meminta layar penuh + kunci landscape. */
export const LandscapeGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const lock = async () => {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
        await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
      } catch {
        /* browser tidak mengizinkan: abaikan */
      }
    };
    window.addEventListener('pointerup', lock, { once: true });
    return () => window.removeEventListener('pointerup', lock);
  }, []);
  return <>{children}</>;
};
