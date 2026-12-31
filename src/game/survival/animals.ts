import {
  computeOpenWorldHeight,
  getTerrainSlopeAtWorld,
  isWaterAtWorld,
  SURVIVAL_PLAYABLE_LIMIT,
} from './biomes';
import { AnimalEntity, AnimalSpecies, PlacedStructure } from './types';

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const SPECIES_LABELS: Record<AnimalSpecies, string> = {
  cow: 'Sapi',
  goat: 'Kambing',
  sheep: 'Domba',
  chicken: 'Ayam',
  deer: 'Rusa',
};

export function createInitialAnimals(seed = 2026): AnimalEntity[] {
  const rng = seededRand(seed + 419);
  const animals: AnimalEntity[] = [];

  const pastureCenter = { x: 52, z: 44 };
  const closeMeadow = { x: 24, z: 18 };
  const forestZone = { x: -16, z: -56 };

  const spawns: { species: AnimalSpecies; cx: number; cz: number; spread: number; count: number }[] = [
    { species: 'cow', cx: pastureCenter.x, cz: pastureCenter.z, spread: 24, count: 4 },
    { species: 'sheep', cx: pastureCenter.x + 12, cz: pastureCenter.z + 10, spread: 22, count: 5 },
    { species: 'goat', cx: pastureCenter.x - 10, cz: pastureCenter.z - 14, spread: 22, count: 4 },
    { species: 'chicken', cx: closeMeadow.x, cz: closeMeadow.z, spread: 14, count: 5 },
    { species: 'chicken', cx: pastureCenter.x - 6, cz: pastureCenter.z + 14, spread: 12, count: 3 },
    { species: 'deer', cx: forestZone.x, cz: forestZone.z, spread: 34, count: 4 },
    { species: 'deer', cx: 74, cz: -38, spread: 28, count: 3 },
  ];

  let idx = 0;
  for (const group of spawns) {
    for (let i = 0; i < group.count; i++) {
      let x = group.cx;
      let z = group.cz;
      for (let attempt = 0; attempt < 18; attempt++) {
        const ax = group.cx + (rng() - 0.5) * group.spread * 2;
        const az = group.cz + (rng() - 0.5) * group.spread * 2;
        if (!isWaterAtWorld(ax, az) && getTerrainSlopeAtWorld(ax, az) < 0.45) {
          x = ax;
          z = az;
          break;
        }
      }
      const y = computeOpenWorldHeight(x, z);
      animals.push({
        id: `animal_${group.species}_${idx++}`,
        species: group.species,
        name: SPECIES_LABELS[group.species],
        x,
        y,
        z,
        vx: 0,
        vz: 0,
        rotationY: rng() * Math.PI * 2,
        state: rng() < 0.5 ? 'graze' : 'walk',
        stateTimer: 2 + rng() * 5,
        targetX: x + (rng() - 0.5) * 10,
        targetZ: z + (rng() - 0.5) * 10,
        produceTimer: rng() * 8, // mostly ready soon for pleasant interaction
        fedTimer: 0,
        walkPhase: rng() * Math.PI * 2,
      });
    }
  }

  return animals;
}

export function stepAnimals(
  animals: AnimalEntity[],
  playerX: number,
  playerZ: number,
  structures: PlacedStructure[],
  dt: number
): void {
  const limit = SURVIVAL_PLAYABLE_LIMIT - 12;

  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    if (a.produceTimer > 0) a.produceTimer = Math.max(0, a.produceTimer - dt);
    if (a.fedTimer > 0) a.fedTimer = Math.max(0, a.fedTimer - dt);

    a.stateTimer -= dt;
    const distToPlayer = Math.hypot(a.x - playerX, a.z - playerZ);

    // Wild deer gently trot away if player gets very close; farm livestock calmly notice player
    if (a.species === 'deer' && distToPlayer < 7.5 && a.state !== 'react') {
      a.state = 'react';
      a.stateTimer = 2.6;
      const awayX = (a.x - playerX) / Math.max(0.1, distToPlayer);
      const awayZ = (a.z - playerZ) / Math.max(0.1, distToPlayer);
      a.targetX = Math.max(-limit, Math.min(limit, a.x + awayX * 16));
      a.targetZ = Math.max(-limit, Math.min(limit, a.z + awayZ * 16));
    }

    if (a.stateTimer <= 0) {
      const roll = ((Math.sin(a.x * 13.7 + a.z * 7.3 + i) + 1) * 0.5);
      if (roll < 0.45) {
        a.state = 'walk';
        a.stateTimer = 3.2 + (i % 4);
        const angle = (a.rotationY + (roll - 0.25) * 3.8);
        const stepDist = a.species === 'chicken' ? 5.5 : 9.5;
        const candX = Math.max(-limit, Math.min(limit, a.x + Math.cos(angle) * stepDist));
        const candZ = Math.max(-limit, Math.min(limit, a.z + Math.sin(angle) * stepDist));
        if (!isWaterAtWorld(candX, candZ) && getTerrainSlopeAtWorld(candX, candZ) < 0.5) {
          a.targetX = candX;
          a.targetZ = candZ;
        } else {
          a.targetX = a.x - Math.cos(angle) * 6;
          a.targetZ = a.z - Math.sin(angle) * 6;
        }
      } else if (roll < 0.8) {
        a.state = 'graze';
        a.stateTimer = 3.5 + (i % 3);
      } else {
        a.state = 'rest';
        a.stateTimer = 4.2 + (i % 3);
      }
    }

    if (a.state === 'walk' || a.state === 'react') {
      const dx = a.targetX - a.x;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        a.state = 'graze';
        a.stateTimer = 3.2;
        a.vx = 0;
        a.vz = 0;
      } else {
        const baseSpeed =
          a.species === 'deer'
            ? a.state === 'react'
              ? 4.6
              : 2.1
            : a.species === 'chicken'
            ? 1.45
            : 1.65;
        const nextX = a.x + (dx / dist) * baseSpeed * dt;
        const nextZ = a.z + (dz / dist) * baseSpeed * dt;

        // Avoid stepping into water or solid structures
        let blocked = isWaterAtWorld(nextX, nextZ) || getTerrainSlopeAtWorld(nextX, nextZ) > 0.58;
        if (!blocked) {
          for (let sIdx = 0; sIdx < structures.length; sIdx++) {
            const st = structures[sIdx];
            if (Math.abs(nextX - st.x) < 1.9 && Math.abs(nextZ - st.z) < 1.9) {
              blocked = true;
              break;
            }
          }
        }

        if (blocked) {
          a.targetX = a.x - (dx / dist) * 4;
          a.targetZ = a.z - (dz / dist) * 4;
          a.vx = 0;
          a.vz = 0;
        } else {
          a.vx = (dx / dist) * baseSpeed;
          a.vz = (dz / dist) * baseSpeed;
          a.x = nextX;
          a.z = nextZ;
          a.rotationY = Math.atan2(dx, dz);
          a.walkPhase += dt * baseSpeed * 3.8;
        }
      }
    } else {
      a.vx = 0;
      a.vz = 0;
    }

    a.y = computeOpenWorldHeight(a.x, a.z);
  }
}
