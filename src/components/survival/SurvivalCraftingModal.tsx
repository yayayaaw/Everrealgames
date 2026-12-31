import React, { useState } from 'react';
import { Hammer, X } from 'lucide-react';
import { motion } from 'motion/react';
import { canCraftRecipe, CRAFTING_RECIPES } from '../../game/survival/crafting';
import { countItemInSlots, getItemDef } from '../../game/survival/items';
import { CraftingRecipe, SurvivalWorldState } from '../../game/survival/types';
import { SurvivalItemIcon } from './SurvivalItemIcon';

interface SurvivalCraftingModalProps {
  state: SurvivalWorldState;
  stationFilter?: 'hand' | 'campfire';
  onCraft: (recipeId: string) => void;
  onClose: () => void;
}

const CAT_TABS: { id: 'all' | CraftingRecipe['category']; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'tool', label: 'Alat' },
  { id: 'material', label: 'Bahan' },
  { id: 'clothing', label: 'Pakaian' },
  { id: 'consumable', label: 'Makanan' },
];

export const SurvivalCraftingModal: React.FC<SurvivalCraftingModalProps> = ({
  state,
  stationFilter,
  onCraft,
  onClose,
}) => {
  const [cat, setCat] = useState<'all' | CraftingRecipe['category']>(
    stationFilter === 'campfire' ? 'consumable' : 'all'
  );

  const visibleRecipes = CRAFTING_RECIPES.filter((r) => {
    if (stationFilter && r.station !== stationFilter) return false;
    return cat === 'all' || r.category === cat;
  });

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
              <Hammer className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-none">
                {stationFilter === 'campfire' ? 'Tungku Masak Api Unggun' : 'Crafting Peralatan & Kebutuhan'}
              </h2>
              <p className="text-[11px] text-slate-400 mt-1">
                Buat peralatan berkebun, menebang, pakaian hangat, dan bahan bangunan
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Crafting"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {!stationFilter && (
          <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/10 overflow-x-auto shrink-0">
            {CAT_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setCat(t.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  cat === t.id
                    ? 'bg-slate-100 text-[#07080A]'
                    : 'bg-white/[0.04] border border-white/8 text-slate-300 hover:bg-white/[0.09]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
          {visibleRecipes.map((rec) => {
            const outDef = getItemDef(rec.resultItemId);
            const craftable = canCraftRecipe(state.inventory, rec);

            return (
              <div
                key={rec.id}
                className={`flex flex-col justify-between gap-2.5 rounded-xl p-3.5 transition-colors ${
                  craftable ? 'va-card' : 'va-card opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-100 shrink-0 mt-0.5">
                      <SurvivalItemIcon itemId={rec.resultItemId} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white truncate">
                          {outDef?.name ?? rec.resultItemId}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-slate-300 shrink-0">
                          ×{rec.resultQty}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {outDef?.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/[0.06] space-y-1">
                    {rec.ingredients.map((ing) => {
                      const ingDef = getItemDef(ing.itemId);
                      const owned = countItemInSlots(state.inventory, ing.itemId);
                      const ok = owned >= ing.quantity;
                      return (
                        <div
                          key={ing.itemId}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="text-slate-300 flex items-center gap-1.5">
                            <SurvivalItemIcon itemId={ing.itemId} className="w-3.5 h-3.5 text-slate-400" />
                            {ingDef?.name ?? ing.itemId}
                          </span>
                          <span
                            className={`font-mono-num font-semibold ${
                              ok ? 'text-emerald-300' : 'text-red-400'
                            }`}
                          >
                            {owned}/{ing.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  disabled={!craftable}
                  onClick={() => onCraft(rec.id)}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold transition-transform ${
                    craftable
                      ? 'va-btn-primary active:scale-[0.98]'
                      : 'bg-white/[0.04] text-slate-500 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  {craftable ? 'Buat Sekarang' : 'Bahan Belum Cukup'}
                </button>
              </div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};

