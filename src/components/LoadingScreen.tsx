import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Backdrop, Mark, Neo } from './Neo';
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative w-full h-full overflow-hidden select-none text-white">
      <Backdrop />
      <div className="relative h-full flex flex-col items-center justify-center gap-4 safe-area-pad">
        <Mark className="h-24 drop-shadow-[0_0_18px_#bfe9ff]" />
        <Neo t="EVERREAL" h={34} className="drop-shadow-[0_0_12px_#8fd8ff]" />
        <div className="mt-6 w-3/5 h-2 bg-black/40 -skew-x-[30deg] overflow-hidden">
          <div className="h-full bg-gradient-to-r from-sky-300 to-white" style={{ width: `${percent}%` }} />
        </div>
        <div className="flex items-center gap-3"><Neo t="MEMUAT" h={11} /><span className="font-mono-num text-sm">{Math.round(percent)}%</span></div>
      </div>
    </motion.div>
  );
};
