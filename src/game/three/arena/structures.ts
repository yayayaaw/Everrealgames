import * as THREE from 'three';
import { ArenaMap } from '../../types';
import { ArenaColliderBox, ArenaPaletteMaterials, toWorldX, toWorldZ, WORLD_SCALE } from './types';

export function buildArenaStructures(
  group: THREE.Group,
  arena: ArenaMap,
  mats: ArenaPaletteMaterials,
  track: <T extends { dispose: () => void }>(item: T) => T,
  colliders: ArenaColliderBox[],
  hazardVents: THREE.Mesh[],
  pickupMeshes: Map<string, THREE.Group>,
  turretMeshes: Map<string, { root: THREE.Group; head: THREE.Group }>
): void {
  const hazardGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.6,
    })
  );

  // Composite Interior Obstacles & Vents
  for (const obs of arena.obstacles) {
    const ox = toWorldX(obs.x + obs.w / 2, arena);
    const oz = toWorldZ(obs.y + obs.h / 2, arena);
    const ow = obs.w * WORLD_SCALE;
    const od = obs.h * WORLD_SCALE;

    if (obs.type === 'hazard') {
      const ventFrame = new THREE.Mesh(track(new THREE.BoxGeometry(ow, 0.16, od)), mats.silverMetalMat);
      ventFrame.position.set(ox, 0.05, oz);
      ventFrame.receiveShadow = true;
      group.add(ventFrame);

      const grate = new THREE.Mesh(track(new THREE.BoxGeometry(ow * 0.78, 0.2, od * 0.78)), hazardGlowMat);
      grate.position.set(ox, 0.06, oz);
      group.add(grate);
      hazardVents.push(grate);
      continue;
    }

    const height = obs.type === 'pillar' ? 2.65 : 1.65;
    const obsGroup = new THREE.Group();
    obsGroup.position.set(ox, 0, oz);

    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(ow, 0.3, od)), mats.silverMetalMat);
    plinth.position.y = 0.15;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    obsGroup.add(plinth);

    const core = new THREE.Mesh(
      track(new THREE.BoxGeometry(ow * 0.84, height - 0.5, od * 0.84)),
      mats.archDarkMat
    );
    core.position.y = 0.3 + (height - 0.5) / 2;
    core.castShadow = true;
    core.receiveShadow = true;
    obsGroup.add(core);

    const midBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(ow * 0.92, 0.2, od * 0.92)),
      mats.charcoalMat
    );
    midBand.position.y = height * 0.52;
    obsGroup.add(midBand);

    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(ow * 0.96, 0.24, od * 0.96)), mats.silverMetalMat);
    cap.position.y = height - 0.08;
    cap.castShadow = true;
    cap.receiveShadow = true;
    obsGroup.add(cap);

    if (obs.type === 'pillar') {
      const crown = new THREE.Mesh(
        track(new THREE.CylinderGeometry(Math.min(ow, od) * 0.26, Math.min(ow, od) * 0.38, 0.52, 6)),
        mats.charcoalMat
      );
      crown.position.y = height + 0.24;
      crown.castShadow = true;
      obsGroup.add(crown);

      const beaconRing = new THREE.Mesh(
        track(new THREE.BoxGeometry(ow * 0.9, 0.07, od * 0.9)),
        mats.coldLightMat
      );
      beaconRing.position.y = height - 0.26;
      obsGroup.add(beaconRing);
    } else {
      const rib = new THREE.Mesh(
        track(new THREE.BoxGeometry(ow * 0.28, height - 0.12, od * 0.94)),
        mats.charcoalMat
      );
      rib.position.y = height * 0.5;
      obsGroup.add(rib);
    }

    group.add(obsGroup);
    colliders.push({
      minX: ox - ow / 2,
      maxX: ox + ow / 2,
      minY: 0,
      maxY: height + (obs.type === 'pillar' ? 0.5 : 0.15),
      minZ: oz - od / 2,
      maxZ: oz + od / 2,
    });
  }

  // Team Base Sanctuary Platforms
  const buildBaseSanctuary = (px: number, py: number, colorHex: number, dirSign: 1 | -1) => {
    const bx = toWorldX(px, arena);
    const bz = toWorldZ(py, arena);

    const outerDais = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 2.85, 0.14, 8)), mats.charcoalMat);
    outerDais.position.set(bx, 0.07, bz);
    outerDais.receiveShadow = true;
    group.add(outerDais);

    const innerDais = new THREE.Mesh(track(new THREE.CylinderGeometry(1.9, 2.05, 0.1, 8)), mats.silverMetalMat);
    innerDais.position.set(bx, 0.15, bz);
    innerDais.receiveShadow = true;
    group.add(innerDais);

    const glowRing = new THREE.Mesh(
      track(new THREE.RingGeometry(2.08, 2.32, 32)),
      track(
        new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        })
      )
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.set(bx, 0.21, bz);
    group.add(glowRing);

    for (const side of [-1, 1] as const) {
      const pxPos = bx - dirSign * 1.45;
      const pzPos = bz + side * 2.55;
      const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 2.8, 0.45)), mats.archDarkMat);
      pylon.position.set(pxPos, 1.4, pzPos);
      pylon.castShadow = true;
      group.add(pylon);

      const capGlow = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.5, 0.22, 0.5)),
        track(new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 1.0 }))
      );
      capGlow.position.set(pxPos, 2.85, pzPos);
      group.add(capGlow);
    }
  };

  buildBaseSanctuary(arena.teamASpawns[0].x, arena.teamASpawns[0].y, 0xe2e8f0, 1);
  buildBaseSanctuary(arena.teamBSpawns[0].x, arena.teamBSpawns[0].y, 0xdc2626, -1);

  // Speed Pads
  for (const pad of arena.speedPads) {
    const sx = toWorldX(pad.x, arena);
    const sz = toWorldZ(pad.y, arena);
    const padRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(pad.radius * WORLD_SCALE, pad.radius * WORLD_SCALE + 0.12, 0.04, 24)),
      mats.charcoalMat
    );
    padRim.position.set(sx, 0.02, sz);
    padRim.receiveShadow = true;
    group.add(padRim);

    const padDisc = new THREE.Mesh(
      track(new THREE.RingGeometry(0.55, pad.radius * WORLD_SCALE * 0.9, 24)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      )
    );
    padDisc.rotation.x = -Math.PI / 2;
    padDisc.position.set(sx, 0.045, sz);
    group.add(padDisc);
  }

  // Pickups (Heal Orbs & Center Power Rune Pedestal)
  const addPickup = (id: string, kind: 'heal' | 'power', px: number, py: number) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(toWorldX(px, arena), 0, toWorldZ(py, arena));

    const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.86, 0.12, 8)), mats.silverMetalMat);
    pad.position.y = 0.06;
    pad.receiveShadow = true;
    pGroup.add(pad);

    const innerPad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.56, 0.15, 8)), mats.charcoalMat);
    innerPad.position.y = 0.08;
    pGroup.add(innerPad);

    const crystalMat = track(
      new THREE.MeshStandardMaterial({
        color: kind === 'heal' ? 0x10b981 : 0xf59e0b,
        emissive: kind === 'heal' ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 1.25,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    const crystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.36, 0)), crystalMat);
    crystal.position.y = 0.92;
    crystal.name = 'crystal';
    crystal.castShadow = true;
    pGroup.add(crystal);

    group.add(pGroup);
    pickupMeshes.set(id, pGroup);
  };

  arena.healPads.forEach((hp, idx) => addPickup(`heal_${idx}`, 'heal', hp.x, hp.y));
  addPickup('power_center', 'power', arena.powerRunePos.x, arena.powerRunePos.y);

  // Defense Turrets
  arena.turrets.forEach((t, idx) => {
    const id = `turret_${t.team}_${idx}`;
    const tGroup = new THREE.Group();
    tGroup.position.set(toWorldX(t.x, arena), 0, toWorldZ(t.y, arena));

    const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(1.12, 1.32, 0.35, 8)), mats.silverMetalMat);
    plinth.position.y = 0.175;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    tGroup.add(plinth);

    const pedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.82, 1.02, 1.0, 8)), mats.archDarkMat);
    pedestal.position.y = 0.72;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    tGroup.add(pedestal);

    const head = new THREE.Group();
    head.position.y = 1.38;
    head.rotation.y = t.team === 'A' ? Math.PI / 2 : -Math.PI / 2;

    const dome = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.58, 1.18)), mats.silverMetalMat);
    dome.castShadow = true;
    head.add(dome);

    for (const bSide of [-0.18, 0.18]) {
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8)), mats.charcoalMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bSide, 0.04, 0.76);
      head.add(barrel);
    }

    const core = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.26, 0)),
      track(
        new THREE.MeshStandardMaterial({
          color: t.team === 'A' ? 0xe2e8f0 : 0xef4444,
          emissive: t.team === 'A' ? 0xcbd5e1 : 0xef4444,
          emissiveIntensity: 1.4,
        })
      )
    );
    core.position.y = 0.48;
    head.add(core);

    tGroup.add(head);
    group.add(tGroup);
    turretMeshes.set(id, { root: tGroup, head });
  });
}
