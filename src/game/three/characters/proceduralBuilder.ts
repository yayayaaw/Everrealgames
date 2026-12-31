import * as THREE from 'three';
import {
  buildArticulatedGlove,
  buildKuroHead,
  makeAngularWingPlate,
  makeBeveledPlate,
  makeCurvedBladeGeo,
  makeShieldGeo,
  makeTorsoProfileGeo,
} from './geometryHelpers';
import { makeHeroMaterials } from './heroMaterials';
import { HeroRig } from './types';

export function buildProceduralHeroRig(
  heroId: string,
  team: 'A' | 'B',
  isPlayer: boolean,
  shadowTex?: THREE.Texture,
  options?: { showRing?: boolean }
): HeroRig {
  const mats = makeHeroMaterials(heroId, team);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const armorMeshes: THREE.Mesh[] = [];
  const emissiveMeshes: THREE.Mesh[] = [];

  const track = (mesh: THREE.Mesh, isEmissive = false, receiveShadow = false) => {
    mesh.castShadow = true;
    mesh.receiveShadow = receiveShadow;
    if (isEmissive) emissiveMeshes.push(mesh);
    else armorMeshes.push(mesh);
    return mesh;
  };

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

  const isKuro = heroId === 'kuro';
  const scaleFactor = heroId === 'bastion' ? 1.15 : heroId === 'zephyr' ? 0.97 : 1.0;
  bodyGroup.scale.setScalar(scaleFactor);

  const hipY = isKuro ? 0.91 : 0.86;
  const isHeavy = heroId === 'bastion';
  const isSlender = heroId === 'nyx' || heroId === 'vesper';

  const hips = new THREE.Group();
  hips.position.y = hipY;
  bodyGroup.add(hips);

  const pelvisMesh = track(
    new THREE.Mesh(
      makeBeveledPlate(isHeavy ? 0.5 : isKuro ? 0.34 : 0.4, 0.18, isHeavy ? 0.28 : 0.2),
      mats.matteCloth
    )
  );
  hips.add(pelvisMesh);

  if (isKuro) {
    const upperBelt = track(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.185, 0.048, 16), mats.leather));
    upperBelt.scale.set(1.08, 1, 0.72);
    upperBelt.position.set(0, 0.075, 0);
    hips.add(upperBelt);

    const lowerBelt = track(new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.195, 0.045, 16), mats.leather));
    lowerBelt.scale.set(1.12, 1, 0.76);
    lowerBelt.position.set(0, 0.015, 0);
    lowerBelt.rotation.z = 0.09;
    hips.add(lowerBelt);

    const topBuckle = track(new THREE.Mesh(makeBeveledPlate(0.088, 0.056, 0.028, 0.006), mats.silverTrim));
    topBuckle.position.set(0.03, 0.075, 0.135);
    hips.add(topBuckle);

    const botBuckle = track(new THREE.Mesh(makeBeveledPlate(0.078, 0.052, 0.028, 0.006), mats.silverTrim));
    botBuckle.position.set(0.055, 0.012, 0.14);
    botBuckle.rotation.z = 0.09;
    hips.add(botBuckle);

    for (const side of [-1, 1] as const) {
      const pouchMain = track(new THREE.Mesh(makeBeveledPlate(0.082, 0.105, 0.055, 0.008), mats.darkArmor));
      pouchMain.position.set(side * 0.215, -0.01, side === -1 ? 0.04 : -0.03);
      pouchMain.rotation.y = side * (Math.PI / 2.2);
      hips.add(pouchMain);

      const pouchClasp = track(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, 0.062), mats.silverTrim));
      pouchClasp.position.set(side * 0.215, 0.015, side === -1 ? 0.04 : -0.03);
      pouchClasp.rotation.y = side * (Math.PI / 2.2);
      hips.add(pouchClasp);
    }

    const frontApronL = track(
      new THREE.Mesh(
        makeAngularWingPlate(
          [
            [-0.07, 0],
            [0.05, 0],
            [0.09, -0.44],
            [-0.04, -0.36],
          ],
          0.016,
          0.004
        ),
        mats.matteCloth
      )
    );
    frontApronL.position.set(-0.11, -0.16, 0.11);
    frontApronL.rotation.y = -0.35;
    frontApronL.rotation.x = -0.1;
    hips.add(frontApronL);
  } else {
    const belt = track(
      new THREE.Mesh(new THREE.CylinderGeometry(isHeavy ? 0.25 : 0.2, isHeavy ? 0.26 : 0.21, 0.075, 12), mats.leather)
    );
    belt.scale.set(1.12, 1, 0.72);
    belt.position.y = 0.06;
    hips.add(belt);

    const buckle = track(
      new THREE.Mesh(makeBeveledPlate(0.14, 0.085, 0.06, 0.01), mats.silverTrim)
    );
    buckle.position.set(0, 0.06, isHeavy ? 0.16 : 0.13);
    hips.add(buckle);

    for (const side of [-1, 1] as const) {
      const tasset = track(
        new THREE.Mesh(makeBeveledPlate(0.16, 0.24, 0.04, 0.012), mats.charcoalArmor)
      );
      tasset.rotation.y = side * (Math.PI / 2.2);
      tasset.rotation.x = 0.16;
      tasset.position.set(side * (isHeavy ? 0.28 : 0.22), -0.06, 0.01);
      hips.add(tasset);

      if (heroId === 'vesper' || heroId === 'zephyr') {
        const pouch = track(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.11), mats.leather));
        pouch.position.set(side * 0.22, -0.04, -0.04);
        hips.add(pouch);
      }
    }
  }

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isHeavy ? 0.16 : isKuro ? 0.118 : 0.125), -0.04, 0);

    const thighLen = isKuro ? 0.43 : 0.4;
    const thighRadiusTop = isHeavy ? 0.118 : isSlender ? 0.088 : isKuro ? 0.098 : 0.102;
    const thighRadiusBot = thighRadiusTop * 0.82;
    const thigh = track(
      new THREE.Mesh(new THREE.CylinderGeometry(thighRadiusTop, thighRadiusBot, thighLen, 14), mats.matteCloth)
    );
    thigh.position.y = -thighLen / 2;
    leg.add(thigh);

    const thighStrap = track(
      new THREE.Mesh(new THREE.CylinderGeometry(thighRadiusTop * 0.98, thighRadiusTop * 0.96, 0.052, 12), mats.leather)
    );
    thighStrap.position.y = -0.18;
    leg.add(thighStrap);

    if (isKuro) {
      const kneeFold = track(
        new THREE.Mesh(new THREE.CylinderGeometry(thighRadiusBot * 1.12, thighRadiusBot * 0.98, 0.08, 12), mats.matteCloth)
      );
      kneeFold.position.y = -0.36;
      leg.add(kneeFold);
    }

    const shin = new THREE.Group();
    shin.position.set(0, -thighLen, 0);
    leg.add(shin);

    if (isKuro) {
      const kneeHousing = track(
        new THREE.Mesh(makeBeveledPlate(0.118, 0.135, 0.06, 0.012), mats.darkArmor)
      );
      kneeHousing.position.set(0, 0.005, 0.068);
      shin.add(kneeHousing);

      const kneeWhitePlate = track(
        new THREE.Mesh(
          makeAngularWingPlate(
            [
              [-0.048, 0.075],
              [0.048, 0.062],
              [0.054, -0.048],
              [0, -0.075],
              [-0.054, -0.048],
            ],
            0.032,
            0.008
          ),
          mats.whiteArmor
        )
      );
      kneeWhitePlate.position.set(side * 0.008, 0.012, 0.095);
      shin.add(kneeWhitePlate);

      for (const sSide of [-1, 1] as const) {
        const joint = track(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 10), mats.silverTrim));
        joint.rotation.z = Math.PI / 2;
        joint.position.set(sSide * 0.072, 0.0, 0.015);
        shin.add(joint);
      }

      const calf = track(
        new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.064, 0.36, 12), mats.darkArmor)
      );
      calf.position.y = -0.18;
      shin.add(calf);

      const upperShinPlate = track(
        new THREE.Mesh(makeBeveledPlate(0.102, 0.15, 0.045, 0.01), mats.whiteArmor)
      );
      upperShinPlate.position.set(side * 0.01, -0.11, 0.068);
      shin.add(upperShinPlate);

      const lowerShinPlate = track(
        new THREE.Mesh(makeBeveledPlate(0.092, 0.15, 0.042, 0.01), mats.charcoalArmor)
      );
      lowerShinPlate.position.set(0, -0.24, 0.062);
      shin.add(lowerShinPlate);

      const shinStrap = track(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.032, 12), mats.leather));
      shinStrap.position.y = -0.21;
      shin.add(shinStrap);

      const ankleGuard = track(new THREE.Mesh(makeBeveledPlate(0.115, 0.08, 0.09, 0.01), mats.charcoalArmor));
      ankleGuard.position.set(0, -0.34, 0.01);
      shin.add(ankleGuard);

      const sole = track(new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.04, 0.285), mats.darkArmor));
      sole.position.set(0, -0.42, 0.052);
      shin.add(sole);

      const bootBody = track(new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.082, 0.235), mats.darkArmor));
      bootBody.position.set(0, -0.375, 0.035);
      shin.add(bootBody);

      const heelArmor = track(new THREE.Mesh(makeBeveledPlate(0.11, 0.09, 0.06, 0.008), mats.whiteArmor));
      heelArmor.position.set(0, -0.36, -0.075);
      shin.add(heelArmor);

      const instepPlate = track(new THREE.Mesh(makeBeveledPlate(0.105, 0.07, 0.09, 0.01), mats.charcoalArmor));
      instepPlate.rotation.x = -0.55;
      instepPlate.position.set(0, -0.355, 0.085);
      shin.add(instepPlate);

      const toeCap = track(new THREE.Mesh(makeBeveledPlate(0.116, 0.062, 0.092, 0.012), mats.whiteArmor));
      toeCap.rotation.x = -Math.PI / 2.5;
      toeCap.position.set(0, -0.39, 0.155);
      shin.add(toeCap);
    } else {
      const kneePad = track(
        new THREE.Mesh(makeBeveledPlate(0.14, 0.13, 0.055, 0.012), mats.silverTrim)
      );
      kneePad.position.set(0, 0.01, 0.085);
      shin.add(kneePad);

      const calf = track(
        new THREE.Mesh(
          new THREE.CylinderGeometry(thighRadiusBot * 1.02, thighRadiusBot * 0.78, 0.36, 12),
          mats.darkArmor
        )
      );
      calf.position.y = -0.18;
      shin.add(calf);

      const greave = track(
        new THREE.Mesh(makeBeveledPlate(0.11, 0.26, 0.04, 0.01), mats.charcoalArmor)
      );
      greave.position.set(0, -0.18, 0.07);
      shin.add(greave);

      const bootUpper = track(
        new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.11, 0.27), mats.darkArmor)
      );
      bootUpper.position.set(0, -0.37, 0.045);
      shin.add(bootUpper);

      const toeCap = track(
        new THREE.Mesh(makeBeveledPlate(0.13, 0.08, 0.08, 0.012), mats.silverTrim)
      );
      toeCap.rotation.x = -Math.PI / 2.4;
      toeCap.position.set(0, -0.38, 0.15);
      shin.add(toeCap);
    }

    return { leg, shin };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  const leftLeg = leftLegBuilt.leg;
  const rightLeg = rightLegBuilt.leg;
  const leftShin = leftLegBuilt.shin;
  const rightShin = rightLegBuilt.shin;
  hips.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const chestTopW = isHeavy ? 0.64 : isKuro ? 0.47 : heroId === 'nyx' ? 0.44 : 0.5;
  const chestWaistW = isHeavy ? 0.44 : isKuro ? 0.3 : heroId === 'nyx' ? 0.28 : 0.34;
  const chestDepth = isHeavy ? 0.34 : isKuro ? 0.22 : 0.24;

  const chest = track(
    new THREE.Mesh(
      makeTorsoProfileGeo(chestTopW, chestWaistW, 0.56, chestDepth),
      isKuro ? mats.matteCloth : mats.darkArmor
    )
  );
  torso.add(chest);

  let chestCore: THREE.Mesh;

  if (isKuro) {
    const upperChestPlate = track(
      new THREE.Mesh(makeBeveledPlate(0.34, 0.22, 0.055, 0.014), mats.darkArmor)
    );
    upperChestPlate.position.set(0, 0.41, chestDepth / 2 + 0.018);
    torso.add(upperChestPlate);

    const midAbPlate = track(
      new THREE.Mesh(makeBeveledPlate(0.24, 0.22, 0.045, 0.012), mats.charcoalArmor)
    );
    midAbPlate.position.set(0, 0.2, chestDepth / 2 + 0.012);
    torso.add(midAbPlate);

    for (const side of [-1, 1] as const) {
      const rib = track(new THREE.Mesh(makeBeveledPlate(0.11, 0.26, 0.04, 0.01), mats.darkArmor));
      rib.position.set(side * 0.16, 0.3, 0.05);
      rib.rotation.y = side * 0.52;
      torso.add(rib);

      const chestRail = track(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.025), mats.silverTrim));
      chestRail.position.set(side * 0.115, 0.35, chestDepth / 2 + 0.038);
      chestRail.rotation.z = -side * 0.06;
      torso.add(chestRail);

      const bolt = track(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), mats.whiteArmor));
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(side * 0.115, 0.49, chestDepth / 2 + 0.048);
      torso.add(bolt);
    }

    const insigniaGeo = new THREE.ConeGeometry(0.032, 0.048, 3);
    chestCore = track(new THREE.Mesh(insigniaGeo, mats.silverTrim));
    chestCore.scale.set(1.1, 1, 0.35);
    chestCore.position.set(0, 0.43, chestDepth / 2 + 0.054);
    torso.add(chestCore);

    const highCollar = track(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.14, 0.145, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56),
        mats.darkArmor
      )
    );
    highCollar.position.set(0, 0.595, -0.008);
    torso.add(highCollar);

    const collarRim = track(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.152, 0.01, 6, 18, Math.PI * 1.5),
        mats.silverTrim
      )
    );
    collarRim.rotation.x = Math.PI / 2;
    collarRim.rotation.z = Math.PI * 0.75;
    collarRim.position.set(0, 0.665, -0.008);
    torso.add(collarRim);

    const backSpine = track(new THREE.Mesh(makeBeveledPlate(0.24, 0.38, 0.055, 0.012), mats.charcoalArmor));
    backSpine.position.set(0, 0.36, -chestDepth / 2 - 0.015);
    torso.add(backSpine);
  } else {
    const breastPlate = track(
      new THREE.Mesh(makeBeveledPlate(chestTopW * 0.72, 0.3, 0.075, 0.018), mats.charcoalArmor)
    );
    breastPlate.position.set(0, 0.36, chestDepth / 2 + 0.022);
    torso.add(breastPlate);

    const gorget = track(
      new THREE.Mesh(new THREE.TorusGeometry(isHeavy ? 0.18 : 0.145, 0.032, 8, 18), mats.silverTrim)
    );
    gorget.rotation.x = Math.PI / 2;
    gorget.position.set(0, 0.55, 0.01);
    torso.add(gorget);

    chestCore = track(
      new THREE.Mesh(new THREE.OctahedronGeometry(isHeavy ? 0.075 : 0.055, 0), mats.emissive),
      true
    );
    chestCore.scale.set(1, 1.35, 0.65);
    chestCore.position.set(0, 0.38, chestDepth / 2 + 0.068);
    torso.add(chestCore);
  }

  const neck = track(
    new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.07, 0.14, 12), mats.skin)
  );
  neck.position.y = 0.6;
  torso.add(neck);

  let cloak: THREE.Group | undefined;
  let coatLeft: THREE.Group | undefined;
  let coatRight: THREE.Group | undefined;

  if (isKuro) {
    cloak = new THREE.Group();
    cloak.position.set(0, 0.04, -0.06);
    hips.add(cloak);

    coatRight = new THREE.Group();
    coatRight.position.set(-0.14, 0, 0.02);
    cloak.add(coatRight);

    const rightTailGeo = makeAngularWingPlate(
      [
        [0.08, 0.02],
        [-0.08, 0.02],
        [-0.36, -0.82],
        [-0.14, -0.74],
        [0.04, -0.86],
      ],
      0.014,
      0.004
    );
    const rightTailMesh = track(new THREE.Mesh(rightTailGeo, mats.matteCloth));
    rightTailMesh.position.set(-0.14, -0.4, -0.06);
    rightTailMesh.rotation.set(0.22, -0.42, -0.14);
    coatRight.add(rightTailMesh);

    const rightInnerTrim = track(
      new THREE.Mesh(
        makeAngularWingPlate(
          [
            [-0.04, 0.0],
            [-0.08, 0.0],
            [-0.34, -0.79],
            [-0.25, -0.76],
          ],
          0.014,
          0.002
        ),
        mats.coatInner
      )
    );
    rightInnerTrim.position.copy(rightTailMesh.position);
    rightInnerTrim.position.x -= 0.012;
    rightInnerTrim.position.z += 0.012;
    rightInnerTrim.rotation.copy(rightTailMesh.rotation);
    coatRight.add(rightInnerTrim);

    coatLeft = new THREE.Group();
    coatLeft.position.set(0.14, 0, 0.02);
    cloak.add(coatLeft);

    const leftTailGeo = makeAngularWingPlate(
      [
        [-0.08, 0.02],
        [0.08, 0.02],
        [0.32, -0.88],
        [0.12, -0.8],
        [-0.02, -0.9],
      ],
      0.014,
      0.004
    );
    const leftTailMesh = track(new THREE.Mesh(leftTailGeo, mats.matteCloth));
    leftTailMesh.position.set(0.14, -0.42, -0.07);
    leftTailMesh.rotation.set(0.2, 0.38, 0.14);
    coatLeft.add(leftTailMesh);

    const leftInnerTrim = track(
      new THREE.Mesh(
        makeAngularWingPlate(
          [
            [0.04, 0.0],
            [0.08, 0.0],
            [0.3, -0.85],
            [0.21, -0.82],
          ],
          0.014,
          0.002
        ),
        mats.coatInner
      )
    );
    leftInnerTrim.position.copy(leftTailMesh.position);
    leftInnerTrim.position.x += 0.012;
    leftInnerTrim.position.z += 0.012;
    leftInnerTrim.rotation.copy(leftTailMesh.rotation);
    coatLeft.add(leftInnerTrim);

    const rearTail = track(
      new THREE.Mesh(
        makeAngularWingPlate(
          [
            [-0.14, 0.02],
            [0.14, 0.02],
            [0.18, -0.78],
            [0.02, -0.72],
            [-0.16, -0.8],
          ],
          0.014,
          0.004
        ),
        mats.matteCloth
      )
    );
    rearTail.position.set(0, -0.38, -0.14);
    rearTail.rotation.x = 0.26;
    cloak.add(rearTail);
  } else if (heroId === 'vesper' || heroId === 'zephyr') {
    cloak = new THREE.Group();
    cloak.position.set(0, 0.52, -chestDepth / 2 - 0.02);
    torso.add(cloak);

    const cloakShape = new THREE.Shape();
    const topHalf = heroId === 'vesper' ? 0.22 : 0.18;
    const botHalf = heroId === 'vesper' ? 0.34 : 0.25;
    const len = heroId === 'zephyr' ? 0.72 : 0.88;
    cloakShape.moveTo(-topHalf, 0);
    cloakShape.lineTo(topHalf, 0);
    cloakShape.lineTo(botHalf, -len);
    cloakShape.lineTo(0, -len * 0.92);
    cloakShape.lineTo(-botHalf, -len);
    cloakShape.closePath();

    const cloakMesh = track(
      new THREE.Mesh(
        new THREE.ExtrudeGeometry(cloakShape, { depth: 0.02, bevelEnabled: false }),
        mats.matteCloth
      )
    );
    cloakMesh.rotation.x = 0.16;
    cloak.add(cloakMesh);

    if (heroId === 'zephyr') {
      const scarf = track(
        new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 18), mats.matteCloth)
      );
      scarf.rotation.x = Math.PI / 2.2;
      scarf.position.set(0, 0.56, 0);
      torso.add(scarf);
    }
  } else if (heroId === 'nyx') {
    const collar = track(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.19, 0.22, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9),
        mats.silverTrim
      )
    );
    collar.position.set(0, 0.61, -0.02);
    torso.add(collar);

    cloak = new THREE.Group();
    cloak.position.set(0, 0.02, 0);
    hips.add(cloak);

    for (const side of [-1, 1] as const) {
      const coatPanel = track(
        new THREE.Mesh(makeBeveledPlate(0.26, 0.62, 0.02, 0.008), mats.matteCloth)
      );
      coatPanel.position.set(side * 0.16, -0.32, -0.08);
      coatPanel.rotation.y = side * 0.35;
      coatPanel.rotation.x = 0.18;
      cloak.add(coatPanel);
    }
  } else if (heroId === 'bastion') {
    const pack = track(
      new THREE.Mesh(makeBeveledPlate(0.42, 0.42, 0.16, 0.02), mats.charcoalArmor)
    );
    pack.position.set(0, 0.34, -chestDepth / 2 - 0.1);
    torso.add(pack);

    for (const side of [-1, 1] as const) {
      const cyl = track(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.44, 10), mats.silverTrim));
      cyl.position.set(side * 0.14, 0.38, -chestDepth / 2 - 0.15);
      torso.add(cyl);

      const vent = track(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.04), mats.emissive), true);
      vent.position.set(side * 0.14, 0.52, -chestDepth / 2 - 0.2);
      torso.add(vent);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);

  let hairTail: THREE.Group | undefined;
  let hairBangs: THREE.Group | undefined;

  const buildHeadBase = (covered: boolean) => {
    const cranium = track(new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), covered ? mats.darkArmor : mats.skin));
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.position.set(0, 0.14, 0);
    head.add(cranium);

    const jaw = track(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.075, 0.11, 10), covered ? mats.darkArmor : mats.skin));
    jaw.scale.set(0.9, 1, 0.96);
    jaw.position.set(0, 0.055, 0.02);
    head.add(jaw);

    if (!covered) {
      const nose = track(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.05, 0.032), mats.skin));
      nose.position.set(0, 0.125, 0.145);
      head.add(nose);
    }
  };

  if (isKuro) {
    const builtHead = buildKuroHead(head, mats, track);
    hairTail = builtHead.hairTail;
    hairBangs = builtHead.hairBangs;
  } else if (heroId === 'vesper') {
    buildHeadBase(false);
    const hairCrown = track(
      new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.hair)
    );
    hairCrown.position.set(0, 0.15, -0.01);
    head.add(hairCrown);

    const hood = track(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 10), mats.matteCloth));
    hood.position.set(0, 0.19, -0.04);
    hood.rotation.x = -0.32;
    head.add(hood);

    const eyePatch = track(new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.045), mats.charcoalArmor));
    eyePatch.position.set(0.048, 0.145, 0.13);
    head.add(eyePatch);
    const lens = track(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 10), mats.emissive), true);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.052, 0.145, 0.155);
    head.add(lens);

    const leftEye = track(new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.02), mats.emissive), true);
    leftEye.position.set(-0.046, 0.145, 0.135);
    head.add(leftEye);
  } else if (heroId === 'bastion') {
    buildHeadBase(true);
    const helmCrest = track(new THREE.Mesh(makeBeveledPlate(0.14, 0.12, 0.24, 0.015), mats.silverTrim));
    helmCrest.position.set(0, 0.26, 0);
    head.add(helmCrest);

    const facePlate = track(new THREE.Mesh(makeBeveledPlate(0.24, 0.19, 0.12, 0.015), mats.charcoalArmor));
    facePlate.position.set(0, 0.11, 0.095);
    head.add(facePlate);

    const visor = track(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.032, 0.04), mats.emissive), true);
    visor.position.set(0, 0.155, 0.152);
    head.add(visor);
  } else if (heroId === 'nyx') {
    buildHeadBase(false);
    const hairTop = track(
      new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), mats.hair)
    );
    hairTop.position.set(0, 0.155, -0.015);
    hairTop.rotation.x = -0.18;
    head.add(hairTop);

    hairTail = new THREE.Group();
    hairTail.position.set(0, 0.15, -0.11);
    head.add(hairTail);
    for (const side of [-1, 0, 1]) {
      const lock = track(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36, 7), mats.hair));
      lock.position.set(side * 0.075, -0.14, -0.03);
      lock.rotation.x = -0.22;
      lock.rotation.z = side * 0.14;
      hairTail.add(lock);
    }

    const circlet = track(new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.016, 8, 20), mats.silverTrim));
    circlet.rotation.x = Math.PI / 2.15;
    circlet.position.set(0, 0.2, 0.01);
    head.add(circlet);

    const gem = track(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mats.emissive), true);
    gem.position.set(0, 0.2, 0.155);
    head.add(gem);

    for (const side of [-1, 1] as const) {
      const eye = track(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.02), mats.emissive), true);
      eye.position.set(side * 0.046, 0.145, 0.135);
      head.add(eye);
    }
  } else {
    buildHeadBase(false);
    const cowl = track(
      new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.darkArmor)
    );
    cowl.position.set(0, 0.15, -0.01);
    head.add(cowl);

    const breatherMask = track(new THREE.Mesh(makeBeveledPlate(0.2, 0.11, 0.09, 0.01), mats.silverTrim));
    breatherMask.position.set(0, 0.07, 0.085);
    head.add(breatherMask);

    for (const side of [-1, 1] as const) {
      const eye = track(new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.018, 0.025), mats.emissive), true);
      eye.position.set(side * 0.048, 0.145, 0.135);
      eye.rotation.z = side * 0.2;
      head.add(eye);
    }

    hairTail = new THREE.Group();
    hairTail.position.set(0, 0.22, -0.12);
    head.add(hairTail);
    for (let i = -1; i <= 1; i++) {
      const spike = track(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 6), mats.hair));
      spike.position.set(i * 0.055, 0.02, -0.04);
      spike.rotation.x = -0.85;
      spike.rotation.z = -i * 0.25;
      hairTail.add(spike);
    }
  }

  let shoulderRibbon: THREE.Group | undefined;

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (chestTopW / 2 + (isKuro ? 0.055 : 0.07)), 0.49, 0);

    if (isKuro) {
      if (side === -1) {
        const underPauldron = track(
          new THREE.Mesh(makeBeveledPlate(0.18, 0.15, 0.18, 0.014), mats.darkArmor)
        );
        underPauldron.position.set(-0.02, -0.01, 0);
        underPauldron.rotation.z = 0.24;
        shoulder.add(underPauldron);

        const mainWhitePauldron = track(
          new THREE.Mesh(
            makeAngularWingPlate(
              [
                [-0.12, -0.08],
                [0.11, -0.05],
                [0.13, 0.08],
                [-0.04, 0.11],
                [-0.14, 0.04],
              ],
              0.17,
              0.014
            ),
            mats.whiteArmor
          )
        );
        mainWhitePauldron.position.set(-0.048, 0.042, 0.005);
        mainWhitePauldron.rotation.z = 0.34;
        shoulder.add(mainWhitePauldron);

        const upperFin = track(
          new THREE.Mesh(
            makeAngularWingPlate(
              [
                [-0.06, -0.02],
                [0.06, 0.01],
                [0.02, 0.11],
                [-0.05, 0.06],
              ],
              0.05,
              0.006
            ),
            mats.silverTrim
          )
        );
        upperFin.position.set(-0.03, 0.13, -0.02);
        upperFin.rotation.z = 0.25;
        shoulder.add(upperFin);

        shoulderRibbon = new THREE.Group();
        shoulderRibbon.position.set(-0.06, -0.04, -0.09);
        shoulder.add(shoulderRibbon);
        const ribbon = track(
          new THREE.Mesh(
            makeAngularWingPlate(
              [
                [-0.028, 0],
                [0.028, 0],
                [0.042, -0.34],
                [0.0, -0.3],
                [-0.036, -0.36],
              ],
              0.008,
              0.002
            ),
            mats.coatInner
          )
        );
        ribbon.position.set(-0.02, -0.17, -0.03);
        ribbon.rotation.set(0.28, -0.25, -0.22);
        shoulderRibbon.add(ribbon);
      } else {
        const leftGuard = track(
          new THREE.Mesh(makeBeveledPlate(0.145, 0.13, 0.155, 0.012), mats.charcoalArmor)
        );
        leftGuard.position.set(0.02, 0.02, 0);
        leftGuard.rotation.z = -0.26;
        shoulder.add(leftGuard);

        const leftTrim = track(new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.022, 0.125), mats.silverTrim));
        leftTrim.position.set(0.036, 0.088, 0);
        leftTrim.rotation.z = -0.26;
        shoulder.add(leftTrim);
      }
    } else {
      const pauldronGeo = isHeavy
        ? makeBeveledPlate(0.26, 0.24, 0.24, 0.025)
        : makeBeveledPlate(0.18, 0.16, 0.18, 0.018);
      const pauldron = track(new THREE.Mesh(pauldronGeo, mats.silverTrim));
      pauldron.position.set(side * 0.03, 0.03, 0);
      pauldron.rotation.z = -side * 0.28;
      shoulder.add(pauldron);
    }

    const upperArm = track(
      new THREE.Mesh(
        new THREE.CylinderGeometry(
          isHeavy ? 0.085 : isKuro ? 0.062 : 0.068,
          isHeavy ? 0.075 : isKuro ? 0.055 : 0.058,
          0.28,
          12
        ),
        isKuro ? mats.matteCloth : mats.darkArmor
      )
    );
    upperArm.position.y = -0.14;
    shoulder.add(upperArm);

    if (isKuro) {
      const bicepStrap = track(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.06, 0.035, 10), mats.leather));
      bicepStrap.position.y = -0.17;
      shoulder.add(bicepStrap);
    }

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28, 0);
    shoulder.add(forearm);

    const elbow = track(
      new THREE.Mesh(new THREE.SphereGeometry(isKuro ? 0.054 : 0.062, 10, 8), mats.charcoalArmor)
    );
    forearm.add(elbow);

    if (isKuro) {
      const sleeveLow = track(
        new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.25, 10), mats.matteCloth)
      );
      sleeveLow.position.y = -0.125;
      forearm.add(sleeveLow);

      const bracer = track(
        new THREE.Mesh(
          makeBeveledPlate(0.072, 0.2, 0.052, 0.008),
          side === -1 ? mats.whiteArmor : mats.charcoalArmor
        )
      );
      bracer.position.set(side * 0.028, -0.13, 0.015);
      bracer.rotation.y = side * 0.85;
      forearm.add(bracer);

      const wristGuard = track(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.055, 10), mats.silverTrim));
      wristGuard.position.y = -0.22;
      forearm.add(wristGuard);

      const glove = buildArticulatedGlove(side, mats, track, true);
      glove.position.set(0, -0.275, 0.008);
      forearm.add(glove);
    } else {
      const gauntlet = track(
        new THREE.Mesh(
          new THREE.CylinderGeometry(isHeavy ? 0.078 : 0.064, isHeavy ? 0.068 : 0.052, 0.26, 10),
          mats.silverTrim
        )
      );
      gauntlet.position.y = -0.13;
      forearm.add(gauntlet);

      const fist = track(new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.1), mats.darkArmor));
      fist.position.set(0, -0.28, 0.01);
      forearm.add(fist);
    }

    return { shoulder, forearm };
  };

  const leftArmBuilt = buildArm(1);
  const rightArmBuilt = buildArm(-1);
  const leftShoulder = leftArmBuilt.shoulder;
  const rightShoulder = rightArmBuilt.shoulder;
  const leftForearm = leftArmBuilt.forearm;
  const rightForearm = rightArmBuilt.forearm;
  torso.add(leftShoulder, rightShoulder);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.29, 0.032);
  rightForearm.add(weaponGroup);

  const offhandGroup = new THREE.Group();
  offhandGroup.position.set(0, -0.29, 0.032);
  leftForearm.add(offhandGroup);

  let prisms: THREE.Group | undefined;

  if (isKuro) {
    const mainGrip = track(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10), mats.weaponDark));
    mainGrip.rotation.x = Math.PI / 2;
    mainGrip.position.z = -0.02;
    weaponGroup.add(mainGrip);

    const pommel = track(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.045, 6), mats.silverTrim));
    pommel.rotation.x = -Math.PI / 2;
    pommel.position.z = -0.15;
    weaponGroup.add(pommel);

    const guard = track(new THREE.Mesh(makeBeveledPlate(0.088, 0.034, 0.036, 0.005), mats.charcoalArmor));
    guard.position.z = 0.1;
    weaponGroup.add(guard);

    const bladeSpine = track(new THREE.Mesh(makeCurvedBladeGeo(1.06, 0.022, 0.015), mats.weaponDark));
    bladeSpine.position.set(0, -0.006, 0.11);
    weaponGroup.add(bladeSpine);

    const bladeEdge = track(new THREE.Mesh(makeCurvedBladeGeo(1.08, 0.038, 0.009), mats.weaponMetal));
    bladeEdge.position.set(0, 0.006, 0.11);
    weaponGroup.add(bladeEdge);

    const ricasso = track(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.16), mats.silverTrim));
    ricasso.position.set(0, 0.002, 0.19);
    weaponGroup.add(ricasso);

    const secGrip = track(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.18, 8), mats.weaponDark));
    secGrip.rotation.x = Math.PI / 2;
    secGrip.position.z = -0.01;
    offhandGroup.add(secGrip);

    const secGuard = track(new THREE.Mesh(makeBeveledPlate(0.072, 0.028, 0.028, 0.004), mats.silverTrim));
    secGuard.position.z = 0.08;
    offhandGroup.add(secGuard);

    const secSpine = track(new THREE.Mesh(makeCurvedBladeGeo(0.52, 0.02, 0.013), mats.weaponDark));
    secSpine.position.set(0, -0.005, 0.09);
    offhandGroup.add(secSpine);

    const secEdge = track(new THREE.Mesh(makeCurvedBladeGeo(0.54, 0.03, 0.008), mats.weaponMetal));
    secEdge.position.set(0, 0.004, 0.09);
    offhandGroup.add(secEdge);
  } else if (heroId === 'vesper') {
    const stock = track(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.24), mats.matteCloth));
    stock.position.set(0, -0.01, -0.1);
    weaponGroup.add(stock);

    const receiver = track(new THREE.Mesh(makeBeveledPlate(0.085, 0.14, 0.44, 0.01), mats.charcoalArmor));
    receiver.rotation.y = Math.PI / 2;
    receiver.position.set(0, 0.01, 0.22);
    weaponGroup.add(receiver);

    const upperRail = track(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.78), mats.weaponMetal));
    upperRail.position.set(0, 0.048, 0.74);
    weaponGroup.add(upperRail);

    const lowerRail = track(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.72), mats.weaponMetal));
    lowerRail.position.set(0, -0.012, 0.71);
    weaponGroup.add(lowerRail);

    const coilCore = track(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.7), mats.emissive), true);
    coilCore.position.set(0, 0.018, 0.71);
    weaponGroup.add(coilCore);

    const scopeBody = track(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 10), mats.silverTrim));
    scopeBody.rotation.x = Math.PI / 2;
    scopeBody.position.set(0, 0.11, 0.24);
    weaponGroup.add(scopeBody);
  } else if (heroId === 'bastion') {
    const haft = track(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 10), mats.silverTrim));
    haft.rotation.x = Math.PI / 2;
    haft.position.z = 0.34;
    weaponGroup.add(haft);

    const headBlock = track(new THREE.Mesh(makeBeveledPlate(0.32, 0.24, 0.24, 0.022), mats.darkArmor));
    headBlock.position.z = 0.78;
    weaponGroup.add(headBlock);

    const headCore = track(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.08), mats.emissive), true);
    headCore.position.z = 0.78;
    weaponGroup.add(headCore);

    const shieldBase = track(new THREE.Mesh(makeShieldGeo(0.58, 0.98, 0.065), mats.darkArmor));
    shieldBase.position.set(0.08, 0.04, 0.12);
    offhandGroup.add(shieldBase);

    const shieldTrim = track(new THREE.Mesh(makeShieldGeo(0.42, 0.78, 0.08), mats.silverTrim));
    shieldTrim.position.set(0.09, 0.04, 0.12);
    offhandGroup.add(shieldTrim);

    const shieldCrest = track(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mats.emissive), true);
    shieldCrest.scale.set(0.5, 1.4, 1);
    shieldCrest.position.set(0.14, 0.04, 0.12);
    offhandGroup.add(shieldCrest);
  } else if (heroId === 'nyx') {
    const staff = track(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 1.05, 10), mats.silverTrim));
    staff.rotation.x = Math.PI / 2;
    staff.position.z = 0.36;
    weaponGroup.add(staff);

    const cradleRing = track(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 18), mats.silverTrim));
    cradleRing.position.z = 0.94;
    weaponGroup.add(cradleRing);

    const crystal = track(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.emissive), true);
    crystal.scale.set(0.8, 1.3, 0.8);
    crystal.position.z = 0.94;
    weaponGroup.add(crystal);

    prisms = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const p = track(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.emissive), true);
      p.scale.set(0.8, 1.4, 0.8);
      const a = (i / 3) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.16);
      prisms.add(p);
    }
    offhandGroup.add(prisms);
  } else {
    const buildKarambit = (parent: THREE.Group) => {
      const ring = track(new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12), mats.silverTrim));
      ring.rotation.y = Math.PI / 2;
      ring.position.z = -0.05;
      parent.add(ring);

      const grip = track(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8), mats.leather));
      grip.rotation.x = Math.PI / 2;
      grip.position.z = 0.04;
      parent.add(grip);

      const blade = track(new THREE.Mesh(makeCurvedBladeGeo(0.42, 0.046, 0.014), mats.weaponMetal));
      blade.position.z = 0.1;
      parent.add(blade);

      const edge = track(new THREE.Mesh(makeCurvedBladeGeo(0.4, 0.018, 0.018), mats.emissive), true);
      edge.position.set(0, 0.018, 0.1);
      parent.add(edge);
    };
    buildKarambit(weaponGroup);
    buildKarambit(offhandGroup);
  }

  return {
    root,
    bodyGroup,
    hips,
    torso,
    chestCore,
    head,
    leftShoulder,
    rightShoulder,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    weaponGroup,
    offhandGroup,
    cloak,
    coatLeft,
    coatRight,
    hairTail,
    hairBangs,
    shoulderRibbon,
    prisms,
    teamRing,
    shieldDome,
    armorMeshes,
    emissiveMeshes,
    heroId,
  };
}
