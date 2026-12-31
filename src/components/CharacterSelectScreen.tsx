import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  RotateCcw,
  Shield,
  Swords,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { HEROES } from '../game/data/characters';
import { soundEngine } from '../game/audio';
import { PlayerProgress } from '../game/types';
import { HeroShowcase3D, ShowcaseZoomMode } from './HeroShowcase3D';
import { CalibratedStatBar } from './ui/TacticalPrimitives';

interface CharacterSelectScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onSelectHero: (heroId: string, slot: 1 | 2) => void;
  onUnlockHero: (heroId: string, cost: number) => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
  progress,
  onBack,
  onSelectHero,
  onUnlockHero,
}) => {
  const [slot, setSlot] = useState<1 | 2>(1);
  const currentSelectedId = slot === 1 ? progress.selectedHeroId : progress.selectedP2HeroId;
  const [inspectedId, setInspectedId] = useState<string>(currentSelectedId);
  const [zoomMode, setZoomMode] = useState<ShowcaseZoomMode>('full');
  const [resetSignal, setResetSignal] = useState(0);
  const [previewAttackSignal, setPreviewAttackSignal] = useState(0);

  const heroIndex = Math.max(0, HEROES.findIndex((h) => h.id === inspectedId));
  const hero = HEROES[heroIndex] ?? HEROES[0];
  const isUnlocked = progress.unlockedHeroes.includes(hero.id);
  const isEquipped = currentSelectedId === hero.id;

  const stepHero = (dir: -1 | 1) => {
    const nextIdx = (heroIndex + dir + HEROES.length) % HEROES.length;
    const nextHero = HEROES[nextIdx];
    soundEngine.playHeroCue(nextHero.id);
    setInspectedId(nextHero.id);
  };

  const toggleZoom = () => {
    soundEngine.playClick();
    setZoomMode((prev) => (prev === 'full' ? 'medium' : 'full'));
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
      {/* Top Header */}
      <header className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Kembali"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-none tracking-wide uppercase">
              Showcase Karakter 3D
            </h1>
            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
              <span>Kredit Tersedia</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-amber-300 font-bold">
                {progress.credits.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        {/* P1 / P2 Toggle for Local Multiplayer */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1015] border border-white/10">
          <button
            onClick={() => {
              soundEngine.playClick();
              setSlot(1);
              setInspectedId(progress.selectedHeroId);
            }}
            className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              slot === 1 ? 'bg-slate-100 text-[#07080A]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Hero P1
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setSlot(2);
              setInspectedId(progress.selectedP2HeroId);
            }}
            className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              slot === 2 ? 'bg-slate-100 text-[#07080A]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Hero P2 (Local)
          </button>
        </div>
      </header>

      {/* Main Split Showcase Layout */}
      <div className="flex-1 grid grid-cols-12 gap-3 sm:gap-4 pt-2.5 pb-1 min-h-0">
        {/* LEFT: Full-Height 3D Character Showcase Stage */}
        <div className="col-span-7 relative rounded-2xl border border-white/12 bg-gradient-to-b from-[#11151D] via-[#090B0F] to-[#060709] overflow-hidden min-h-0 shadow-2xl">
          {/* Studio Spotlight */}
          <div
            className="pointer-events-none absolute inset-0 opacity-75"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(226, 232, 240, 0.13) 0%, rgba(15, 18, 26, 0) 60%)',
            }}
          />

          {/* Interactive 3D Three.js Stage */}
          <HeroShowcase3D
            heroId={hero.id}
            zoomMode={zoomMode}
            variant="showcase"
            interactive
            resetSignal={resetSignal}
            previewAttackSignal={previewAttackSignal}
          />

          {/* Top-Left Roster Index & Lock/Active Readout */}
          <div className="pointer-events-none absolute top-3.5 left-4 z-10 flex items-center gap-2 text-xs">
            <span className="font-mono-num font-bold text-white">
              {String(heroIndex + 1).padStart(2, '0')} / {String(HEROES.length).padStart(2, '0')}
            </span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-slate-300 font-medium">{hero.role}</span>
            {isEquipped && (
              <>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-emerald-300 font-semibold">Aktif P{slot}</span>
              </>
            )}
            {!isUnlocked && (
              <>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {hero.unlockCost} Kredit
                </span>
              </>
            )}
          </div>

          {/* Bottom-Left Gesture Hint */}
          <div className="pointer-events-none absolute bottom-3 left-4 z-10 text-[11px] text-slate-400">
            Geser untuk putar 360° · Scroll untuk zoom · {zoomMode === 'medium' ? 'Medium Shot' : 'Full Body'}
          </div>

          {/* Camera Zoom & Preview Controls */}
          <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
            <button
              type="button"
              onClick={toggleZoom}
              title={zoomMode === 'full' ? 'Perbesar (Medium Shot)' : 'Kembali ke Full Body'}
              className={`min-h-[42px] px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors active:scale-95 ${
                zoomMode === 'medium'
                  ? 'border-slate-200 bg-slate-100 text-[#07080A]'
                  : 'border-white/15 bg-[#0D1016]/95 text-slate-100 hover:bg-[#191E28]'
              }`}
            >
              {zoomMode === 'full' ? (
                <>
                  <ZoomIn className="w-4 h-4" />
                  <span className="hidden sm:inline whitespace-nowrap">Close-Up</span>
                </>
              ) : (
                <>
                  <ZoomOut className="w-4 h-4" />
                  <span className="hidden sm:inline whitespace-nowrap">Full Body</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playAttack(hero.id);
                setPreviewAttackSignal((s) => s + 1);
              }}
              title="Pratinjau Aksi Senjata"
              className="min-h-[42px] px-3 flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0D1016]/95 text-slate-200 hover:bg-[#191E28] active:scale-95 transition-colors text-xs font-medium"
            >
              <Swords className="w-4 h-4" />
              <span className="hidden sm:inline whitespace-nowrap">Aksi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setResetSignal((s) => s + 1);
              }}
              title="Reset Sudut Kamera"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-white/15 bg-[#0D1016]/95 text-slate-300 hover:bg-[#191E28] active:scale-95 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* RIGHT: Synchronized Hero Navigation, Calibrated Stats, Abilities & Equip CTA */}
        <div className="col-span-5 rounded-2xl va-panel p-3.5 sm:p-4 flex flex-col justify-between min-h-0">
          {/* Top Hero Switcher Navigation */}
          <div className="shrink-0">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepHero(-1)}
                aria-label="Karakter Sebelumnya"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-100"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex-1 text-center min-w-0 px-1">
                <div className="text-[11px] font-medium text-slate-400 truncate">
                  {hero.role} · {hero.attackType === 'melee' ? 'Jarak Dekat' : 'Jarak Jauh'}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight truncate uppercase tracking-wide">
                  {hero.name}
                </h2>
                <div className="text-xs text-slate-300 truncate">
                  {hero.title} · <span className="text-slate-400">{hero.weaponName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => stepHero(1)}
                aria-label="Karakter Berikutnya"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-100"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Portrait-Backed Roster Switcher (40px+ Touch Targets) */}
            <div className="grid grid-cols-5 gap-1.5 mt-2.5">
              {HEROES.map((h) => {
                const active = h.id === hero.id;
                const equipped = h.id === currentSelectedId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playHeroCue(h.id);
                      setInspectedId(h.id);
                    }}
                    className={`min-h-[40px] rounded-lg px-1.5 py-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors truncate ${
                      active
                        ? 'bg-slate-100 text-[#07080A] shadow-sm'
                        : equipped
                        ? 'bg-white/10 text-white border border-white/25'
                        : 'bg-white/[0.04] text-slate-400 hover:text-slate-100 hover:bg-white/[0.08]'
                    }`}
                  >
                    <img
                      src={h.portrait}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded object-cover shrink-0 hidden lg:block"
                    />
                    <span className="truncate">{h.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle Scrollable Dossier */}
          <AnimatePresence mode="wait">
            <motion.div
              key={hero.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 overflow-y-auto py-2.5 pr-1 space-y-3 min-h-0"
            >
              {/* Calibrated Combat Attributes */}
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-2.5 border-t border-white/10 pt-2.5">
                <CalibratedStatBar label="HP Maksimal" value={hero.stats.maxHp} max={1650} display={String(hero.stats.maxHp)} />
                <CalibratedStatBar label="Serangan" value={hero.stats.attackDamage} max={110} display={String(hero.stats.attackDamage)} />
                <CalibratedStatBar label="Armor" value={hero.stats.armor} max={45} display={`${hero.stats.armor}%`} />
                <CalibratedStatBar label="Kecepatan" value={hero.stats.moveSpeed} max={280} display={String(hero.stats.moveSpeed)} />
              </div>

              {/* Detailed Abilities Breakdown */}
              <div className="border-t border-white/10 pt-2.5 space-y-2">
                <div className="rounded-xl border border-white/8 bg-black/28 px-3 py-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-100">
                      <Shield className="w-3.5 h-3.5 text-slate-300" />
                      Skill · {hero.skills.skill1.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {hero.skills.skill1.cooldown}d CD · Jarak {hero.skills.skill1.range}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                    {hero.skills.skill1.description}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-400/18 bg-amber-400/[0.04] px-3 py-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                      <Flame className="w-3.5 h-3.5 text-amber-300" />
                      Ultimate · {hero.skills.ultimate.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {hero.skills.ultimate.cooldown}d CD · Jarak {hero.skills.ultimate.range}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                    {hero.skills.ultimate.description}
                  </p>
                </div>

                <div className="flex items-center justify-between px-1 pt-0.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                    <Zap className="w-3.5 h-3.5 text-slate-400" />
                    Dash · {hero.skills.dash.name}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Jarak {hero.skills.dash.distance} · {hero.skills.dash.cooldown}d CD
                  </span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Primary Confirm / Unlock Action */}
          <div className="pt-2 border-t border-white/10 shrink-0">
            {isUnlocked ? (
              <button
                type="button"
                onClick={() => onSelectHero(hero.id, slot)}
                className={`w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all active:scale-[0.98] ${
                  isEquipped
                    ? 'border border-slate-200/45 bg-white/10 text-white'
                    : 'va-btn-primary'
                }`}
              >
                {isEquipped ? (
                  <>
                    <Check className="w-4 h-4" /> Terpilih untuk Hero P{slot}
                  </>
                ) : (
                  `Pilih ${hero.name} untuk P${slot}`
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={progress.credits < hero.unlockCost}
                onClick={() => onUnlockHero(hero.id, hero.unlockCost)}
                className={`w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all active:scale-[0.98] ${
                  progress.credits >= hero.unlockCost
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-lg'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Lock className="w-4 h-4" />
                {progress.credits >= hero.unlockCost
                  ? `Buka Karakter (${hero.unlockCost} Kredit)`
                  : `Butuh ${hero.unlockCost} Kredit`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
