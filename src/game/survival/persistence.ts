import { createInitialSurvivalState } from './simulation';
import { SurvivalWorldState } from './types';

export const SURVIVAL_SAVE_KEY = 'everreal_survival_save_v1';

export interface SavedSurvivalBundle {
  version: 1;
  savedAt: number;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  state: SurvivalWorldState;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function saveSurvivalProgress(
  state: SurvivalWorldState,
  playerX: number,
  playerZ: number,
  playerAngle: number
): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const bundle: SavedSurvivalBundle = {
      version: 1,
      savedAt: Date.now(),
      playerX,
      playerZ,
      playerAngle,
      state: {
        ...state,
        // Transient fields reset cleanly on save
        activeStationId: null,
        activeStationKind: null,
        nearestTarget: null,
        toasts: [],
        ghostBuild: { ...state.ghostBuild, active: false },
      },
    };
    storage.setItem(SURVIVAL_SAVE_KEY, JSON.stringify(bundle));
    return true;
  } catch {
    return false;
  }
}

export function loadSurvivalProgress(): SavedSurvivalBundle | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SURVIVAL_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSurvivalBundle;
    if (!parsed || parsed.version !== 1 || !parsed.state || !Array.isArray(parsed.state.nodes)) {
      return null;
    }
    const base = createInitialSurvivalState(parsed.state.seed || 2026);
    const mergedState: SurvivalWorldState = {
      ...base,
      ...parsed.state,
      vitals: { ...base.vitals, ...parsed.state.vitals },
      ghostBuild: { ...base.ghostBuild },
      toasts: [],
      activeStationId: null,
      activeStationKind: null,
      nearestTarget: null,
    };
    return {
      ...parsed,
      state: mergedState,
    };
  } catch {
    return null;
  }
}

export function clearSurvivalProgress(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SURVIVAL_SAVE_KEY);
  } catch {
    // Ignore
  }
}
