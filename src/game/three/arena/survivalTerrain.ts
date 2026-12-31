import { ArenaMap } from '../../types';
import { BuiltArenaScene } from './types';
import { buildOpenWorldTerrainScene } from '../survival/terrainScene';

export function buildSurvivalSandboxEnvironment(
  arena: ArenaMap,
  anisotropy: number
): BuiltArenaScene {
  return buildOpenWorldTerrainScene(arena, anisotropy);
}
