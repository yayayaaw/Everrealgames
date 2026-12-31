import { computeOpenWorldHeight, SURVIVAL_WORLD_HALF_EXTENT } from './survival/biomes';
import { ArenaMap } from './types';

export const SURVIVAL_WORLD_ID = 'survival_frontier';
export const SURVIVAL_WORLD_SIZE_PX = 14400; // 360m x 360m open world expanse at WORLD_SCALE = 1/40
export const SURVIVAL_WORLD_HALF_METERS = SURVIVAL_WORLD_HALF_EXTENT;

export interface SurvivalStructureBlueprint {
  id: string;
  category: 'foundation' | 'wall' | 'beacon' | 'workbench' | 'storage';
  name: string;
  footprintRadius: number;
}

export interface PlacedWorldObject {
  id: string;
  blueprintId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  health: number;
  maxHealth: number;
}

export interface ResourceNodeEntity {
  id: string;
  kind: 'alloy_vein' | 'basalt_cluster' | 'energy_shard';
  x: number;
  y: number;
  z: number;
  remaining: number;
}

export interface TerritoryZone {
  id: string;
  name: string;
  centerX: number;
  centerZ: number;
  radius: number;
  claimed: boolean;
}

export interface SurvivalSandboxLayer {
  seed: number;
  placedObjects: PlacedWorldObject[];
  resourceNodes: ResourceNodeEntity[];
  territories: TerritoryZone[];
  discoveredDistanceMeters: number;
  buildingModeEnabled: boolean;
}

export function createInitialSurvivalLayer(seed = 2026): SurvivalSandboxLayer {
  return {
    seed,
    placedObjects: [],
    resourceNodes: [],
    territories: [],
    discoveredDistanceMeters: 0,
    buildingModeEnabled: false,
  };
}

export function getSurvivalGroundHeightAtWorld(wx: number, wz: number): number {
  return computeOpenWorldHeight(wx, wz);
}

/**
 * Shared ground elevation lookup for both gameplay physics and 3D rendering.
 * Returns Y in Three.js world meters.
 */
export function getGroundHeightAtWorld(arenaId: string, wx: number, wz: number): number {
  if (arenaId === SURVIVAL_WORLD_ID) {
    return getSurvivalGroundHeightAtWorld(wx, wz);
  }
  return 0;
}

export const SURVIVAL_WORLD_MAP: ArenaMap = {
  id: SURVIVAL_WORLD_ID,
  name: 'Everreal Wilds',
  subtitle: 'Dunia Terbuka Survival',
  description:
    'Hamparan alam liar 360m × 360m berisi hutan lebat, sungai jernih, danau, padang ternak, pegunungan batu, serta lahan bebas membangun rumah.',
  width: SURVIVAL_WORLD_SIZE_PX,
  height: SURVIVAL_WORLD_SIZE_PX,
  floorColor: '#294827',
  gridColor: 'rgba(148, 163, 184, 0.05)',
  accentColor: '#CBD5E1',
  wallColor: '#1E2530',
  obstacles: [],
  teamASpawns: [{ x: SURVIVAL_WORLD_SIZE_PX / 2, y: SURVIVAL_WORLD_SIZE_PX / 2 }],
  teamBSpawns: [{ x: SURVIVAL_WORLD_SIZE_PX / 2 + 240, y: SURVIVAL_WORLD_SIZE_PX / 2 }],
  healPads: [],
  powerRunePos: { x: SURVIVAL_WORLD_SIZE_PX / 2, y: SURVIVAL_WORLD_SIZE_PX / 2 },
  speedPads: [],
  turrets: [],
};
