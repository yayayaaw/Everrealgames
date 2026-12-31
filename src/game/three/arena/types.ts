import * as THREE from 'three';
import { ArenaMap } from '../../types';

export const WORLD_SCALE = 1 / 40; // 40 physics px = 1 Three.js meter

export function toWorldX(px: number, arena: ArenaMap): number {
  return (px - arena.width / 2) * WORLD_SCALE;
}

export function toWorldZ(py: number, arena: ArenaMap): number {
  return (py - arena.height / 2) * WORLD_SCALE;
}

export interface ArenaColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltArenaScene {
  group: THREE.Group;
  pickupMeshes: Map<string, THREE.Group>;
  turretMeshes: Map<string, { root: THREE.Group; head: THREE.Group }>;
  hazardVents: THREE.Mesh[];
  colliders: ArenaColliderBox[];
  disposables: { dispose: () => void }[];
}

export interface ArenaAtmosphereHandles {
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyMesh: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

export interface ArenaPaletteMaterials {
  floorMat: THREE.MeshStandardMaterial;
  abyssFloorMat: THREE.MeshStandardMaterial;
  archDarkMat: THREE.MeshStandardMaterial;
  charcoalMat: THREE.MeshStandardMaterial;
  silverMetalMat: THREE.MeshPhysicalMaterial;
  brightTrimMat: THREE.MeshStandardMaterial;
  coldLightMat: THREE.MeshStandardMaterial;
  inlayMat: THREE.MeshStandardMaterial;
}
