import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArenaScreen } from './components/ArenaScreen';
import { ArenaSelectScreen } from './components/ArenaSelectScreen';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LoadingScreen } from './components/LoadingScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { MainMenu } from './components/MainMenu';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { OpeningScreen } from './components/OpeningScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { soundEngine } from './game/audio';
import { P2PSession } from './game/p2p';
import { loadProgress, recordMatchResult, resetProgress, saveProgress } from './game/storage';
import { SURVIVAL_WORLD_ID } from './game/survivalWorld';
import {
  BotDifficulty,
  CameraMode,
  GameSettings,
  MatchConfig,
  MatchResult,
  PlayerProgress,
  ScreenId,
} from './game/types';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [introPhase, setIntroPhase] = useState<'opening' | 'loading' | 'ready'>('opening');
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);
  const [matchNonce, setMatchNonce] = useState(0);
  const [lastResult, setLastResult] = useState<MatchResult | null>(null);
  const p2pSessionRef = useRef<P2PSession>(new P2PSession());

  useEffect(() => {
    soundEngine.updateSettings(progress.settings);
    saveProgress(progress);
  }, [progress]);

  const navigate = (next: ScreenId) => {
    if (next === 'menu') {
      soundEngine.playBack();
    } else {
      soundEngine.playPageOpen();
    }
    setScreen(next);
  };

  const handleUpdateName = (playerName: string) => {
    soundEngine.playConfirm();
    setProgress((prev) => ({ ...prev, playerName }));
  };

  const handleSelectHero = (heroId: string, slot: 1 | 2) => {
    soundEngine.playHeroCue(heroId);
    soundEngine.playConfirm();
    setProgress((prev) => ({
      ...prev,
      selectedHeroId: slot === 1 ? heroId : prev.selectedHeroId,
      selectedP2HeroId: slot === 2 ? heroId : prev.selectedP2HeroId,
    }));
  };

  const handleUnlockHero = (heroId: string, cost: number) => {
    setProgress((prev) => {
      if (prev.credits < cost || prev.unlockedHeroes.includes(heroId)) {
        soundEngine.playError();
        return prev;
      }
      soundEngine.playUnlock();
      return {
        ...prev,
        credits: prev.credits - cost,
        unlockedHeroes: [...prev.unlockedHeroes, heroId],
        selectedHeroId: heroId,
      };
    });
  };

  const handleSelectArena = (arenaId: string) => {
    soundEngine.playConfirm();
    setProgress((prev) => ({ ...prev, selectedArenaId: arenaId }));
  };

  const handleUpdateSettings = (settings: GameSettings) => {
    setProgress((prev) => ({ ...prev, settings }));
  };

  const handleToggleMute = () => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  };

  const handleUpdateCameraMode = (cameraMode: CameraMode) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, cameraMode },
    }));
  };

  const startBotMatch = (mode: 'solo_1v1' | 'solo_3v3', difficulty: BotDifficulty) => {
    soundEngine.playConfirm();
    setActiveMatchConfig({
      mode,
      difficulty,
      heroId: progress.selectedHeroId,
      p2HeroId: progress.selectedP2HeroId,
      arenaId: progress.selectedArenaId,
      durationSeconds: 180,
      targetKills: mode === 'solo_3v3' ? 10 : 5,
    });
    setMatchNonce((n) => n + 1);
    setScreen('arena');
  };

  const startLocal2P = () => {
    soundEngine.playConfirm();
    setActiveMatchConfig({
      mode: 'local_2p',
      difficulty: 'normal',
      heroId: progress.selectedHeroId,
      p2HeroId: progress.selectedP2HeroId,
      arenaId: progress.selectedArenaId,
      durationSeconds: 180,
      targetKills: 5,
    });
    setMatchNonce((n) => n + 1);
    setScreen('arena');
  };

  const startSurvival = () => {
    soundEngine.playConfirm();
    setActiveMatchConfig({
      mode: 'survival',
      difficulty: 'normal',
      heroId: progress.selectedHeroId,
      p2HeroId: progress.selectedP2HeroId,
      arenaId: SURVIVAL_WORLD_ID,
      durationSeconds: 0,
      targetKills: 0,
    });
    setMatchNonce((n) => n + 1);
    setScreen('arena');
  };

  const startP2PMatch = (opts: {
    isHost: boolean;
    roomCode: string;
    hostHeroId: string;
    guestHeroId: string;
    arenaId: string;
  }) => {
    soundEngine.playConfirm();
    setActiveMatchConfig({
      mode: 'pvp_p2p',
      difficulty: 'normal',
      heroId: opts.hostHeroId,
      p2HeroId: opts.guestHeroId,
      arenaId: opts.arenaId,
      durationSeconds: 180,
      targetKills: 5,
      isHost: opts.isHost,
      roomCode: opts.roomCode,
    });
    setMatchNonce((n) => n + 1);
    setScreen('arena');
  };

  const handleFinishMatch = (result: MatchResult) => {
    setProgress((prev) => recordMatchResult(prev, result));
    setLastResult(result);
    setScreen('results');
  };

  return (
    <LandscapeGuard>
      {introPhase !== 'ready' ? (
        <AnimatePresence mode="wait">
          {introPhase === 'opening' ? (
            <OpeningScreen
              key="intro-opening"
              onProceed={() => {
                soundEngine.playPageOpen();
                setIntroPhase('loading');
              }}
            />
          ) : (
            <LoadingScreen
              key="intro-loading"
              onComplete={() => {
                soundEngine.playConfirm();
                setIntroPhase('ready');
              }}
            />
          )}
        </AnimatePresence>
      ) : (
        <div className="relative w-full h-full overflow-hidden bg-[#060709]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={screen === 'arena' ? `arena-${matchNonce}` : screen}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 w-full h-full bg-[#060709] will-change-[transform,opacity]"
            >
              {screen === 'menu' && (
                <MainMenu
                  progress={progress}
                  onNavigate={navigate}
                  onQuickPlay={() => startBotMatch('solo_3v3', 'normal')}
                  onUpdateName={handleUpdateName}
                />
              )}

              {screen === 'modes' && (
                <ModeSelectScreen
                  onBack={() => navigate('menu')}
                  onStartBotMatch={startBotMatch}
                  onOpenLobby={() => navigate('lobby')}
                  onStartLocal2P={startLocal2P}
                  onStartSurvival={startSurvival}
                />
              )}

              {screen === 'characters' && (
                <CharacterSelectScreen
                  progress={progress}
                  onBack={() => navigate('menu')}
                  onSelectHero={handleSelectHero}
                  onUnlockHero={handleUnlockHero}
                />
              )}

              {screen === 'arenas' && (
                <ArenaSelectScreen
                  selectedArenaId={progress.selectedArenaId}
                  onBack={() => navigate('menu')}
                  onSelectArena={handleSelectArena}
                />
              )}

              {screen === 'lobby' && (
                <LobbyScreen
                  progress={progress}
                  p2pSession={p2pSessionRef.current}
                  onBack={() => navigate('modes')}
                  onStartP2PMatch={startP2PMatch}
                />
              )}

              {screen === 'arena' && activeMatchConfig && (
                <ArenaScreen
                  key={matchNonce}
                  config={activeMatchConfig}
                  playerName={progress.playerName}
                  settings={progress.settings}
                  p2pSession={p2pSessionRef.current}
                  onToggleMute={handleToggleMute}
                  onUpdateCameraMode={handleUpdateCameraMode}
                  onFinishMatch={handleFinishMatch}
                  onExitToMenu={() => navigate('menu')}
                />
              )}

              {screen === 'results' && lastResult && (
                <ResultsScreen
                  result={lastResult}
                  onPlayAgain={() => {
                    soundEngine.playConfirm();
                    if (activeMatchConfig) {
                      setMatchNonce((n) => n + 1);
                      setScreen('arena');
                    } else {
                      navigate('modes');
                    }
                  }}
                  onMainMenu={() => navigate('menu')}
                />
              )}

              {screen === 'settings' && (
                <SettingsScreen
                  settings={progress.settings}
                  onUpdate={handleUpdateSettings}
                  onResetAllData={() => {
                    soundEngine.playBack();
                    setProgress(resetProgress());
                  }}
                  onBack={() => navigate('menu')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </LandscapeGuard>
  );
}
