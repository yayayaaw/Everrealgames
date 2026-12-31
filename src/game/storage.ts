import { GameSettings, MatchResult, PlayerProgress } from './types';

const STORAGE_KEY = 'vanguard_arena_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  sfxVolume: 0.85,
  muted: false,
  graphicsQuality: 'medium',
  screenShake: false,
  showDamageNumbers: true,
  showFps: false,
  joystickSize: 1.0,
  buttonScale: 1.0,
  autoAim: true,
  haptics: true,
  localLayout: 'split',
  cameraMode: 'tactical',
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  playerName: 'Commander',
  credits: 100,
  unlockedHeroes: ['kuro', 'vesper', 'bastion'],
  selectedHeroId: 'kuro',
  selectedP2HeroId: 'vesper',
  selectedArenaId: 'obsidian_core',
  stats: {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    totalKills: 0,
    totalDeaths: 0,
    totalDamage: 0,
  },
  history: [],
  settings: DEFAULT_SETTINGS,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      stats: {
        ...DEFAULT_PROGRESS.stats,
        ...(parsed.stats ?? {}),
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
        ? parsed.unlockedHeroes
        : [...DEFAULT_PROGRESS.unlockedHeroes],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 25) : [],
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function recordMatchResult(progress: PlayerProgress, result: MatchResult): PlayerProgress {
  const isWin = result.winnerTeam === result.playerTeam;
  const isLoss = result.winnerTeam !== 'DRAW' && result.winnerTeam !== result.playerTeam;
  const playerStat = result.fighters.find((f) => f.isPlayer);

  const updated: PlayerProgress = {
    ...progress,
    credits: progress.credits + result.creditsEarned,
    stats: {
      matchesPlayed: progress.stats.matchesPlayed + 1,
      wins: progress.stats.wins + (isWin ? 1 : 0),
      losses: progress.stats.losses + (isLoss ? 1 : 0),
      totalKills: progress.stats.totalKills + (playerStat?.kills ?? 0),
      totalDeaths: progress.stats.totalDeaths + (playerStat?.deaths ?? 0),
      totalDamage: progress.stats.totalDamage + Math.round(playerStat?.damageDealt ?? 0),
    },
    history: [result, ...progress.history].slice(0, 25),
  };

  saveProgress(updated);
  return updated;
}

export function resetProgress(): PlayerProgress {
  const fresh = structuredClone(DEFAULT_PROGRESS);
  saveProgress(fresh);
  return fresh;
}
