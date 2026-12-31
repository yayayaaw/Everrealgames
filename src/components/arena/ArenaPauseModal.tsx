import React from 'react';
import { Camera, LogOut, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';
import { CameraMode, GameSettings, MatchConfig } from '../../game/types';

interface ArenaPauseModalProps {
  config: MatchConfig;
  settings: GameSettings;
  isSurvival: boolean;
  activeCameraMode: CameraMode;
  onResume: () => void;
  onToggleCameraMode: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onExit: () => void;
}

export const ArenaPauseModal: React.FC<ArenaPauseModalProps> = ({
  config,
  settings,
  isSurvival,
  activeCameraMode,
  onResume,
  onToggleCameraMode,
  onRestart,
  onToggleMute,
  onExit,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm rounded-2xl va-panel p-5 space-y-4"
      >
        <div className="text-center border-b border-white/10 pb-3">
          <h2 className="font-display text-3xl font-extrabold text-white leading-none">
            {isSurvival ? 'Survival Dijeda' : 'Pertandingan Dijeda'}
          </h2>
          <p className="text-xs text-slate-400 mt-1.5">
            {config.mode === 'pvp_p2p'
              ? 'Mode P2P tetap berjalan di latar belakang'
              : isSurvival
              ? 'Progres dunia Everreal Wilds otomatis tersimpan'
              : 'Simulasi dihentikan sementara'}
          </p>
        </div>

        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl va-btn-primary text-sm font-bold"
          >
            <Play className="w-4 h-4 fill-current" />
            {isSurvival ? 'Lanjutkan Survival' : 'Lanjutkan Pertandingan'}
          </button>

          {config.mode !== 'local_2p' && (
            <button
              onClick={onToggleCameraMode}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl va-btn-ghost text-sm font-semibold text-slate-100"
            >
              <Camera className="w-4 h-4" />
              Kamera: {activeCameraMode === 'third_person' ? 'Third-Person' : 'Classic Tactical'}
            </button>
          )}

          {config.mode !== 'pvp_p2p' && (
            <button
              onClick={onRestart}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl va-btn-ghost text-sm font-semibold text-white"
            >
              <RotateCcw className="w-4 h-4" />
              {isSurvival ? 'Buat Dunia Survival Baru' : 'Ulangi Pertandingan'}
            </button>
          )}

          <button
            onClick={onToggleMute}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl va-btn-ghost text-sm font-semibold text-slate-200"
          >
            {settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            {settings.muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
          </button>

          <button
            onClick={onExit}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 text-sm font-semibold text-red-300 hover:bg-red-500/20 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar ke Menu Utama
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
