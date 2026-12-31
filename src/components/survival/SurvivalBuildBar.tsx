import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  BLUEPRINTS_BY_KIND,
  BUILDING_BLUEPRINTS,
  canAffordStructure,
} from '../../game/survival/buildings';
import { countItemInSlots, getItemDef } from '../../game/survival/items';
import { StructureKind, SurvivalWorldState } from '../../game/survival/types';
import { SurvivalStructureIcon } from './SurvivalItemIcon';

interface SurvivalBuildBarProps {
  state: SurvivalWorldState;
  onSelectKind: (kind: StructureKind) => void;
  onRotate: () => void;
  onNudge: (dx: number, dz: number) => void;
  onConfirm: () => void;
  onDemolish: () => void;
  onClose: () => void;
}

export const SurvivalBuildBar: React.FC<SurvivalBuildBarProps> = ({
  state,
  onSelectKind,
  onRotate,
  onNudge,
  onConfirm,
  onDemolish,
  onClose,
}) => {
  const [tab, setTab] = useState<'structure' | 'furniture'>('structure');
  const activeBp = BLUEPRINTS_BY_KIND[state.ghostBuild.kind];
  const filtered = BUILDING_BLUEPRINTS.filter((b) => b.category === tab);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[94vw] max-w-2xl rounded-2xl va-panel p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Home className="w-4 h-4 text-slate-200 shrink-0" />
          <span className="font-display text-base font-bold text-white whitespace-nowrap">
            Mode Bangun & Interior
          </span>
          <div className="flex items-center gap-1 ml-2 bg-black/40 p-0.5 rounded-lg border border-white/10">
            <button
              onClick={() => setTab('structure')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                tab === 'structure' ? 'bg-slate-100 text-[#07080A]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Struktur Rumah
            </button>
            <button
              onClick={() => setTab('furniture')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                tab === 'furniture' ? 'bg-slate-100 text-[#07080A]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Perabot Interior
            </button>
          </div>
        </div>

        <button
          onClick={onClose}
          aria-label="Tutup Mode Bangun"
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg va-btn-ghost text-slate-200"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Horizontal Scrollable Blueprints */}
      <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
        {filtered.map((bp) => {
          const active = state.ghostBuild.kind === bp.kind;
          const affordable = canAffordStructure(state.inventory, bp.kind);
          return (
            <button
              key={bp.kind}
              onClick={() => onSelectKind(bp.kind)}
              className={`min-w-[130px] text-left rounded-xl px-2.5 py-2 transition-colors shrink-0 ${
                active ? 'va-card-active' : 'va-card hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <SurvivalStructureIcon kind={bp.kind} className="w-4 h-4 text-slate-200 shrink-0" />
                <span className="text-xs font-bold text-white truncate">{bp.name}</span>
              </div>
              <div className="mt-1.5 space-y-0.5">
                {bp.cost.map((c) => {
                  const owned = countItemInSlots(state.inventory, c.itemId);
                  return (
                    <div
                      key={c.itemId}
                      className={`text-[10px] font-mono-num flex justify-between gap-2 ${
                        owned >= c.quantity ? 'text-slate-300' : 'text-red-400'
                      }`}
                    >
                      <span className="truncate">{getItemDef(c.itemId)?.name.split(' ')[0]}</span>
                      <span>
                        {owned}/{c.quantity}
                      </span>
                    </div>
                  );
                })}
              </div>
              {!affordable && (
                <div className="text-[9px] text-red-400 mt-1 font-semibold">Bahan kurang</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Ghost Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
        <div className="text-[11px] text-slate-300 min-w-0 flex items-center gap-1.5">
          <SurvivalStructureIcon kind={activeBp.kind} className="w-3.5 h-3.5 text-slate-200 shrink-0" />
          <span className="font-semibold text-white">{activeBp.name}</span>
          {state.ghostBuild.reason && (
            <span className="text-red-400">· {state.ghostBuild.reason}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => onNudge(-0.5, 0)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg va-btn-ghost text-slate-200"
            title="Geser Kiri"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNudge(0, -0.5)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg va-btn-ghost text-slate-200"
            title="Geser Maju"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNudge(0, 0.5)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg va-btn-ghost text-slate-200"
            title="Geser Mundur"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNudge(0.5, 0)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg va-btn-ghost text-slate-200"
            title="Geser Kanan"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={onRotate}
            className="min-h-[36px] px-2.5 rounded-lg va-btn-ghost text-xs font-semibold text-slate-200 inline-flex items-center gap-1"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Putar
          </button>

          <button
            onClick={onDemolish}
            className="min-h-[36px] px-2.5 rounded-lg border border-red-400/30 bg-red-500/10 text-xs font-semibold text-red-300 inline-flex items-center gap-1 hover:bg-red-500/20 transition-colors"
            title="Bongkar bangunan terdekat"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Bongkar
          </button>

          <button
            disabled={!state.ghostBuild.valid}
            onClick={onConfirm}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
              state.ghostBuild.valid
                ? 'va-btn-primary'
                : 'bg-white/10 text-slate-500 border border-white/10 cursor-not-allowed'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            Pasang
          </button>
        </div>
      </div>
    </motion.div>
  );
};

