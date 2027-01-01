import React, { useState } from 'react';
import { Pencil, Settings, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundEngine } from '../game/audio';
import { getArenaById } from '../game/data/arenas';
import { getHeroById } from '../game/data/characters';
import { PlayerProgress, ScreenId } from '../game/types';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { Backdrop, Neo } from './Neo';
import { HeroShowcase3D } from './HeroShowcase3D';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  progress: PlayerProgress;
  onNavigate: (screen: ScreenId) => void;
  onQuickPlay: () => void;
  onUpdateName: (name: string) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  onNavigate,
  onQuickPlay,
  onUpdateName,
}) => {
  const isOnline = useOnlineStatus();
  const [showHistory, setShowHistory] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(progress.playerName);

  const selectedHero = getHeroById(progress.selectedHeroId);
  const selectedArena = getArenaById(progress.selectedArenaId);
  const winRate =
    progress.stats.matchesPlayed > 0
      ? Math.round((progress.stats.wins / progress.stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="relative w-full h-full overflow-hidden select-none text-white">
      <Backdrop />
      <div className="absolute inset-x-[25%] top-6 bottom-12">
        <HeroShowcase3D heroId={selectedHero.id} zoomMode="full" variant="home" interactive={false} className="w-full h-full" />
      </div>

      {/* Profil: pojok kiri atas */}
      <div className="absolute top-0 left-0 z-20 flex items-center gap-2 bg-[#081033]/85 pl-3 pr-8 py-2 [clip-path:polygon(0_0,100%_0,calc(100%-20px)_100%,0_100%)]">
        <img src={selectedHero.portrait} alt="" className="w-10 h-10 object-cover border border-sky-200/60" />
        {editingName ? (
          <form onSubmit={(e) => { e.preventDefault(); onUpdateName(nameDraft.trim() || 'Commander'); setEditingName(false); }}>
            <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} maxLength={16} autoFocus className="w-28 bg-black/60 border border-sky-200/60 px-2 text-sm" />
          </form>
        ) : (
          <button onClick={() => { setNameDraft(progress.playerName); setEditingName(true); }} className="min-h-[40px] flex items-center gap-1.5 text-sm font-semibold">
            {progress.playerName}<Pencil className="w-3 h-3 text-sky-200" />
          </button>
        )}
      </div>

      {/* Koin + pengaturan: pojok kanan atas */}
      <div className="absolute top-0 right-0 z-20 flex items-center gap-3 bg-[#081033]/85 pr-3 pl-8 py-2 [clip-path:polygon(0_0,100%_0,100%_100%,20px_100%)]">
        {!isOnline && <WifiOff className="w-4 h-4 text-amber-300" />}
        <PWAInstallButton />
        <span className="font-mono-num text-sm font-bold text-amber-300">◆ {progress.credits.toLocaleString('id-ID')} Koin</span>
        <button onClick={() => onNavigate('settings')} aria-label="Pengaturan" className="w-10 h-10 flex items-center justify-center border border-white/25"><Settings className="w-5 h-5" /></button>
      </div>

      <div className="absolute left-4 bottom-16 z-10 pointer-events-none drop-shadow-[0_2px_4px_#000]">
        <div className="font-display text-3xl font-extrabold uppercase">{selectedHero.name}</div>
        <div className="text-xs text-sky-100">{selectedHero.title} · {selectedArena.name}</div>
      </div>

      {/* Bar bawah terbagi */}
      <nav className="absolute left-0 bottom-0 z-20 flex h-12 w-[55%] bg-[#081033]/90 border-t border-sky-300/60 [clip-path:polygon(0_0,calc(100%-24px)_0,100%_100%,0_100%)]">
        {([['HERO', () => onNavigate('characters')], ['MODE', () => onNavigate('modes')], ['RIWAYAT', () => setShowHistory(true)]] as const).map(([label, go]) => (
          <button key={label} onClick={() => { soundEngine.playClick(); go(); }} className="flex-1 flex items-center justify-center border-r border-sky-300/30 active:bg-sky-300/30">
            <Neo t={label} h={11} />
          </button>
        ))}
      </nav>

      {/* Satu tombol terpotong: ARENA | MULAI */}
      <div className="absolute right-3 bottom-3 z-20 flex h-16 drop-shadow-[0_0_14px_#7dd3fc]">
        <button onClick={() => onNavigate('arenas')} className="w-28 flex items-center justify-center pr-3 bg-[#1b2f7a] [clip-path:polygon(22px_0,100%_0,calc(100%-22px)_100%,0_100%)] active:brightness-150">
          <Neo t="ARENA" h={12} />
        </button>
        <button onClick={onQuickPlay} className="-ml-4 w-44 flex items-center justify-center bg-gradient-to-b from-white to-sky-300 text-[#0b1030] [clip-path:polygon(22px_0,100%_0,100%_100%,0_100%)] active:brightness-90">
          <Neo t="MULAI" h={20} />
        </button>
      </div>

      {/* Match History Modal with Smooth AnimatePresence */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
            onClick={() => {
              soundEngine.playBack();
              setShowHistory(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[85dvh] rounded-2xl va-panel flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
                <div>
                  <h2 className="font-display text-xl font-bold text-white leading-none">
                    Riwayat Pertandingan
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {progress.stats.matchesPlayed} laga · {progress.stats.wins} menang · Win Rate {winRate}%
                  </p>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playBack();
                    setShowHistory(false);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {progress.history.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-400">
                    Belum ada pertandingan yang tercatat. Mulai pertempuran untuk mencatat statistik Anda.
                  </div>
                ) : (
                  progress.history.map((item) => {
                    const won = item.winnerTeam === item.playerTeam;
                    const draw = item.winnerTeam === 'DRAW';
                    const hero = getHeroById(item.heroId);
                    const arena = getArenaById(item.arenaId);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#12151C] px-4 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={hero.portrait}
                            alt={hero.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-white/12 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm font-semibold">
                              <span className={won ? 'text-emerald-400' : draw ? 'text-slate-300' : 'text-red-400'}>
                                {won ? 'Menang' : draw ? 'Seri' : 'Kalah'}
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="text-white truncate">{hero.name}</span>
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {arena.name} · {item.mode.replace('_', ' ').toUpperCase()} · {item.durationPlayed}d
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-sm font-bold text-white">
                            {item.teamAKills} - {item.teamBKills}
                          </div>
                          <div className="font-mono-num text-[11px] text-amber-300">
                            +{item.creditsEarned} Koin
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
