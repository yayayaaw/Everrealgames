import React from 'react';
import {
  ArrowUp,
  Backpack,
  Camera,
  Hammer,
  Hand,
  Home,
  Moon,
  Pause,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  classifySurvivalBiome,
  formatWorldClock,
  getBiomeDisplayName,
  getDayPhaseLabel,
} from '../../game/survival/biomes';
import { getOutfitLabel, getToolLabel } from '../../game/survival/items';
import { StructureKind, SurvivalWorldState } from '../../game/survival/types';
import { CameraMode, GameSettings } from '../../game/types';
import { SurvivalBuildBar } from './SurvivalBuildBar';
import { SurvivalCraftingModal } from './SurvivalCraftingModal';
import { SurvivalInventoryModal } from './SurvivalInventoryModal';
import { SurvivalItemIcon } from './SurvivalItemIcon';
import { SurvivalMinimap } from './SurvivalMinimap';
import { SurvivalStorageModal } from './SurvivalStorageModal';
import { SurvivalWorldMapModal } from './SurvivalWorldMapModal';

export type SurvivalActiveModal = 'none' | 'bag' | 'craft' | 'map' | 'build';

interface SurvivalHudProps {
  state: SurvivalWorldState;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  settings: GameSettings;
  activeCameraMode: CameraMode;
  activeModal: SurvivalActiveModal;
  fps: number;
  onSetModal: (modal: SurvivalActiveModal) => void;
  onInteract: () => void;
  onJumpPress: (pressed: boolean) => void;
  onSprintPress: (pressed: boolean) => void;
  onToggleCrouch: () => void;
  onCycleTool: () => void;
  onUseItem: (itemId: string) => void;
  onUnequipTool: () => void;
  onRemoveOuterClothes: () => void;
  onDropItem: (itemId: string) => void;
  onCraft: (recipeId: string) => void;
  onSelectStructure: (kind: StructureKind) => void;
  onRotateGhost: () => void;
  onNudgeGhost: (dx: number, dz: number) => void;
  onConfirmBuild: () => void;
  onDemolishBuild: () => void;
  onToggleMapMarker: (wx: number, wz: number) => void;
  onTransferCabinet: (itemId: string, dir: 'to_cabinet' | 'to_bag') => void;
  onCloseStation: () => void;
  onToggleCameraMode: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const VitalBar: React.FC<{ label: string; value: number; max: number; barColor: string }> = ({
  label,
  value,
  max,
  barColor,
}) => (
  <div className="flex items-center gap-1.5 text-[10px]">
    <span className="w-10 text-slate-300 font-medium shrink-0">{label}</span>
    <div className="relative flex-1 h-1.5 rounded-sm bg-black/55 border border-white/8 overflow-hidden">
      <div
        className={`h-full transition-[width] duration-150 ease-out ${barColor}`}
        style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }}
      />
    </div>
    <span className="w-7 text-right font-mono-num text-slate-200 font-semibold shrink-0">
      {Math.round(value)}
    </span>
  </div>
);

const PhaseIcon: React.FC<{ worldTime: number }> = ({ worldTime }) => {
  if (worldTime >= 0.22 && worldTime < 0.34) return <Sunrise className="w-3.5 h-3.5 text-amber-300" />;
  if (worldTime >= 0.34 && worldTime < 0.72) return <Sun className="w-3.5 h-3.5 text-amber-200" />;
  if (worldTime >= 0.72 && worldTime < 0.84) return <Sunset className="w-3.5 h-3.5 text-orange-300" />;
  return <Moon className="w-3.5 h-3.5 text-slate-300" />;
};

export const SurvivalHud: React.FC<SurvivalHudProps> = ({
  state,
  playerX,
  playerZ,
  playerAngle,
  settings,
  activeCameraMode,
  activeModal,
  fps,
  onSetModal,
  onInteract,
  onJumpPress,
  onSprintPress,
  onToggleCrouch,
  onCycleTool,
  onUseItem,
  onUnequipTool,
  onRemoveOuterClothes,
  onDropItem,
  onCraft,
  onSelectStructure,
  onRotateGhost,
  onNudgeGhost,
  onConfirmBuild,
  onDemolishBuild,
  onToggleMapMarker,
  onTransferCabinet,
  onCloseStation,
  onToggleCameraMode,
  onToggleMute,
  onPause,
}) => {
  const biomeLabel = getBiomeDisplayName(classifySurvivalBiome(playerX, playerZ));
  const phaseLabel = getDayPhaseLabel(state.worldTime);
  const clockStr = formatWorldClock(state.worldTime);
  const target = state.nearestTarget;
  const activeToolItemId =
    state.equippedTool === 'none' ? '' : `tool_${state.equippedTool}`;

  return (
    <>
      {/* Top Bar */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between px-3 pt-2.5 safe-area-pad">
        {/* Top-Left: Mini-Map + Calibrated Vitals */}
        <div className="flex items-start gap-2.5 pointer-events-auto">
          <SurvivalMinimap
            state={state}
            playerX={playerX}
            playerZ={playerZ}
            playerAngle={playerAngle}
            onOpenFullMap={() => onSetModal(activeModal === 'map' ? 'none' : 'map')}
          />

          <div className="rounded-xl va-panel px-3 py-2 w-[166px] sm:w-[186px] space-y-1">
            <VitalBar label="HP" value={state.vitals.hp} max={state.vitals.maxHp} barColor="bg-slate-100" />
            <VitalBar label="Energi" value={state.vitals.stamina} max={state.vitals.maxStamina} barColor="bg-slate-300" />
            <VitalBar label="Lapar" value={state.vitals.hunger} max={100} barColor="bg-amber-300/95" />
            <VitalBar label="Haus" value={state.vitals.thirst} max={100} barColor="bg-sky-300/95" />
            <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5 text-[10px] text-slate-300">
              <span className="inline-flex items-center gap-1 truncate font-medium">
                {activeToolItemId && <SurvivalItemIcon itemId={activeToolItemId} className="w-3 h-3 text-slate-200 shrink-0" />}
                <span className="truncate">{getToolLabel(state.equippedTool)}</span>
              </span>
              <span className="text-slate-500 truncate">{getOutfitLabel(state.equippedOutfit).split(' ')[0]}</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Day, Clock, Phase & Biome */}
        <div className="hidden md:flex items-center gap-3 rounded-xl va-panel px-4 py-1.5">
          <PhaseIcon worldTime={state.worldTime} />
          <div className="font-mono-num text-xs font-bold text-white whitespace-nowrap">
            Hari {state.dayCount} · {clockStr}
          </div>
          <span className="text-slate-600">·</span>
          <div className="text-xs font-medium text-slate-200 whitespace-nowrap">{phaseLabel}</div>
          <span className="text-slate-600">·</span>
          <div className="text-xs text-slate-300 whitespace-nowrap">{biomeLabel}</div>
        </div>

        {/* Top-Right: Utility Controls & Toast Feed */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            {settings.showFps && (
              <span className="font-mono-num text-[11px] font-semibold text-slate-300 bg-[#0A0C10]/92 px-2 py-1 rounded-lg border border-white/10">
                {fps} FPS
              </span>
            )}
            <button
              onClick={onToggleCameraMode}
              title="Ganti Kamera (V)"
              className="min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl va-panel text-xs font-semibold text-slate-200 hover:border-white/25 active:scale-95 transition-transform"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[11px]">
                {activeCameraMode === 'third_person' ? '3P' : 'TAC'}
              </span>
            </button>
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
            {state.toasts.slice(0, 3).map((t) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.14 }}
                className={`text-[11px] rounded-lg border px-2.5 py-1 shadow-lg whitespace-nowrap ${
                  t.tone === 'warn'
                    ? 'border-red-400/40 bg-[#140E10]/95 text-red-200'
                    : t.tone === 'gain'
                    ? 'border-white/20 bg-[#0D1216]/95 text-slate-100'
                    : 'border-white/10 bg-[#0A0C10]/92 text-slate-300'
                }`}
              >
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Context-Sensitive Interact Prompt */}
      <AnimatePresence>
        {target && activeModal !== 'build' && !state.activeStationId && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-20"
          >
            <button
              onClick={onInteract}
              className="min-h-[44px] flex items-center gap-2.5 rounded-xl va-panel px-4 py-2 text-left border-white/25 hover:border-white/45 active:scale-[0.98] transition-transform"
            >
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-[#07080A] font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0">
                E
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white whitespace-nowrap">{target.label}</div>
                {target.sublabel && (
                  <div className="text-[10px] text-slate-400 whitespace-nowrap">{target.sublabel}</div>
                )}
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Center Navigation Dock */}
      {activeModal !== 'build' && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-2xl va-panel p-1.5">
          <button
            onClick={onCycleTool}
            title="Ganti Alat Cepat"
            className="min-h-[40px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap active:scale-95 transition-transform"
          >
            {activeToolItemId ? (
              <SurvivalItemIcon itemId={activeToolItemId} className="w-4 h-4 text-slate-100" />
            ) : (
              <Wrench className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{getToolLabel(state.equippedTool)}</span>
          </button>

          <button
            onClick={() => onSetModal(activeModal === 'bag' ? 'none' : 'bag')}
            title="Tas & Pakaian (I / Tab)"
            className={`min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              activeModal === 'bag' ? 'bg-slate-100 text-[#07080A]' : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200'
            }`}
          >
            <Backpack className="w-4 h-4" />
            <span>Tas</span>
          </button>

          <button
            onClick={() => onSetModal(activeModal === 'craft' ? 'none' : 'craft')}
            title="Crafting (K)"
            className={`min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              activeModal === 'craft' ? 'bg-slate-100 text-[#07080A]' : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200'
            }`}
          >
            <Hammer className="w-4 h-4" />
            <span>Craft</span>
          </button>

          <button
            onClick={() => onSetModal('build')}
            title="Bangun Rumah & Perabot (B)"
            className="min-h-[40px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap active:scale-95 transition-transform"
          >
            <Home className="w-4 h-4" />
            <span>Bangun</span>
          </button>
        </div>
      )}

      {/* Bottom Right Landscape Action Cluster */}
      {activeModal !== 'build' && (
        <div className="fixed bottom-3 right-3 z-20 flex items-end gap-2 safe-area-pad">
          <div className="flex flex-col gap-1.5">
            <button
              onClick={onToggleCrouch}
              className={`min-h-[42px] px-3 rounded-xl border text-[11px] font-bold transition-colors ${
                state.isCrouching
                  ? 'border-slate-200 bg-slate-100 text-[#07080A]'
                  : 'border-white/15 bg-[#0A0C10]/92 text-slate-200 hover:bg-white/10'
              }`}
            >
              {state.isCrouching ? 'Berdiri' : 'Jongkok'}
            </button>
            <button
              onPointerDown={() => onSprintPress(true)}
              onPointerUp={() => onSprintPress(false)}
              onPointerCancel={() => onSprintPress(false)}
              onPointerLeave={() => onSprintPress(false)}
              className="min-h-[42px] px-3 rounded-xl border border-white/15 bg-[#0A0C10]/92 text-[11px] font-bold text-slate-200 active:bg-slate-100 active:text-[#07080A]"
            >
              Lari
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              onPointerDown={() => onJumpPress(true)}
              onPointerUp={() => onJumpPress(false)}
              onPointerCancel={() => onJumpPress(false)}
              className="w-12 h-12 rounded-full border border-white/20 bg-[#0A0C10]/92 flex items-center justify-center text-white active:scale-95 transition-transform"
              title="Lompat (Spasi)"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              onClick={onInteract}
              className={`w-16 h-16 rounded-full border flex flex-col items-center justify-center font-bold shadow-xl active:scale-95 transition-transform ${
                target
                  ? 'border-white bg-slate-100 text-[#07080A]'
                  : 'border-white/20 bg-[#0A0C10]/92 text-slate-300'
              }`}
              title="Aksi / Interaksi (E)"
            >
              <Hand className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">AKSI</span>
            </button>
          </div>
        </div>
      )}

      {/* Smooth Animated Modals & Drawers */}
      <AnimatePresence>
        {activeModal === 'bag' && (
          <SurvivalInventoryModal
            key="sv-bag"
            state={state}
            onUseItem={onUseItem}
            onUnequipTool={onUnequipTool}
            onRemoveOuterClothes={onRemoveOuterClothes}
            onDropItem={onDropItem}
            onClose={() => onSetModal('none')}
          />
        )}

        {activeModal === 'craft' && (
          <SurvivalCraftingModal
            key="sv-craft"
            state={state}
            onCraft={onCraft}
            onClose={() => onSetModal('none')}
          />
        )}

        {activeModal === 'map' && (
          <SurvivalWorldMapModal
            key="sv-map"
            state={state}
            playerX={playerX}
            playerZ={playerZ}
            playerAngle={playerAngle}
            onToggleMarker={onToggleMapMarker}
            onClose={() => onSetModal('none')}
          />
        )}

        {activeModal === 'build' && (
          <SurvivalBuildBar
            key="sv-build"
            state={state}
            onSelectKind={onSelectStructure}
            onRotate={onRotateGhost}
            onNudge={onNudgeGhost}
            onConfirm={onConfirmBuild}
            onDemolish={onDemolishBuild}
            onClose={() => onSetModal('none')}
          />
        )}

        {state.activeStationId && state.activeStationKind === 'cabinet' && (
          <SurvivalStorageModal
            key="sv-cabinet"
            state={state}
            cabinetId={state.activeStationId}
            onTransfer={onTransferCabinet}
            onClose={onCloseStation}
          />
        )}

        {state.activeStationId && state.activeStationKind === 'campfire' && (
          <SurvivalCraftingModal
            key="sv-campfire"
            state={state}
            stationFilter="campfire"
            onCraft={onCraft}
            onClose={onCloseStation}
          />
        )}
      </AnimatePresence>
    </>
  );
};
