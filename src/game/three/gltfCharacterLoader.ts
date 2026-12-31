import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getAnimeGradientMap } from './materials';

export type AnimKey =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'skill'
  | 'ultimate'
  | 'hit'
  | 'victory'
  | 'defeat';

// Peta aksi game -> nama clip di file Quaternius & model Vanguard (urutan = prioritas fallback)
const CLIP_MAP: Record<AnimKey, string[]> = {
  idle: ['Idle_Neutral', 'Idle', 'Idle_Sword'],
  walk: ['Walk', 'Run'],
  run: ['Run', 'Walk'],
  attack: ['Sword_Slash', 'Punch_Right', 'Gun_Shoot', 'Attack'],
  skill: ['Kick_Right', 'Punch_Left', 'Sword_Slash', 'Skill'],
  ultimate: ['Roll', 'Sword_Slash', 'Kick_Left', 'Ultimate'],
  hit: ['HitRecieve', 'HitRecieve_2', 'Hit'],
  victory: ['Wave', 'Interact', 'Victory', 'Idle'],
  defeat: ['Death', 'Defeat'],
};

// Aksi yang main sekali lalu berhenti / kembali ke idle
const ONE_SHOT: AnimKey[] = ['attack', 'skill', 'ultimate', 'hit', 'victory', 'defeat'];

export interface CharacterOptions {
  url: string; // contoh: "/models/Swat.gltf" atau "/models/dark_vanguard.glb"
  targetHeight?: number; // tinggi akhir dalam unit dunia
  // warna per nama material di file. contoh: { Swat: 0x0b1220, Visor: 0x00e5ff }
  tint?: Record<string, number>;
  // opsional: ganti material (misal toon) per mesh setelah warna diterapkan
  materialHook?: (mat: THREE.MeshStandardMaterial, mesh: THREE.Mesh) => THREE.Material;
  // opsional: ketajaman tekstur untuk viewport Showcase / Arena
  maxAnisotropy?: number;
}

export interface LoadedCharacter {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  play: (key: AnimKey, fade?: number, force?: boolean) => void;
  getCurrentKey: () => AnimKey | null;
  update: (dt: number) => void;
  dispose: () => void;
}

export interface ManifestEntryObject {
  url: string;
  targetHeight?: number;
  tint?: Record<string, number>;
}

export type ManifestEntry = string | ManifestEntryObject;

export const HERO_MODEL_MANIFEST_URL = '/models/manifest.json';

const DEFAULT_MANIFEST: Record<string, ManifestEntry> = {
  kuro: {
    url: '/models/dark_vanguard.glb',
    targetHeight: 1.88,
  },
};

interface CachedSource {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<CachedSource>>();
const resolvedCache = new Map<string, CachedSource>();

let manifestData: Record<string, ManifestEntryObject> | null = null;
let manifestPromise: Promise<Record<string, ManifestEntryObject>> | null = null;

function normalizeManifest(raw: Record<string, ManifestEntry>): Record<string, ManifestEntryObject> {
  const out: Record<string, ManifestEntryObject> = {};
  for (const [heroId, entry] of Object.entries(raw)) {
    if (typeof entry === 'string') {
      out[heroId] = { url: entry, targetHeight: 1.88 };
    } else if (entry && typeof entry.url === 'string') {
      out[heroId] = {
        url: entry.url,
        targetHeight: entry.targetHeight ?? 1.88,
        tint: entry.tint,
      };
    }
  }
  return out;
}

function loadOnce(url: string): Promise<CachedSource> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => {
      const src: CachedSource = { scene: g.scene, animations: g.animations || [] };
      resolvedCache.set(url, src);
      return src;
    });
    cache.set(url, p);
  }
  return p;
}

export async function preloadHeroManifest(): Promise<Record<string, ManifestEntryObject>> {
  if (manifestData) return manifestData;
  if (manifestPromise) return manifestPromise;

  manifestPromise = (async () => {
    const defaults = normalizeManifest(DEFAULT_MANIFEST);
    try {
      const res = await fetch(HERO_MODEL_MANIFEST_URL, { cache: 'no-cache' });
      if (res.ok) {
        const json = (await res.json()) as Record<string, ManifestEntry>;
        manifestData = { ...defaults, ...normalizeManifest(json) };
        return manifestData;
      }
    } catch {
      // Offline fallback to bundled manifest
    }
    manifestData = defaults;
    return manifestData;
  })();

  return manifestPromise;
}

export function getRegisteredHeroModelConfig(heroId: string): ManifestEntryObject | null {
  const map = manifestData ?? normalizeManifest(DEFAULT_MANIFEST);
  return map[heroId] ?? null;
}

export function isHeroModelCached(heroId: string): boolean {
  const cfg = getRegisteredHeroModelConfig(heroId);
  return !!(cfg && resolvedCache.has(cfg.url));
}

export async function preloadCharacterModel(url: string): Promise<boolean> {
  try {
    await loadOnce(url);
    return true;
  } catch (err) {
    console.warn(`[gltfCharacterLoader] Failed to preload "${url}":`, err);
    cache.delete(url);
    return false;
  }
}

export async function preloadAllRegisteredHeroModels(): Promise<void> {
  const manifest = await preloadHeroManifest();
  await Promise.all(Object.values(manifest).map((entry) => preloadCharacterModel(entry.url)));
}

/**
 * Default anime + rim shading hook preserving PBR metalness on armor/weapons while
 * applying crisp 4-band anime cel shading on face, skin, and hair.
 */
export function createAnimeMaterialHook(team: 'A' | 'B' = 'A') {
  return (mat: THREE.MeshStandardMaterial, mesh: THREE.Mesh): THREE.Material => {
    const nameLower = `${mat.name || ''} ${mesh.name || ''}`.toLowerCase();
    const isSkinOrFace =
      nameLower.includes('skin') ||
      nameLower.includes('face') ||
      nameLower.includes('ear') ||
      nameLower.includes('eye') ||
      nameLower.includes('mouth');
    const isHair = nameLower.includes('hair');
    const isArmorOrMetal =
      nameLower.includes('armor') ||
      nameLower.includes('silver') ||
      nameLower.includes('metal') ||
      nameLower.includes('sword') ||
      nameLower.includes('blade') ||
      nameLower.includes('weapon') ||
      (mat.metalness !== undefined && mat.metalness > 0.55);

    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
    }

    if (mat.transparent && mat.alphaTest === 0 && (isHair || nameLower.includes('lash'))) {
      mat.alphaTest = 0.42;
      mat.transparent = false;
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
    }

    if (
      mesh.name.includes('Hair') ||
      mesh.name.includes('Coat') ||
      mesh.name.includes('WhiteArmor') ||
      mesh.name.includes('SilverHardware') ||
      mesh.name.includes('Ears') ||
      mesh.name.includes('Face') ||
      mesh.name.includes('Head')
    ) {
      mesh.receiveShadow = false;
    }

    if (team === 'B' && (mat.name === 'WhiteSilverArmorMat' || mesh.name.includes('WhiteArmor'))) {
      mat.color?.setHex(0xd4c2c6);
    }

    if ((isSkinOrFace || isHair) && !isArmorOrMetal && mat.isMeshStandardMaterial) {
      const toon = new THREE.MeshToonMaterial({
        name: mat.name,
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        map: mat.map ?? null,
        gradientMap: getAnimeGradientMap(),
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
        alphaTest: mat.alphaTest,
        transparent: mat.transparent,
        side: mat.side,
      });

      toon.onBeforeCompile = (shader) => {
        shader.uniforms.uRimColor = {
          value: new THREE.Color(isHair ? 0x94a3b8 : 0xf1f5f9),
        };
        shader.uniforms.uRimStrength = { value: isHair ? 0.24 : 0.14 };
        shader.fragmentShader =
          `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float vaRim = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0);
          gl_FragColor.rgb += uRimColor * pow(vaRim, 3.2) * uRimStrength;
          #include <dithering_fragment>
          `
        );
      };
      toon.customProgramCacheKey = () => (isHair ? 'va-anime-hair-toon' : 'va-anime-skin-toon');
      // Dispose the temporary cloned MeshStandardMaterial since we replaced it with MeshToonMaterial
      mat.dispose();
      return toon;
    }

    mat.envMapIntensity = isArmorOrMetal ? 1.18 : 0.92;
    return mat;
  };
}

function buildCharacterInstance(src: CachedSource, opts: CharacterOptions): LoadedCharacter {
  const { targetHeight = 1.88, tint, materialHook, maxAnisotropy = 4 } = opts;

  // Clone aman untuk model ber-skeleton (supaya hero yang sama bisa dipakai dobel)
  const model = SkeletonUtils.clone(src.scene) as THREE.Object3D;
  const root = new THREE.Group();
  root.add(model);

  // Normalisasi skala dan taruh kaki di y = 0
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0 ? targetHeight / size.y : 1;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  box2.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box2.min.y;

  // Warna per hero + shadow
  const ownedMaterials: THREE.Material[] = [];
  const aniso = Math.min(8, maxAnisotropy);
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // cegah karakter hilang saat animasi
    mesh.userData.sharedGlbGeometry = true;

    const toArray = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = toArray.map((m) => {
      let mat = (m as THREE.MeshStandardMaterial).clone();
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = aniso;
      }
      if (tint && mat.name in tint) mat.color.setHex(tint[mat.name]);
      if (materialHook) mat = materialHook(mat, mesh) as THREE.MeshStandardMaterial;
      ownedMaterials.push(mat);
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });

  // Animasi
  const mixer = new THREE.AnimationMixer(model);
  const byName = new Map(src.animations.map((c) => [c.name, c]));
  const byLower = new Map(src.animations.map((c) => [c.name.toLowerCase(), c]));
  const actions = new Map<AnimKey, THREE.AnimationAction>();

  (Object.keys(CLIP_MAP) as AnimKey[]).forEach((key) => {
    let clip: THREE.AnimationClip | undefined;
    for (const candidate of CLIP_MAP[key]) {
      clip = byName.get(candidate) ?? byLower.get(candidate.toLowerCase());
      if (clip) break;
    }
    // Tidak ada clip yang cocok -> jangan crash, nanti fallback ke idle
    if (!clip) return;
    const action = mixer.clipAction(clip);
    if (ONE_SHOT.includes(key)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions.set(key, action);
  });

  if (!actions.has('idle') && src.animations.length > 0) {
    const fallbackAction = mixer.clipAction(src.animations[0]);
    fallbackAction.setLoop(THREE.LoopRepeat, Infinity);
    actions.set('idle', fallbackAction);
  }

  let current: THREE.AnimationAction | null = null;
  let currentKey: AnimKey | null = null;

  const play = (key: AnimKey, fade = 0.2, force = false) => {
    const resolvedKey: AnimKey = actions.has(key) ? key : 'idle';
    const next = actions.get(resolvedKey);
    if (!next) return;
    if (next === current && !force) return;

    next.enabled = true;
    next.reset();
    if (fade <= 0) {
      next.setEffectiveWeight(1).play();
    } else {
      next.fadeIn(fade).play();
    }
    if (current && current !== next && fade > 0) {
      current.fadeOut(fade);
    } else if (current && current !== next) {
      current.stop();
    }
    current = next;
    currentKey = resolvedKey;
  };

  // Setelah aksi sekali jalan selesai, balik ke idle (kecuali defeat)
  mixer.addEventListener('finished', () => {
    if (currentKey && currentKey !== 'defeat') play('idle', 0.15);
  });

  play('idle', 0);
  mixer.update(0);

  return {
    root,
    mixer,
    play,
    getCurrentKey: () => currentKey,
    update: (dt: number) => mixer.update(dt),
    dispose: () => {
      mixer.stopAllAction();
      ownedMaterials.forEach((m) => m.dispose());
    },
  };
}

export async function loadCharacter(opts: CharacterOptions): Promise<LoadedCharacter> {
  const src = await loadOnce(opts.url);
  return buildCharacterInstance(src, opts);
}

export function instantiateCachedCharacter(opts: CharacterOptions): LoadedCharacter | null {
  const src = resolvedCache.get(opts.url);
  if (!src) return null;
  return buildCharacterInstance(src, opts);
}
