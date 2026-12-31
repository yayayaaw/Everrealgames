import React from 'react';
import { Archive, ArrowLeft, ArrowRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import { getItemDef } from '../../game/survival/items';
import { SurvivalWorldState } from '../../game/survival/types';
import { SurvivalItemIcon } from './SurvivalItemIcon';

interface SurvivalStorageModalProps {
  state: SurvivalWorldState;
  cabinetId: string;
  onTransfer: (itemId: string, direction: 'to_cabinet' | 'to_bag') => void;
  onClose: () => void;
}

export const SurvivalStorageModal: React.FC<SurvivalStorageModalProps> = ({
  state,
  cabinetId,
  onTransfer,
  onClose,
}) => {
  const cabinet = state.structures.find((s) => s.id === cabinetId);
  const cabinetSlots = cabinet?.storageSlots ?? [];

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
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl va-panel overflow-hidden"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl border border-white/15 bg-white/[0.04] flex items-center justify-center text-slate-200 shrink-0">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-none">
                Lemari Penyimpanan Rumah
              </h2>
              <p className="text-[11px] text-slate-400 mt-1">
                Simpan dan ambil perlengkapan antara Tas Anda dan Lemari
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Lemari"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/10 min-h-0">
          {/* Player Bag */}
          <div className="p-3.5 flex flex-col min-h-0">
            <div className="text-xs font-bold text-slate-200 mb-2 font-mono-num">
              Tas Penjelajah ({state.inventory.length}/{state.maxInventorySlots})
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {state.inventory.map((slot, idx) => {
                const def = getItemDef(slot.itemId);
                return (
                  <div
                    key={`${slot.itemId}_${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl va-card px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-200 shrink-0">
                        <SurvivalItemIcon itemId={slot.itemId} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {def?.name ?? slot.itemId}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400">
                          ×{slot.quantity}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onTransfer(slot.itemId, 'to_cabinet')}
                      className="min-h-[32px] px-2.5 rounded-lg va-btn-ghost text-[11px] font-semibold text-slate-100 inline-flex items-center gap-1 shrink-0"
                    >
                      Simpan <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Home Cabinet */}
          <div className="p-3.5 flex flex-col min-h-0">
            <div className="text-xs font-bold text-slate-200 mb-2 font-mono-num">
              Isi Lemari ({cabinetSlots.length}/24)
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {cabinetSlots.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Lemari masih kosong.
                </div>
              ) : (
                cabinetSlots.map((slot, idx) => {
                  const def = getItemDef(slot.itemId);
                  return (
                    <div
                      key={`cab_${slot.itemId}_${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl va-card px-2.5 py-2"
                    >
                      <button
                        onClick={() => onTransfer(slot.itemId, 'to_bag')}
                        className="min-h-[32px] px-2.5 rounded-lg va-btn-primary text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <ArrowLeft className="w-3 h-3" /> Ambil
                      </button>
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="min-w-0 text-right">
                          <div className="text-xs font-semibold text-white truncate">
                            {def?.name ?? slot.itemId}
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            ×{slot.quantity}
                          </div>
                        </div>
                        <div className="w-7 h-7 rounded-lg border border-white/10 bg-black/35 flex items-center justify-center text-slate-200 shrink-0">
                          <SurvivalItemIcon itemId={slot.itemId} className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

