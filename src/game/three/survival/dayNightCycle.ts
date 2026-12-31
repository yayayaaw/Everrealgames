import * as THREE from 'three';
import { ArenaAtmosphereHandles } from '../arena/types';

export interface SurvivalSkyExtras {
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  cloudsInstanced: THREE.InstancedMesh;
  cloudAnchors: { x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number }[];
  disposables: { dispose: () => void }[];
}

const _skyColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _sunColor = new THREE.Color();
const _dummy = new THREE.Object3D();

const C_DAWN_FOG = new THREE.Color(0xd99b78);
const C_DAY_FOG = new THREE.Color(0x9ec5de);
const C_DUSK_FOG = new THREE.Color(0xc97b5d);
const C_NIGHT_FOG = new THREE.Color(0x162033);

const C_DAWN_SUN = new THREE.Color(0xffb580);
const C_DAY_SUN = new THREE.Color(0xfff9ed);
const C_DUSK_SUN = new THREE.Color(0xff925e);
const C_NIGHT_MOON = new THREE.Color(0x9db8df);

export function createSurvivalSkyExtras(scene: THREE.Scene): SurvivalSkyExtras {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const sunGeo = track(new THREE.SphereGeometry(5.5, 16, 12));
  const sunMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfff3d1, fog: false })
  );
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  scene.add(sunDisc);

  const moonGeo = track(new THREE.SphereGeometry(3.8, 14, 10));
  const moonMat = track(
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
  );
  const moonDisc = new THREE.Mesh(moonGeo, moonMat);
  scene.add(moonDisc);

  // Drifting volumetric cloud puffs via InstancedMesh
  const cloudGeo = track(new THREE.SphereGeometry(1, 10, 8));
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      fog: false,
    })
  );
  const cloudAnchors: SurvivalSkyExtras['cloudAnchors'] = [];
  for (let c = 0; c < 18; c++) {
    const cx = ((c * 47) % 280) - 140;
    const cz = ((c * 83) % 280) - 140;
    const cy = 42 + (c % 5) * 2.5;
    const spd = 0.65 + (c % 4) * 0.2;
    // 3 puffs per cloud cluster
    cloudAnchors.push({ x: cx, y: cy, z: cz, sx: 8.5, sy: 2.6, sz: 5.5, speed: spd });
    cloudAnchors.push({ x: cx + 4.8, y: cy - 0.4, z: cz + 1.5, sx: 6.2, sy: 2.1, sz: 4.5, speed: spd });
    cloudAnchors.push({ x: cx - 4.4, y: cy - 0.5, z: cz - 1.2, sx: 5.8, sy: 2.0, sz: 4.2, speed: spd });
  }
  const cloudsInstanced = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudAnchors.length);
  cloudsInstanced.frustumCulled = false;
  cloudAnchors.forEach((ca, idx) => {
    _dummy.position.set(ca.x, ca.y, ca.z);
    _dummy.scale.set(ca.sx, ca.sy, ca.sz);
    _dummy.updateMatrix();
    cloudsInstanced.setMatrixAt(idx, _dummy.matrix);
  });
  cloudsInstanced.instanceMatrix.needsUpdate = true;
  cloudsInstanced.computeBoundingSphere();
  scene.add(cloudsInstanced);

  return { sunDisc, moonDisc, cloudsInstanced, cloudAnchors, disposables };
}

export function updateSurvivalDayNightAtmosphere(
  scene: THREE.Scene,
  atmo: ArenaAtmosphereHandles,
  extras: SurvivalSkyExtras,
  worldTime: number,
  playerX: number,
  playerY: number,
  playerZ: number,
  elapsed: number
): void {
  // Sun angle: worldTime 0.25 = sunrise (0 rad), 0.5 = noon (PI/2), 0.75 = sunset (PI), 0/1 = midnight
  const sunTheta = (worldTime - 0.25) * Math.PI * 2;
  const sunHeight = Math.sin(sunTheta); // +1 noon, -1 midnight
  const sunHoriz = Math.cos(sunTheta);

  // Orbit sky disc & key directional light around player
  const sunRadius = 155;
  extras.sunDisc.position.set(
    playerX + sunHoriz * sunRadius,
    Math.max(-35, sunHeight * sunRadius),
    playerZ - 55
  );
  extras.sunDisc.visible = sunHeight > -0.18;

  extras.moonDisc.position.set(
    playerX - sunHoriz * sunRadius,
    Math.max(-35, -sunHeight * sunRadius),
    playerZ - 55
  );
  extras.moonDisc.visible = sunHeight < 0.18;

  // Color blending by phase
  if (sunHeight >= 0.35) {
    // Crisp Daylight
    _skyColor.copy(C_DAY_FOG);
    _sunColor.copy(C_DAY_SUN);
    _hemiSky.setHex(0xcbe8ff);
    _hemiGround.setHex(0x3a5233);
    atmo.keyLight.intensity = 2.05;
    atmo.hemiLight.intensity = 1.05;
  } else if (sunHeight >= -0.05) {
    // Dawn or Sunset transition
    const t = THREE.MathUtils.clamp((sunHeight + 0.05) / 0.4, 0, 1);
    const warmFog = worldTime < 0.5 ? C_DAWN_FOG : C_DUSK_FOG;
    const warmSun = worldTime < 0.5 ? C_DAWN_SUN : C_DUSK_SUN;
    _skyColor.copy(warmFog).lerp(C_DAY_FOG, t);
    _sunColor.copy(warmSun).lerp(C_DAY_SUN, t);
    _hemiSky.setHex(0xffd7ba).lerp(new THREE.Color(0xcbe8ff), t);
    _hemiGround.setHex(0x333c2a);
    atmo.keyLight.intensity = 1.15 + t * 0.9;
    atmo.hemiLight.intensity = 0.75 + t * 0.3;
  } else {
    // Readable Starlit Night (never pitch black!)
    const nightT = THREE.MathUtils.clamp((-sunHeight - 0.05) / 0.35, 0, 1);
    const warmFog = worldTime < 0.5 ? C_DAWN_FOG : C_DUSK_FOG;
    _skyColor.copy(warmFog).lerp(C_NIGHT_FOG, nightT);
    _sunColor.copy(C_NIGHT_MOON);
    _hemiSky.setHex(0x4f6b99);
    _hemiGround.setHex(0x1b2628);
    atmo.keyLight.intensity = 0.78;
    atmo.hemiLight.intensity = 0.62;
  }

  if (scene.background instanceof THREE.Color) {
    scene.background.copy(_skyColor);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(_skyColor);
    scene.fog.density = sunHeight < 0 ? 0.0046 : 0.0036;
  }

  // Tint sky dome material subtly to stay coherent with horizon fog
  const skyMat = atmo.skyMesh.material as THREE.MeshBasicMaterial;
  skyMat.color.copy(_skyColor).lerp(new THREE.Color(0xffffff), sunHeight > 0 ? 0.45 : 0.15);

  atmo.hemiLight.color.copy(_hemiSky);
  atmo.hemiLight.groundColor.copy(_hemiGround);
  atmo.keyLight.color.copy(_sunColor);

  // Place directional shadow light at elevated angle
  const dirX = sunHeight >= 0 ? sunHoriz : -sunHoriz;
  const dirY = Math.max(0.45, Math.abs(sunHeight) * 1.15);
  atmo.keyLight.position.set(
    playerX + dirX * 36,
    playerY + dirY * 44,
    playerZ - 18
  );
  atmo.keyLight.target.position.set(playerX, playerY, playerZ);
  atmo.keyLight.target.updateMatrixWorld();

  // Animate clouds gently drifting & tinted by time of day
  const cloudMat = extras.cloudsInstanced.material as THREE.MeshStandardMaterial;
  cloudMat.color.copy(_sunColor).lerp(new THREE.Color(0xffffff), 0.55);
  cloudMat.opacity = sunHeight > -0.1 ? 0.85 : 0.42;

  for (let i = 0; i < extras.cloudAnchors.length; i++) {
    const ca = extras.cloudAnchors[i];
    const wrappedX = (((ca.x + elapsed * ca.speed + 160) % 320) + 320) % 320 - 160;
    _dummy.position.set(playerX * 0.35 + wrappedX, ca.y, playerZ * 0.35 + ca.z);
    _dummy.scale.set(ca.sx, ca.sy, ca.sz);
    _dummy.updateMatrix();
    extras.cloudsInstanced.setMatrixAt(i, _dummy.matrix);
  }
  extras.cloudsInstanced.instanceMatrix.needsUpdate = true;
}
