import React from 'react';

const GL: Record<string, string> = {
  A: 'M0 14V4L4 0H6L10 4V14M0 9H10', D: 'M0 0H6L10 4V10L6 14H0Z', E: 'M10 0H0V14H10M0 7H8',
  H: 'M0 0V14M10 0V14M0 7H10', I: 'M5 0V14', L: 'M0 0V14H10', M: 'M0 14V0L5 6L10 0V14',
  N: 'M0 14V0L10 14V0', O: 'M3 0H7L10 3V11L7 14H3L0 11V3Z', R: 'M0 14V0H7L10 3V5L7 7H0M6 7L10 14',
  T: 'M0 0H10M5 0V14', U: 'M0 0V11L3 14H7L10 11V0', V: 'M0 0L5 14L10 0', W: 'M0 0L2 14L5 6L8 14L10 0',
  Y: 'M0 0L5 7L10 0M5 7V14',
};

/** Huruf futuristik buatan sendiri (tanpa font). */
export const Neo: React.FC<{ t: string; h?: number; className?: string }> = ({ t, h = 14, className }) => (
  <svg viewBox={`-1 -1 ${t.length * 15 - 3} 16`} height={h} className={className} fill="none" stroke="currentColor" strokeWidth={1.8} role="img" aria-label={t}>
    {[...t].map((c, i) => <path key={i} transform={`translate(${i * 15} 0)`} d={GL[c] ?? ''} />)}
  </svg>
);

export const Mark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="205 35 235 295" className={className} fill="currentColor" aria-hidden="true">
    <path d="M318 91C258 91 211 135 211 191C211 247 258 291 318 291C266 279 225 240 225 193C225 141 266 101 318 91Z" />
    <path d="M322 40Q324 155 332 158Q345 162 432 163Q345 165 332 169Q324 175 322 328Q320 175 312 169Q304 165 268 163Q304 161 312 158Q320 155 322 40Z" />
  </svg>
);

/** Latar futuristik dari kode: horizon, grid, cincin cahaya, kristal. */
export const Backdrop: React.FC = () => (
  <svg viewBox="0 0 1600 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
    <defs>
      <linearGradient id="nb-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#14235c" /><stop offset=".55" stopColor="#4b6fd0" /><stop offset=".68" stopColor="#bfe9ff" /><stop offset=".7" stopColor="#25346f" /><stop offset="1" stopColor="#0b1030" />
      </linearGradient>
      <radialGradient id="nb-glow"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#8fd8ff" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width="1600" height="720" fill="url(#nb-sky)" />
    <circle cx="800" cy="450" r="330" fill="url(#nb-glow)" />
    <g fill="none" stroke="#dff4ff">
      {[190, 260, 340].map((r, i) => <circle key={r} cx="800" cy="360" r={r} opacity={0.4 - i * 0.1} strokeDasharray={`${r * 1.4} ${r * 0.5}`}>
        <animateTransform attributeName="transform" type="rotate" from="0 800 360" to={`${i % 2 ? -360 : 360} 800 360`} dur={`${30 + i * 12}s`} repeatCount="indefinite" />
      </circle>)}
      {[-1400, -900, -500, -200, 0, 200, 500, 900, 1400].map((x) => <path key={x} d={`M800 500L${800 + x} 720`} opacity=".25" />)}
      {[515, 540, 580, 640, 710].map((y) => <path key={y} d={`M0 ${y}H1600`} opacity=".2" />)}
    </g>
    <g fill="#16245a" opacity=".9">
      <path d="M0 500V260L70 330L120 180L190 380L260 330L330 500Z" /><path d="M1270 500L1340 300L1400 370L1480 150L1540 320L1600 250V500Z" />
    </g>
    <g fill="#a9e4ff"><path d="M120 180L135 300L120 380L105 300Z" /><path d="M1480 150L1498 280L1480 370L1462 280Z" /></g>
  </svg>
);
