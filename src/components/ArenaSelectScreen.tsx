import React, { useState } from 'react';
import { ArrowLeft, Check, Eye, RotateCw } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { ARENAS } from '../game/data/arenas';
import { SURVIVAL_WORLD_ID, SURVIVAL_WORLD_MAP } from '../game/survivalWorld';
import { ArenaPreview3D, ArenaPreviewPreset } from './ArenaPreview3D';

interface ArenaSelectScreenProps {
  selectedArenaId: string;
  onBack: () => void;
  onSelectArena: (arenaId: string) => void;
}

const CAMERA_PRESETS: { id: ArenaPreviewPreset; label: string }[] = [
  { id: 'panorama', label: 'Panorama' },
  { id: 'center', label: 'Tengah' },
  { id: 'base_a', label: 'Markas A' },
  { id: 'aerial', label: 'Udara' },
];

export const ArenaSelectScreen: React.FC<ArenaSelectScreenProps> = ({
  selectedArenaId,
  onBack,
  onSelectArena,
}) => {
  const [previewId, setPreviewId] = useState<string>(selectedArenaId);
  const allMaps = [...ARENAS, SURVIVAL_WORLD_MAP];
  const activeArena = allMaps.find((a) => a.id === previewId) ?? ARENAS[0];
  const [preset, setPreset] = useState<ArenaPreviewPreset>('panorama');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);

  const isSurvivalPreview = activeArena.id === SURVIVAL_WORLD_ID;
  const pillarCount = activeArena.obstacles.filter((o) => o.type !== 'hazard').length;
  const hazardCount = activeArena.obstacles.filter((o) => o.type === 'hazard').length;

  return (
    <div className="w-full h-full flex flex-col bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
      <header className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200 hover:text-white"
            aria-label="Kembali"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-white leading-none uppercase tracking-wide">
              Pilihan Arena 3D
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Pratinjau lingkungan 3D asli — geser atau zoom untuk memeriksa setiap sudut medan tempur
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playConfirm();
            onBack();
          }}
          className="min-h-[42px] rounded-xl va-btn-primary px-5 py-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0"
        >
          Gunakan Arena Ini
        </button>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-4 py-3 min-h-0">
        {/* Left Arena List & Detailed Specs */}
        <div className="col-span-4 flex flex-col justify-between gap-3 min-h-0">
          <div className="space-y-2.5 overflow-y-auto pr-1">
            {allMaps.map((arena) => {
              const isSelectedForBattle = arena.id === selectedArenaId;
              const isInspecting = arena.id === activeArena.id;
              const isWorld = arena.id === SURVIVAL_WORLD_ID;
              return (
                <button
                  key={arena.id}
                  onClick={() => {
                    setPreviewId(arena.id);
                    if (!isWorld) {
                      onSelectArena(arena.id);
                    } else {
                      soundEngine.playClick();
                    }
                    setPresetTrigger((n) => n + 1);
                  }}
                  className={`w-full text-left rounded-2xl p-3.5 ${
                    isInspecting ? 'va-card-active' : 'va-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-display text-xl font-bold text-white leading-none block truncate">
                        {arena.name}
                      </span>
                      <div className="text-xs text-slate-300 font-medium mt-1 truncate">
                        {arena.subtitle}
                      </div>
                    </div>

                    {/* Mini Tactical Layout Thumbnail */}
                    <svg
                      viewBox="0 0 44 28"
                      className="w-11 h-7 rounded border border-white/10 bg-black/40 shrink-0"
                      aria-hidden="true"
                    >
                      {isWorld ? (
                        <>
                          <path d="M2 22 Q14 14 26 18 T42 8" stroke="#38bdf8" strokeWidth="1.5" fill="none" />
                          <circle cx="12" cy="12" r="3" fill="#4ade80" fillOpacity="0.6" />
                          <circle cx="33" cy="18" r="4" fill="#22c55e" fillOpacity="0.45" />
                        </>
                      ) : (
                        arena.obstacles.slice(0, 8).map((o, idx) => (
                          <rect
                            key={idx}
                            x={(o.x / arena.width) * 44}
                            y={(o.y / arena.height) * 28}
                            width={Math.max(2, (o.w / arena.width) * 44)}
                            height={Math.max(2, (o.h / arena.height) * 28)}
                            fill={o.type === 'hazard' ? '#fbbf24' : '#94a3b8'}
                            fillOpacity="0.7"
                          />
                        ))
                      )}
                    </svg>
                  </div>

                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
                    {arena.description}
                  </p>

                  <div className="mt-2 pt-2 border-t border-white/8 flex items-center justify-between text-[11px]">
                    <span className="font-mono-num text-slate-400">
                      {Math.round(arena.width / 40)}m × {Math.round(arena.height / 40)}m
                    </span>
                    {isSelectedForBattle && !isWorld && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                        <Check className="w-3.5 h-3.5" /> Arena Aktif
                      </span>
                    )}
                    {isWorld && (
                      <span className="font-semibold text-emerald-300">Open World Survival</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Unboxed Tactical Summary for Active Arena */}
          <div className="rounded-xl va-panel px-3.5 py-2.5 text-xs text-slate-400 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-slate-100 font-semibold">
              <span>Spesifikasi · {activeArena.name}</span>
              <span className="font-mono-num text-slate-300">
                {Math.round(activeArena.width / 40)}m × {Math.round(activeArena.height / 40)}m
              </span>
            </div>
            {isSurvivalPreview ? (
              <div className="text-[11px] text-slate-400">
                Hutan, Sungai, Danau, Peternakan & Bangunan · Masuk lewat Mode SURVIVAL
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/8 text-[11px]">
                <div>
                  <div className="text-slate-500">Cover</div>
                  <div className="font-mono-num font-bold text-slate-200">{pillarCount} Pilar</div>
                </div>
                <div>
                  <div className="text-slate-500">Turret</div>
                  <div className="font-mono-num font-bold text-slate-200">{activeArena.turrets.length} Unit</div>
                </div>
                <div>
                  <div className="text-slate-500">{hazardCount > 0 ? 'Hazard' : 'Heal Orb'}</div>
                  <div className={`font-mono-num font-bold ${hazardCount > 0 ? 'text-amber-300' : 'text-slate-200'}`}>
                    {hazardCount > 0 ? `${hazardCount} Uap` : `${activeArena.healPads.length} Titik`}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Shared 3D Arena Viewport */}
        <div className="col-span-8 relative rounded-2xl border border-white/12 bg-[#07090D] overflow-hidden min-h-0 shadow-2xl">
          <ArenaPreview3D
            arena={activeArena}
            preset={preset}
            autoRotate={autoRotate}
            presetTrigger={presetTrigger}
            className="w-full h-full"
          />

          {/* Top-Left Minimal Arena Nameplate */}
          <div className="pointer-events-none absolute top-3.5 left-4 z-10">
            <div className="font-display text-xl sm:text-2xl font-extrabold text-white leading-none uppercase tracking-wide">
              {activeArena.name}
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              {activeArena.subtitle} · Lingkungan 3D Pertandingan Asli
            </div>
          </div>

          {/* Bottom Centered Camera Preset & Orbit Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 rounded-xl va-panel p-1">
            <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[11px] text-slate-400 whitespace-nowrap">
              <Eye className="w-3.5 h-3.5" />
            </span>
            {CAMERA_PRESETS.map((cp) => (
              <button
                key={cp.id}
                onClick={() => {
                  soundEngine.playClick();
                  setPreset(cp.id);
                  setPresetTrigger((n) => n + 1);
                }}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  preset === cp.id
                    ? 'bg-slate-100 text-[#07080A]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {cp.label}
              </button>
            ))}
            <div className="w-px h-5 bg-white/10 mx-0.5" />
            <button
              onClick={() => {
                soundEngine.playClick();
                setAutoRotate((v) => !v);
              }}
              className={`min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autoRotate
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="Putar kamera otomatis"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Putar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
