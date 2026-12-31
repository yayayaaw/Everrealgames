import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { soundEngine } from '../game/audio';

interface OpeningScreenProps {
  onProceed: () => void;
}

export const OpeningScreen: React.FC<OpeningScreenProps> = ({ onProceed }) => {
  const triggeredRef = useRef(false);
  const onProceedRef = useRef(onProceed);
  onProceedRef.current = onProceed;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleTrigger = () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    soundEngine.playClick();
    onProceedRef.current();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(e.key)) {
        return;
      }
      e.preventDefault();
      handleTrigger();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Lightweight monochrome drifting dust & subtle mist particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    interface DustMote {
      x: number;
      y: number;
      r: number;
      vx: number;
      vy: number;
      alpha: number;
      phase: number;
    }

    const motes: DustMote[] = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.35) * 0.012,
      vy: -0.006 - Math.random() * 0.014,
      alpha: 0.14 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, width, height);

      // Subtle low horizon mist band
      const mistGrad = ctx.createLinearGradient(0, height * 0.56, 0, height);
      mistGrad.addColorStop(0, 'rgba(203, 213, 225, 0)');
      mistGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.05)');
      mistGrad.addColorStop(1, 'rgba(5, 6, 8, 0.42)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, height * 0.56, width, height * 0.44);

      for (const mote of motes) {
        if (!prefersReducedMotion) {
          mote.x += mote.vx * dt;
          mote.y += mote.vy * dt;
          mote.phase += dt * 1.4;
          if (mote.y < -0.03) mote.y = 1.03;
          if (mote.x < -0.03) mote.x = 1.03;
          if (mote.x > 1.03) mote.x = -0.03;
        }
        const px = mote.x * width;
        const py = mote.y * height;
        const pulse = 0.65 + 0.35 * Math.sin(mote.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${(mote.alpha * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, mote.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label="Vanguard Arena — Tekan tombol atau klik di mana saja untuk melanjutkan"
      onClick={handleTrigger}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full h-full overflow-hidden bg-[#050608] cursor-pointer select-none focus:outline-none"
    >
      {/* Monochrome Ruined Futuristic Cityscape Backdrop */}
      <motion.div
        initial={{ opacity: 0, scale: 1.02 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 pointer-events-none"
      >
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            {/* Dark monochrome sky gradient */}
            <linearGradient id="va-sky-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#050608" />
              <stop offset="48%" stopColor="#121419" />
              <stop offset="76%" stopColor="#2A2E35" />
              <stop offset="100%" stopColor="#090A0D" />
            </linearGradient>

            {/* Horizon light bloom */}
            <radialGradient id="va-horizon-glow" cx="68%" cy="68%" r="44%">
              <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.62" />
              <stop offset="28%" stopColor="#CBD5E1" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#64748B" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
            </radialGradient>

            {/* Secondary subtle left atmospheric shaft */}
            <radialGradient id="va-center-halo" cx="50%" cy="44%" r="42%">
              <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.16" />
              <stop offset="65%" stopColor="#1E222A" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#050608" stopOpacity="0" />
            </radialGradient>

            {/* Tower architectural shading */}
            <linearGradient id="va-tower-left" x1="0" y1="0" x2="1" y2="0.2">
              <stop offset="0%" stopColor="#090A0D" />
              <stop offset="62%" stopColor="#171A20" />
              <stop offset="100%" stopColor="#2D323B" />
            </linearGradient>
            <linearGradient id="va-tower-right" x1="1" y1="0" x2="0" y2="0.2">
              <stop offset="0%" stopColor="#08090C" />
              <stop offset="60%" stopColor="#15181E" />
              <stop offset="100%" stopColor="#2B3038" />
            </linearGradient>
            <linearGradient id="va-horizon-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#07080A" stopOpacity="0" />
              <stop offset="72%" stopColor="#07080A" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#050608" stopOpacity="1" />
            </linearGradient>

            <radialGradient id="va-cloud-dark-1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#08090C" stopOpacity="0.68" />
              <stop offset="65%" stopColor="#0B0C10" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#08090C" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="va-cloud-light-1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#646C78" stopOpacity="0.24" />
              <stop offset="65%" stopColor="#3F4550" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="va-slit-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#E2E8F0" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Sky Base */}
          <rect width="1600" height="900" fill="url(#va-sky-grad)" />
          <rect width="1600" height="900" fill="url(#va-horizon-glow)" />
          <rect width="1600" height="900" fill="url(#va-center-halo)" />

          {/* Heavy Storm Clouds (Gradient-based, zero blur pass overhead) */}
          <g opacity="0.85">
            <ellipse cx="260" cy="180" rx="360" ry="125" fill="url(#va-cloud-dark-1)" />
            <ellipse cx="780" cy="130" rx="450" ry="145" fill="url(#va-cloud-dark-1)" />
            <ellipse cx="1320" cy="210" rx="390" ry="145" fill="url(#va-cloud-dark-1)" />
            <ellipse cx="1180" cy="430" rx="310" ry="95" fill="url(#va-cloud-light-1)" />
            <ellipse cx="460" cy="480" rx="340" ry="85" fill="url(#va-cloud-light-1)" />
            <ellipse cx="950" cy="590" rx="440" ry="95" fill="url(#va-cloud-light-1)" />
          </g>

          {/* Distant Ruined Megastructures & Spires */}
          <g fill="#1D2027" opacity="0.82">
            {/* Far left ruined citadel silhouette */}
            <path d="M290 780 L315 360 L348 335 L355 290 L372 320 L405 345 L430 780 Z" />
            {/* Far mid-left broken tower */}
            <path d="M510 780 L526 530 L565 505 L580 540 L602 528 L615 780 Z" />
            {/* Center distant spire */}
            <path d="M930 780 L942 618 L958 588 L975 588 L992 618 L1006 780 Z" fill="#171A20" />
            {/* Far mid-right spire */}
            <path d="M1135 780 L1146 508 L1178 482 L1205 512 L1218 780 Z" fill="#181B21" />
            {/* Broken viaduct / skybridge spanning background */}
            <path d="M405 630 Q620 675 740 725 L740 752 Q600 705 405 660 Z" fill="#15181E" />
            <path d="M845 718 Q960 660 1140 676 L1140 704 Q975 688 845 740 Z" fill="#161920" />
          </g>

          {/* Horizon light haze over distant city */}
          <ellipse cx="1070" cy="672" rx="280" ry="64" fill="url(#va-slit-glow)" opacity="0.32" />

          {/* Left Monolithic Sci-Fi Tower & Circular Gantry */}
          <g>
            {/* Main vertical slab tower */}
            <path
              d="M35 900 L95 140 L175 72 L245 45 L288 155 L268 900 Z"
              fill="url(#va-tower-left)"
            />
            {/* Tower bevel ridge & highlights */}
            <path d="M180 72 L245 45 L242 640 L172 640 Z" fill="#232831" opacity="0.72" />
            <line x1="245" y1="45" x2="262" y2="620" stroke="#64748B" strokeWidth="2" opacity="0.35" />

            {/* Crisp pale vertical slit window on left tower (faithful to reference) */}
            <ellipse cx="245" cy="371" rx="34" ry="48" fill="url(#va-slit-glow)" />
            <polygon points="236,338 258,342 254,405 232,400" fill="#E2E8F0" opacity="0.9" />

            {/* Diagonal ruined structural pipe behind tower */}
            <path d="M265 440 L485 595 L485 628 L265 480 Z" fill="#111419" />
            <path d="M265 440 L485 595" stroke="#475569" strokeWidth="1.5" opacity="0.35" />

            {/* Sweeping circular platform rings wrapping left tower */}
            <ellipse
              cx="145"
              cy="620"
              rx="235"
              ry="72"
              fill="none"
              stroke="#1E232B"
              strokeWidth="44"
            />
            <ellipse
              cx="145"
              cy="610"
              rx="236"
              ry="70"
              fill="none"
              stroke="#475569"
              strokeWidth="2.5"
              opacity="0.45"
            />
            <ellipse
              cx="140"
              cy="475"
              rx="192"
              ry="48"
              fill="none"
              stroke="#14171D"
              strokeWidth="26"
            />
            <ellipse
              cx="140"
              cy="468"
              rx="192"
              ry="46"
              fill="none"
              stroke="#64748B"
              strokeWidth="1.6"
              opacity="0.4"
            />
            {/* Cylindrical tower base */}
            <rect x="65" y="625" width="235" height="275" fill="#0B0D11" />
          </g>

          {/* Right Circular Orbital Ring Tower */}
          <g>
            {/* Main right pylon */}
            <path
              d="M1415 900 L1438 355 L1472 308 L1485 268 L1495 308 L1532 360 L1565 900 Z"
              fill="url(#va-tower-right)"
            />
            <line x1="1438" y1="355" x2="1418" y2="880" stroke="#64748B" strokeWidth="1.6" opacity="0.35" />

            {/* Lower-right support monolith */}
            <path d="M1140 900 L1162 560 L1212 525 L1255 565 L1272 900 Z" fill="#14171D" />
            <path d="M1162 560 L1212 525 L1212 880 L1145 880 Z" fill="#1F242D" opacity="0.55" />

            {/* Canted colossal orbital ring on right */}
            <g transform="rotate(-11 1475 565)">
              <ellipse
                cx="1475"
                cy="565"
                rx="225"
                ry="88"
                fill="none"
                stroke="#0E1014"
                strokeWidth="36"
              />
              <ellipse
                cx="1475"
                cy="558"
                rx="226"
                ry="86"
                fill="none"
                stroke="#64748B"
                strokeWidth="2"
                opacity="0.48"
              />
            </g>
            {/* Support struts to right ring */}
            <path d="M1265 655 L1430 618 L1434 636 L1268 675 Z" fill="#0E1014" />
            <path d="M1355 710 L1462 675 L1468 692 L1358 728 Z" fill="#0A0C0F" />
          </g>

          {/* Foreground Ruined Terrain & Vignette Fade */}
          <path
            d="M0 900 L0 770 L185 788 L370 815 L580 832 L810 825 L1080 806 L1320 792 L1600 760 L1600 900 Z"
            fill="#07080A"
          />
          <rect width="1600" height="900" fill="url(#va-horizon-fade)" />
        </svg>

        {/* Cinematic edge vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 38%, rgba(3,4,6,0.72) 100%)',
          }}
        />
      </motion.div>

      {/* Subtle Mist & Drifting Dust Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Centered Crest, Futuristic Wordmark & Press Any Key */}
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-between py-8 sm:py-12 px-6">
        <div className="h-4" />

        {/* Central Emblem + VANGUARD ARENA Title */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.95, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center text-center"
        >
          {/* Symmetric Triple-Blade Silver Crest */}
          <svg
            viewBox="0 0 180 150"
            className="w-24 h-20 sm:w-32 sm:h-28 mb-2 sm:mb-3 drop-shadow-[0_6px_24px_rgba(255,255,255,0.14)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="va-crest-bright" x1="0" y1="0" x2="0.6" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="50%" stopColor="#CBD5E1" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
              <linearGradient id="va-crest-shade" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>

            {/* Center Blade */}
            <polygon points="90,8 101,88 90,126" fill="url(#va-crest-bright)" />
            <polygon points="90,8 79,88 90,126" fill="url(#va-crest-shade)" />

            {/* Left Wing Blade */}
            <polygon
              points="76,136 52,114 40,80 26,64 46,66 56,50 67,84 82,118"
              fill="url(#va-crest-bright)"
            />
            <polygon
              points="76,136 62,102 67,84 82,118"
              fill="#475569"
              opacity="0.7"
            />

            {/* Right Wing Blade */}
            <polygon
              points="104,136 128,114 140,80 154,64 134,66 124,50 113,84 98,118"
              fill="url(#va-crest-bright)"
            />
            <polygon
              points="104,136 118,102 113,84 98,118"
              fill="#475569"
              opacity="0.7"
            />
          </svg>

          {/* Futuristic Geometric Silver Wordmark */}
          <h1 className="sr-only">Vanguard Arena</h1>
          <div className="flex flex-col items-center gap-1 sm:gap-1.5 drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
            <svg
              viewBox="0 0 820 96"
              className="w-[min(78vw,560px)] h-auto"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="va-title-metal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="46%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#8A93A2" />
                </linearGradient>
              </defs>
              <text
                x="410"
                y="74"
                textAnchor="middle"
                fill="url(#va-title-metal)"
                transform="translate(410, 0) scale(1.1, 0.96) translate(-410, 0)"
                style={{
                  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                  fontWeight: 700,
                  fontSize: '74px',
                  letterSpacing: '0.14em',
                }}
              >
                VANGUARD
              </text>
            </svg>

            <svg
              viewBox="0 0 560 76"
              className="w-[min(52vw,360px)] h-auto -mt-2 sm:-mt-3"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="va-subtitle-metal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="52%" stopColor="#CBD5E1" />
                  <stop offset="100%" stopColor="#7C8594" />
                </linearGradient>
              </defs>
              <text
                x="280"
                y="56"
                textAnchor="middle"
                fill="url(#va-subtitle-metal)"
                transform="translate(280, 0) scale(1.1, 0.96) translate(-280, 0)"
                style={{
                  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                  fontWeight: 700,
                  fontSize: '58px',
                  letterSpacing: '0.18em',
                }}
              >
                ARENA
              </text>
            </svg>
          </div>
        </motion.div>

        {/* Bottom Prompt: Thin flanking lines + Pulsing PRESS ANY KEY */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.55 }}
          className="flex items-center justify-center gap-4 sm:gap-6 w-full max-w-md pb-2 sm:pb-4"
        >
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-400/50 to-slate-200/75"
          />
          <motion.span
            animate={{ opacity: [0.38, 1, 0.38] }}
            transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut' }}
            className="font-display text-xs sm:text-sm font-semibold tracking-[0.28em] text-slate-200 uppercase whitespace-nowrap"
          >
            PRESS ANY KEY
          </motion.span>
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-gradient-to-l from-transparent via-slate-400/50 to-slate-200/75"
          />
        </motion.div>
      </div>
    </motion.div>
  );
};
