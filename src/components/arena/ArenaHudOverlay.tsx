import React from 'react';
import { Camera, Compass, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ArenaWorldState } from '../../game/engine';
import { ArenaMap, CameraMode, GameSettings, HeroDefinition, MatchConfig } from '../../game/types';

export interface HudSnapshot {
  teamAKills: number;
  teamBKills: number;
  timeRemaining: number;
  elapsed: number;
  p1Hp: number;
  p1MaxHp: number;
  p1Shield: number;
  p1Skill1Cd: number;
  p1UltCd: number;
  p1DashCd: number;
  p1DashCharges: number;
  p1Dead: boolean;
  p1Respawn: number;
  p1WorldX: number;
  p1WorldZ: number;
  p1GroundY: number;
  discoveredMeters: number;
  p2Skill1Cd: number;
  p2UltCd: number;
  p2DashCd: number;
  p2DashCharges: number;
  p2Dead: boolean;
  killFeed: ArenaWorldState['killFeed'];
  fps: number;
  minimapFighters: { id: string; x: number; y: number; team: 'A' | 'B'; dead: boolean; isPlayer: boolean }[];
}

interface ArenaHudOverlayProps {
  arena: ArenaMap;
  config: MatchConfig;
  localHero: HeroDefinition;
  settings: GameSettings;
  hud: HudSnapshot;
  isSurvival: boolean;
  paused: boolean;
  finished: boolean;
  activeCameraMode: CameraMode;
  onToggleCameraMode: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const ArenaHudOverlay: React.FC<ArenaHudOverlayProps> = ({
  arena,
  config,
  localHero,
  settings,
  hud,
  isSurvival,
  paused,
  finished,
  activeCameraMode,
  onToggleCameraMode,
  onToggleMute,
  onPause,
}) => {
  const hpRatio = Math.max(0, Math.min(1, hud.p1Hp / Math.max(1, hud.p1MaxHp)));

  return (
    <>
      {/* Top HUD Bar (Machined obsidian panel, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between px-3 pt-2 safe-area-pad">
        {/* Left: Minimap & Player HP */}
        <div className="flex items-start gap-2.5 pointer-events-auto">
          <div className="hidden sm:block w-28 h-16 rounded-xl va-panel overflow-hidden">
            <svg viewBox={`0 0 ${arena.width} ${arena.height}`} className="w-full h-full">
              {arena.obstacles.map((o, idx) => (
                <rect key={idx} x={o.x} y={o.y} width={o.w} height={o.h} fill="#334155" />
              ))}
              {isSurvival && (
                <>
                  <line
                    x1={arena.width / 2}
                    y1={0}
                    x2={arena.width / 2}
                    y2={arena.height}
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth="28"
                  />
                  <line
                    x1={0}
                    y1={arena.height / 2}
                    x2={arena.width}
                    y2={arena.height / 2}
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth="28"
                  />
                </>
              )}
              {hud.minimapFighters.map((mf) =>
                mf.dead ? null : (
                  <circle
                    key={mf.id}
                    cx={mf.x}
                    cy={mf.y}
                    r={mf.isPlayer ? (isSurvival ? 180 : 48) : 36}
                    fill={mf.team === 'A' ? '#E2E8F0' : '#EF4444'}
                    stroke={mf.isPlayer ? '#FFFFFF' : 'none'}
                    strokeWidth={isSurvival ? '48' : '16'}
                  />
                )
              )}
            </svg>
          </div>

          <div className="rounded-xl va-panel px-3 py-2 min-w-[178px]">
            <div className="flex items-center justify-between text-[11px] gap-2">
              <span className="font-semibold text-white truncate">{localHero.name}</span>
              <span className="font-mono-num text-slate-300 shrink-0">
                {Math.round(hud.p1Hp)}/{hud.p1MaxHp}
              </span>
            </div>
            <div className="relative mt-1.5 h-2 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full origin-left rounded-full transition-transform duration-100"
                style={{
                  transform: `scaleX(${hpRatio})`,
                  backgroundColor: hpRatio > 0.35 ? '#e2e8f0' : '#f87171',
                }}
              />
              <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-black/45" />
              <span className="pointer-events-none absolute inset-y-0 left-2/4 w-px bg-black/45" />
              <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-black/45" />
            </div>
            {hud.p1Shield > 0 && (
              <div className="text-[10px] font-mono-num text-amber-300 mt-1">
                Shield +{Math.round(hud.p1Shield)}
              </div>
            )}
          </div>
        </div>

        {/* Center Scoreboard (Combat) OR Frontier Coordinates (Survival) */}
        {isSurvival ? (
          <div className="flex items-center gap-3 rounded-xl va-panel px-4 py-1.5">
            <Compass className="w-4 h-4 text-slate-300 shrink-0" />
            <div className="text-left">
              <div className="text-[10px] text-slate-400 font-semibold tracking-wider">
                SURVIVAL · FRONTIER KOSONG
              </div>
              <div className="font-mono-num text-xs font-semibold text-white flex items-center gap-3">
                <span>
                  X {hud.p1WorldX.toFixed(0)}m · Z {hud.p1WorldZ.toFixed(0)}m
                </span>
                <span className="text-slate-400">Elev {hud.p1GroundY.toFixed(1)}m</span>
                <span className="text-slate-300">Jarak {Math.round(hud.discoveredMeters)}m</span>
              </div>
            </div>
            <div className="pl-2 border-l border-white/10 font-mono-num text-sm font-bold text-slate-100">
              {formatTime(hud.elapsed)}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3.5 rounded-xl va-panel px-4 py-1.5">
            <div className="text-center min-w-[36px]">
              <div className="text-[10px] text-slate-300 font-semibold">TIM A</div>
              <div className="font-mono-num text-lg font-bold text-white leading-none mt-0.5">
                {hud.teamAKills}
              </div>
            </div>
            <div className="px-3 border-x border-white/10 text-center">
              <div className="font-mono-num text-base font-bold text-slate-100 leading-none">
                {formatTime(hud.timeRemaining)}
              </div>
              <div className="text-[9px] text-slate-400 mt-0.5">Target {config.targetKills}</div>
            </div>
            <div className="text-center min-w-[36px]">
              <div className="text-[10px] text-red-400 font-semibold">TIM B</div>
              <div className="font-mono-num text-lg font-bold text-white leading-none mt-0.5">
                {hud.teamBKills}
              </div>
            </div>
          </div>
        )}

        {/* Right Utility Buttons & Kill Feed */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            {settings.showFps && (
              <span className="font-mono-num text-[11px] font-semibold text-slate-300 va-panel px-2.5 py-1.5 rounded-xl">
                {hud.fps} FPS
              </span>
            )}
            {config.mode !== 'local_2p' && (
              <button
                onClick={onToggleCameraMode}
                title="Ganti Mode Kamera (V)"
                className="min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl va-panel text-xs font-semibold text-slate-200 hover:border-white/25 active:scale-95 transition-transform"
              >
                <Camera className="w-3.5 h-3.5" />
                <span className="font-mono-num text-[11px]">
                  {activeCameraMode === 'third_person' ? '3P' : 'TAC'}
                </span>
              </button>
            )}
            <button
              onClick={onToggleMute}
              aria-label="Toggle Audio"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-panel text-slate-200 hover:border-white/25 active:scale-95 transition-transform"
            >
              {settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onPause}
              aria-label="Pause"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-panel text-white hover:border-white/25 active:scale-95 transition-transform"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <AnimatePresence>
            {!isSurvival &&
              hud.killFeed.slice(0, 2).map((kf) => (
                <motion.div
                  key={kf.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.14 }}
                  className="text-[11px] va-panel rounded-lg px-2.5 py-1 text-slate-200 whitespace-nowrap"
                >
                  <span className={kf.killerTeam === 'A' ? 'text-slate-100 font-semibold' : 'text-red-400 font-semibold'}>
                    {kf.killerName}
                  </span>{' '}
                  <span className="text-slate-400">eliminasi</span>{' '}
                  <span className={kf.victimTeam === 'A' ? 'text-slate-100 font-semibold' : 'text-red-400 font-semibold'}>
                    {kf.victimName}
                  </span>
                </motion.div>
              ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Subtle Bottom Control Hint for Third-Person / Survival */}
      {!paused && activeCameraMode === 'third_person' && config.mode !== 'local_2p' && (
        <div className="pointer-events-none fixed bottom-2.5 left-1/2 -translate-x-1/2 z-15 hidden md:flex items-center gap-2 rounded-lg va-panel px-3 py-1 text-[11px] text-slate-300">
          <Eye className="w-3.5 h-3.5 text-slate-400" />
          {isSurvival
            ? 'Seret layar putar kamera · Scroll zoom · Spasi lompat · C jalan · V ganti kamera'
            : 'Seret layar putar kamera · Scroll zoom · V kembali ke Tactical'}
        </div>
      )}

      {/* Respawn Notification */}
      <AnimatePresence>
        {!isSurvival && hud.p1Dead && !finished && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 rounded-xl border border-red-400/40 bg-[#140D10]/95 px-4 py-1.5 text-xs font-semibold text-red-300 shadow-xl"
          >
            Gugur — Respawn dalam <span className="font-mono-num text-white">{hud.p1Respawn.toFixed(1)}d</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

