import * as THREE from 'three';
import { FighterEntity } from '../../types';
import { HeroRig } from './types';

export function animateShowcaseRig(
  rig: HeroRig,
  elapsed: number,
  dt: number,
  previewAttackTimer = 0
) {
  if (rig.gltfChar) {
    if (previewAttackTimer > 0 && previewAttackTimer > (rig.lastPreviewAttackTimer ?? 0)) {
      rig.gltfChar.play('attack', 0.1, true);
    }
    rig.lastPreviewAttackTimer = previewAttackTimer;
    rig.gltfChar.update(dt);
    rig.activeClip = rig.gltfChar.getCurrentKey() ?? 'idle';
    return;
  }

  const breath = Math.sin(elapsed * 1.85);
  const clothWave = Math.sin(elapsed * 1.35);
  const hairWave = Math.sin(elapsed * 2.05);
  const isKuro = rig.heroId === 'kuro';

  const baseHipY = isKuro ? 0.91 : 0.86;
  rig.hips.position.y = baseHipY + breath * 0.009;
  rig.hips.rotation.y = isKuro ? 0.04 : clothWave * 0.025;
  rig.torso.rotation.x = (isKuro ? 0.025 : 0.035) + breath * 0.014;
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, isKuro ? -0.05 : 0, 8, dt);

  if (isKuro) {
    rig.head.rotation.y = -0.15 + breath * 0.012;
    rig.head.rotation.x = 0.025 + breath * 0.01;
    rig.head.rotation.z = 0.035;
  } else {
    rig.head.rotation.y = clothWave * 0.04;
    rig.head.rotation.x = -0.015 + breath * 0.012;
  }

  if (isKuro) {
    rig.rightLeg.rotation.x = -0.07;
    rig.rightLeg.rotation.z = -0.055;
    rig.rightShin.rotation.x = 0.08;
    rig.leftLeg.rotation.x = 0.075;
    rig.leftLeg.rotation.z = 0.065;
    rig.leftShin.rotation.x = 0.05;
  } else {
    rig.leftLeg.rotation.x = -0.05;
    rig.rightLeg.rotation.x = 0.06;
    rig.leftShin.rotation.x = 0.08;
    rig.rightShin.rotation.x = 0.04;
  }

  if (rig.cloak) rig.cloak.rotation.x = 0.04 + clothWave * 0.028;
  if (rig.coatLeft) rig.coatLeft.rotation.z = 0.04 + clothWave * 0.035;
  if (rig.coatRight) rig.coatRight.rotation.z = -0.06 - clothWave * 0.042;
  if (rig.shoulderRibbon) rig.shoulderRibbon.rotation.z = -0.04 + hairWave * 0.045;
  if (rig.hairTail) rig.hairTail.rotation.x = hairWave * 0.035;
  if (rig.hairBangs) rig.hairBangs.rotation.x = Math.sin(elapsed * 2.4) * 0.02;
  if (rig.prisms) rig.prisms.rotation.z += dt * 2.0;
  if (!isKuro) rig.chestCore.rotation.y += dt * 1.1;

  if (previewAttackTimer > 0) {
    const p = 1 - previewAttackTimer / 0.45;
    if (rig.heroId === 'vesper' || rig.heroId === 'nyx') {
      rig.rightShoulder.rotation.x = THREE.MathUtils.damp(
        rig.rightShoulder.rotation.x,
        -1.25 - Math.sin(p * Math.PI) * 0.22,
        18,
        dt
      );
      rig.rightForearm.rotation.x = -0.25;
      rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -0.9, 14, dt);
      rig.torso.rotation.y = Math.sin(p * Math.PI) * 0.25;
    } else {
      rig.torso.rotation.y = (0.5 - p) * 0.95;
      rig.rightShoulder.rotation.x = -1.35 + p * 1.75;
      rig.rightShoulder.rotation.z = -0.25 + p * 0.5;
      rig.rightForearm.rotation.x = -0.4;
      rig.leftShoulder.rotation.x = rig.heroId === 'zephyr' ? -1.2 + p * 1.5 : -0.45;
    }
    return;
  }

  if (isKuro) {
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, 0.16 + breath * 0.018, 8, dt);
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, -0.22, 8, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.34, 8, dt);
    rig.weaponGroup.rotation.x = THREE.MathUtils.damp(rig.weaponGroup.rotation.x, 1.02, 8, dt);
    rig.weaponGroup.rotation.z = THREE.MathUtils.damp(rig.weaponGroup.rotation.z, -0.12, 8, dt);

    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, 0.08 - breath * 0.015, 8, dt);
    rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, 0.16, 8, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.22, 8, dt);
    rig.offhandGroup.rotation.x = THREE.MathUtils.damp(rig.offhandGroup.rotation.x, 1.05, 8, dt);
    return;
  }

  const baseRightX = rig.heroId === 'vesper' ? -1.02 : rig.heroId === 'nyx' ? -0.58 : -0.38;
  const baseLeftX = rig.heroId === 'bastion' ? -0.52 : rig.heroId === 'vesper' ? -0.78 : -0.22;

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, baseRightX + breath * 0.025, 8, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, -0.1, 8, dt);
  rig.rightForearm.rotation.x = THREE.MathUtils.damp(
    rig.rightForearm.rotation.x,
    rig.heroId === 'vesper' ? -0.45 : -0.52,
    8,
    dt
  );

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, baseLeftX - breath * 0.02, 8, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, 0.1, 8, dt);
  rig.leftForearm.rotation.x = THREE.MathUtils.damp(
    rig.leftForearm.rotation.x,
    rig.heroId === 'bastion' ? -0.55 : -0.42,
    8,
    dt
  );
}

export function animateHeroRig(
  rig: HeroRig,
  fighter: FighterEntity,
  worldX: number,
  worldZ: number,
  elapsed: number,
  dt: number,
  groundY = 0
) {
  rig.root.position.set(worldX, groundY, worldZ);

  const targetRotY = Math.PI / 2 - fighter.angle;
  let diff = targetRotY - rig.bodyGroup.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  rig.bodyGroup.rotation.y += diff * (1 - Math.exp(-15 * dt));

  rig.shieldDome.visible = !fighter.dead && fighter.shield > 0;
  if (rig.shieldDome.visible) {
    rig.shieldDome.rotation.y += dt * 1.4;
  }

  const hitFlash = fighter.hitFlashTimer > 0;
  for (const m of rig.armorMeshes) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std && std.emissive) {
        std.emissive.setHex(hitFlash ? 0xffffff : 0x000000);
        std.emissiveIntensity = hitFlash ? 0.55 : 0;
      }
    }
  }

  const speed = Math.hypot(fighter.vx, fighter.vy);
  const isMoving = speed > 10;
  const jumpOffset = Math.max(0, fighter.z ?? 0);
  const ultT = fighter.ultAnimTimer ?? 0;
  const skillT = fighter.skillAnimTimer ?? 0;
  const atkT = fighter.attackAnimTimer;

  if (rig.gltfChar) {
    if (fighter.dead) {
      rig.teamRing.visible = false;
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, 0, 12, dt);
      rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, 0, 12, dt);
      rig.gltfChar.play('defeat', 0.14, !rig.wasDead);
      rig.wasDead = true;
      rig.gltfChar.update(dt);
      rig.activeClip = rig.gltfChar.getCurrentKey() ?? 'defeat';
      return;
    }

    if (rig.wasDead) {
      rig.wasDead = false;
      rig.gltfChar.play('idle', 0.16, true);
    }

    rig.teamRing.visible = true;
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, hitFlash ? -0.05 : 0, 14, dt);
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, jumpOffset, 22, dt);

    const cur = rig.gltfChar.getCurrentKey();
    const ultFresh = ultT > 0 && ultT > (rig.lastUltT ?? 0);
    const skillFresh = skillT > 0 && skillT > (rig.lastSkillT ?? 0);
    const atkFresh = atkT > 0 && atkT > (rig.lastAtkT ?? 0);
    const hitFresh = hitFlash && !rig.lastHitFlash && fighter.dashingTimer <= 0;

    if (ultFresh) {
      rig.gltfChar.play('ultimate', 0.08, true);
    } else if (skillFresh) {
      rig.gltfChar.play('skill', 0.08, true);
    } else if (atkFresh) {
      rig.gltfChar.play('attack', 0.07, true);
    } else if (hitFresh && cur !== 'ultimate' && cur !== 'skill' && cur !== 'attack') {
      rig.gltfChar.play('hit', 0.06, true);
    } else if (cur !== 'ultimate' && cur !== 'skill' && cur !== 'attack' && cur !== 'hit') {
      if (fighter.dashingTimer > 0 || (isMoving && speed > 165)) {
        rig.gltfChar.play('run', 0.14);
      } else if (isMoving) {
        rig.gltfChar.play('walk', 0.15);
      } else {
        rig.gltfChar.play('idle', 0.2);
      }
    } else if (isMoving && (cur === 'hit' || (atkT <= 0 && skillT <= 0 && ultT <= 0))) {
      rig.gltfChar.play(fighter.dashingTimer > 0 || speed > 165 ? 'run' : 'walk', 0.14);
    }

    rig.lastUltT = ultT;
    rig.lastSkillT = skillT;
    rig.lastAtkT = atkT;
    rig.lastHitFlash = hitFlash;
    rig.gltfChar.update(dt);
    rig.activeClip = rig.gltfChar.getCurrentKey() ?? 'idle';
    return;
  }

  if (fighter.dead) {
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, -Math.PI / 2.08, 10, dt);
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, 0.2, 10, dt);
    rig.teamRing.visible = false;
    return;
  }

  rig.teamRing.visible = true;
  const hitRecoil = hitFlash ? -0.18 : 0;
  rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, hitRecoil, 14, dt);
  rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, jumpOffset, 22, dt);

  const isKuro = rig.heroId === 'kuro';
  const baseHipY = isKuro ? 0.91 : 0.86;
  const runFactor = Math.min(1, speed / 225);

  if (rig.prisms) rig.prisms.rotation.z += dt * 3.6;
  if (!isKuro) rig.chestCore.rotation.y += dt * 1.8;

  if (fighter.dashingTimer > 0) {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.65, 18, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.75, 18, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0.45, 18, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0.25, 18, dt);
    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, baseHipY - 0.08, 18, dt);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.44, 18, dt);
    if (rig.cloak) rig.cloak.rotation.x = THREE.MathUtils.damp(rig.cloak.rotation.x, 0.65, 14, dt);
    if (rig.hairTail) rig.hairTail.rotation.x = THREE.MathUtils.damp(rig.hairTail.rotation.x, 0.4, 14, dt);
  } else if (isMoving) {
    const strideFreq = 9.5 + runFactor * 5.5;
    const strideAmp = 0.34 + runFactor * 0.48;
    const phase = elapsed * strideFreq;

    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, Math.sin(phase) * strideAmp, 16, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -Math.sin(phase) * strideAmp, 16, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, Math.max(0.05, -Math.cos(phase) * 0.45), 16, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, Math.max(0.05, Math.cos(phase) * 0.45), 16, dt);
    rig.hips.position.y = THREE.MathUtils.damp(
      rig.hips.position.y,
      baseHipY + Math.abs(Math.sin(phase)) * (0.03 + runFactor * 0.045),
      16,
      dt
    );
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.08 + runFactor * 0.14, 14, dt);

    if (rig.cloak) {
      rig.cloak.rotation.x = THREE.MathUtils.damp(
        rig.cloak.rotation.x,
        0.22 + runFactor * 0.34 + Math.sin(phase * 2) * 0.06,
        12,
        dt
      );
    }
    if (rig.hairTail) {
      rig.hairTail.rotation.x = THREE.MathUtils.damp(rig.hairTail.rotation.x, 0.18 + Math.sin(phase * 2) * 0.08, 12, dt);
    }
  } else {
    const breath = Math.sin(elapsed * 2.4);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.04, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.05, 12, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0.07, 12, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0.04, 12, dt);
    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, baseHipY + breath * 0.014, 12, dt);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.035 + breath * 0.015, 12, dt);
    if (rig.cloak) rig.cloak.rotation.x = THREE.MathUtils.damp(rig.cloak.rotation.x, 0.08 + breath * 0.03, 10, dt);
    if (rig.hairTail) rig.hairTail.rotation.x = THREE.MathUtils.damp(rig.hairTail.rotation.x, breath * 0.04, 10, dt);
  }

  if (hitFlash && atkT <= 0 && ultT <= 0) {
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.25, 18, dt);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.22, 18, dt);
    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -0.65, 16, dt);
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -0.65, 16, dt);
    return;
  }

  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0, 12, dt);
  if (!rig.isGlb) {
    rig.weaponGroup.rotation.x = THREE.MathUtils.damp(rig.weaponGroup.rotation.x, 0, 14, dt);
    rig.offhandGroup.rotation.x = THREE.MathUtils.damp(rig.offhandGroup.rotation.x, 0, 14, dt);
  }

  if (ultT > 0) {
    const p = 1 - ultT / 0.48;
    rig.torso.rotation.y = fighter.heroId === 'kuro' ? p * Math.PI * 2 : Math.sin(p * Math.PI) * 0.42;
    rig.rightShoulder.rotation.x = -1.65 + Math.sin(p * Math.PI) * 1.35;
    rig.leftShoulder.rotation.x = -1.35 + Math.sin(p * Math.PI) * 0.95;
    rig.rightForearm.rotation.x = -0.3;
    rig.leftForearm.rotation.x = -0.35;
    rig.hips.position.y += Math.sin(p * Math.PI) * 0.26;
  } else if (skillT > 0) {
    const p = 1 - skillT / 0.34;
    rig.torso.rotation.y = Math.sin(p * Math.PI) * 0.68;
    rig.rightShoulder.rotation.x = -1.45 + p * 1.85;
    rig.rightForearm.rotation.x = -0.35;
    rig.leftShoulder.rotation.x = -0.78;
    rig.leftForearm.rotation.x = -0.5;
  } else if (atkT > 0) {
    const p = 1 - atkT / 0.26;
    if (rig.heroId === 'vesper' || rig.heroId === 'nyx') {
      rig.rightShoulder.rotation.x = -1.35 - Math.sin(p * Math.PI) * 0.28;
      rig.rightForearm.rotation.x = -0.22;
      rig.leftShoulder.rotation.x = -1.05;
      rig.leftForearm.rotation.x = -0.45;
      rig.torso.rotation.y = 0.14;
    } else {
      rig.torso.rotation.y = (0.5 - p) * 1.05;
      rig.rightShoulder.rotation.x = -1.48 + p * 1.88;
      rig.rightShoulder.rotation.z = -0.32 + p * 0.56;
      rig.rightForearm.rotation.x = -0.38;
      rig.leftShoulder.rotation.x = rig.heroId === 'zephyr' ? -1.35 + p * 1.65 : -0.48;
      rig.leftForearm.rotation.x = -0.45;
    }
  } else if (fighter.dashingTimer > 0) {
    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, 0.62, 18, dt);
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, 0.62, 18, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.55, 18, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.55, 18, dt);
  } else if (isMoving) {
    const phase = elapsed * (9.5 + runFactor * 5.5);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, Math.sin(phase) * 0.1, 12, dt);
    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -Math.sin(phase) * 0.52, 14, dt);
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(
      rig.rightShoulder.rotation.x,
      rig.heroId === 'vesper' ? -1.05 : Math.sin(phase) * 0.42 - 0.32,
      14,
      dt
    );
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, -0.08, 12, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.48, 12, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.5, 12, dt);
  } else {
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, dt);
    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(
      rig.leftShoulder.rotation.x,
      rig.heroId === 'bastion' ? -0.48 : -0.22,
      10,
      dt
    );
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(
      rig.rightShoulder.rotation.x,
      rig.heroId === 'vesper' ? -1.08 : -0.4,
      10,
      dt
    );
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, -0.08, 10, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.44, 10, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.48, 10, dt);
  }
}

export function disposeHeroRig(rig: HeroRig) {
  if (rig.gltfChar) {
    rig.gltfChar.dispose();
  } else if (rig.mixer) {
    rig.mixer.stopAllAction();
  }
  const disposedGeo = new Set<THREE.BufferGeometry>();
  const disposedMat = new Set<THREE.Material>();
  rig.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (!m.userData?.sharedGlbGeometry && m.geometry && !disposedGeo.has(m.geometry)) {
        disposedGeo.add(m.geometry);
        m.geometry.dispose();
      }
      if (Array.isArray(m.material)) {
        m.material.forEach((mm) => {
          if (!disposedMat.has(mm)) {
            disposedMat.add(mm);
            mm.dispose();
          }
        });
      } else if (m.material && !disposedMat.has(m.material)) {
        disposedMat.add(m.material);
        m.material.dispose();
      }
    }
  });
}
