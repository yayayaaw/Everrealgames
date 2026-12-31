import React, { useState } from 'react';
import { ArrowRight, Pencil, Play, Settings, Shield, Swords, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundEngine } from '../game/audio';
import { getArenaById } from '../game/data/arenas';
import { getHeroById } from '../game/data/characters';
import { PlayerProgress, ScreenId } from '../game/types';
import { useOnlineStatus } from '../hooks/usePWAInstall';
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
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#060709] safe-area-pad px-4 sm:px-8 lg:px-12 py-2.5 sm:py-4">
      {/* Cinematic Layered Atmosphere */}
      <img
        src="/src/assets/images/hero_arena_keyart_1796999456173.jpg"
        alt="Vanguard Arena Battlefield"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-15 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#060709] via-[#060709]/88 to-[#060709]/52 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#060709] via-transparent to-[#060709]/82 pointer-events-none" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 74% 50%, rgba(226, 232, 240, 0.12) 0%, rgba(6, 7, 9, 0) 48%)',
        }}
      />

      {/* Unified Top Navigation Bar: Strictly 1 Entry Per Destination */}
      <header className="relative z-20 flex items-center justify-between gap-4 border-b border-white/10 pb-2.5 sm:pb-3 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <svg viewBox="0 0 28 24" className="w-6 h-5 text-slate-100 shrink-0" aria-hidden="true">
            <polygon points="14,1 17,15 14,22 11,15" fill="currentColor" />
            <polygon points="10,20 4,10 8,10 12,17" fill="currentColor" fillOpacity="0.6" />
            <polygon points="18,20 24,10 20,10 16,17" fill="currentColor" fillOpacity="0.6" />
          </svg>
          <span className="font-display text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-[0.08em] text-white whitespace-nowrap">
            VANGUARD ARENA
          </span>
        </div>

        <nav
          aria-label="Navigasi Utama"
          className="flex items-center gap-4 sm:gap-8 text-xs sm:text-sm font-medium text-slate-300"
        >
          <button
            onClick={() => onNavigate('modes')}
            className="min-h-[40px] px-1 hover:text-white transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent hover:border-slate-200/70"
          >
            Mode
          </button>
          <button
            onClick={() => onNavigate('characters')}
            className="min-h-[40px] px-1 hover:text-white transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent hover:border-slate-200/70"
          >
            Karakter
          </button>
          <button
            onClick={() => onNavigate('arenas')}
            className="min-h-[40px] px-1 hover:text-white transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent hover:border-slate-200/70"
          >
            Arena
          </button>
          <button
            onClick={() => {
              soundEngine.playPageOpen();
              setShowHistory(true);
            }}
            className="min-h-[40px] px-1 hover:text-white transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent hover:border-slate-200/70"
          >
            Riwayat
            {progress.history.length > 0 && (
              <span className="ml-1.5 font-mono-num text-[11px] text-slate-400">
                {progress.history.length}
              </span>
            )}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap mr-1">
              <WifiOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}
          <PWAInstallButton />
          <button
            onClick={() => onNavigate('settings')}
            aria-label="Pengaturan"
            title="Pengaturan"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-300 hover:text-white"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Spacious Landscape Centerpiece */}
      <main className="relative z-10 flex-1 grid grid-cols-12 gap-4 sm:gap-8 items-center min-h-0 py-1 sm:py-2">
        {/* Left Focal Command Column */}
        <div className="col-span-6 flex flex-col justify-center gap-3 sm:gap-4 min-w-0 pr-2 z-20">
          {/* Commander Identity & Credits */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-slate-400">
            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateName(nameDraft.trim() || 'Commander');
                  setEditingName(false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={16}
                  autoFocus
                  className="bg-[#101216] border border-slate-400/50 rounded-md px-2 py-0.5 text-xs text-white outline-none w-32 sm:w-36"
                />
                <button
                  type="submit"
                  className="text-slate-100 font-semibold text-xs hover:underline"
                >
                  Simpan
                </button>
              </form>
            ) : (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setNameDraft(progress.playerName);
                  setEditingName(true);
                }}
                className="inline-flex items-center gap-1.5 text-slate-100 font-semibold hover:text-white transition-colors group"
                title="Klik untuk ubah nama panggilan"
              >
                <span>{progress.playerName}</span>
                <Pencil className="w-3 h-3 text-slate-500 group-hover:text-slate-300 transition-colors" />
              </button>
            )}
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono-num text-amber-300 font-semibold">
              {progress.credits.toLocaleString('id-ID')} Kredit
            </span>
          </div>

          {/* Typographic Focal Block */}
          <div className="space-y-1.5 sm:space-y-2">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.45rem] font-extrabold tracking-tight text-white leading-[0.94] uppercase text-balance">
              Siap Tempur
              <span className="block text-slate-300 font-bold">Di Arena Taktis</span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-400 max-w-lg leading-relaxed line-clamp-2">
              Pertempuran 3v3 real-time, duel PvP langsung, atau jelajahi dunia terbuka Everreal Wilds dengan grafis 3D penuh.
            </p>
          </div>

          {/* High-Detail Active Loadout Telemetry Panel (Non-redundant, purely informational) */}
          <div className="rounded-xl va-panel px-3.5 py-2.5 sm:px-4 sm:py-3 max-w-lg">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={selectedHero.portrait}
                  alt={selectedHero.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg object-cover border border-white/15 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-200">{selectedHero.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{selectedHero.role}</span>
                  </div>
                  <div className="text-xs text-slate-300 truncate mt-0.5">
                    {selectedHero.weaponName} · {selectedArena.name}
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-3 shrink-0 pl-3 border-l border-white/10 font-mono-num text-[11px]">
                <div className="text-right">
                  <div className="text-slate-500 flex items-center justify-end gap-1">
                    <Shield className="w-3 h-3" /> HP
                  </div>
                  <div className="font-bold text-slate-100">{selectedHero.stats.maxHp}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500 flex items-center justify-end gap-1">
                    <Swords className="w-3 h-3" /> ATK
                  </div>
                  <div className="font-bold text-slate-100">{selectedHero.stats.attackDamage}</div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-white/8 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">
                Skill: <span className="text-slate-200 font-medium">{selectedHero.skills.skill1.name}</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="truncate">
                Ulti: <span className="text-amber-300 font-medium">{selectedHero.skills.ultimate.name}</span>
              </span>
            </div>
          </div>

          {/* Primary Launch CTA */}
          <div className="pt-0.5">
            <button
              onClick={onQuickPlay}
              className="group min-h-[46px] sm:min-h-[50px] inline-flex items-center gap-3 rounded-xl va-btn-primary px-6 sm:px-7 py-2.5 text-sm sm:text-[15px] font-bold whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Mulai Pertandingan</span>
              <ArrowRight className="w-4 h-4 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        {/* Right Open 3D Hero Showcase Stage */}
        <div className="col-span-6 relative h-full min-h-0 flex items-center justify-center">
          <HeroShowcase3D
            heroId={selectedHero.id}
            zoomMode="full"
            variant="home"
            interactive={false}
            className="w-full h-full"
          />

          {/* Grounded Stage Spec Caption */}
          <div className="pointer-events-none absolute bottom-1.5 sm:bottom-2.5 right-1 sm:right-3 text-right">
            <div className="font-display text-lg sm:text-2xl font-extrabold tracking-wider text-white leading-none uppercase">
              {selectedHero.name}
            </div>
            <div className="text-[11px] sm:text-xs text-slate-400 mt-1">
              {selectedHero.title} · {selectedHero.weaponName}
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer Metadata Strip */}
      <footer className="relative z-20 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] sm:text-xs text-slate-400 shrink-0">
        <div className="flex items-center gap-4 sm:gap-7">
          <div>
            <span className="text-slate-500 mr-1.5">Pertandingan</span>
            <span className="font-mono-num font-bold text-slate-100">
              {progress.stats.matchesPlayed}
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-1.5">Menang</span>
            <span className="font-mono-num font-bold text-slate-100">
              {progress.stats.wins} ({winRate}%)
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-1.5">Eliminasi</span>
            <span className="font-mono-num font-bold text-slate-100">
              {progress.stats.totalKills}
            </span>
          </div>
        </div>

        <div className="hidden sm:block text-slate-500 truncate">
          Arena Aktif: <span className="text-slate-300 font-medium">{selectedArena.name}</span>
        </div>
      </footer>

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
                            +{item.creditsEarned} Kredit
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
