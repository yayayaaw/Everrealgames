import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SURVIVAL_WORLD_ID } from '../../survivalWorld';
import { ArenaMap } from '../../types';
import { createSkyDomeTexture, detectSoftwareWebGL } from '../materials';
import { ArenaAtmosphereHandles } from './types';

// Cache PMREM environment per WebGLRenderer so switching arenas in preview never regenerates cubemaps
const rendererPmremCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

export function configureArenaAtmosphere(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  arena: ArenaMap,
  shadowsOn: boolean,
  shadowMapDim: number
): ArenaAtmosphereHandles {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isSurvival = arena.id === SURVIVAL_WORLD_ID;
  const isCryo = arena.id === 'cryo_rift';
  const isFoundry = arena.id === 'titanium_foundry';

  const fogHex = isSurvival
    ? 0x9ec5de
    : isCryo
    ? 0x0d1219
    : isFoundry
    ? 0x0a0b0f
    : 0x08090d;

  scene.background = new THREE.Color(fogHex);
  scene.fog = new THREE.FogExp2(fogHex, isSurvival ? 0.0036 : 0.0112);

  // Studio IBL reflections (skip heavy PMREM compile on software WebGL for instant startup)
  if (!detectSoftwareWebGL()) {
    let envTex = rendererPmremCache.get(renderer);
    if (!envTex) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      rendererPmremCache.set(renderer, envTex);
      pmrem.dispose();
    }
    scene.environment = envTex;
  }

  // Procedural Sky Dome
  const skyTex = track(
    isSurvival
      ? createSkyDomeTexture('#4d83b8', '#8ab9dc', '#d4e6f2')
      : isCryo
      ? createSkyDomeTexture('#06080d', '#101621', '#1d2634')
      : isFoundry
      ? createSkyDomeTexture('#050608', '#0e1016', '#1b1d23')
      : createSkyDomeTexture('#040507', '#0c0f15', '#191e28')
  );
  const skyGeo = track(new THREE.SphereGeometry(220, 28, 18));
  const skyMat = track(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Balanced 3-Point Environmental Lighting
  const hemiLight = new THREE.HemisphereLight(
    isSurvival ? 0xcbe8ff : isCryo ? 0xdbeafe : 0xcbd5e1,
    isSurvival ? 0x3a5233 : 0x161920,
    isSurvival ? 1.05 : 0.84
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    isSurvival ? 0xfff9ed : isFoundry ? 0xfff5e8 : 0xf1f5f9,
    isSurvival ? 2.05 : 1.9
  );
  keyLight.position.set(22, 34, 18);
  keyLight.castShadow = shadowsOn;
  keyLight.shadow.mapSize.set(shadowMapDim, shadowMapDim);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 110;
  const bound = isSurvival ? 38 : 30;
  keyLight.shadow.camera.left = -bound;
  keyLight.shadow.camera.right = bound;
  keyLight.shadow.camera.top = bound;
  keyLight.shadow.camera.bottom = -bound;
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(isCryo ? 0xbfdbfe : 0x94a3b8, isSurvival ? 0.38 : 0.72);
  rimLight.position.set(-24, 16, -22);
  scene.add(rimLight);

  return { keyLight, rimLight, hemiLight, skyMesh, disposables };
}
