import * as THREE from 'three';
import {
  classifySurvivalBiome,
  computeOpenWorldHeight,
  isWaterAtWorld,
  WATER_LEVEL,
} from '../../survival/biomes';
import { ArenaMap } from '../../types';
import { BuiltArenaScene, WORLD_SCALE } from '../arena/types';
import { createGrassMeadowTexture } from './textures';

export interface SurvivalWaterHandles {
  waterMesh: THREE.Mesh;
  grassInstanced: THREE.InstancedMesh;
}

export function buildOpenWorldTerrainScene(
  arena: ArenaMap,
  anisotropy: number
): BuiltArenaScene & { waterMesh: THREE.Mesh; grassInstanced: THREE.InstancedMesh } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const wMeters = arena.width * WORLD_SCALE; // 360m
  const terrainExtent = Math.max(380, wMeters + 20);
  const segments = 140;

  const geo = track(new THREE.PlaneGeometry(terrainExtent, terrainExtent, segments, segments));
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cHomestead = new THREE.Color(0x528844);
  const cMeadow = new THREE.Color(0x477d3b);
  const cForest = new THREE.Color(0x315c2c);
  const cPasture = new THREE.Color(0x5b8f42);
  const cSand = new THREE.Color(0xb2a07a);
  const cRiverbed = new THREE.Color(0x5e5846);
  const cRock = new THREE.Color(0x6e7378);
  const cAlpine = new THREE.Color(0x888f96);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = computeOpenWorldHeight(x, z);
    pos.setY(i, h);

    const biome = classifySurvivalBiome(x, z);
    const microVar = Math.sin(x * 0.14 + z * 0.11) * 0.05;

    if (h < WATER_LEVEL - 0.15) {
      tmpColor.copy(cRiverbed);
    } else if (h < WATER_LEVEL + 0.35 && (biome === 'riverbank' || biome === 'lake')) {
      const t = THREE.MathUtils.clamp((h - (WATER_LEVEL - 0.15)) / 0.5, 0, 1);
      tmpColor.copy(cRiverbed).lerp(cSand, t);
    } else if (biome === 'riverbank' || biome === 'lake') {
      const t = THREE.MathUtils.clamp((h - WATER_LEVEL) / 1.4, 0, 1);
      tmpColor.copy(cSand).lerp(cMeadow, t);
    } else if (biome === 'mountain') {
      const rockT = THREE.MathUtils.clamp((h - 2.4) / 7.5, 0, 1);
      tmpColor.copy(cForest).lerp(cRock, rockT);
      if (h > 8.5) {
        tmpColor.lerp(cAlpine, THREE.MathUtils.clamp((h - 8.5) / 5.0, 0, 1));
      }
    } else if (biome === 'forest') {
      tmpColor.copy(cForest);
    } else if (biome === 'pasture') {
      tmpColor.copy(cPasture);
    } else if (biome === 'homestead') {
      tmpColor.copy(cHomestead);
    } else {
      tmpColor.copy(cMeadow);
    }

    tmpColor.offsetHSL(0, 0, microVar);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const groundTex = track(createGrassMeadowTexture(anisotropy));
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Translucent Freshwater River & Lake Plane
  const waterGeo = track(new THREE.PlaneGeometry(terrainExtent, terrainExtent, 48, 48));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2c7d96,
      roughness: 0.14,
      metalness: 0.12,
      transmission: 0.15,
      transparent: true,
      opacity: 0.82,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  waterMesh.name = 'survival_water';
  group.add(waterMesh);

  // Instanced Grass Blades across Meadows, Homestead & Pasture
  const grassBladeGeo = track(new THREE.ConeGeometry(0.065, 0.42, 3));
  grassBladeGeo.translate(0, 0.21, 0);
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x629e4a,
      roughness: 0.85,
      metalness: 0.0,
    })
  );

  const grassCount = 2400;
  const grassInstanced = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
  grassInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeColor = new THREE.Color();
  let placedGrass = 0;

  for (let i = 0; i < 6500 && placedGrass < grassCount; i++) {
    const rx = Math.sin(i * 12.9898 + 1.1) * 43758.5453;
    const rz = Math.sin(i * 78.233 + 2.7) * 23421.631;
    const fx = rx - Math.floor(rx);
    const fz = rz - Math.floor(rz);
    const wx = (fx - 0.5) * 260;
    const wz = (fz - 0.5) * 260;

    if (isWaterAtWorld(wx, wz)) continue;
    const h = computeOpenWorldHeight(wx, wz);
    if (h < WATER_LEVEL + 0.22 || h > 5.8) continue;

    dummy.position.set(wx, h - 0.02, wz);
    dummy.rotation.set((fx - 0.5) * 0.25, fx * Math.PI * 2, (fz - 0.5) * 0.25);
    const sc = 0.7 + ((i % 7) / 7) * 0.85;
    dummy.scale.set(1.1, sc, 1.1);
    dummy.updateMatrix();
    grassInstanced.setMatrixAt(placedGrass, dummy.matrix);

    bladeColor.setHex(i % 4 === 0 ? 0x76b355 : i % 4 === 1 ? 0x568d40 : 0x67a34b);
    grassInstanced.setColorAt(placedGrass, bladeColor);
    placedGrass++;
  }
  grassInstanced.count = placedGrass;
  grassInstanced.instanceMatrix.needsUpdate = true;
  if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
  grassInstanced.computeBoundingSphere();
  group.add(grassInstanced);

  // Instanced Wildflowers (white & warm yellow blossoms)
  const flowerGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  const flowerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.0,
    })
  );
  const flowerCount = 460;
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let placedFlowers = 0;
  for (let i = 0; i < 1800 && placedFlowers < flowerCount; i++) {
    const rx = Math.sin(i * 41.7 + 3.2) * 19283.11;
    const rz = Math.cos(i * 59.3 + 1.4) * 31924.77;
    const wx = (rx - Math.floor(rx) - 0.5) * 220;
    const wz = (rz - Math.floor(rz) - 0.5) * 220;
    if (isWaterAtWorld(wx, wz)) continue;
    const h = computeOpenWorldHeight(wx, wz);
    if (h < WATER_LEVEL + 0.3 || h > 4.2) continue;

    dummy.position.set(wx, h + 0.18, wz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(1, 0.7, 1);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    bladeColor.setHex(i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xf8fafc : 0xfde68a);
    flowerInst.setColorAt(placedFlowers, bladeColor);
    placedFlowers++;
  }
  flowerInst.count = placedFlowers;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  group.add(flowerInst);

  return {
    group,
    pickupMeshes: new Map(),
    turretMeshes: new Map(),
    hazardVents: [],
    colliders: [],
    disposables,
    waterMesh,
    grassInstanced,
  };
}
