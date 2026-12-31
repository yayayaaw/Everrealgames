import * as THREE from 'three';
import {
  LoadedCharacter,
  createAnimeMaterialHook,
  getRegisteredHeroModelConfig,
  instantiateCachedCharacter,
  loadCharacter,
} from '../gltfCharacterLoader';
import { buildProceduralHeroRig } from './proceduralBuilder';
import { HeroRig } from './types';

function wrapLoadedCharacterAsHeroRig(
  loaded: LoadedCharacter,
  heroId: string,
  team: 'A' | 'B',
  isPlayer: boolean,
  shadowTex?: THREE.Texture,
  options?: { showRing?: boolean }
): HeroRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  bodyGroup.add(loaded.root);

  if (shadowTex) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 1.65),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.02;
    root.add(shadowPlane);
  }

  const showRing = options?.showRing !== false;
  const ringColor = isPlayer ? 0xf8fafc : team === 'A' ? 0x94a3b8 : 0xdc2626;
  const teamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.65, 36),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isPlayer ? 0.85 : 0.65,
      depthWrite: false,
    })
  );
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.03;
  teamRing.visible = showRing;
  root.add(teamRing);

  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      wireframe: true,
    })
  );
  shieldDome.position.y = 1.0;
  shieldDome.visible = false;
  root.add(shieldDome);

  const armorMeshes: THREE.Mesh[] = [];
  loaded.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const matNames = mats.map((m) => m?.name || '').join(' ');
    const nameLower = `${mesh.name || ''} ${matNames}`.toLowerCase();
    const isFaceOrSkin =
      nameLower.includes('skin') ||
      nameLower.includes('face') ||
      nameLower.includes('ear') ||
      nameLower.includes('eye') ||
      nameLower.includes('mouth');
    if (!isFaceOrSkin) {
      armorMeshes.push(mesh);
    }
  });

  const fallbackGroup = new THREE.Group();
  const dummyMesh = new THREE.Mesh();

  return {
    root,
    bodyGroup,
    hips: fallbackGroup,
    torso: fallbackGroup,
    chestCore: dummyMesh,
    head: fallbackGroup,
    leftShoulder: fallbackGroup,
    rightShoulder: fallbackGroup,
    leftForearm: fallbackGroup,
    rightForearm: fallbackGroup,
    leftLeg: fallbackGroup,
    rightLeg: fallbackGroup,
    leftShin: fallbackGroup,
    rightShin: fallbackGroup,
    weaponGroup: fallbackGroup,
    offhandGroup: fallbackGroup,
    teamRing,
    shieldDome,
    armorMeshes,
    emissiveMeshes: [],
    heroId,
    isGlb: true,
    gltfChar: loaded,
    mixer: loaded.mixer,
    activeClip: 'idle',
    wasDead: false,
  };
}

export async function buildHeroRigAsync(
  heroId: string,
  team: 'A' | 'B',
  isPlayer: boolean,
  shadowTex?: THREE.Texture,
  options?: { showRing?: boolean; maxAnisotropy?: number }
): Promise<HeroRig> {
  const cfg = getRegisteredHeroModelConfig(heroId);
  if (cfg) {
    try {
      const loaded = await loadCharacter({
        url: cfg.url,
        targetHeight: cfg.targetHeight ?? 1.88,
        tint: cfg.tint,
        materialHook: createAnimeMaterialHook(team),
        maxAnisotropy: options?.maxAnisotropy,
      });
      return wrapLoadedCharacterAsHeroRig(loaded, heroId, team, isPlayer, shadowTex, options);
    } catch (err) {
      console.warn(`[characterModels] Failed to load GLTF for "${heroId}" (${cfg.url}), using fallback rig:`, err);
    }
  }
  return buildHeroRig(heroId, team, isPlayer, shadowTex, options);
}

export function buildHeroRig(
  heroId: string,
  team: 'A' | 'B',
  isPlayer: boolean,
  shadowTex?: THREE.Texture,
  options?: { showRing?: boolean; maxAnisotropy?: number }
): HeroRig {
  const cfg = getRegisteredHeroModelConfig(heroId);
  if (cfg) {
    const cached = instantiateCachedCharacter({
      url: cfg.url,
      targetHeight: cfg.targetHeight ?? 1.88,
      tint: cfg.tint,
      materialHook: createAnimeMaterialHook(team),
      maxAnisotropy: options?.maxAnisotropy,
    });
    if (cached) {
      return wrapLoadedCharacterAsHeroRig(cached, heroId, team, isPlayer, shadowTex, options);
    }
  }

  return buildProceduralHeroRig(heroId, team, isPlayer, shadowTex, options);
}
