import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Link2, Play, Radio, Users } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getArenaById } from '../game/data/arenas';
import { getHeroById } from '../game/data/characters';
import { generateRoomCode, P2PConnectionStatus, P2PSession } from '../game/p2p';
import { PlayerProgress } from '../game/types';

interface LobbyScreenProps {
  progress: PlayerProgress;
  p2pSession: P2PSession;
  onBack: () => void;
  onStartP2PMatch: (opts: { isHost: boolean; roomCode: string; hostHeroId: string; guestHeroId: string; arenaId: string }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  progress,
  p2pSession,
  onBack,
  onStartP2PMatch,
}) => {
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [offerToken, setOfferToken] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [generatedAnswer, setGeneratedAnswer] = useState('');
  const [status, setStatus] = useState<P2PConnectionStatus>(p2pSession.status);
  const [peerName, setPeerName] = useState('Menunggu teman...');
  const [peerHeroId, setPeerHeroId] = useState('vesper');
  const [peerReady, setPeerReady] = useState(false);
  const [selfReady, setSelfReady] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const startedRef = useRef(false);

  const selectedHero = getHeroById(progress.selectedHeroId);
  const selectedArena = getArenaById(progress.selectedArenaId);

  useEffect(() => {
    p2pSession.onStatusChange((s) => {
      setStatus(s);
      if (s === 'connected') {
        p2pSession.send({
          type: 'lobby_sync',
          heroId: progress.selectedHeroId,
          arenaId: progress.selectedArenaId,
          playerName: progress.playerName,
          ready: selfReady,
        });
      }
    });

    p2pSession.onMessage((msg) => {
      if (msg.type === 'lobby_sync') {
        setPeerName(msg.playerName);
        setPeerHeroId(msg.heroId);
        setPeerReady(msg.ready);
      } else if (msg.type === 'start_match' && !startedRef.current) {
        startedRef.current = true;
        onStartP2PMatch({
          isHost: false,
          roomCode: p2pSession.roomCode,
          hostHeroId: msg.hostHeroId,
          guestHeroId: msg.guestHeroId,
          arenaId: msg.arenaId,
        });
      }
    });
  }, [p2pSession, progress.selectedHeroId, progress.selectedArenaId, progress.playerName, selfReady, onStartP2PMatch]);

  const handleCreateRoom = async () => {
    soundEngine.playClick();
    setErrorMsg(null);
    const code = generateRoomCode();
    setRoomCode(code);
    const token = await p2pSession.hostRoom(code, {
      heroId: progress.selectedHeroId,
      arenaId: progress.selectedArenaId,
      playerName: progress.playerName,
    });
    setOfferToken(token);
  };

  const handleJoinRoom = async () => {
    soundEngine.playClick();
    setErrorMsg(null);
    const raw = joinInput.trim();
    if (!raw) return;
    try {
      if (raw.startsWith('VG1:')) {
        const res = await p2pSession.joinByInviteToken(raw);
        soundEngine.playConfirm();
        setGeneratedAnswer(res.answerToken);
        setRoomCode(res.roomCode);
        setPeerName(res.hostMeta.playerName);
        setPeerHeroId(res.hostMeta.heroId);
      } else {
        p2pSession.joinByRoomCodeLocal(raw);
      }
    } catch {
      soundEngine.playError();
      setErrorMsg('Kode Room atau Token Undangan tidak valid.');
    }
  };

  const handleAcceptAnswer = async () => {
    soundEngine.playClick();
    setErrorMsg(null);
    try {
      await p2pSession.acceptAnswerToken(answerInput);
      soundEngine.playConfirm();
    } catch {
      soundEngine.playError();
      setErrorMsg('Kode Balasan tidak valid.');
    }
  };

  const toggleReady = () => {
    const next = !selfReady;
    if (next) soundEngine.playConfirm();
    else soundEngine.playClick();
    setSelfReady(next);
    p2pSession.send({
      type: 'lobby_sync',
      heroId: progress.selectedHeroId,
      arenaId: progress.selectedArenaId,
      playerName: progress.playerName,
      ready: next,
    });
  };

  const handleHostStart = () => {
    if (status !== 'connected') return;
    startedRef.current = true;
    p2pSession.send({
      type: 'start_match',
      hostHeroId: progress.selectedHeroId,
      guestHeroId: peerHeroId,
      arenaId: progress.selectedArenaId,
    });
    onStartP2PMatch({
      isHost: true,
      roomCode: p2pSession.roomCode,
      hostHeroId: progress.selectedHeroId,
      guestHeroId: peerHeroId,
      arenaId: progress.selectedArenaId,
    });
  };

  const copyText = (key: string, text: string) => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#060709] safe-area-pad px-4 sm:px-8 py-2.5 sm:py-4 overflow-hidden">
      <header className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              p2pSession.close();
              onBack();
            }}
            aria-label="Kembali"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-white leading-none uppercase tracking-wide">
              Lobby PvP & Undangan Teman
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Koneksi langsung Peer-to-Peer WebRTC tanpa login atau server tambahan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1015] border border-white/10">
          <button
            onClick={() => {
              soundEngine.playClick();
              setTab('host');
            }}
            className={`min-h-[36px] px-4 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'host' ? 'bg-slate-100 text-[#07080A] shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Buat Room
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setTab('join');
            }}
            className={`min-h-[36px] px-4 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'join' ? 'bg-slate-100 text-[#07080A] shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Gabung Room
          </button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-4 py-3 min-h-0">
        {/* Left: Room Connection Setup */}
        <div className="col-span-7 rounded-2xl va-panel p-4 flex flex-col justify-between min-h-0 overflow-y-auto">
          {tab === 'host' ? (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-4 py-3">
                <div>
                  <div className="text-[11px] text-slate-400">Kode Room Singkat (Tab Lokal)</div>
                  <div className="font-mono-num text-2xl font-bold text-white tracking-[0.22em] mt-0.5">
                    {status === 'idle' ? '------' : roomCode}
                  </div>
                </div>
                <button
                  onClick={handleCreateRoom}
                  className="min-h-[42px] flex items-center gap-2 rounded-xl va-btn-primary px-4 py-2 text-xs font-bold whitespace-nowrap"
                >
                  <Radio className="w-4 h-4" />
                  {status === 'idle' ? 'Buat Room Baru' : 'Buat Ulang Room'}
                </button>
              </div>

              {offerToken && (
                <div className="space-y-2.5 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-semibold">
                      1. Salin Token Undangan WebRTC
                    </span>
                    <button
                      onClick={() => copyText('offer', offerToken)}
                      className="flex items-center gap-1.5 text-slate-200 hover:text-white font-semibold"
                    >
                      {copied === 'offer' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'offer' ? 'Tersalin' : 'Salin Token'}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={offerToken}
                    rows={2}
                    className="w-full rounded-xl bg-black/55 border border-white/10 p-2.5 text-[11px] font-mono-num text-slate-300 resize-none outline-none"
                  />

                  <div className="text-xs text-slate-200 font-semibold pt-1">
                    2. Tempel Kode Balasan dari Teman
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder="Tempel kode VG2:... dari teman"
                      className="flex-1 rounded-xl bg-black/55 border border-white/15 px-3 py-2 text-xs font-mono-num text-white outline-none focus:border-slate-300"
                    />
                    <button
                      onClick={handleAcceptAnswer}
                      className="min-h-[40px] rounded-xl va-btn-ghost px-4 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Hubungkan
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="text-xs text-slate-300 font-medium">
                Masukkan Kode Room 6-Huruf (tab sama) atau Token Undangan VG1:... (perangkat berbeda)
              </div>
              <div className="flex gap-2">
                <input
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="Contoh: A7K9P2 atau VG1:..."
                  className="flex-1 rounded-xl bg-black/55 border border-white/15 px-3 py-2.5 text-xs font-mono-num text-white outline-none focus:border-slate-300"
                />
                <button
                  onClick={handleJoinRoom}
                  className="min-h-[42px] flex items-center gap-1.5 rounded-xl va-btn-primary px-4 text-xs font-bold whitespace-nowrap"
                >
                  <Link2 className="w-4 h-4" />
                  Gabung
                </button>
              </div>

              {generatedAnswer && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-medium">
                      Kirim Kode Balasan ini ke Host untuk membuka jalur P2P:
                    </span>
                    <button
                      onClick={() => copyText('answer', generatedAnswer)}
                      className="flex items-center gap-1 text-slate-200 hover:text-white font-semibold"
                    >
                      {copied === 'answer' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'answer' ? 'Tersalin' : 'Salin Balasan'}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={generatedAnswer}
                    rows={2}
                    className="w-full rounded-xl bg-black/55 border border-white/10 p-2.5 text-[11px] font-mono-num text-slate-300 resize-none outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {errorMsg && <div className="text-xs text-red-400 pt-2">{errorMsg}</div>}

          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Status Koneksi:{' '}
              <strong className={status === 'connected' ? 'text-emerald-400' : 'text-slate-200'}>
                {status === 'connected'
                  ? `Terhubung P2P (${p2pSession.transport === 'webrtc' ? 'WebRTC' : 'Lokal'})`
                  : status === 'hosting_waiting'
                  ? 'Menunggu Pemain Bergabung...'
                  : status === 'guest_offer_parsed'
                  ? 'Menunggu Konfirmasi Host...'
                  : 'Belum Terhubung'}
              </strong>
            </span>
            {status === 'connected' && (
              <span className="font-mono-num text-slate-300">Ping {p2pSession.latencyMs}ms</span>
            )}
          </div>
        </div>

        {/* Right: Players & Match Launch */}
        <div className="col-span-5 rounded-2xl va-panel p-4 flex flex-col justify-between min-h-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs text-slate-300 font-medium">Arena · {selectedArena.name}</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>

            {/* Slot 1: Self */}
            <div className="flex items-center justify-between rounded-xl border border-white/20 bg-white/[0.04] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={selectedHero.portrait}
                  alt={selectedHero.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{progress.playerName} (Anda)</div>
                  <div className="text-xs text-slate-400 truncate">{selectedHero.name} · {selectedHero.role}</div>
                </div>
              </div>
              <span className={`text-xs font-semibold shrink-0 ${selfReady ? 'text-emerald-400' : 'text-slate-400'}`}>
                {selfReady ? 'Siap' : 'Standby'}
              </span>
            </div>

            {/* Slot 2: Peer */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 p-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getHeroById(peerHeroId).portrait}
                  alt={peerName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-white/10 opacity-85 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{peerName}</div>
                  <div className="text-xs text-slate-400 truncate">
                    {status === 'connected' ? `${getHeroById(peerHeroId).name} · Lawan P2P` : 'Belum terhubung'}
                  </div>
                </div>
              </div>
              <span className={`text-xs font-semibold shrink-0 ${peerReady ? 'text-emerald-400' : 'text-slate-500'}`}>
                {status === 'connected' ? (peerReady ? 'Siap' : 'Menunggu') : 'Kosong'}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-3">
            <button
              disabled={status !== 'connected'}
              onClick={toggleReady}
              className={`flex-1 min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                status !== 'connected'
                  ? 'border-white/10 text-slate-500 cursor-not-allowed'
                  : selfReady
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'va-btn-ghost text-white'
              }`}
            >
              {selfReady ? 'Batal Siap' : 'Tandai Siap'}
            </button>

            {tab === 'host' && (
              <button
                disabled={status !== 'connected'}
                onClick={handleHostStart}
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                  status === 'connected'
                    ? 'va-btn-primary'
                    : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Mulai Duel P2P
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
