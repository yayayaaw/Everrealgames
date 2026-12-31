import React, { useEffect, useState } from 'react';
import { RotateCw, Maximize2 } from 'lucide-react';

export const LandscapeGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Show rotation prompt only when device is narrow/mobile AND taller than wide
      setIsPortraitMobile(w < 768 && h > w);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const requestLandscapeFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock requires fullscreen on some browsers; user can physically rotate
    }
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#07080A]">
      {children}
      {isPortraitMobile && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060709]/98 p-6 text-center">
          <div className="w-16 h-16 rounded-2xl border border-white/15 bg-[#101216] flex items-center justify-center mb-5 shadow-xl">
            <RotateCw className="w-8 h-8 text-slate-200 animate-spin" style={{ animationDuration: '4s' }} />
          </div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-white">
            Putar Perangkat ke Landscape
          </h2>
          <p className="mt-2 max-w-xs text-sm text-slate-400 leading-relaxed">
            Vanguard Arena dirancang khusus untuk orientasi horizontal agar joystick virtual dan tombol skill nyaman digunakan.
          </p>
          <button
            onClick={requestLandscapeFullscreen}
            className="mt-6 min-h-[46px] flex items-center gap-2 rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-[#07080A] hover:bg-white transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
            Aktifkan Layar Penuh Landscape
          </button>
        </div>
      )}
    </div>
  );
};
