import * as THREE from 'three';
import { SURVIVAL_WORLD_ID } from '../../survivalWorld';
import { ArenaMap } from '../../types';
import {
  createArchitecturalBumpTexture,
  createConcreteCladdingTexture,
  createSteelDeckTexture,
  createStoneTileTexture,
} from '../materials';
import { buildArenaLandmarks } from './landmarks';
import { buildArenaStructures } from './structures';
import { buildSurvivalSandboxEnvironment } from './survivalTerrain';
import { ArenaColliderBox, ArenaPaletteMaterials, BuiltArenaScene, WORLD_SCALE } from './types';

export function buildArenaEnvironment(arena: ArenaMap, anisotropy: number): BuiltArenaScene {
  if (arena.id === SURVIVAL_WORLD_ID) {
    return buildSurvivalSandboxEnvironment(arena, anisotropy);
  }

  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const pickupMeshes = new Map<string, THREE.Group>();
  const turretMeshes = new Map<string, { root: THREE.Group; head: THREE.Group }>();
  const hazardVents: THREE.Mesh[] = [];
  const colliders: ArenaColliderBox[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const wMeters = arena.width * WORLD_SCALE;
  const hMeters = arena.height * WORLD_SCALE;
  const isFoundry = arena.id === 'titanium_foundry';
  const isCryo = arena.id === 'cryo_rift';

  const bumpTex = track(createArchitecturalBumpTexture(anisotropy));
  bumpTex.repeat.set(Math.round(wMeters / 3), Math.round(hMeters / 3));

  const claddingTex = track(
    createConcreteCladdingTexture(
      isCryo ? '#171d27' : isFoundry ? '#161920' : '#13161d',
      '#08090c',
      anisotropy
    )
  );
  claddingTex.repeat.set(2, 2);

  const floorTex = track(
    isFoundry
      ? createSteelDeckTexture(anisotropy)
      : isCryo
      ? createStoneTileTexture('#141923', 'rgba(226, 232, 240, 0.09)', '#07090e', anisotropy)
      : createStoneTileTexture('#101319', 'rgba(148, 163, 184, 0.08)', '#050608', anisotropy)
  );
  floorTex.repeat.set(Math.round(wMeters / 3), Math.round(hMeters / 3));

  const mats: ArenaPaletteMaterials = {
    floorMat: track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        bumpMap: bumpTex,
        bumpScale: 0.018,
        roughness: isFoundry ? 0.44 : isCryo ? 0.56 : 0.64,
        metalness: isFoundry ? 0.68 : isCryo ? 0.34 : 0.28,
      })
    ),
    abyssFloorMat: track(
      new THREE.MeshStandardMaterial({
        color: isCryo ? 0x090d14 : 0x06070a,
        roughness: 0.94,
        metalness: 0.12,
      })
    ),
    archDarkMat: track(
      new THREE.MeshStandardMaterial({
        map: claddingTex,
        color: isCryo ? 0x1b222e : isFoundry ? 0x1b1e25 : 0x161920,
        roughness: 0.68,
        metalness: isFoundry ? 0.52 : 0.32,
      })
    ),
    charcoalMat: track(
      new THREE.MeshStandardMaterial({
        color: isCryo ? 0x202836 : 0x1c2028,
        roughness: 0.48,
        metalness: 0.62,
      })
    ),
    silverMetalMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xa8b4c4,
        roughness: 0.24,
        metalness: 0.9,
        clearcoat: 0.3,
        clearcoatRoughness: 0.25,
      })
    ),
    brightTrimMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xdbe4ef,
        roughness: 0.22,
        metalness: 0.85,
      })
    ),
    coldLightMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: isCryo ? 0xdbeafe : 0xe2e8f0,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.1,
      })
    ),
    inlayMat: track(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.32,
        metalness: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
  };

  // Courtyard Foundation & Playable Floor
  const chasmFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(240, 200)), mats.abyssFloorMat);
  chasmFloor.rotation.x = -Math.PI / 2;
  chasmFloor.position.y = -4.2;
  chasmFloor.receiveShadow = true;
  group.add(chasmFloor);

  const subDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(wMeters + 3.4, 4.1, hMeters + 3.4)),
    mats.archDarkMat
  );
  subDeck.position.y = -2.18;
  subDeck.receiveShadow = true;
  group.add(subDeck);

  const floorMesh = new THREE.Mesh(track(new THREE.BoxGeometry(wMeters, 0.26, hMeters)), mats.floorMat);
  floorMesh.position.y = -0.13;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Tactical Floor Inlays
  const centerLane = new THREE.Mesh(track(new THREE.PlaneGeometry(wMeters - 5.5, 0.22)), mats.inlayMat);
  centerLane.rotation.x = -Math.PI / 2;
  centerLane.position.y = 0.01;
  centerLane.receiveShadow = true;
  group.add(centerLane);

  const crossLane = new THREE.Mesh(track(new THREE.PlaneGeometry(0.2, hMeters - 4.5)), mats.inlayMat);
  crossLane.rotation.x = -Math.PI / 2;
  crossLane.position.y = 0.01;
  crossLane.receiveShadow = true;
  group.add(crossLane);

  const centerRingOuter = new THREE.Mesh(track(new THREE.RingGeometry(2.45, 2.68, 48)), mats.inlayMat);
  centerRingOuter.rotation.x = -Math.PI / 2;
  centerRingOuter.position.y = 0.012;
  centerRingOuter.receiveShadow = true;
  group.add(centerRingOuter);

  const centerRingInner = new THREE.Mesh(track(new THREE.RingGeometry(1.42, 1.54, 32)), mats.brightTrimMat);
  centerRingInner.rotation.x = -Math.PI / 2;
  centerRingInner.position.y = 0.014;
  group.add(centerRingInner);

  for (const side of [-1, 1] as const) {
    const flankStrip = new THREE.Mesh(track(new THREE.PlaneGeometry(wMeters - 12, 0.14)), mats.inlayMat);
    flankStrip.rotation.x = -Math.PI / 2;
    flankStrip.position.set(0, 0.01, side * (hMeters * 0.34));
    group.add(flankStrip);
  }

  // Perimeter Retaining Walls & Catwalks
  const wallThick = 1.35;
  const wallHeight = 1.85;
  const buildPerimeterSegment = (cx: number, cz: number, lenX: number, lenZ: number, alongX: boolean) => {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(lenX, wallHeight, lenZ)), mats.archDarkMat);
    wall.position.set(cx, wallHeight / 2 - 0.12, cz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const cap = new THREE.Mesh(
      track(new THREE.BoxGeometry(lenX + 0.18, 0.18, lenZ + 0.18)),
      mats.silverMetalMat
    );
    cap.position.set(cx, wallHeight - 0.06, cz);
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);

    const lightStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(alongX ? lenX - 2.4 : 0.06, 0.06, alongX ? 0.06 : lenZ - 2.4)),
      mats.coldLightMat
    );
    const insetDirX = alongX ? 0 : cx < 0 ? 1 : -1;
    const insetDirZ = alongX ? (cz < 0 ? 1 : -1) : 0;
    lightStrip.position.set(cx + insetDirX * (lenX / 2 + 0.01), 1.32, cz + insetDirZ * (lenZ / 2 + 0.01));
    group.add(lightStrip);

    const catwalkW = alongX ? lenX + 5.2 : 3.4;
    const catwalkD = alongX ? 3.4 : lenZ + 5.2;
    const catwalk = new THREE.Mesh(track(new THREE.BoxGeometry(catwalkW, 0.28, catwalkD)), mats.charcoalMat);
    catwalk.position.set(
      cx + (alongX ? 0 : cx < 0 ? -2.2 : 2.2),
      1.72,
      cz + (alongX ? (cz < 0 ? -2.2 : 2.2) : 0)
    );
    catwalk.receiveShadow = true;
    group.add(catwalk);

    colliders.push({
      minX: cx - lenX / 2,
      maxX: cx + lenX / 2,
      minY: -0.2,
      maxY: wallHeight + 0.2,
      minZ: cz - lenZ / 2,
      maxZ: cz + lenZ / 2,
    });
  };

  buildPerimeterSegment(0, -hMeters / 2 - wallThick / 2, wMeters + wallThick * 2, wallThick, true);
  buildPerimeterSegment(0, hMeters / 2 + wallThick / 2, wMeters + wallThick * 2, wallThick, true);
  buildPerimeterSegment(-wMeters / 2 - wallThick / 2, 0, wallThick, hMeters, false);
  buildPerimeterSegment(wMeters / 2 + wallThick / 2, 0, wallThick, hMeters, false);

  // Instanced Perimeter Buttress Ribs
  const ribPositions: { x: number; z: number; rotY: number }[] = [];
  for (let x = -wMeters / 2 + 3; x <= wMeters / 2 - 3; x += 5.4) {
    ribPositions.push({ x, z: -hMeters / 2 - wallThick * 0.55, rotY: 0 });
    ribPositions.push({ x, z: hMeters / 2 + wallThick * 0.55, rotY: Math.PI });
  }
  for (let z = -hMeters / 2 + 3; z <= hMeters / 2 - 3; z += 5.2) {
    ribPositions.push({ x: -wMeters / 2 - wallThick * 0.55, z, rotY: Math.PI / 2 });
    ribPositions.push({ x: wMeters / 2 + wallThick * 0.55, z, rotY: -Math.PI / 2 });
  }
  const ribGeo = track(new THREE.BoxGeometry(0.62, 2.35, 1.85));
  const ribInstanced = new THREE.InstancedMesh(ribGeo, mats.charcoalMat, ribPositions.length);
  ribInstanced.castShadow = true;
  ribInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  ribPositions.forEach((rp, idx) => {
    dummy.position.set(rp.x, 1.05, rp.z);
    dummy.rotation.set(0, rp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribInstanced.setMatrixAt(idx, dummy.matrix);
  });
  ribInstanced.instanceMatrix.needsUpdate = true;
  ribInstanced.computeBoundingSphere();
  group.add(ribInstanced);

  buildArenaLandmarks(group, mats, track, wMeters, hMeters, arena.id);
  buildArenaStructures(group, arena, mats, track, colliders, hazardVents, pickupMeshes, turretMeshes);

  return { group, pickupMeshes, turretMeshes, hazardVents, colliders, disposables };
}
