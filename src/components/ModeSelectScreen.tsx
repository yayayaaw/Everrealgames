import React, { useState } from 'react';
import { ArrowLeft, Bot, Compass, Cpu, Play, Smartphone, Users, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundEngine } from '../game/audio';
import { BotDifficulty, GameModeId } from '../game/types';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface ModeSelectScreenProps {
  onBack: () => void;
  onStartBotMatch: (mode: 'solo_1v1' | 'solo_3v3', difficulty: BotDifficulty) => void;
  onOpenLobby: () => void;
  onStartLocal2P: () => void;
  onStartSurvival: () => void;
}

const ModeSchematic: React.FC<{ id: GameModeId }> = ({ id }) => {
  if (id === 'solo_3v3') {
    return (
      <svg viewBox="0 0 48 32" className="w-11 h-7 text-slate-300 shrink-0" aria-hidden="true">
        <circle cx="10" cy="10" r="3" fill="currentColor" />
        <circle cx="8" cy="22" r="3" fill="currentColor" />
        <circle cx="18" cy="16" r="3" fill="currentColor" />
        <line x1="24" y1="4" x2="24" y2="28" stroke="currentColor" strokeOpacity="0.3" strokeDasharray="2 2" />
        <circle cx="38" cy="10" r="3" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <circle cx="40" cy="22" r="3" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <circle cx="30" cy="16" r="3" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </svg>
    );
  }
  if (id === 'solo_1v1') {
    return (
      <svg viewBox="0 0 48 32" className="w-11 h-7 text-slate-300 shrink-0" aria-hidden="true">
        <circle cx="13" cy="16" r="4" fill="currentColor" />
        <line x1="20" y1="16" x2="28" y2="16" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="35" cy="16" r="4" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </svg>
    );
  }
  if (id === 'pvp_p2p') {
    return (
      <svg viewBox="0 0 48 32" className="w-11 h-7 text-amber-300 shrink-0" aria-hidden="true">
        <rect x="6" y="8" width="12" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="30" y="8" width="12" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path d="M18 16h12" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
      </svg>
    );
  }
  if (id === 'local_2p') {
    return (
      <svg viewBox="0 0 48 32" className="w-11 h-7 text-emerald-300 shrink-0" aria-hidden="true">
        <rect x="6" y="6" width="36" height="20" rx="3" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <line x1="24" y1="6" x2="24" y2="26" stroke="currentColor" strokeOpacity="0.5" />
        <circle cx="15" cy="16" r="3" fill="currentColor" />
        <circle cx="33" cy="16" r="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 32" className="w-11 h-7 text-emerald-300 shrink-0" aria-hidden="true">
      <path d="M4 24l10-12 7 7 8-11 15 16H4z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="36" cy="8" r="2.5" fill="currentColor" />
    </svg>
  );
};

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  onBack,
  onStartBotMatch,
  onOpenLobby,
  onStartLocal2P,
  onStartSurvival,
}) => {
  const isOnline = useOnlineStatus();
  const [selectedMode, setSelectedMode] = useState<GameModeId>('solo_3v3');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('normal');

  const handleLaunch = () => {
    if (selectedMode === 'solo_1v1' || selectedMode === 'solo_3v3') {
      onStartBotMatch(selectedMode, difficulty);
    } else if (selectedMode === 'pvp_p2p') {
      onOpenLobby();
    } else if (selectedMode === 'survival') {
      onStartSurvival();
    } else {
      onStartLocal2P();
    }
  };

  const modes: {
    id: GameModeId;
    title: string;
    subtitle: string;
    detail: string;
    specs: { format: string; target: string; pace: string };
    offlineReady: boolean;
    spanFull?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'solo_3v3',
      title: 'Skirmish 3v3 vs Bot',
      subtitle: 'Pertempuran Tim · Turret & Rune',
      detail: 'Bertarung bersama 2 rekan AI melawan 3 bot AI. Hancurkan Core Turret atau raih 10 eliminasi.',
      specs: { format: '3 vs 3 Tim', target: '10 Eliminasi / Core', pace: '180 Detik' },
      offlineReady: true,
      icon: <Cpu className="w-4 h-4 text-slate-200" />,
    },
    {
      id: 'solo_1v1',
      title: 'Duel 1v1 vs Bot',
      subtitle: 'Pertarungan Murni · 5 Eliminasi',
      detail: 'Uji mekanik hero satu lawan satu melawan bot AI adaptif tanpa gangguan jalur lain.',
      specs: { format: '1 vs 1 Duel', target: '5 Eliminasi', pace: '180 Detik' },
      offlineReady: true,
      icon: <Bot className="w-4 h-4 text-slate-200" />,
    },
    {
      id: 'pvp_p2p',
      title: 'PvP Bersama Teman',
      subtitle: 'Room & Kode Undangan · P2P',
      detail: 'Buat room dan undang teman via koneksi Peer-to-Peer langsung tanpa login atau server khusus.',
      specs: { format: '1 vs 1 Online', target: '5 Eliminasi', pace: 'WebRTC P2P' },
      offlineReady: false,
      icon: <Users className="w-4 h-4 text-amber-300" />,
    },
    {
      id: 'local_2p',
      title: 'Local Multiplayer',
      subtitle: '1 Perangkat · Layar Sentuh & Keyboard',
      detail: 'Bermain berdua pada satu HP/Tablet atau satu PC dengan kontrol terpisah P1 dan P2.',
      specs: { format: '2 Pemain Lokal', target: '5 Eliminasi', pace: 'Layar Tunggal' },
      offlineReady: true,
      icon: <Smartphone className="w-4 h-4 text-emerald-300" />,
    },
    {
      id: 'survival',
      title: 'SURVIVAL · EVERREAL WILDS',
      subtitle: 'Open World 360m × 360m · Bangun Rumah & Bertani',
      detail: 'Jelajahi hutan lebat, sungai jernih, danau, pegunungan, serta padang ternak. Tebang kayu, cangkul lahan, pelihara sapi/domba, dan bangun rumah beserta interiornya.',
      specs: { format: 'Eksplorasi Bebas', target: 'Bangun & Bertahan', pace: 'Auto-Save Lokal' },
      offlineReady: true,
      spanFull: true,
      icon: <Compass className="w-4 h-4 text-emerald-300" />,
    },
  ];

  const activeModeObj = modes.find((m) => m.id === selectedMode) ?? modes[0];
  const isBotMode = selectedMode === 'solo_1v1' || selectedMode === 'solo_3v3';

  return (
    <div className="w-full h-full flex flex-col bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
      {/* Header */}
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
            <h1 className="font-display text-2xl font-bold text-white leading-none tracking-wide uppercase">
              Pilihan Mode Permainan
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Pilih format pertempuran arena, duel teman, atau ekspedisi dunia terbuka Survival
            </p>
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <WifiOff className="w-3.5 h-3.5" />
            Offline — Mode Lokal & Survival Aktif
          </div>
        )}
      </header>

      {/* Content Grid */}
      <div className="flex-1 grid grid-cols-12 gap-4 py-3 min-h-0">
        <div className="col-span-8 grid grid-cols-2 gap-3 overflow-y-auto pr-1">
          {modes.map((m) => {
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedMode(m.id);
                }}
                className={`text-left rounded-2xl p-3.5 flex flex-col justify-between ${
                  m.spanFull ? 'col-span-2' : ''
                } ${active ? 'va-card-active' : 'va-card'}`}
              >
                <div className="w-full">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                        {m.icon}
                      </div>
                      <span className="text-[11px] font-medium text-slate-400">
                        {m.offlineReady ? 'Offline Siap' : 'P2P / Tab'} · {m.specs.format}
                      </span>
                    </div>
                    <ModeSchematic id={m.id} />
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mt-2.5 leading-tight">
                    {m.title}
                  </h2>
                  <div className="text-xs text-slate-300 font-medium mt-0.5">{m.subtitle}</div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
                    {m.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Tactical Briefing Panel */}
        <div className="col-span-4 rounded-2xl va-panel p-4 flex flex-col justify-between min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedMode}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3.5 overflow-y-auto pr-0.5"
            >
              <div>
                <div className="text-[11px] text-slate-400">Ringkasan Mode</div>
                <div className="font-display text-2xl font-bold text-white leading-tight mt-0.5">
                  {activeModeObj.title}
                </div>
              </div>

              {/* Structured Spec Strip */}
              <div className="grid grid-cols-3 gap-2 border-y border-white/10 py-2.5 text-[11px]">
                <div>
                  <div className="text-slate-500">Format</div>
                  <div className="font-semibold text-slate-100 mt-0.5 truncate">{activeModeObj.specs.format}</div>
                </div>
                <div>
                  <div className="text-slate-500">Objektif</div>
                  <div className="font-semibold text-slate-100 mt-0.5 truncate">{activeModeObj.specs.target}</div>
                </div>
                <div>
                  <div className="text-slate-500">Durasi</div>
                  <div className="font-mono-num font-semibold text-slate-100 mt-0.5 truncate">{activeModeObj.specs.pace}</div>
                </div>
              </div>

              {isBotMode ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Tingkat Kecerdasan Bot AI
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
                    {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => {
                          soundEngine.playClick();
                          setDifficulty(lvl);
                        }}
                        className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                          difficulty === lvl
                            ? 'bg-slate-100 text-[#07080A] shadow-sm'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lvl === 'easy' ? 'Mudah' : lvl === 'normal' ? 'Normal' : 'Sulit'}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {difficulty === 'easy'
                      ? 'Bot bergerak santai, jarang menghindar, cocok untuk pemanasan dan uji kombo.'
                      : difficulty === 'normal'
                      ? 'Bot melakukan kiting jarak aman, mundur saat HP kritis, dan menghindari proyektil.'
                      : 'Bot agresif, mengincar Power Rune, memprediksi arah tembakan, dan merangkai kombo skill.'}
                  </p>
                </div>
              ) : selectedMode === 'survival' ? (
                <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <div className="font-semibold text-white">Fitur Dunia Everreal Wilds</div>
                  <div className="space-y-1.5 text-slate-400">
                    <p>· Tebang kayu, tambang batu/besi, petik buah, serta isi kantung air di sungai & danau.</p>
                    <p>· Cangkul lahan untuk bertani, perah susu sapi, cukur wol domba, dan masak di tungku.</p>
                    <p>· Bangun rumah lengkap dengan pintu buka-tutup, tempat tidur, lemari penyimpanan, dan siklus siang–malam tersimpan otomatis.</p>
                  </div>
                </div>
              ) : selectedMode === 'pvp_p2p' ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Anda akan masuk ke Lobby PvP untuk membuat Room dengan Kode Undangan atau bergabung ke Room teman tanpa login maupun server tambahan.
                </p>
              ) : (
                <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <div className="font-semibold text-white">Kontrol 2 Pemain Lokal</div>
                  <div className="space-y-1 text-slate-400">
                    <p>· Layar Sentuh: Joystick P1 di sisi kiri, kontrol P2 di sisi kanan.</p>
                    <p>· Keyboard: P1 (WASD + J/K/L/Spasi), P2 (Panah + 1/2/3/Enter).</p>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <button
            onClick={handleLaunch}
            className="mt-3 w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl va-btn-primary px-4 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            {selectedMode === 'pvp_p2p'
              ? 'Buka Lobby PvP'
              : selectedMode === 'survival'
              ? 'Masuk Dunia Survival'
              : 'Lanjut ke Pertempuran'}
          </button>
        </div>
      </div>
    </div>
  );
};
