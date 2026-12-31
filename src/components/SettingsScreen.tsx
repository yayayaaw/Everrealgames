import React, { useState } from 'react';
import { ArrowLeft, Camera, Trash2 } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { CameraMode, GameSettings, GraphicsQuality } from '../game/types';
import { TacticalSlider, TacticalSwitch } from './ui/TacticalPrimitives';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onResetAllData: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdate,
  onResetAllData,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const toggle = (key: keyof GameSettings) => {
    soundEngine.playClick();
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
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
            <h1 className="font-display text-2xl font-bold text-white leading-none uppercase tracking-wide">
              Pengaturan Game
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Kalibrasi audio, optimasi grafis 3D, mode kamera, dan sensitivitas kontrol layar sentuh
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-4 py-3 min-h-0 overflow-y-auto">
        {/* Audio Section */}
        <div className="col-span-4 rounded-2xl va-panel p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="border-b border-white/10 pb-2">
              <h2 className="font-display text-xl font-bold text-white leading-none">Suara & Audio</h2>
              <p className="text-[11px] text-slate-400 mt-1">Sintesis efek suara aksi & lingkungan</p>
            </div>

            <TacticalSwitch
              checked={settings.muted}
              onChange={() => toggle('muted')}
              label="Bisukan Semua Suara"
              description="Matikan seluruh output audio permainan"
            />

            <TacticalSlider
              label="Volume Utama"
              value={settings.masterVolume}
              min={0}
              max={1}
              step={0.05}
              displayValue={`${Math.round(settings.masterVolume * 100)}%`}
              onChange={(v) => onUpdate({ ...settings, masterVolume: v })}
            />

            <TacticalSlider
              label="Efek Pertarungan & Alam (SFX)"
              value={settings.sfxVolume}
              min={0}
              max={1}
              step={0.05}
              displayValue={`${Math.round(settings.sfxVolume * 100)}%`}
              onChange={(v) => onUpdate({ ...settings, sfxVolume: v })}
            />
          </div>

          <div className="pt-2 border-t border-white/8 text-[11px] text-slate-500">
            Audio disintesis real-time tanpa membebani memori unduhan.
          </div>
        </div>

        {/* Graphics Section */}
        <div className="col-span-4 rounded-2xl va-panel p-4 space-y-3.5">
          <div className="border-b border-white/10 pb-2">
            <h2 className="font-display text-xl font-bold text-white leading-none">Grafis & Kamera</h2>
            <p className="text-[11px] text-slate-400 mt-1">Preset performa WebGL & sudut pandang</p>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-300">Kualitas Render Perangkat</div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdate({ ...settings, graphicsQuality: q });
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    settings.graphicsQuality === q
                      ? 'bg-slate-100 text-[#07080A] shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {q === 'low' ? 'Ringan' : q === 'medium' ? 'Sedang' : 'Tinggi'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Camera className="w-3.5 h-3.5 text-slate-400" />
              <span>Mode Kamera Pertandingan</span>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {(
                [
                  { id: 'tactical', label: 'Classic Tactical' },
                  { id: 'third_person', label: 'Third-Person' },
                ] as { id: CameraMode; label: string }[]
              ).map((cam) => (
                <button
                  key={cam.id}
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdate({ ...settings, cameraMode: cam.id });
                  }}
                  className={`min-h-[36px] rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                    settings.cameraMode === cam.id
                      ? 'bg-slate-100 text-[#07080A] shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              {settings.cameraMode === 'third_person'
                ? 'Kamera mengikuti dari belakang karakter (geser layar untuk putar).'
                : 'Sudut pandang taktis dari atas arena klasik.'}
            </p>
          </div>

          <div className="pt-1 border-t border-white/8 space-y-1">
            <TacticalSwitch
              checked={settings.showDamageNumbers}
              onChange={() => toggle('showDamageNumbers')}
              label="Tampilkan Angka Damage"
            />
            <TacticalSwitch
              checked={settings.showFps}
              onChange={() => toggle('showFps')}
              label="Tampilkan Penghitung FPS"
            />
          </div>
        </div>

        {/* Controls & Storage Section */}
        <div className="col-span-4 rounded-2xl va-panel p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3.5">
            <div className="border-b border-white/10 pb-2">
              <h2 className="font-display text-xl font-bold text-white leading-none">Kontrol & Data</h2>
              <p className="text-[11px] text-slate-400 mt-1">Ergonomi joystick sentuh & penyimpanan lokal</p>
            </div>

            <TacticalSlider
              label="Ukuran Joystick Virtual"
              value={settings.joystickSize}
              min={0.8}
              max={1.3}
              step={0.05}
              displayValue={`${Math.round(settings.joystickSize * 100)}%`}
              onChange={(v) => onUpdate({ ...settings, joystickSize: v })}
            />

            <TacticalSlider
              label="Skala Tombol Skill"
              value={settings.buttonScale}
              min={0.8}
              max={1.3}
              step={0.05}
              displayValue={`${Math.round(settings.buttonScale * 100)}%`}
              onChange={(v) => onUpdate({ ...settings, buttonScale: v })}
            />

            <div className="pt-1 border-t border-white/8 space-y-1">
              <TacticalSwitch
                checked={settings.autoAim}
                onChange={() => toggle('autoAim')}
                label="Bantuan Bidik Otomatis"
              />
              <TacticalSwitch
                checked={settings.haptics}
                onChange={() => toggle('haptics')}
                label="Getaran Haptik Sentuhan"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-white/10">
            {!confirmReset ? (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmReset(true);
                }}
                className="w-full min-h-[40px] flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-semibold text-red-300 hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Semua Progres Lokal
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    soundEngine.playConfirm();
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="flex-1 min-h-[40px] rounded-xl bg-red-500 text-xs font-bold text-white hover:bg-red-400 transition-colors"
                >
                  Ya, Hapus Data
                </button>
                <button
                  onClick={() => {
                    soundEngine.playBack();
                    setConfirmReset(false);
                  }}
                  className="flex-1 min-h-[40px] rounded-xl va-btn-ghost text-xs font-semibold text-slate-200"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
