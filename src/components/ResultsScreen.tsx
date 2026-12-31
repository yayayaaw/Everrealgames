import React from 'react';
import { Award, Home, RotateCcw, Trophy } from 'lucide-react';
import { getArenaById } from '../game/data/arenas';
import { getHeroById } from '../game/data/characters';
import { MatchResult } from '../game/types';

interface ResultsScreenProps {
  result: MatchResult;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  onPlayAgain,
  onMainMenu,
}) => {
  const isWin = result.winnerTeam === result.playerTeam;
  const isDraw = result.winnerTeam === 'DRAW';
  const arena = getArenaById(result.arenaId);
  const maxDamage = Math.max(1, ...result.fighters.map((f) => f.damageDealt));
  const mvpId = [...result.fighters].sort((a, b) => b.kills * 500 + b.damageDealt - (a.kills * 500 + a.damageDealt))[0]?.id;

  return (
    <div className="w-full h-full flex flex-col justify-between bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
      {/* Header Banner */}
      <header className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
              isWin
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-400'
                : isDraw
                ? 'border-slate-400/40 bg-slate-500/15 text-slate-300'
                : 'border-red-400/40 bg-red-500/15 text-red-400'
            }`}
          >
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1
              className={`font-display text-3xl font-extrabold leading-none tracking-wide ${
                isWin ? 'text-white' : isDraw ? 'text-slate-200' : 'text-red-400'
              }`}
            >
              {isWin ? 'KEMENANGAN' : isDraw ? 'PERTANDINGAN SERI' : 'KEKALAHAN'}
            </h1>
            <div className="text-xs text-slate-400 mt-1">
              {arena.name} · Durasi {result.durationPlayed} detik ·{' '}
              <span className="font-mono-num text-amber-300 font-semibold">
                +{result.creditsEarned} Kredit Arena
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl va-panel px-4 py-2">
          <div className="text-center">
            <div className="text-[10px] text-slate-300 font-semibold">TIM A</div>
            <div className="font-mono-num text-2xl font-bold text-white leading-none">
              {result.teamAKills}
            </div>
          </div>
          <span className="text-slate-500 font-bold">:</span>
          <div className="text-center">
            <div className="text-[10px] text-red-400 font-semibold">TIM B</div>
            <div className="font-mono-num text-2xl font-bold text-white leading-none">
              {result.teamBKills}
            </div>
          </div>
        </div>
      </header>

      {/* Scoreboard Table with Damage Share Calibration Bars & MVP Marker */}
      <div className="flex-1 py-3 min-h-0 overflow-y-auto">
        <div className="rounded-2xl va-panel overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-2.5 border-b border-white/10 text-[11px] font-semibold text-slate-400">
            <div className="col-span-5">Petarung</div>
            <div className="col-span-2 text-center">Tim</div>
            <div className="col-span-2 text-center">Kill / Mati</div>
            <div className="col-span-3 text-right">Kontribusi Damage</div>
          </div>
          <div className="divide-y divide-white/6">
            {result.fighters.map((f) => {
              const hero = getHeroById(f.heroId);
              const dmgPct = Math.max(4, Math.round((f.damageDealt / maxDamage) * 100));
              const isMvp = f.id === mvpId;
              return (
                <div
                  key={f.id}
                  className={`grid grid-cols-12 items-center px-4 py-2.5 text-sm ${
                    f.isPlayer ? 'bg-white/[0.045]' : ''
                  }`}
                >
                  <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                    <img
                      src={hero.portrait}
                      alt={hero.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg object-cover border border-white/12 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-white truncate">
                        <span className="truncate">{f.name} {f.isPlayer ? '(Anda)' : ''}</span>
                        {isMvp && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300 shrink-0">
                            <Award className="w-3 h-3" /> MVP
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate">{hero.name} · {hero.role}</div>
                    </div>
                  </div>
                  <div className="col-span-2 text-center">
                    <span className={`text-xs font-semibold ${f.team === 'A' ? 'text-slate-200' : 'text-red-400'}`}>
                      Tim {f.team}
                    </span>
                  </div>
                  <div className="col-span-2 text-center font-mono-num font-bold text-white">
                    {f.kills} / {f.deaths}
                  </div>
                  <div className="col-span-3 flex flex-col items-end gap-1">
                    <span className="font-mono-num text-xs font-bold text-slate-100">
                      {f.damageDealt.toLocaleString('id-ID')}
                    </span>
                    <div className="w-full max-w-[140px] h-1.5 rounded-sm bg-black/60 overflow-hidden">
                      <div
                        className={`h-full ${f.team === 'A' ? 'bg-slate-200' : 'bg-red-400/90'}`}
                        style={{ width: `${dmgPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom CTAs */}
      <footer className="flex items-center justify-end gap-3 border-t border-white/10 pt-2.5 shrink-0">
        <button
          onClick={onMainMenu}
          className="min-h-[44px] flex items-center gap-2 rounded-xl va-btn-ghost px-5 text-sm font-semibold text-slate-200 whitespace-nowrap"
        >
          <Home className="w-4 h-4" />
          Menu Utama
        </button>
        {result.mode !== 'pvp_p2p' && (
          <button
            onClick={onPlayAgain}
            className="min-h-[44px] flex items-center gap-2 rounded-xl va-btn-primary px-6 text-sm font-bold whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Main Lagi
          </button>
        )}
      </footer>
    </div>
  );
};
