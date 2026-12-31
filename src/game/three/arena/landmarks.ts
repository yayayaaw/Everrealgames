import * as THREE from 'three';
import { ArenaPaletteMaterials } from './types';

export function buildArenaLandmarks(
  group: THREE.Group,
  mats: ArenaPaletteMaterials,
  track: <T extends { dispose: () => void }>(item: T) => T,
  wMeters: number,
  hMeters: number,
  arenaId: string
): void {
  const isFoundry = arenaId === 'titanium_foundry';
  const isCryo = arenaId === 'cryo_rift';
  const dummy = new THREE.Object3D();

  // Monumental Corner Bastion Towers
  const buildBastionTower = (cx: number, cz: number, height: number) => {
    const tower = new THREE.Group();
    tower.position.set(cx, 0, cz);

    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 2.8, 4.8)), mats.archDarkMat);
    plinth.position.y = 1.0;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    tower.add(plinth);

    const midShaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.75, 2.25, height * 0.55, 8)),
      mats.charcoalMat
    );
    midShaft.position.y = 2.4 + (height * 0.55) / 2;
    midShaft.castShadow = true;
    midShaft.receiveShadow = true;
    tower.add(midShaft);

    const collar = new THREE.Mesh(track(new THREE.BoxGeometry(4.1, 0.55, 4.1)), mats.silverMetalMat);
    collar.position.y = 2.4 + height * 0.55;
    collar.castShadow = true;
    tower.add(collar);

    const upperSpire = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.2, height * 0.35, 2.2)),
      mats.archDarkMat
    );
    upperSpire.position.y = 2.6 + height * 0.55 + (height * 0.35) / 2;
    upperSpire.castShadow = true;
    tower.add(upperSpire);

    const crown = new THREE.Mesh(track(new THREE.ConeGeometry(1.5, 2.4, 4)), mats.silverMetalMat);
    crown.rotation.y = Math.PI / 4;
    crown.position.y = 2.6 + height * 0.9 + 1.2;
    tower.add(crown);

    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const fin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.16, height * 0.45, 0.55)),
        mats.coldLightMat
      );
      fin.position.set(Math.cos(ang) * 1.95, 2.4 + height * 0.35, Math.sin(ang) * 1.95);
      fin.rotation.y = -ang;
      tower.add(fin);
    }

    group.add(tower);
  };

  const cornerX = wMeters / 2 + 3.2;
  const cornerZ = hMeters / 2 + 3.2;
  const bastionH = isCryo ? 12.5 : isFoundry ? 11.5 : 14.5;
  buildBastionTower(-cornerX, -cornerZ, bastionH);
  buildBastionTower(cornerX, -cornerZ, bastionH);
  buildBastionTower(-cornerX, cornerZ, bastionH);
  buildBastionTower(cornerX, cornerZ, bastionH);

  // Arena-Specific Background Megastructures
  if (isFoundry) {
    for (const sideZ of [-1, 1] as const) {
      const gantryZ = sideZ * (hMeters / 2 + 5.8);
      for (const sideX of [-1, 1] as const) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 15.5, 2.1)), mats.charcoalMat);
        leg.position.set(sideX * (wMeters * 0.28), 7.5, gantryZ);
        leg.castShadow = true;
        group.add(leg);
      }
      const bridgeBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(wMeters * 0.62, 1.35, 1.9)),
        mats.silverMetalMat
      );
      bridgeBeam.position.set(0, 14.8, gantryZ);
      group.add(bridgeBeam);

      const hoist = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 2.1, 2.4)), mats.archDarkMat);
      hoist.position.set(sideZ * 4.5, 13.4, gantryZ);
      group.add(hoist);
    }

    const reactorAmberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      })
    );
    const siloCoords: [number, number][] = [
      [-wMeters / 2 - 9.5, -6.8],
      [-wMeters / 2 - 9.5, 6.8],
      [wMeters / 2 + 9.5, -6.8],
      [wMeters / 2 + 9.5, 6.8],
    ];
    for (const [sx, sz] of siloCoords) {
      const silo = new THREE.Mesh(track(new THREE.CylinderGeometry(2.8, 3.2, 19, 14)), mats.archDarkMat);
      silo.position.set(sx, 7.2, sz);
      silo.castShadow = true;
      group.add(silo);

      const ring = new THREE.Mesh(track(new THREE.CylinderGeometry(3.3, 3.3, 0.55, 14)), mats.silverMetalMat);
      ring.position.set(sx, 11.5, sz);
      group.add(ring);

      const thermalBand = new THREE.Mesh(track(new THREE.CylinderGeometry(2.9, 2.9, 0.38, 14)), reactorAmberMat);
      thermalBand.position.set(sx, 8.8, sz);
      group.add(thermalBand);
    }
  } else if (isCryo) {
    const basaltGeo = track(new THREE.CylinderGeometry(1.4, 2.4, 1, 5));
    const cliffCount = 34;
    const cliffInst = new THREE.InstancedMesh(basaltGeo, mats.archDarkMat, cliffCount);
    cliffInst.castShadow = true;
    cliffInst.receiveShadow = true;
    for (let i = 0; i < cliffCount; i++) {
      const ang = (i / cliffCount) * Math.PI * 2;
      const distX = wMeters / 2 + 8.5 + (i % 4) * 4.5;
      const distZ = hMeters / 2 + 8.5 + ((i + 2) % 4) * 4.2;
      const h = 7.5 + (i % 5) * 3.4;
      dummy.position.set(Math.cos(ang) * distX, h * 0.4 - 2.2, Math.sin(ang) * distZ);
      dummy.rotation.set(((i % 3) - 1) * 0.08, ang, (((i + 1) % 3) - 1) * 0.07);
      dummy.scale.set(1.2 + (i % 3) * 0.45, h, 1.2 + ((i + 1) % 3) * 0.4);
      dummy.updateMatrix();
      cliffInst.setMatrixAt(i, dummy.matrix);
    }
    cliffInst.instanceMatrix.needsUpdate = true;
    cliffInst.computeBoundingSphere();
    group.add(cliffInst);

    for (const sx of [-wMeters / 2 - 9.5, wMeters / 2 + 9.5]) {
      for (const sz of [-7.5, 7.5]) {
        const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 1.2, 20, 6)), mats.silverMetalMat);
        spire.position.set(sx, 8.2, sz);
        group.add(spire);
        const beacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.65, 0)), mats.coldLightMat);
        beacon.position.set(sx, 18.8, sz);
        group.add(beacon);
      }
    }
  } else {
    for (const sideZ of [-1, 1] as const) {
      const citadelZ = sideZ * (hMeters / 2 + 9.2);
      const tower = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, 25, 6.2)), mats.archDarkMat);
      tower.position.set(0, 10.5, citadelZ);
      tower.castShadow = true;
      group.add(tower);

      const trimPlate = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 22, 6.45)), mats.charcoalMat);
      trimPlate.position.set(0, 10.5, citadelZ);
      group.add(trimPlate);

      const slit = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 18, 6.55)), mats.coldLightMat);
      slit.position.set(0, 11.2, citadelZ);
      group.add(slit);
    }

    for (const sideX of [-1, 1] as const) {
      const archX = sideX * (wMeters * 0.24);
      const span = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 1.15, hMeters + 18)),
        mats.charcoalMat
      );
      span.position.set(archX, 14.8, 0);
      group.add(span);

      const spine = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.35, 0.35, hMeters + 18)),
        mats.silverMetalMat
      );
      spine.position.set(archX, 15.5, 0);
      group.add(spine);
    }
  }

  // Distant Horizon Skyline Silhouette Ring
  const skylineCount = 28;
  const skyTowerGeo = track(new THREE.BoxGeometry(5.5, 1, 5.5));
  const skyTowerInst = new THREE.InstancedMesh(skyTowerGeo, mats.archDarkMat, skylineCount);
  for (let i = 0; i < skylineCount; i++) {
    const ang = (i / skylineCount) * Math.PI * 2;
    const radX = wMeters / 2 + 22 + (i % 4) * 9;
    const radZ = hMeters / 2 + 20 + ((i + 1) % 4) * 8;
    const h = 16 + (i % 6) * 5.5;
    dummy.position.set(Math.cos(ang) * radX, h * 0.5 - 4.2, Math.sin(ang) * radZ);
    dummy.rotation.set(0, ang * 0.5, 0);
    dummy.scale.set(1 + (i % 3) * 0.4, h, 1 + ((i + 1) % 3) * 0.35);
    dummy.updateMatrix();
    skyTowerInst.setMatrixAt(i, dummy.matrix);
  }
  skyTowerInst.instanceMatrix.needsUpdate = true;
  skyTowerInst.computeBoundingSphere();
  group.add(skyTowerInst);
}
