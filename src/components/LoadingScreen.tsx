import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { HEROES } from '../game/data/characters';

interface LoadingScreenProps {
  onComplete: () => void;
}

const MIN_DURATION_MS = 3000;
const ASSET_TIMEOUT_MS = 4500;

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const timer = window.setTimeout(finish, ASSET_TIMEOUT_MS);
    img.onload = () => {
      window.clearTimeout(timer);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finish);
      } else {
        finish();
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish();
    };
    img.src = src;
  });
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [percent, setPercent] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let completeTimer = 0;
    let finished = false;

    const imageUrls = [
      '/src/assets/images/hero_arena_keyart_1796999456173.jpg',
      ...HEROES.map((h) => h.portrait),
    ];

    const totalTasks = imageUrls.length + 4; // images + fonts + 3D character modules + GLB models + procedural textures
    let completedTasks = 0;
    let assetsReady = false;

    const markTaskDone = () => {
      completedTasks += 1;
      if (completedTasks >= totalTasks) {
        assetsReady = true;
      }
    };

    // Real preloading tasks: fonts, images, 3D modules, procedural textures, and rigged GLB assets
    Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise<void>((r) => window.setTimeout(r, 2500)),
    ])
      .catch(() => {})
      .finally(markTaskDone);

    import('../game/three/materials')
      .then((m) => m.prewarmProceduralTextures())
      .catch(() => {})
      .finally(markTaskDone);

    import('../game/three/characterModels')
      .catch(() => {})
      .finally(markTaskDone);

    import('../game/three/gltfCharacterLoader')
      .then((m) => m.preloadAllRegisteredHeroModels())
      .catch(() => {})
      .finally(markTaskDone);

    for (const url of imageUrls) {
      preloadImage(url).finally(markTaskDone);
    }

    const startTime = performance.now();
    let displayed = 0;

    const tick = (now: number) => {
      if (cancelled) return;

      const elapsed = now - startTime;
      const timeFraction = Math.min(1, elapsed / MIN_DURATION_MS);
      // Smooth ease-out curve for cinematic pacing
      const easedTime = 1 - Math.pow(1 - timeFraction, 2.2);
      const assetFraction = completedTasks / totalTasks;

      let target = 0;
      if (assetsReady && timeFraction >= 1) {
        target = 100;
      } else {
        const cap = assetsReady ? 99 : 92;
        const blended = easedTime * 0.68 + assetFraction * 0.32;
        target = Math.min(cap, blended * 100);
      }

      // Smooth monotonic interpolation without jitter
      displayed = Math.max(displayed, displayed + (target - displayed) * 0.18);
      if (assetsReady && timeFraction >= 1 && displayed > 99.4) {
        displayed = 100;
      }

      const rounded = Math.min(100, Math.floor(displayed));
      setPercent(rounded);

      if (rounded >= 100 && assetsReady && timeFraction >= 1) {
        if (!finished) {
          finished = true;
          completeTimer = window.setTimeout(() => {
            if (!cancelled) {
              onCompleteRef.current();
            }
          }, 260);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(completeTimer);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full h-full overflow-hidden bg-[#050608] select-none flex flex-col justify-between px-6 sm:px-12 py-8 sm:py-12"
    >
      {/* Subtle Monochrome Geometric Triangular Background Texture */}
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="va-load-vignette" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#161920" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#08090C" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#040507" stopOpacity="1" />
          </radialGradient>
          <linearGradient id="va-line-fade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#64748B" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#050608" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="1600" height="900" fill="#050608" />
        <rect width="1600" height="900" fill="url(#va-load-vignette)" />

        {/* Faint Angular Wireframe Shards */}
        <g fill="none" stroke="url(#va-line-fade)" strokeWidth="1.2">
          <polygon points="110,-20 355,-20 232,190" opacity="0.55" />
          <polygon points="-30,135 205,135 88,330" opacity="0.35" />
          <polygon points="1120,-20 1380,-20 1248,200" opacity="0.48" />
          <polygon points="1220,880 1550,880 1385,590" opacity="0.38" />
          <polygon points="220,920 510,920 365,670" opacity="0.24" />
          <line x1="0" y1="740" x2="640" y2="740" stroke="#94A3B8" opacity="0.09" />
          <line x1="1020" y1="220" x2="1600" y2="760" stroke="#94A3B8" opacity="0.06" />
        </g>
      </svg>

      {/* Top Spacer */}
      <div className="h-4 shrink-0" />

      {/* Center Emblem + LOADING... */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center justify-center my-auto"
      >
        {/* Crisp Metallic VA Monogram Emblem */}
        <svg
          viewBox="0 0 220 210"
          className="w-28 h-28 sm:w-36 sm:h-36 mb-6 sm:mb-8 drop-shadow-[0_0_24px_rgba(255,255,255,0.1)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="va-mono-light" x1="0.15" y1="0" x2="0.85" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="48%" stopColor="#D8DEE9" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id="va-mono-mid" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="55%" stopColor="#6B7280" />
              <stop offset="100%" stopColor="#272B33" />
            </linearGradient>
            <linearGradient id="va-mono-rim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>

          {/* Left V Arm */}
          <polygon points="34,72 52,72 86,126 86,152" fill="url(#va-mono-mid)" />
          <polygon points="44,64 62,64 88,108 82,124" fill="url(#va-mono-light)" />
          {/* Left V Rim Highlight */}
          <polyline
            points="34,72 52,72 86,126"
            fill="none"
            stroke="url(#va-mono-rim)"
            strokeWidth="1.5"
            opacity="0.85"
          />

          {/* Central Rising Diagonal Blade + A Structure */}
          <polygon points="122,16 126,38 92,166 84,186 78,158" fill="url(#va-mono-light)" />
          <polygon points="122,16 106,82 84,186 96,158 124,62" fill="url(#va-mono-mid)" />

          {/* Right A Wing & Crossbar */}
          <polygon points="132,54 144,54 184,132 162,132 138,82 118,128 106,128" fill="url(#va-mono-light)" />
          <polygon points="120,108 164,108 176,132 146,132 138,118 114,128" fill="url(#va-mono-mid)" />
          <polygon points="118,128 144,116 144,126 112,140" fill="#E2E8F0" opacity="0.85" />

          {/* Crisp Edge Rim Highlights */}
          <line x1="122" y1="16" x2="78" y2="158" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.9" />
          <line x1="144" y1="54" x2="184" y2="132" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.75" />
        </svg>

        <span className="font-display text-xs sm:text-sm font-semibold tracking-[0.32em] text-slate-400 uppercase pl-[0.32em]">
          LOADING...
        </span>
      </motion.div>

      {/* Bottom Single Horizontal Loading Bar + Right-Aligned Percentage */}
      <div className="relative z-10 w-full max-w-4xl mx-auto pb-2 sm:pb-4 shrink-0">
        {/* Track */}
        <div className="relative w-full h-[3px] rounded-full bg-white/12 overflow-visible">
          {/* Active Luminous White-Silver Progress Bar */}
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-slate-300 via-slate-100 to-white transition-[width] duration-75 ease-linear"
            style={{
              width: `${percent}%`,
              boxShadow:
                percent > 0
                  ? '0 0 12px rgba(255, 255, 255, 0.7), 0 0 28px rgba(226, 232, 240, 0.35)'
                  : 'none',
            }}
          >
            {/* Leading tip highlight */}
            {percent > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-[5px] rounded-full bg-white blur-[2px] opacity-90"
              />
            )}
          </div>
        </div>

        {/* Percentage Readout Below Right Edge */}
        <div className="mt-2.5 flex justify-end">
          <span className="font-mono-num text-xs sm:text-sm font-medium tracking-wider text-slate-300">
            {percent}%
          </span>
        </div>
      </div>
    </motion.div>
  );
};
