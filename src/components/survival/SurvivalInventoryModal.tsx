import React, { useState } from 'react';
import { Backpack, Check, Shirt, Wrench, X } from 'lucide-react';
import { motion } from 'motion/react';
import { getItemDef, getOutfitLabel, getToolLabel } from '../../game/survival/items';
import { ItemCategory, SurvivalWorldState } from '../../game/survival/types';
import { SurvivalItemIcon } from './SurvivalItemIcon';

interface SurvivalInventoryModalProps {
  state: SurvivalWorldState;
  onUseItem: (itemId: string) => void;
  onUnequipTool: () => void;
  onRemoveOuterClothes: () => void;
  onDropItem: (itemId: string) => void;
  onClose: () => void;
}

const CATEGORIES: { id: 'all' | ItemCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'tool', label: 'Alat' },
  { id: 'material', label: 'Bahan' },
  { id: 'consumable', label: 'Makanan' },
  { id: 'clothing', label: 'Pakaian' },
  { id: 'seed', label: 'Benih' },
];

export const SurvivalInventoryModal: React.FC<SurvivalInventoryModalProps> = ({
  state,
  onUseItem,
  onUnequipTool,
  onRemoveOuterClothes,
  onDropItem,
  onClose,
}) => {
  const [tab, setTab] = useState<'all' | ItemCategory>('all');

  const filtered = state.inventory.filter((slot) => {
    const def = getItemDef(slot.itemId);
    if (!def) return false;
    return tab === 'all' || def.category === tab;
  });

  const activeToolDef = state.equippedTool !== 'none'
    ? state.inventory.find((s) => getItemDef(s.itemId)?.toolId === state.equippedTool)?.itemId
    : undefined;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-5"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl va-panel overflow-hidden"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl border border-white/15 bg-white/[0.04] flex items-center justify-center text-slate-200 shrink-0">
              <Backpack className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-none">
                Tas & Perlengkapan
              </h2>
              <p className="text-[11px] text-slate-400 mt-1 font-mono-num">
                Slot Terisi {state.inventory.length}/{state.maxInventorySlots}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Tas"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Active Equipment Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 px-4 py-2.5 bg-black/25 border-b border-white/10 shrink-0">
          <div className="flex items-center justify-between gap-2 rounded-xl va-card px-3 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-200 shrink-0">
                {activeToolDef ? (
                  <SurvivalItemIcon itemId={activeToolDef} className="w-4 h-4" />
                ) : (
                  <Wrench className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">Alat Dipegang</div>
                <div className="text-xs font-semibold text-white truncate">
                  {getToolLabel(state.equippedTool)}
                </div>
              </div>
            </div>
            {state.equippedTool !== 'none' && (
              <button
                onClick={onUnequipTool}
                className="min-h-[32px] px-2.5 rounded-lg va-btn-ghost text-[11px] font-semibold text-slate-200 whitespace-nowrap"
              >
                Simpan Alat
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl va-card px-3 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-200 shrink-0">
                <Shirt className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">Pakaian Aktif</div>
                <div className="text-xs font-semibold text-white truncate">
                  {getOutfitLabel(state.equippedOutfit)}
                </div>
              </div>
            </div>
            {state.equippedOutfit !== 'casual' && (
              <button
                onClick={onRemoveOuterClothes}
                className="min-h-[32px] px-2.5 rounded-lg va-btn-ghost text-[11px] font-semibold text-slate-200 whitespace-nowrap"
              >
                Lepas Jaket
              </button>
            )}
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/10 overflow-x-auto shrink-0">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setTab(c.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === c.id
                  ? 'bg-slate-100 text-[#07080A]'
                  : 'bg-white/[0.04] border border-white/8 text-slate-300 hover:bg-white/[0.09]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Inventory Grid */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
          {filtered.length === 0 ? (
            <div className="col-span-full py-10 text-center text-xs text-slate-400">
              Tidak ada barang di kategori ini.
            </div>
          ) : (
            filtered.map((slot, idx) => {
              const def = getItemDef(slot.itemId);
              if (!def) return null;
              const isEquippedTool = def.toolId && def.toolId === state.equippedTool;
              const isEquippedOutfit = def.outfitId && def.outfitId === state.equippedOutfit;
              const isEquipped = Boolean(isEquippedTool || isEquippedOutfit);

              const actionLabel =
                def.category === 'tool'
                  ? isEquippedTool
                    ? 'Lepas'
                    : 'Pegang'
                  : def.category === 'clothing'
                  ? isEquippedOutfit
                    ? 'Dipakai'
                    : 'Pakai'
                  : def.category === 'consumable'
                  ? 'Konsumsi'
                  : null;

              return (
                <div
                  key={`${slot.itemId}_${idx}`}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl p-3 transition-colors ${
                    isEquipped ? 'va-card-active' : 'va-card'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-200 shrink-0 mt-0.5">
                      <SurvivalItemIcon itemId={slot.itemId} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white truncate">{def.name}</span>
                        <span className="font-mono-num text-xs font-semibold text-slate-200 shrink-0">
                          {def.id === 'tool_water_flask'
                            ? `${slot.durability ?? 0}/5 Air`
                            : `×${slot.quantity}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {def.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                    {actionLabel ? (
                      <button
                        disabled={Boolean(isEquippedOutfit)}
                        onClick={() => onUseItem(slot.itemId)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                          isEquipped
                            ? 'bg-white/15 text-slate-200 border border-white/15'
                            : 'va-btn-primary'
                        }`}
                      >
                        {isEquipped && <Check className="w-3.5 h-3.5" />}
                        {actionLabel}
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 uppercase tracking-wide">
                        {def.category === 'seed' ? 'Gunakan di Tanah Cangkul' : 'Bahan'}
                      </span>
                    )}

                    {def.category !== 'clothing' && (
                      <button
                        onClick={() => onDropItem(slot.itemId)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-white/10 text-[11px] text-slate-400 hover:text-red-300 hover:border-red-400/30 transition-colors"
                      >
                        Buang 1
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

