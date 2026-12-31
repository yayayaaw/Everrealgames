import * as THREE from 'three';
import { OutfitId, SurvivalActivity, ToolId } from '../../survival/types';

export interface SurvivalCharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hips: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  jacketMeshes: THREE.Object3D[];
  shirtMesh: THREE.Mesh;
  toolMeshes: Record<Exclude<ToolId, 'none'>, THREE.Group>;
  currentOutfit: OutfitId;
  currentTool: ToolId;
  walkCycle: number;
  disposables: { dispose: () => void }[];
}

export function buildSurvivalCharacterRig(shadowTex: THREE.CanvasTexture): SurvivalCharacterRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowDisc = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.15, 1.15)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    )
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // Clean natural human skin, hair & survival attire materials
  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xe6bfa4, roughness: 0.72 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.65 }));
  const eyeMat = track(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.25 }));
  const scleraMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: 0xd4d8de, roughness: 0.85 }));
  const jacketMat = track(new THREE.MeshStandardMaterial({ color: 0x2c333f, roughness: 0.78 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.86 }));
  const bootsMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.8 }));
  const beltMat = track(new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.72 }));

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  bodyGroup.add(hips);

  const pelvis = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.2)), pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.055, 0.215)), beltMat);
  belt.position.y = 0.04;
  hips.add(belt);

  // Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.08;
  hips.add(torsoPivot);

  const shirtMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.48, 0.22)), shirtMat);
  shirtMesh.position.y = 0.24;
  shirtMesh.castShadow = true;
  torsoPivot.add(shirtMesh);

  // Outer jacket / vest layer (hidden when outfit === 'casual')
  const jacketMeshes: THREE.Object3D[] = [];
  const jacketBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.5, 0.25)), jacketMat);
  jacketBody.position.y = 0.24;
  jacketBody.castShadow = true;
  torsoPivot.add(jacketBody);
  jacketMeshes.push(jacketBody);

  const jacketCollar = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.1, 0.24)), jacketMat);
  jacketCollar.position.set(0, 0.5, -0.01);
  torsoPivot.add(jacketCollar);
  jacketMeshes.push(jacketCollar);

  // Head & Layered Dark Hair
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.52;
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8)), skinMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.25, 0.22)), skinMat);
  head.position.y = 0.19;
  head.castShadow = true;
  headPivot.add(head);

  // Eyes & Nose
  for (const sx of [-0.052, 0.052]) {
    const sc = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.026, 0.01)), scleraMat);
    sc.position.set(sx, 0.2, 0.111);
    const iris = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.024, 0.012)), eyeMat);
    iris.position.set(sx, 0.2, 0.112);
    headPivot.add(sc, iris);
  }
  const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.245, 0.11, 0.25)), hairMat);
  hairTop.position.set(0, 0.295, -0.008);
  hairTop.castShadow = true;
  const hairBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.245, 0.22, 0.08)), hairMat);
  hairBack.position.set(0, 0.21, -0.095);
  const bangsL = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.08, 0.05)), hairMat);
  bangsL.position.set(-0.06, 0.26, 0.105);
  bangsL.rotation.z = 0.18;
  const bangsR = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.09, 0.05)), hairMat);
  bangsR.position.set(0.06, 0.255, 0.105);
  bangsR.rotation.z = -0.22;
  headPivot.add(hairTop, hairBack, bangsL, bangsR);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.44, 0);
    torsoPivot.add(shoulder);

    const upperSleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.24, 0.11)), shirtMat);
    upperSleeve.position.y = -0.11;
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    const jacketSleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.125, 0.24, 0.125)), jacketMat);
    jacketSleeve.position.y = -0.11;
    shoulder.add(jacketSleeve);
    jacketMeshes.push(jacketSleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.y = -0.23;
    shoulder.add(forearmPivot);

    const forearm = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.24, 0.095)), skinMat);
    forearm.position.y = -0.11;
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const hand = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.09, 0.085)), skinMat);
    hand.position.y = -0.25;
    forearmPivot.add(hand);

    return { shoulder, forearmPivot };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Build 3D Held Survival Tools attached to right hand
  const handMount = new THREE.Group();
  handMount.position.set(0, -0.25, 0.04);
  handMount.rotation.x = Math.PI / 2;
  rightArm.forearmPivot.add(handMount);

  const handleMat = track(new THREE.MeshStandardMaterial({ color: 0x7c5436, roughness: 0.85 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.35, metalness: 0.78 }));
  const flaskMat = track(new THREE.MeshStandardMaterial({ color: 0x6f4d32, roughness: 0.78 }));

  const mkTool = () => new THREE.Group();

  const axeGroup = mkTool();
  const axeShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 0.72, 6)), handleMat);
  axeShaft.position.y = 0.26;
  const axeHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.18, 0.22)), steelMat);
  axeHead.position.set(0, 0.56, 0.08);
  axeGroup.add(axeShaft, axeHead);

  const hoeGroup = mkTool();
  const hoeShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 6)), handleMat);
  hoeShaft.position.y = 0.34;
  const hoeBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.04, 0.22)), steelMat);
  hoeBlade.position.set(0, 0.76, 0.09);
  hoeGroup.add(hoeShaft, hoeBlade);

  const hammerGroup = mkTool();
  const hamShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 6)), handleMat);
  hamShaft.position.y = 0.2;
  const hamHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.12, 0.22)), steelMat);
  hamHead.position.set(0, 0.44, 0);
  hammerGroup.add(hamShaft, hamHead);

  const sickleGroup = mkTool();
  const sikHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6)), handleMat);
  sikHandle.position.y = 0.1;
  const sikBlade = new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.022, 5, 10, Math.PI)), steelMat);
  sikBlade.position.set(0, 0.28, 0.08);
  sikBlade.rotation.y = Math.PI / 2;
  sickleGroup.add(sikHandle, sikBlade);

  const spearGroup = mkTool();
  const spShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.022, 1.45, 6)), handleMat);
  spShaft.position.y = 0.42;
  const spTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.048, 0.22, 4)), steelMat);
  spTip.position.y = 1.22;
  spearGroup.add(spShaft, spTip);

  const flaskGroup = mkTool();
  const flBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.09, 0.22, 8)), flaskMat);
  flBody.position.y = 0.06;
  const flCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6)), handleMat);
  flCap.position.y = 0.19;
  flaskGroup.add(flBody, flCap);

  const toolMeshes: Record<Exclude<ToolId, 'none'>, THREE.Group> = {
    axe: axeGroup,
    hoe: hoeGroup,
    hammer: hammerGroup,
    sickle: sickleGroup,
    spear: spearGroup,
    water_flask: flaskGroup,
  };
  Object.values(toolMeshes).forEach((tg) => {
    tg.visible = false;
    handMount.add(tg);
  });

  // Legs & Boots
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(track(new THREE.BoxGeometry(0.135, 0.45, 0.14)), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(track(new THREE.BoxGeometry(0.125, 0.36, 0.13)), pantsMat);
    shin.position.y = -0.6;
    shin.castShadow = true;
    hip.add(shin);

    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.15, 0.22)), bootsMat);
    boot.position.set(0, -0.82, 0.03);
    boot.castShadow = true;
    hip.add(boot);

    return hip;
  };

  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  return {
    root,
    bodyGroup,
    hips,
    torsoPivot,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftLegPivot,
    rightLegPivot,
    jacketMeshes,
    shirtMesh,
    toolMeshes,
    currentOutfit: 'traveler',
    currentTool: 'axe',
    walkCycle: 0,
    disposables,
  };
}

export function syncSurvivalCharacterAppearance(
  rig: SurvivalCharacterRig,
  outfit: OutfitId,
  tool: ToolId
): void {
  if (rig.currentOutfit !== outfit) {
    rig.currentOutfit = outfit;
    const showOuter = outfit !== 'casual';
    rig.jacketMeshes.forEach((m) => {
      m.visible = showOuter;
    });
    const shirtMat = rig.shirtMesh.material as THREE.MeshStandardMaterial;
    const jacketMat = (rig.jacketMeshes[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if (outfit === 'casual') {
      shirtMat.color.setHex(0xd4d8de);
    } else if (outfit === 'linen') {
      shirtMat.color.setHex(0xe5dec9);
      jacketMat.color.setHex(0x8e7c64);
    } else if (outfit === 'leather_vest') {
      shirtMat.color.setHex(0xd8d3c9);
      jacketMat.color.setHex(0x6e4a34);
    } else {
      shirtMat.color.setHex(0xd4d8de);
      jacketMat.color.setHex(0x2c333f);
    }
  }

  if (rig.currentTool !== tool) {
    rig.currentTool = tool;
    (Object.keys(rig.toolMeshes) as Exclude<ToolId, 'none'>[]).forEach((k) => {
      rig.toolMeshes[k].visible = k === tool;
    });
  }
}

export function animateSurvivalCharacterRig(
  rig: SurvivalCharacterRig,
  wx: number,
  wz: number,
  groundY: number,
  zOffset: number,
  angle: number,
  speedPx: number,
  isGrounded: boolean,
  isCrouching: boolean,
  activity: SurvivalActivity,
  activityTimer: number,
  elapsed: number,
  dt: number
): void {
  rig.root.position.set(wx, groundY + zOffset, wz);
  rig.bodyGroup.rotation.y = Math.PI / 2 - angle;

  const isMoving = speedPx > 14;
  const isRunning = speedPx > 195;

  let targetHipY = isCrouching ? 0.66 : 0.94;
  let targetTorsoPitch = isCrouching ? 0.34 : isRunning ? 0.16 : 0.04;
  let targetLArmX = 0;
  let targetRArmX = 0;
  let targetLArmZ = 0.08;
  let targetRArmZ = -0.08;
  let targetLForeX = -0.18;
  let targetRForeX = -0.18;
  let targetLLegX = 0;
  let targetRLegX = 0;

  if (!isGrounded) {
    targetTorsoPitch = 0.12;
    targetLArmX = -0.55;
    targetRArmX = -0.55;
    targetLLegX = 0.32;
    targetRLegX = -0.28;
  } else if (activity === 'chop' || activity === 'build' || activity === 'dig') {
    const swing = Math.sin(elapsed * 22) * 1.15;
    targetTorsoPitch = 0.28;
    targetRArmX = -1.2 + swing;
    targetLArmX = activity === 'dig' ? -0.9 + swing * 0.7 : 0.15;
    targetRForeX = -0.35;
  } else if (activity === 'gather' || activity === 'door') {
    targetHipY = 0.72;
    targetTorsoPitch = 0.52;
    targetRArmX = -0.95 + Math.sin(elapsed * 14) * 0.25;
    targetLArmX = -0.75;
  } else if (activity === 'craft' || activity === 'bag') {
    targetTorsoPitch = 0.22;
    targetLArmX = -0.78 + Math.sin(elapsed * 12) * 0.14;
    targetRArmX = -0.78 - Math.sin(elapsed * 12) * 0.14;
    targetLForeX = -0.9;
    targetRForeX = -0.9;
  } else if (activity === 'eat' || activity === 'drink') {
    targetRArmX = -1.45;
    targetRForeX = -1.1 + Math.sin(elapsed * 10) * 0.18;
  } else if (activity === 'sleep' && activityTimer > 0) {
    targetHipY = 0.42;
    targetTorsoPitch = 0.1;
  } else if (isMoving) {
    const strideRate = isRunning ? 12.5 : isCrouching ? 6.5 : 8.5;
    rig.walkCycle += dt * strideRate;
    const amp = isRunning ? 0.78 : isCrouching ? 0.38 : 0.54;
    targetLLegX = Math.sin(rig.walkCycle) * amp;
    targetRLegX = -Math.sin(rig.walkCycle) * amp;
    targetLArmX = -Math.sin(rig.walkCycle) * amp * 0.72;
    targetRArmX = Math.sin(rig.walkCycle) * amp * 0.72;
    targetHipY += Math.abs(Math.cos(rig.walkCycle)) * (isRunning ? 0.055 : 0.025);
  } else {
    // Natural calm breathing idle
    const breath = Math.sin(elapsed * 2.1);
    targetHipY += breath * 0.012;
    targetLArmZ = 0.09 + breath * 0.015;
    targetRArmZ = -0.09 - breath * 0.015;
  }

  const dampRate = 14;
  rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, targetHipY, dampRate, dt);
  rig.torsoPivot.rotation.x = THREE.MathUtils.damp(rig.torsoPivot.rotation.x, targetTorsoPitch, dampRate, dt);
  rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, targetLArmX, dampRate, dt);
  rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, targetRArmX, dampRate, dt);
  rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(rig.leftArmPivot.rotation.z, targetLArmZ, dampRate, dt);
  rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(rig.rightArmPivot.rotation.z, targetRArmZ, dampRate, dt);
  rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(rig.leftForearmPivot.rotation.x, targetLForeX, dampRate, dt);
  rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(rig.rightForearmPivot.rotation.x, targetRForeX, dampRate, dt);
  rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rig.leftLegPivot.rotation.x, targetLLegX, dampRate, dt);
  rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rig.rightLegPivot.rotation.x, targetRLegX, dampRate, dt);
}

export function disposeSurvivalCharacterRig(rig: SurvivalCharacterRig): void {
  rig.root.parent?.remove(rig.root);
  rig.disposables.forEach((d) => d.dispose());
}
