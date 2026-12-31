import { soundEngine } from '../audio';
import { createInitialAnimals, stepAnimals } from './animals';
import {
  classifySurvivalBiome,
  computeOpenWorldHeight,
  getRiverCenterX,
  getRiverHalfWidth,
  getTerrainSlopeAtWorld,
  isDeepWaterAtWorld,
  isWaterAtWorld,
  SURVIVAL_PLAYABLE_LIMIT,
  SURVIVAL_WORLD_HALF_EXTENT,
  WATER_LEVEL,
} from './biomes';
import { BLUEPRINTS_BY_KIND, canAffordStructure } from './buildings';
import { canCraftRecipe, CRAFTING_RECIPES } from './crafting';
import {
  addItemToSlots,
  countItemInSlots,
  getItemDef,
  removeItemFromSlots,
} from './items';
import {
  AnimalEntity,
  InventorySlot,
  MapMarker,
  OutfitId,
  PlacedStructure,
  ResourceNodeKind,
  StructureKind,
  SurvivalInteractionTarget,
  SurvivalToast,
  SurvivalWorldState,
  TilledPlot,
  ToolId,
  WorldResourceNode,
} from './types';

function seededRand(seed: number): () => number {
  let s = seed | 0 || 4242;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function pushSurvivalToast(
  state: SurvivalWorldState,
  text: string,
  tone: SurvivalToast['tone'] = 'neutral'
): void {
  state.toasts.unshift({
    id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    tone,
    ttl: 3.0,
  });
  if (state.toasts.length > 4) state.toasts.length = 4;
}

function generateWorldNodes(seed: number): WorldResourceNode[] {
  const rng = seededRand(seed + 77);
  const nodes: WorldResourceNode[] = [];
  let idx = 0;

  const tryPlace = (
    kind: ResourceNodeKind,
    x: number,
    z: number,
    minClearance: number,
    maxSlope = 0.6
  ): boolean => {
    if (Math.abs(x) > SURVIVAL_PLAYABLE_LIMIT || Math.abs(z) > SURVIVAL_PLAYABLE_LIMIT) return false;
    if (isWaterAtWorld(x, z)) return false;
    if (getTerrainSlopeAtWorld(x, z) > maxSlope) return false;
    // Keep spawn homestead center (radius 10m) open for building starter house
    if (Math.hypot(x, z) < 10.5) return false;

    for (let i = Math.max(0, nodes.length - 60); i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < minClearance) return false;
    }

    const isTree = kind.startsWith('tree_');
    const isRock = kind.startsWith('rock_') || kind === 'ore_iron';
    const maxHp = isTree ? 4 : isRock ? 4 : 1;
    const scale = isTree
      ? 0.85 + rng() * 0.45
      : isRock
      ? 0.78 + rng() * 0.65
      : 0.85 + rng() * 0.35;

    nodes.push({
      id: `node_${idx++}`,
      kind,
      x,
      y: computeOpenWorldHeight(x, z),
      z,
      scale,
      rotationY: rng() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      depleted: false,
      regrowTimer: 0,
      regrowDuration: isTree ? 45 : isRock ? 70 : 35,
      treeStage: isTree ? 'intact' : undefined,
      shakeTimer: 0,
    });
    return true;
  };

  // Starter nearby resources ring (13m - 28m) so player sees trees, bushes, rocks right away
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + rng() * 0.18;
    const rad = 13 + rng() * 14;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const roll = rng();
    const kind: ResourceNodeKind =
      roll < 0.44
        ? rng() < 0.6
          ? 'tree_oak'
          : 'tree_birch'
        : roll < 0.68
        ? 'berry_bush'
        : roll < 0.86
        ? 'grass_tuft'
        : 'rock_granite';
    tryPlace(kind, x, z, 3.2, 0.55);
  }

  // Dense forest & meadow scattering across 340m x 340m
  for (let i = 0; i < 980 && nodes.length < 520; i++) {
    const x = (rng() - 0.5) * 326;
    const z = (rng() - 0.5) * 326;
    const biome = classifySurvivalBiome(x, z);

    if (biome === 'forest') {
      const r = rng();
      if (r < 0.66) {
        const treeKind: ResourceNodeKind =
          x > 25 ? (rng() < 0.7 ? 'tree_pine' : 'tree_oak') : rng() < 0.55 ? 'tree_oak' : 'tree_birch';
        tryPlace(treeKind, x, z, 4.4, 0.65);
      } else if (r < 0.84) {
        tryPlace(rng() < 0.5 ? 'berry_bush' : 'herb_patch', x, z, 2.5);
      } else {
        tryPlace('grass_tuft', x, z, 2.2);
      }
    } else if (biome === 'mountain') {
      const r = rng();
      if (r < 0.56) {
        const rockKind: ResourceNodeKind =
          r < 0.18 ? 'ore_iron' : r < 0.36 ? 'rock_flint' : 'rock_granite';
        tryPlace(rockKind, x, z, 4.0, 0.88);
      } else if (r < 0.78) {
        tryPlace('tree_pine', x, z, 5.2, 0.7);
      } else {
        tryPlace('herb_patch', x, z, 2.8, 0.75);
      }
    } else if (biome === 'riverbank' || biome === 'lake') {
      const r = rng();
      if (r < 0.42) {
        tryPlace(rng() < 0.5 ? 'rock_flint' : 'rock_granite', x, z, 3.2);
      } else if (r < 0.78) {
        tryPlace(rng() < 0.55 ? 'grass_tuft' : 'herb_patch', x, z, 2.4);
      } else {
        tryPlace('tree_birch', x, z, 5.4);
      }
    } else if (biome === 'pasture') {
      const r = rng();
      if (r < 0.55) {
        tryPlace('grass_tuft', x, z, 3.0);
      } else if (r < 0.78) {
        tryPlace('berry_bush', x, z, 3.4);
      } else {
        tryPlace('tree_oak', x, z, 7.5);
      }
    } else {
      // Meadow & outer homestead
      const r = rng();
      if (r < 0.32) {
        tryPlace(rng() < 0.5 ? 'tree_oak' : 'tree_birch', x, z, 6.2);
      } else if (r < 0.64) {
        tryPlace('grass_tuft', x, z, 2.8);
      } else if (r < 0.84) {
        tryPlace(rng() < 0.6 ? 'berry_bush' : 'herb_patch', x, z, 3.0);
      } else {
        tryPlace('rock_granite', x, z, 4.5);
      }
    }
  }

  return nodes;
}

export function createDefaultMapMarkers(): MapMarker[] {
  return [
    { id: 'mk_river', label: 'Sungai Jernih', x: getRiverCenterX(0), z: 0, kind: 'water' },
    { id: 'mk_lake', label: 'Danau Lembah', x: -66, z: 54, kind: 'water' },
    { id: 'mk_pasture', label: 'Padang Ternak', x: 54, z: 46, kind: 'pasture' },
    { id: 'mk_forest', label: 'Hutan Utara', x: -24, z: -64, kind: 'forest' },
    { id: 'mk_mountain', label: 'Pegunungan Batu', x: 112, z: -86, kind: 'mountain' },
  ];
}

export function createInitialSurvivalState(seed = 2026): SurvivalWorldState {
  const gridSize = 36;
  const discoveredGrid = new Array<number>(gridSize * gridSize).fill(0);

  const inventory: InventorySlot[] = [
    { itemId: 'tool_axe', quantity: 1, durability: 120 },
    { itemId: 'tool_hoe', quantity: 1, durability: 120 },
    { itemId: 'tool_hammer', quantity: 1, durability: 140 },
    { itemId: 'tool_water_flask', quantity: 1, durability: 5 },
    { itemId: 'outfit_traveler', quantity: 1 },
    { itemId: 'outfit_casual', quantity: 1 },
    { itemId: 'mat_wood', quantity: 6 },
    { itemId: 'mat_stone', quantity: 4 },
    { itemId: 'mat_fiber', quantity: 4 },
    { itemId: 'food_berry', quantity: 4 },
    { itemId: 'seed_wheat', quantity: 4 },
    { itemId: 'seed_berry', quantity: 2 },
  ];

  const state: SurvivalWorldState = {
    version: 1,
    seed,
    dayCount: 1,
    worldTime: 0.36, // pleasant bright morning
    vitals: {
      hp: 100,
      maxHp: 100,
      hunger: 92,
      thirst: 90,
      stamina: 100,
      maxStamina: 100,
    },
    equippedTool: 'axe',
    equippedOutfit: 'traveler',
    selectedHotbarItemId: 'tool_axe',
    inventory,
    maxInventorySlots: 24,
    nodes: generateWorldNodes(seed),
    plots: [],
    structures: [],
    animals: createInitialAnimals(seed),
    homePos: null,
    markers: createDefaultMapMarkers(),
    discoveredGrid,
    discoveredGridSize: gridSize,
    isCrouching: false,
    activity: 'idle',
    activityTimer: 0,
    nearestTarget: null,
    ghostBuild: {
      active: false,
      kind: 'foundation',
      x: 0,
      y: 0,
      z: 4,
      rotationY: 0,
      valid: true,
    },
    activeStationId: null,
    activeStationKind: null,
    sittingStructureId: null,
    toasts: [],
    totalGathered: 0,
    totalCrafted: 0,
    totalBuilt: 0,
    discoveredDistanceMeters: 0,
  };

  revealFogAroundPlayer(state, 0, 0);
  return state;
}

export function revealFogAroundPlayer(state: SurvivalWorldState, wx: number, wz: number): void {
  const n = state.discoveredGridSize;
  const half = SURVIVAL_WORLD_HALF_EXTENT;
  const cellSize = (half * 2) / n;
  const cx = Math.floor((wx + half) / cellSize);
  const cz = Math.floor((wz + half) / cellSize);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dz * dz > 5) continue;
      const gx = cx + dx;
      const gz = cz + dz;
      if (gx >= 0 && gx < n && gz >= 0 && gz < n) {
        state.discoveredGrid[gz * n + gx] = 1;
      }
    }
  }
}

/**
 * Returns walkable elevation in Three.js meters accounting for natural terrain
 * plus any placed foundations, floors, and sloped wooden stairs.
 */
export function getSurvivalWalkableHeightAtWorld(
  state: SurvivalWorldState | undefined,
  wx: number,
  wz: number
): number {
  let maxY = computeOpenWorldHeight(wx, wz);
  if (!state) return maxY;

  for (let i = 0; i < state.structures.length; i++) {
    const st = state.structures[i];
    const bp = BLUEPRINTS_BY_KIND[st.kind];
    if (!bp || !bp.isWalkableSurface) continue;

    // Transform point into structure local space
    const dx = wx - st.x;
    const dz = wz - st.z;
    const cos = Math.cos(-st.rotationY);
    const sin = Math.sin(-st.rotationY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfX = bp.sizeX * 0.52;
    const halfZ = bp.sizeZ * 0.52;
    if (Math.abs(lx) <= halfX && Math.abs(lz) <= halfZ) {
      if (st.kind === 'stairs') {
        const rampT = Math.max(0, Math.min(1, (lz + halfZ) / (halfZ * 2)));
        const surfY = st.y + rampT * bp.sizeY;
        if (surfY > maxY) maxY = surfY;
      } else {
        const surfY = st.y + bp.sizeY;
        if (surfY > maxY) maxY = surfY;
      }
    }
  }
  return maxY;
}

/**
 * Resolves player collision against trees, rocks, solid walls/closed doors, and deep water.
 */
export function resolveSurvivalWorldCollision(
  state: SurvivalWorldState,
  wx: number,
  wz: number,
  playerRadiusM = 0.42
): { x: number; z: number } {
  let x = Math.max(-SURVIVAL_PLAYABLE_LIMIT, Math.min(SURVIVAL_PLAYABLE_LIMIT, wx));
  let z = Math.max(-SURVIVAL_PLAYABLE_LIMIT, Math.min(SURVIVAL_PLAYABLE_LIMIT, wz));

  // Push gently back from deep lake water so player can wade along banks without sinking underwater
  if (isDeepWaterAtWorld(x, z)) {
    const riverCx = getRiverCenterX(z);
    if (Math.abs(x - riverCx) < getRiverHalfWidth(z) + 4) {
      x += x >= riverCx ? 0.28 : -0.28;
    } else {
      const dx = x - -66;
      const dz = z - 54;
      const d = Math.hypot(dx, dz) || 1;
      x += (dx / d) * 0.35;
      z += (dz / d) * 0.35;
    }
  }

  // Trees & rocks
  for (let i = 0; i < state.nodes.length; i++) {
    const n = state.nodes[i];
    if (n.depleted) continue;
    let colRad = 0;
    if (n.kind.startsWith('tree_')) {
      colRad = n.treeStage === 'sapling' ? 0 : 0.42 * n.scale;
    } else if (n.kind.startsWith('rock_') || n.kind === 'ore_iron') {
      colRad = 0.72 * n.scale;
    }
    if (colRad <= 0) continue;

    const dx = x - n.x;
    const dz = z - n.z;
    const d = Math.hypot(dx, dz);
    const minD = playerRadiusM + colRad;
    if (d > 0.001 && d < minD) {
      const push = minD - d;
      x += (dx / d) * push;
      z += (dz / d) * push;
    }
  }

  // Solid placed structures & closed doors
  for (let i = 0; i < state.structures.length; i++) {
    const st = state.structures[i];
    const bp = BLUEPRINTS_BY_KIND[st.kind];
    if (!bp || !bp.isSolid) continue;

    // Oriented box check in structure local space
    const dx = x - st.x;
    const dz = z - st.z;
    const cos = Math.cos(-st.rotationY);
    const sin = Math.sin(-st.rotationY);
    let lx = dx * cos - dz * sin;
    let lz = dx * sin + dz * cos;

    // Doorways allow walking straight through center gap (width 1.15m) when open
    if (st.kind === 'doorway' && st.doorOpen && Math.abs(lx) < 0.58) {
      continue;
    }

    const halfX = bp.sizeX * 0.5 + playerRadiusM;
    const halfZ = bp.sizeZ * 0.5 + playerRadiusM;
    if (Math.abs(lx) < halfX && Math.abs(lz) < halfZ) {
      const penX = halfX - Math.abs(lx);
      const penZ = halfZ - Math.abs(lz);
      if (penX < penZ) {
        lx += lx >= 0 ? penX : -penX;
      } else {
        lz += lz >= 0 ? penZ : -penZ;
      }
      const rCos = Math.cos(st.rotationY);
      const rSin = Math.sin(st.rotationY);
      x = st.x + (lx * rCos - lz * rSin);
      z = st.z + (lx * rSin + lz * rCos);
    }
  }

  return { x, z };
}

function updateGhostBuildTransform(
  state: SurvivalWorldState,
  playerX: number,
  playerZ: number,
  playerAngle: number
): void {
  const gb = state.ghostBuild;
  if (!gb.active) return;

  // Place ghost 3.0m in front of player unless nudged
  if (Math.hypot(gb.x - playerX, gb.z - playerZ) > 9.5) {
    gb.x = Math.round((playerX + Math.cos(playerAngle) * 3.0) * 2) / 2;
    gb.z = Math.round((playerZ + Math.sin(playerAngle) * 3.0) * 2) / 2;
  }

  // Snap near existing foundations/floors if close
  const bp = BLUEPRINTS_BY_KIND[gb.kind];
  let groundY = getSurvivalWalkableHeightAtWorld(state, gb.x, gb.z);
  if (bp.category === 'structure' && (gb.kind === 'wall' || gb.kind === 'wall_window' || gb.kind === 'doorway' || gb.kind === 'roof')) {
    // Check nearby foundation edge snap
    for (const st of state.structures) {
      if (st.kind === 'foundation' || st.kind === 'floor') {
        if (Math.hypot(gb.x - st.x, gb.z - st.z) < 2.8) {
          const baseTop = st.y + (BLUEPRINTS_BY_KIND[st.kind].sizeY || 0.4);
          groundY = gb.kind === 'roof' ? baseTop + 2.75 : baseTop;
          break;
        }
      }
    }
  } else {
    groundY = computeOpenWorldHeight(gb.x, gb.z);
    // Furniture placed inside house sits cleanly on foundation/floor surface
    if (bp.category === 'furniture') {
      groundY = getSurvivalWalkableHeightAtWorld(state, gb.x, gb.z);
    }
  }

  gb.y = groundY;

  if (isWaterAtWorld(gb.x, gb.z)) {
    gb.valid = false;
    gb.reason = 'Tidak bisa membangun di atas air';
    return;
  }
  if (!canAffordStructure(state.inventory, gb.kind)) {
    gb.valid = false;
    gb.reason = 'Bahan bangunan tidak mencukupi';
    return;
  }
  gb.valid = true;
  gb.reason = undefined;
}

export function findNearestInteractionTarget(
  state: SurvivalWorldState,
  px: number,
  pz: number
): SurvivalInteractionTarget | null {
  let best: SurvivalInteractionTarget | null = null;
  let bestScore = Infinity;

  const consider = (cand: SurvivalInteractionTarget, priorityBoost = 0) => {
    const score = cand.dist - priorityBoost;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  };

  // 1. Placed interactive structures (doors, beds, chairs, cabinets, lamps, campfires)
  for (const st of state.structures) {
    const d = Math.hypot(st.x - px, st.z - pz);
    if (d > 2.8) continue;
    if (st.kind === 'doorway') {
      consider({
        id: st.id,
        kind: 'toggle_door',
        label: st.doorOpen ? 'Tutup Pintu' : 'Buka Pintu',
        sublabel: 'Rumah',
        x: st.x,
        y: st.y + 1.2,
        z: st.z,
        dist: d,
      }, 0.8);
    } else if (st.kind === 'bed') {
      consider({
        id: st.id,
        kind: 'sleep_bed',
        label: 'Tidur & Istirahat',
        sublabel: 'Pulihkan HP & Stamina',
        x: st.x,
        y: st.y + 0.6,
        z: st.z,
        dist: d,
      }, 0.7);
    } else if (st.kind === 'chair') {
      consider({
        id: st.id,
        kind: 'sit_chair',
        label: state.sittingStructureId === st.id ? 'Berdiri' : 'Duduk Santai',
        sublabel: 'Pulihkan Stamina',
        x: st.x,
        y: st.y + 0.6,
        z: st.z,
        dist: d,
      }, 0.5);
    } else if (st.kind === 'cabinet') {
      consider({
        id: st.id,
        kind: 'open_cabinet',
        label: 'Buka Lemari',
        sublabel: `${st.storageSlots?.length ?? 0} item tersimpan`,
        x: st.x,
        y: st.y + 1.0,
        z: st.z,
        dist: d,
      }, 0.7);
    } else if (st.kind === 'lamp') {
      consider({
        id: st.id,
        kind: 'toggle_lamp',
        label: st.lampOn ? 'Matikan Lampu' : 'Nyalakan Lampu',
        sublabel: 'Penerangan Rumah',
        x: st.x,
        y: st.y + 1.0,
        z: st.z,
        dist: d,
      }, 0.6);
    } else if (st.kind === 'campfire') {
      consider({
        id: st.id,
        kind: 'use_campfire',
        label: 'Gunakan Tungku',
        sublabel: 'Masak Makanan',
        x: st.x,
        y: st.y + 0.5,
        z: st.z,
        dist: d,
      }, 0.7);
    }
  }

  // 2. Tilled Farm Plots
  for (const plot of state.plots) {
    const d = Math.hypot(plot.x - px, plot.z - pz);
    if (d > 2.35) continue;
    if (plot.cropType && plot.stage === 3) {
      consider({
        id: plot.id,
        kind: 'harvest_crop',
        label: plot.cropType === 'wheat' ? 'Panen Gandum' : 'Panen Beri',
        sublabel: 'Siap dipetik',
        x: plot.x,
        y: plot.y + 0.4,
        z: plot.z,
        dist: d,
      }, 0.6);
    } else if (plot.cropType && !plot.watered && countItemInSlots(state.inventory, 'tool_water_flask') > 0) {
      consider({
        id: plot.id,
        kind: 'water_crop',
        label: 'Siram Tanaman',
        sublabel: 'Percepat tumbuh',
        x: plot.x,
        y: plot.y + 0.3,
        z: plot.z,
        dist: d,
      }, 0.4);
    } else if (!plot.cropType && (countItemInSlots(state.inventory, 'seed_wheat') > 0 || countItemInSlots(state.inventory, 'seed_berry') > 0)) {
      consider({
        id: plot.id,
        kind: 'plant_seed',
        label: countItemInSlots(state.inventory, 'seed_wheat') > 0 ? 'Tanam Benih Gandum' : 'Tanam Bibit Beri',
        sublabel: 'Lahan Gembur',
        x: plot.x,
        y: plot.y + 0.25,
        z: plot.z,
        dist: d,
      }, 0.45);
    }
  }

  // 3. Peaceful Animals
  for (const a of state.animals) {
    const d = Math.hypot(a.x - px, a.z - pz);
    if (d > 2.9 || a.species === 'deer') continue;
    if (a.produceTimer <= 0) {
      if (a.species === 'cow' || a.species === 'goat') {
        consider({
          id: a.id,
          kind: 'milk_cow',
          label: `Perah Susu ${a.name}`,
          sublabel: 'Hasilkan Susu Segar',
          x: a.x,
          y: a.y + 0.9,
          z: a.z,
          dist: d,
        }, 0.45);
      } else if (a.species === 'sheep') {
        consider({
          id: a.id,
          kind: 'shear_sheep',
          label: 'Cukur Wol Domba',
          sublabel: 'Hasilkan Wol Halus',
          x: a.x,
          y: a.y + 0.7,
          z: a.z,
          dist: d,
        }, 0.45);
      } else if (a.species === 'chicken') {
        consider({
          id: a.id,
          kind: 'collect_egg',
          label: 'Ambil Telur Ayam',
          sublabel: 'Bahan Masak',
          x: a.x,
          y: a.y + 0.45,
          z: a.z,
          dist: d,
        }, 0.45);
      }
    } else if (countItemInSlots(state.inventory, 'food_wheat') > 0 || countItemInSlots(state.inventory, 'mat_grass') > 0) {
      consider({
        id: a.id,
        kind: 'feed_animal',
        label: `Beri Makan ${a.name}`,
        sublabel: 'Percepat hasil ternak',
        x: a.x,
        y: a.y + 0.7,
        z: a.z,
        dist: d,
      }, 0.15);
    }
  }

  // 4. World Resource Nodes (Trees, Rocks, Grass, Berries, Herbs)
  for (const n of state.nodes) {
    if (n.depleted) continue;
    if (n.kind.startsWith('tree_') && n.treeStage !== 'intact') continue;
    const d = Math.hypot(n.x - px, n.z - pz);
    const maxRange = n.kind.startsWith('tree_') ? 2.85 : 2.5;
    if (d > maxRange) continue;

    if (n.kind.startsWith('tree_')) {
      consider({
        id: n.id,
        kind: 'chop_tree',
        label: 'Tebang Pohon',
        sublabel: state.equippedTool === 'axe' ? `Kapak · Sisa ${n.hp}/${n.maxHp}` : `Tangan · Sisa ${n.hp}/${n.maxHp}`,
        x: n.x,
        y: n.y + 1.4,
        z: n.z,
        dist: d,
      });
    } else if (n.kind.startsWith('rock_') || n.kind === 'ore_iron') {
      const title =
        n.kind === 'ore_iron' ? 'Tambang Bijih Besi' : n.kind === 'rock_flint' ? 'Ambil Batu Api' : 'Pecah Batu Alam';
      consider({
        id: n.id,
        kind: 'mine_rock',
        label: title,
        sublabel: `Sisa ${n.hp}/${n.maxHp}`,
        x: n.x,
        y: n.y + 0.65,
        z: n.z,
        dist: d,
      });
    } else {
      const title =
        n.kind === 'berry_bush'
          ? 'Petik Buah Beri'
          : n.kind === 'herb_patch'
          ? 'Ambil Daun Herbal'
          : 'Potong Rumput & Serat';
      consider({
        id: n.id,
        kind: 'gather_plant',
        label: title,
        sublabel: 'Sumber daya alam',
        x: n.x,
        y: n.y + 0.5,
        z: n.z,
        dist: d,
      });
    }
  }

  // 5. Fresh River / Lake Water check (around player within 3.2m)
  let nearWater = isWaterAtWorld(px, pz);
  if (!nearWater) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      if (isWaterAtWorld(px + Math.cos(ang) * 2.4, pz + Math.sin(ang) * 2.4)) {
        nearWater = true;
        break;
      }
    }
  }
  if (nearWater) {
    const flaskSlot = state.inventory.find((s) => s.itemId === 'tool_water_flask');
    if (flaskSlot && (flaskSlot.durability ?? 0) < 5) {
      consider({
        id: 'water_fill',
        kind: 'fill_flask',
        label: 'Isi Kantung Air',
        sublabel: `Air Jernih (${flaskSlot.durability ?? 0}/5)`,
        x: px,
        y: WATER_LEVEL + 0.2,
        z: pz,
        dist: 1.5,
      }, 0.2);
    } else {
      consider({
        id: 'water_drink',
        kind: 'drink_water',
        label: 'Minum Air Sungai',
        sublabel: 'Pulihkan Dahaga',
        x: px,
        y: WATER_LEVEL + 0.2,
        z: pz,
        dist: 1.6,
      }, 0.15);
    }
  }

  // 6. Hoe tilling open meadow soil when equipped with Hoe and no blocking target nearby
  if (!best && state.equippedTool === 'hoe') {
    const biome = classifySurvivalBiome(px, pz);
    if (biome !== 'riverbank' && biome !== 'lake' && biome !== 'mountain' && getTerrainSlopeAtWorld(px, pz) < 0.35) {
      const tooClose = state.plots.some((p) => Math.hypot(p.x - px, p.z - pz) < 1.65);
      if (!tooClose) {
        best = {
          id: 'till_here',
          kind: 'till_soil',
          label: 'Cangkul Tanah',
          sublabel: 'Buat petak tanam',
          x: px,
          y: computeOpenWorldHeight(px, pz),
          z: pz,
          dist: 1.4,
        };
      }
    }
  }

  return best;
}

export function stepSurvivalGameplay(
  state: SurvivalWorldState,
  playerX: number,
  playerZ: number,
  playerAngle: number,
  isMoving: boolean,
  isSprinting: boolean,
  dt: number
): void {
  // 1. Day/night progression (~7.5 minutes full cycle)
  state.worldTime += dt / 450;
  if (state.worldTime >= 1) {
    state.worldTime -= 1;
    state.dayCount += 1;
    pushSurvivalToast(state, `Hari ke-${state.dayCount} dimulai`, 'neutral');
  }

  // 2. Vitals & stamina
  const sprintActive = isMoving && isSprinting && !state.isCrouching && state.vitals.stamina > 2;
  const moveHungerMult = sprintActive ? 1.6 : isMoving ? 1.15 : 0.75;

  state.vitals.hunger = Math.max(0, state.vitals.hunger - 0.14 * moveHungerMult * dt);
  state.vitals.thirst = Math.max(0, state.vitals.thirst - 0.18 * moveHungerMult * dt);

  if (sprintActive) {
    state.vitals.stamina = Math.max(0, state.vitals.stamina - 11.5 * dt);
  } else {
    const recRate = state.sittingStructureId ? 24 : state.vitals.hunger > 15 && state.vitals.thirst > 15 ? 14 : 6;
    state.vitals.stamina = Math.min(state.vitals.maxStamina, state.vitals.stamina + recRate * dt);
  }

  if (state.vitals.hunger > 45 && state.vitals.thirst > 45 && state.vitals.hp < state.vitals.maxHp) {
    state.vitals.hp = Math.min(state.vitals.maxHp, state.vitals.hp + 0.9 * dt);
  } else if (state.vitals.hunger <= 0 || state.vitals.thirst <= 0) {
    state.vitals.hp = Math.max(8, state.vitals.hp - 1.1 * dt);
  }

  // 3. Activity animation decay
  if (state.activityTimer > 0) {
    state.activityTimer = Math.max(0, state.activityTimer - dt);
    if (state.activityTimer <= 0) {
      state.activity = 'idle';
    }
  }

  // Stand up automatically if player walks away while seated
  if (state.sittingStructureId && isMoving) {
    state.sittingStructureId = null;
  }

  // 4. Node regrowth & shake animation
  for (let i = 0; i < state.nodes.length; i++) {
    const n = state.nodes[i];
    if (n.shakeTimer > 0) {
      n.shakeTimer = Math.max(0, n.shakeTimer - dt);
    }
    if (n.kind.startsWith('tree_')) {
      if (n.treeStage === 'stump' || n.treeStage === 'sapling') {
        n.regrowTimer -= dt;
        if (n.regrowTimer <= 0) {
          if (n.treeStage === 'stump') {
            n.treeStage = 'sapling';
            n.regrowTimer = n.regrowDuration;
            n.depleted = false;
          } else {
            n.treeStage = 'intact';
            n.hp = n.maxHp;
            n.depleted = false;
          }
        }
      }
    } else if (n.depleted) {
      n.regrowTimer -= dt;
      if (n.regrowTimer <= 0) {
        n.depleted = false;
        n.hp = n.maxHp;
      }
    }
  }

  // 5. Crop plots growth
  for (let i = 0; i < state.plots.length; i++) {
    const p = state.plots[i];
    if (!p.cropType || p.stage >= 3) continue;
    const rate = p.watered ? 1 / 18 : 1 / 42;
    p.growthProgress += rate * dt;
    if (p.growthProgress >= 1) {
      p.growthProgress -= 1;
      p.stage = Math.min(3, p.stage + 1) as 0 | 1 | 2 | 3;
      p.watered = false;
    }
  }

  // 6. Animals AI
  stepAnimals(state.animals, playerX, playerZ, state.structures, dt);

  // 7. Fog-of-war & Ghost build & Interaction target
  revealFogAroundPlayer(state, playerX, playerZ);
  updateGhostBuildTransform(state, playerX, playerZ, playerAngle);
  state.nearestTarget = findNearestInteractionTarget(state, playerX, playerZ);

  // 8. Toasts TTL
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    state.toasts[i].ttl -= dt;
    if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
  }
}

export function performSurvivalInteract(
  state: SurvivalWorldState,
  px: number,
  pz: number,
  playerAngle: number,
  isAudioActive = true
): boolean {
  const target = state.nearestTarget ?? findNearestInteractionTarget(state, px, pz);
  if (!target) return false;

  switch (target.kind) {
    case 'chop_tree': {
      const node = state.nodes.find((n) => n.id === target.id);
      if (!node || node.treeStage !== 'intact') return false;
      const dmg = state.equippedTool === 'axe' ? 2 : 1;
      node.hp = Math.max(0, node.hp - dmg);
      node.shakeTimer = 0.28;
      state.activity = 'chop';
      state.activityTimer = 0.42;
      state.vitals.stamina = Math.max(0, state.vitals.stamina - 4);
      if (isAudioActive) soundEngine.playChopWood();

      if (node.hp <= 0) {
        node.treeStage = 'stump';
        node.depleted = true; // non-collidable stump visual rendered separately
        node.regrowTimer = node.regrowDuration;
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_wood', 3);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_leaves', 2);
        if (Math.random() < 0.35) {
          addItemToSlots(state.inventory, state.maxInventorySlots, 'food_apple', 1);
          pushSurvivalToast(state, '+3 Kayu, +2 Daun, +1 Apel Hutan', 'gain');
        } else {
          pushSurvivalToast(state, '+3 Kayu Gelondong, +2 Daun', 'gain');
        }
        state.totalGathered += 3;
        if (isAudioActive) soundEngine.playTreeFall();
      } else {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_wood', 1);
        state.totalGathered += 1;
      }
      return true;
    }

    case 'mine_rock': {
      const node = state.nodes.find((n) => n.id === target.id);
      if (!node || node.depleted) return false;
      const dmg = state.equippedTool === 'hammer' ? 2 : 1;
      node.hp = Math.max(0, node.hp - dmg);
      node.shakeTimer = 0.24;
      state.activity = 'chop';
      state.activityTimer = 0.38;
      state.vitals.stamina = Math.max(0, state.vitals.stamina - 4);
      if (isAudioActive) soundEngine.playMineRock();

      if (node.hp <= 0) {
        node.depleted = true;
        node.regrowTimer = node.regrowDuration;
        if (node.kind === 'ore_iron') {
          addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_iron_ore', 2);
          addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_stone', 2);
          pushSurvivalToast(state, '+2 Bijih Besi, +2 Batu Alam', 'gain');
        } else if (node.kind === 'rock_flint') {
          addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_flint', 2);
          addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_stone', 1);
          pushSurvivalToast(state, '+2 Batu Api, +1 Batu Alam', 'gain');
        } else {
          addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_stone', 3);
          pushSurvivalToast(state, '+3 Batu Alam', 'gain');
        }
        state.totalGathered += 3;
      }
      return true;
    }

    case 'gather_plant': {
      const node = state.nodes.find((n) => n.id === target.id);
      if (!node || node.depleted) return false;
      node.depleted = true;
      node.regrowTimer = node.regrowDuration;
      state.activity = 'gather';
      state.activityTimer = 0.45;
      if (isAudioActive) soundEngine.playGatherGrass();

      const bonus = state.equippedTool === 'sickle' ? 1 : 0;
      if (node.kind === 'berry_bush') {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'food_berry', 2 + bonus);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'seed_berry', 1);
        pushSurvivalToast(state, `+${2 + bonus} Beri Liar, +1 Bibit`, 'gain');
      } else if (node.kind === 'herb_patch') {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_herb', 2 + bonus);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_leaves', 1);
        pushSurvivalToast(state, `+${2 + bonus} Daun Herbal`, 'gain');
      } else {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_grass', 2 + bonus);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_fiber', 1);
        if (Math.random() < 0.45) {
          addItemToSlots(state.inventory, state.maxInventorySlots, 'seed_wheat', 1);
        }
        pushSurvivalToast(state, `+${2 + bonus} Rumput, +1 Serat`, 'gain');
      }
      state.totalGathered += 2 + bonus;
      return true;
    }

    case 'fill_flask': {
      const flask = state.inventory.find((s) => s.itemId === 'tool_water_flask');
      if (flask) {
        flask.durability = 5;
        state.activity = 'gather';
        state.activityTimer = 0.45;
        if (isAudioActive) soundEngine.playWaterSplash();
        pushSurvivalToast(state, 'Kantung Air terisi penuh (5/5)', 'gain');
        return true;
      }
      return false;
    }

    case 'drink_water': {
      state.vitals.thirst = Math.min(100, state.vitals.thirst + 34);
      state.activity = 'drink';
      state.activityTimer = 0.55;
      if (isAudioActive) soundEngine.playDrink();
      pushSurvivalToast(state, 'Minum air jernih (+34 Dahaga)', 'gain');
      return true;
    }

    case 'till_soil': {
      const tx = Math.round((px + Math.cos(playerAngle) * 1.1) * 2) / 2;
      const tz = Math.round((pz + Math.sin(playerAngle) * 1.1) * 2) / 2;
      if (isWaterAtWorld(tx, tz)) return false;
      state.plots.push({
        id: `plot_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        x: tx,
        y: computeOpenWorldHeight(tx, tz),
        z: tz,
        cropType: null,
        stage: 0,
        watered: false,
        growthProgress: 0,
      });
      state.activity = 'dig';
      state.activityTimer = 0.48;
      state.vitals.stamina = Math.max(0, state.vitals.stamina - 4);
      if (isAudioActive) soundEngine.playDigSoil();
      pushSurvivalToast(state, 'Petak tanah siap ditanami', 'gain');
      return true;
    }

    case 'plant_seed': {
      const plot = state.plots.find((p) => p.id === target.id);
      if (!plot || plot.cropType) return false;
      const hasWheat = countItemInSlots(state.inventory, 'seed_wheat') > 0;
      const seedId = hasWheat ? 'seed_wheat' : 'seed_berry';
      if (!removeItemFromSlots(state.inventory, seedId, 1)) return false;
      plot.cropType = hasWheat ? 'wheat' : 'berry';
      plot.stage = 0;
      plot.growthProgress = 0;
      state.activity = 'gather';
      state.activityTimer = 0.4;
      if (isAudioActive) soundEngine.playDigSoil();
      pushSurvivalToast(state, hasWheat ? 'Benih Gandum ditanam' : 'Bibit Beri ditanam', 'gain');
      return true;
    }

    case 'water_crop': {
      const plot = state.plots.find((p) => p.id === target.id);
      const flask = state.inventory.find((s) => s.itemId === 'tool_water_flask');
      if (!plot || !flask || (flask.durability ?? 0) <= 0) {
        pushSurvivalToast(state, 'Kantung Air kosong — isi di sungai/danau', 'warn');
        return false;
      }
      flask.durability = Math.max(0, (flask.durability ?? 0) - 1);
      plot.watered = true;
      state.activity = 'gather';
      state.activityTimer = 0.4;
      if (isAudioActive) soundEngine.playWaterSplash();
      pushSurvivalToast(state, 'Tanaman disiram (+Cepat Tumbuh)', 'gain');
      return true;
    }

    case 'harvest_crop': {
      const plot = state.plots.find((p) => p.id === target.id);
      if (!plot || !plot.cropType || plot.stage < 3) return false;
      if (plot.cropType === 'wheat') {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'food_wheat', 2);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'seed_wheat', 2);
        pushSurvivalToast(state, '+2 Gandum Panen, +2 Benih', 'gain');
      } else {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'food_berry', 3);
        addItemToSlots(state.inventory, state.maxInventorySlots, 'seed_berry', 1);
        pushSurvivalToast(state, '+3 Beri Segar, +1 Bibit', 'gain');
      }
      plot.cropType = null;
      plot.stage = 0;
      plot.watered = false;
      plot.growthProgress = 0;
      state.activity = 'gather';
      state.activityTimer = 0.42;
      if (isAudioActive) soundEngine.playGatherGrass();
      return true;
    }

    case 'milk_cow':
    case 'shear_sheep':
    case 'collect_egg': {
      const animal = state.animals.find((a) => a.id === target.id);
      if (!animal || animal.produceTimer > 0) return false;
      animal.produceTimer = 45;
      state.activity = 'gather';
      state.activityTimer = 0.45;
      if (isAudioActive) soundEngine.playAnimalSound(animal.species);
      if (target.kind === 'milk_cow') {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'food_milk', 1);
        pushSurvivalToast(state, '+1 Susu Segar', 'gain');
      } else if (target.kind === 'shear_sheep') {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'mat_wool', 2);
        pushSurvivalToast(state, '+2 Wol Halus', 'gain');
      } else {
        addItemToSlots(state.inventory, state.maxInventorySlots, 'food_egg', 2);
        pushSurvivalToast(state, '+2 Telur Segar', 'gain');
      }
      return true;
    }

    case 'feed_animal': {
      const animal = state.animals.find((a) => a.id === target.id);
      if (!animal) return false;
      const usedWheat = removeItemFromSlots(state.inventory, 'food_wheat', 1);
      const usedGrass = usedWheat || removeItemFromSlots(state.inventory, 'mat_grass', 1);
      if (!usedGrass) return false;
      animal.produceTimer = Math.max(0, animal.produceTimer - 28);
      animal.fedTimer = 25;
      state.activity = 'gather';
      state.activityTimer = 0.4;
      if (isAudioActive) soundEngine.playAnimalSound(animal.species);
      pushSurvivalToast(state, `${animal.name} senang diberi makan`, 'gain');
      return true;
    }

    case 'toggle_door': {
      const st = state.structures.find((s) => s.id === target.id);
      if (!st) return false;
      st.doorOpen = !st.doorOpen;
      state.activity = 'door';
      state.activityTimer = 0.32;
      if (isAudioActive) soundEngine.playDoorToggle(Boolean(st.doorOpen));
      return true;
    }

    case 'sleep_bed': {
      state.vitals.hp = state.vitals.maxHp;
      state.vitals.stamina = state.vitals.maxStamina;
      // Advance to refreshing morning if late evening/night
      if (state.worldTime >= 0.68 || state.worldTime < 0.25) {
        if (state.worldTime >= 0.68) state.dayCount += 1;
        state.worldTime = 0.3;
      }
      state.activity = 'sleep';
      state.activityTimer = 1.1;
      if (isAudioActive) soundEngine.playConfirm();
      pushSurvivalToast(state, 'Beristirahat di tempat tidur — HP & Stamina penuh', 'gain');
      return true;
    }

    case 'sit_chair': {
      state.sittingStructureId = state.sittingStructureId === target.id ? null : target.id;
      if (isAudioActive) soundEngine.playClick();
      return true;
    }

    case 'toggle_lamp': {
      const st = state.structures.find((s) => s.id === target.id);
      if (!st) return false;
      st.lampOn = !st.lampOn;
      if (isAudioActive) soundEngine.playClick();
      return true;
    }

    case 'open_cabinet': {
      state.activeStationId = target.id;
      state.activeStationKind = 'cabinet';
      if (isAudioActive) soundEngine.playPageOpen();
      return true;
    }

    case 'use_campfire': {
      state.activeStationId = target.id;
      state.activeStationKind = 'campfire';
      if (isAudioActive) soundEngine.playPageOpen();
      return true;
    }

    default:
      return false;
  }
}

export function useOrConsumeInventoryItem(
  state: SurvivalWorldState,
  itemId: string,
  isAudioActive = true
): boolean {
  const def = getItemDef(itemId);
  if (!def) return false;

  if (def.category === 'tool' && def.toolId) {
    if (def.toolId === 'water_flask') {
      const slot = state.inventory.find((s) => s.itemId === 'tool_water_flask');
      if (slot && (slot.durability ?? 0) > 0 && state.vitals.thirst < 98) {
        slot.durability = (slot.durability ?? 1) - 1;
        state.vitals.thirst = Math.min(100, state.vitals.thirst + (def.restoreThirst ?? 36));
        state.activity = 'drink';
        state.activityTimer = 0.55;
        if (isAudioActive) soundEngine.playDrink();
        pushSurvivalToast(state, `Minum dari Kantung Air (${slot.durability}/5 tersisa)`, 'gain');
        return true;
      }
    }
    state.equippedTool = state.equippedTool === def.toolId ? 'none' : def.toolId;
    state.selectedHotbarItemId = state.equippedTool === 'none' ? null : itemId;
    if (isAudioActive) soundEngine.playClick();
    return true;
  }

  if (def.category === 'clothing' && def.outfitId) {
    state.equippedOutfit = def.outfitId;
    state.activity = 'bag';
    state.activityTimer = 0.4;
    if (isAudioActive) soundEngine.playConfirm();
    pushSurvivalToast(state, `Mengenakan ${def.name}`, 'gain');
    return true;
  }

  if (def.category === 'consumable') {
    if (!removeItemFromSlots(state.inventory, itemId, 1)) return false;
    if (def.restoreHp) state.vitals.hp = Math.min(state.vitals.maxHp, state.vitals.hp + def.restoreHp);
    if (def.restoreHunger) state.vitals.hunger = Math.min(100, state.vitals.hunger + def.restoreHunger);
    if (def.restoreThirst) state.vitals.thirst = Math.min(100, state.vitals.thirst + def.restoreThirst);
    if (def.restoreStamina) state.vitals.stamina = Math.min(state.vitals.maxStamina, state.vitals.stamina + def.restoreStamina);
    state.activity = def.restoreThirst && !def.restoreHunger ? 'drink' : 'eat';
    state.activityTimer = 0.55;
    if (isAudioActive) {
      if (state.activity === 'drink') soundEngine.playDrink();
      else soundEngine.playEat();
    }
    pushSurvivalToast(state, `Mengonsumsi ${def.name}`, 'gain');
    return true;
  }

  return false;
}

export function setEquippedToolDirect(state: SurvivalWorldState, tool: ToolId): void {
  state.equippedTool = tool;
}

export function setEquippedOutfitDirect(state: SurvivalWorldState, outfit: OutfitId): void {
  state.equippedOutfit = outfit;
}

export function craftSurvivalRecipe(
  state: SurvivalWorldState,
  recipeId: string,
  isAudioActive = true
): boolean {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canCraftRecipe(state.inventory, recipe)) {
    if (isAudioActive) soundEngine.playError();
    pushSurvivalToast(state, 'Bahan crafting kurang', 'warn');
    return false;
  }

  for (const ing of recipe.ingredients) {
    removeItemFromSlots(state.inventory, ing.itemId, ing.quantity);
  }

  const def = getItemDef(recipe.resultItemId);
  const added = addItemToSlots(
    state.inventory,
    state.maxInventorySlots,
    recipe.resultItemId,
    recipe.resultQty,
    def?.durabilityMax
  );
  if (!added) {
    pushSurvivalToast(state, 'Tas penuh!', 'warn');
    return false;
  }

  if (def?.category === 'tool' && def.toolId) {
    state.equippedTool = def.toolId;
  } else if (def?.category === 'clothing' && def.outfitId) {
    state.equippedOutfit = def.outfitId;
  }

  state.activity = 'craft';
  state.activityTimer = 0.65;
  state.totalCrafted += 1;
  if (isAudioActive) soundEngine.playCraftComplete();
  pushSurvivalToast(state, `Berhasil membuat ${def?.name ?? recipe.resultItemId} ×${recipe.resultQty}`, 'gain');
  return true;
}

export function selectGhostStructure(
  state: SurvivalWorldState,
  kind: StructureKind,
  playerX: number,
  playerZ: number,
  playerAngle: number
): void {
  state.ghostBuild.active = true;
  state.ghostBuild.kind = kind;
  state.ghostBuild.x = Math.round((playerX + Math.cos(playerAngle) * 3.0) * 2) / 2;
  state.ghostBuild.z = Math.round((playerZ + Math.sin(playerAngle) * 3.0) * 2) / 2;
  updateGhostBuildTransform(state, playerX, playerZ, playerAngle);
}

export function rotateGhostStructure(state: SurvivalWorldState): void {
  state.ghostBuild.rotationY = (state.ghostBuild.rotationY + Math.PI / 2) % (Math.PI * 2);
}

export function nudgeGhostStructure(
  state: SurvivalWorldState,
  dx: number,
  dz: number
): void {
  state.ghostBuild.x += dx;
  state.ghostBuild.z += dz;
}

export function confirmGhostStructurePlacement(
  state: SurvivalWorldState,
  isAudioActive = true
): PlacedStructure | null {
  const gb = state.ghostBuild;
  if (!gb.active || !gb.valid) {
    if (isAudioActive) soundEngine.playError();
    if (gb.reason) pushSurvivalToast(state, gb.reason, 'warn');
    return null;
  }

  const bp = BLUEPRINTS_BY_KIND[gb.kind];
  if (!bp || !canAffordStructure(state.inventory, gb.kind)) {
    if (isAudioActive) soundEngine.playError();
    pushSurvivalToast(state, 'Bahan bangunan tidak mencukupi', 'warn');
    return null;
  }

  for (const c of bp.cost) {
    removeItemFromSlots(state.inventory, c.itemId, c.quantity);
  }

  const placed: PlacedStructure = {
    id: `str_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: gb.kind,
    x: gb.x,
    y: gb.y,
    z: gb.z,
    rotationY: gb.rotationY,
    hp: 100,
    maxHp: 100,
    doorOpen: gb.kind === 'doorway' ? false : undefined,
    lampOn: gb.kind === 'lamp' ? true : undefined,
    campfireLit: gb.kind === 'campfire' ? true : undefined,
    storageSlots: gb.kind === 'cabinet' ? [] : undefined,
  };
  state.structures.push(placed);
  state.activity = 'build';
  state.activityTimer = 0.52;
  state.totalBuilt += 1;

  // Set or update Home Location when placing core home structures
  if (!state.homePos || gb.kind === 'bed' || gb.kind === 'foundation') {
    state.homePos = { x: placed.x, z: placed.z };
    const existingHome = state.markers.find((m) => m.kind === 'home');
    if (existingHome) {
      existingHome.x = placed.x;
      existingHome.z = placed.z;
    } else {
      state.markers.unshift({
        id: 'mk_home',
        label: 'Rumah Saya',
        x: placed.x,
        z: placed.z,
        kind: 'home',
      });
    }
  }

  if (isAudioActive) soundEngine.playBuildPlace();
  pushSurvivalToast(state, `${bp.name} berhasil dipasang`, 'gain');
  return placed;
}

export function demolishNearestStructure(
  state: SurvivalWorldState,
  px: number,
  pz: number,
  isAudioActive = true
): boolean {
  let nearestIdx = -1;
  let nearestDist = 4.5;
  for (let i = 0; i < state.structures.length; i++) {
    const d = Math.hypot(state.structures[i].x - px, state.structures[i].z - pz);
    if (d < nearestDist) {
      nearestDist = d;
      nearestIdx = i;
    }
  }
  if (nearestIdx === -1) return false;
  const removed = state.structures.splice(nearestIdx, 1)[0];
  const bp = BLUEPRINTS_BY_KIND[removed.kind];
  if (bp) {
    for (const c of bp.cost) {
      const refund = Math.max(1, Math.floor(c.quantity * 0.5));
      addItemToSlots(state.inventory, state.maxInventorySlots, c.itemId, refund);
    }
  }
  if (isAudioActive) soundEngine.playChopWood();
  pushSurvivalToast(state, `${bp?.name ?? 'Bangunan'} dibongkar (bahan dikembalikan sebagian)`, 'neutral');
  return true;
}

export function transferCabinetItem(
  state: SurvivalWorldState,
  cabinetId: string,
  itemId: string,
  direction: 'to_cabinet' | 'to_bag'
): boolean {
  const cab = state.structures.find((s) => s.id === cabinetId && s.kind === 'cabinet');
  if (!cab) return false;
  if (!cab.storageSlots) cab.storageSlots = [];

  if (direction === 'to_cabinet') {
    if (!removeItemFromSlots(state.inventory, itemId, 1)) return false;
    if (!addItemToSlots(cab.storageSlots, 24, itemId, 1)) {
      addItemToSlots(state.inventory, state.maxInventorySlots, itemId, 1);
      return false;
    }
  } else {
    if (!removeItemFromSlots(cab.storageSlots, itemId, 1)) return false;
    if (!addItemToSlots(state.inventory, state.maxInventorySlots, itemId, 1)) {
      addItemToSlots(cab.storageSlots, 24, itemId, 1);
      return false;
    }
  }
  return true;
}

export function toggleCustomMapMarker(
  state: SurvivalWorldState,
  wx: number,
  wz: number,
  label = 'Penanda Kustom'
): void {
  const existingIdx = state.markers.findIndex(
    (m) => m.kind === 'pin' && Math.hypot(m.x - wx, m.z - wz) < 12
  );
  if (existingIdx >= 0) {
    state.markers.splice(existingIdx, 1);
  } else {
    state.markers.push({
      id: `pin_${Date.now()}`,
      label,
      x: Math.round(wx),
      z: Math.round(wz),
      kind: 'pin',
    });
  }
}

export type { AnimalEntity };
