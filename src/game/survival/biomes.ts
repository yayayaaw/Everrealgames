import { SurvivalBiomeId } from './types';

export const SURVIVAL_WORLD_HALF_EXTENT = 180; // -180m to +180m
export const SURVIVAL_PLAYABLE_LIMIT = 162; // Soft perimeter cliff/forest boundary
export const WATER_LEVEL = -0.85;
export const LAKE_CENTER_X = -66;
export const LAKE_CENTER_Z = 54;
export const LAKE_RADIUS_X = 27;
export const LAKE_RADIUS_Z = 23;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic winding river X-coordinate as a function of Z (meters).
 * Passes ~36m west of homestead spawn so players can easily spot and visit fresh water.
 */
export function getRiverCenterX(wz: number): number {
  return (
    -38 +
    Math.sin(wz * 0.028 + 0.35) * 14.5 +
    Math.cos(wz * 0.014 - 0.5) * 7.5
  );
}

/**
 * Half-width of the river channel at Z (meters).
 */
export function getRiverHalfWidth(wz: number): number {
  return 5.4 + Math.sin(wz * 0.045) * 1.1;
}

/**
 * Distance to lake core normalized (<= 1.0 means inside lake basin).
 */
export function getLakeNormalizedDist(wx: number, wz: number): number {
  const dx = (wx - LAKE_CENTER_X) / LAKE_RADIUS_X;
  const dz = (wz - LAKE_CENTER_Z) / LAKE_RADIUS_Z;
  const warp = Math.sin(wx * 0.08) * 0.07 + Math.cos(wz * 0.07) * 0.07;
  return Math.hypot(dx, dz) + warp;
}

/**
 * Signed water proximity factor (0 = dry land, >0 = inside water channel).
 */
export function getWaterChannelDepthFactor(wx: number, wz: number): number {
  const riverDist = Math.abs(wx - getRiverCenterX(wz));
  const riverW = getRiverHalfWidth(wz);
  const riverFactor = Math.max(0, 1 - riverDist / (riverW + 4.5));

  const lakeNorm = getLakeNormalizedDist(wx, wz);
  const lakeFactor = Math.max(0, 1 - (lakeNorm - 0.72) / 0.55);

  return Math.max(riverFactor, lakeFactor);
}

/**
 * Deterministic natural terrain elevation (in Three.js meters).
 * - Homestead plateau around (0, 0) stays gently flat (~0.0m) for clean house building & farming.
 * - River & lake carve smoothly below WATER_LEVEL (-0.85m).
 * - Pastureland (SE) stays soft rolling green hills.
 * - Mountain ridges rise organically at NE and outer world borders so there is no flat abyss edge.
 */
export function computeOpenWorldHeight(wx: number, wz: number): number {
  const distCenter = Math.hypot(wx, wz);

  // Smooth plateau near spawn homestead (radius 24m stays level for building & farming)
  const homesteadMask = smoothstep(18, 36, distCenter);

  // Pasture flat-rolling mask around SE (x ~ 58, z ~ 52)
  const distPasture = Math.hypot(wx - 58, wz - 52);
  const pastureFlatten = 1 - 0.58 * (1 - smoothstep(14, 42, distPasture));

  // Rolling meadow & forest hills
  const broadHills =
    (Math.sin(wx * 0.024 + 0.5) * Math.cos(wz * 0.022 - 0.3) * 3.1 +
      Math.sin((wx - wz) * 0.015) * 1.7 +
      Math.cos(wx * 0.055 + wz * 0.048) * 0.65) *
    homesteadMask *
    pastureFlatten;

  // Northeast alpine ridge & foothill zone
  const neDist = Math.hypot(wx - 118, wz + 96);
  const neRidge = (1 - smoothstep(26, 86, neDist)) * (11.5 + Math.sin(wx * 0.11) * Math.cos(wz * 0.1) * 2.1);

  // Natural perimeter ring cliffs (r > 144m)
  const rimStart = smoothstep(140, 182, Math.max(Math.abs(wx), Math.abs(wz)));
  const rimPeak =
    rimStart *
    (12.5 +
      Math.sin(wx * 0.08 + wz * 0.06) * 2.4 +
      Math.cos(wx * 0.14 - wz * 0.12) * 1.1);

  let h = broadHills + neRidge + rimPeak;

  // Carve river channel smoothly below WATER_LEVEL
  const riverDist = Math.abs(wx - getRiverCenterX(wz));
  const riverW = getRiverHalfWidth(wz);
  if (riverDist < riverW + 7.5) {
    const bankT = 1 - smoothstep(riverW * 0.55, riverW + 7.5, riverDist);
    const riverBed = WATER_LEVEL - 0.92;
    h = h * (1 - bankT) + riverBed * bankT;
  }

  // Carve lake basin smoothly below WATER_LEVEL
  const lakeNorm = getLakeNormalizedDist(wx, wz);
  if (lakeNorm < 1.25) {
    const lakeT = 1 - smoothstep(0.55, 1.25, lakeNorm);
    const lakeBed = WATER_LEVEL - 1.35;
    h = h * (1 - lakeT) + lakeBed * lakeT;
  }

  return h;
}

export function isWaterAtWorld(wx: number, wz: number): boolean {
  return computeOpenWorldHeight(wx, wz) < WATER_LEVEL - 0.06;
}

export function isDeepWaterAtWorld(wx: number, wz: number): boolean {
  return computeOpenWorldHeight(wx, wz) < WATER_LEVEL - 0.55;
}

export function getTerrainSlopeAtWorld(wx: number, wz: number): number {
  const eps = 1.0;
  const hx1 = computeOpenWorldHeight(wx + eps, wz);
  const hx0 = computeOpenWorldHeight(wx - eps, wz);
  const hz1 = computeOpenWorldHeight(wx, wz + eps);
  const hz0 = computeOpenWorldHeight(wx, wz - eps);
  const dx = (hx1 - hx0) / (2 * eps);
  const dz = (hz1 - hz0) / (2 * eps);
  return Math.hypot(dx, dz);
}

export function classifySurvivalBiome(wx: number, wz: number): SurvivalBiomeId {
  const h = computeOpenWorldHeight(wx, wz);
  if (getLakeNormalizedDist(wx, wz) < 1.05 && h <= WATER_LEVEL + 0.25) {
    return 'lake';
  }
  const riverDist = Math.abs(wx - getRiverCenterX(wz));
  if (riverDist < getRiverHalfWidth(wz) + 5.2 && h <= WATER_LEVEL + 0.95) {
    return 'riverbank';
  }
  if (h > 5.2 || Math.hypot(wx - 118, wz + 96) < 48 || Math.max(Math.abs(wx), Math.abs(wz)) > 148) {
    return 'mountain';
  }
  if (Math.hypot(wx, wz) < 26) {
    return 'homestead';
  }
  if (Math.hypot(wx - 58, wz - 52) < 42) {
    return 'pasture';
  }
  // Forested northwest, north, and east woodland zones
  const forestNoise = Math.sin(wx * 0.036 + 1.1) + Math.cos(wz * 0.034 - 0.7);
  if (wz < -22 || (wx > 34 && wz < 22) || (wx < -62 && wz > -20 && forestNoise > -0.25) || forestNoise > 0.65) {
    return 'forest';
  }
  return 'meadow';
}

export function getBiomeDisplayName(biome: SurvivalBiomeId): string {
  switch (biome) {
    case 'homestead':
      return 'Dataran Pemukiman';
    case 'meadow':
      return 'Padang Rumput Hijau';
    case 'forest':
      return 'Hutan Rimbun';
    case 'riverbank':
      return 'Tepi Sungai Jernih';
    case 'lake':
      return 'Danau Lembah';
    case 'pasture':
      return 'Padang Peternakan';
    case 'mountain':
      return 'Pegunungan Batu';
  }
}

export function getDayPhaseLabel(worldTime: number): string {
  if (worldTime >= 0.2 && worldTime < 0.34) return 'Pagi';
  if (worldTime >= 0.34 && worldTime < 0.66) return 'Siang';
  if (worldTime >= 0.66 && worldTime < 0.8) return 'Sore';
  return 'Malam';
}

export function formatWorldClock(worldTime: number): string {
  const totalMinutes = Math.floor(((worldTime % 1) + 1) % 1 * 24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
