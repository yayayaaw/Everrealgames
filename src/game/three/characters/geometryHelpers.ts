import * as THREE from 'three';
import { PaletteSet } from './heroMaterials';

export function makeBeveledPlate(
  w: number,
  h: number,
  depth: number,
  bevel = 0.018
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw * 0.82, -hh);
  shape.lineTo(hw * 0.82, -hh);
  shape.lineTo(hw, -hh * 0.35);
  shape.lineTo(hw * 0.92, hh * 0.75);
  shape.lineTo(hw * 0.55, hh);
  shape.lineTo(-hw * 0.55, hh);
  shape.lineTo(-hw * 0.92, hh * 0.75);
  shape.lineTo(-hw, -hh * 0.35);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function makeAngularWingPlate(
  pts: [number, number][],
  depth: number,
  bevel = 0.01
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function makeCurvedBladeGeo(
  length: number,
  width: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -width / 2);
  s.quadraticCurveTo(length * 0.58, -width * 0.4, length, width * 0.38);
  s.lineTo(length * 0.94, width * 0.56);
  s.quadraticCurveTo(length * 0.52, width * 0.52, 0, width / 2);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.38,
    bevelSize: thickness * 0.38,
    bevelSegments: 1,
  });
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export function makeShieldGeo(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(0, -hh);
  s.lineTo(hw * 0.78, -hh * 0.58);
  s.lineTo(hw, hh * 0.32);
  s.lineTo(hw * 0.68, hh);
  s.lineTo(-hw * 0.68, hh);
  s.lineTo(-hw, hh * 0.32);
  s.lineTo(-hw * 0.78, -hh * 0.58);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function makeTorsoProfileGeo(
  topW: number,
  waistW: number,
  height: number,
  depth: number
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-waistW / 2, 0);
  s.lineTo(waistW / 2, 0);
  s.lineTo(topW / 2, height * 0.72);
  s.lineTo(topW * 0.36, height);
  s.lineTo(-topW * 0.36, height);
  s.lineTo(-topW / 2, height * 0.72);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function buildArticulatedGlove(
  side: -1 | 1,
  mats: PaletteSet,
  track: (m: THREE.Mesh, isEmissive?: boolean) => THREE.Mesh,
  isKuro: boolean
): THREE.Group {
  const glove = new THREE.Group();

  const palm = track(new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.082, 0.048), mats.darkArmor));
  glove.add(palm);

  const knucklePlate = track(
    new THREE.Mesh(
      makeBeveledPlate(0.072, 0.042, 0.016, 0.005),
      isKuro ? mats.charcoalArmor : mats.silverTrim
    )
  );
  knucklePlate.position.set(0, 0.008, 0.026);
  glove.add(knucklePlate);

  const fingerGeo = new THREE.CylinderGeometry(0.0085, 0.007, 0.048, 6);
  for (let i = 0; i < 4; i++) {
    const fGroup = new THREE.Group();
    const xOff = (i - 1.5) * 0.0165;
    fGroup.position.set(xOff, -0.04, 0.008);
    fGroup.rotation.x = 0.55;

    const seg1 = track(new THREE.Mesh(fingerGeo, mats.leather));
    seg1.position.y = -0.022;
    fGroup.add(seg1);

    const seg2 = track(
      new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.006, 0.032, 6), mats.darkArmor)
    );
    seg2.position.set(0, -0.048, 0.012);
    seg2.rotation.x = 0.72;
    fGroup.add(seg2);

    glove.add(fGroup);
  }

  const thumb = track(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.008, 0.048, 6), mats.leather)
  );
  thumb.position.set(-side * 0.038, -0.016, 0.026);
  thumb.rotation.z = side * 0.45;
  thumb.rotation.x = 0.42;
  glove.add(thumb);

  return glove;
}

export function buildKuroHead(
  head: THREE.Group,
  mats: PaletteSet,
  track: (m: THREE.Mesh, isEmissive?: boolean) => THREE.Mesh
): { hairTail: THREE.Group; hairBangs: THREE.Group } {
  const cranium = track(new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 18), mats.skin));
  cranium.scale.set(0.88, 1.04, 0.96);
  cranium.position.set(0, 0.145, -0.006);
  head.add(cranium);

  const jawGeo = makeAngularWingPlate(
    [
      [-0.095, 0.06],
      [0.095, 0.06],
      [0.072, -0.035],
      [0.022, -0.072],
      [-0.022, -0.072],
      [-0.072, -0.035],
    ],
    0.125,
    0.018
  );
  const jaw = track(new THREE.Mesh(jawGeo, mats.skin));
  jaw.position.set(0, 0.074, 0.038);
  jaw.rotation.x = 0.06;
  head.add(jaw);

  for (const side of [-1, 1] as const) {
    const ear = track(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.052, 0.03), mats.skin));
    ear.position.set(side * 0.112, 0.125, -0.012);
    ear.rotation.y = side * 0.18;
    head.add(ear);
  }

  const nose = track(new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.052, 4), mats.skin));
  nose.position.set(0, 0.118, 0.118);
  nose.rotation.x = 0.28;
  nose.rotation.y = Math.PI / 4;
  head.add(nose);

  const lipLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.006, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xa47d70, roughness: 0.72 })
  );
  lipLine.position.set(0, 0.066, 0.112);
  head.add(lipLine);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xe2e6ee, roughness: 0.25 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x101319,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (const side of [-1, 1] as const) {
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.0065, 0.012), mats.hair);
    lash.position.set(side * 0.04, 0.146, 0.113);
    lash.rotation.z = side * 0.1;
    head.add(lash);

    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.013, 0.008), scleraMat);
    sclera.position.set(side * 0.04, 0.138, 0.111);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), irisMat);
    iris.scale.set(1, 1.15, 0.45);
    iris.position.set(side * 0.039, 0.138, 0.115);
    head.add(iris);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 6, 6), glintMat);
    glint.position.set(side * 0.037 - 0.002, 0.141, 0.118);
    head.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.014), mats.hair);
    brow.position.set(side * 0.04, 0.159, 0.114);
    brow.rotation.z = side * 0.15;
    head.add(brow);
  }

  const hairCap = track(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.136, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
      mats.hair
    )
  );
  hairCap.scale.set(0.95, 1.06, 1.04);
  hairCap.position.set(0, 0.154, -0.012);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);

  const makeLock = (radius: number, len: number, flatZ = 0.55) => {
    const g = new THREE.ConeGeometry(radius, len, 6);
    g.translate(0, -len / 2, 0);
    g.scale(1, 1, flatZ);
    return g;
  };

  const crownLocks: [number, number, number, number, number, number, number, number][] = [
    [0, 0.285, 0.02, -0.95, 0.1, 0.08, 0.038, 0.15],
    [-0.045, 0.28, -0.01, -0.85, -0.2, 0.36, 0.036, 0.16],
    [0.048, 0.28, -0.015, -0.82, 0.24, -0.34, 0.036, 0.16],
    [-0.085, 0.245, -0.04, -0.58, -0.45, 0.62, 0.035, 0.17],
    [0.088, 0.245, -0.04, -0.55, 0.45, -0.62, 0.035, 0.17],
    [0.015, 0.275, -0.06, -1.18, 0.05, -0.14, 0.04, 0.17],
  ];
  for (const [x, y, z, rx, ry, rz, rad, len] of crownLocks) {
    const m = track(new THREE.Mesh(makeLock(rad, len, 0.52), mats.hair));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    head.add(m);
  }

  const hairBangs = new THREE.Group();
  hairBangs.position.set(0, 0.24, 0.078);
  head.add(hairBangs);

  const frontLocks: [number, number, number, number, number, number, number, number][] = [
    [-0.058, 0.01, 0.02, 0.26, -0.18, 0.22, 0.024, 0.135],
    [-0.026, 0.015, 0.035, 0.24, -0.06, 0.12, 0.022, 0.125],
    [0.008, 0.018, 0.038, 0.28, 0.04, -0.08, 0.025, 0.138],
    [0.042, 0.014, 0.03, 0.25, 0.14, -0.18, 0.022, 0.12],
    [0.074, 0.006, 0.015, 0.22, 0.28, -0.28, 0.024, 0.14],
    [-0.092, -0.015, -0.025, 0.12, -0.35, 0.14, 0.025, 0.165],
    [0.094, -0.015, -0.025, 0.12, 0.35, -0.14, 0.025, 0.165],
  ];
  for (const [x, y, z, rx, ry, rz, rad, len] of frontLocks) {
    const m = track(new THREE.Mesh(makeLock(rad, len, 0.42), mats.hair));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    hairBangs.add(m);
  }

  const hairTail = new THREE.Group();
  hairTail.position.set(0, 0.18, -0.1);
  head.add(hairTail);

  const backLocks: [number, number, number, number, number, number, number, number][] = [
    [0, 0.02, -0.025, -0.34, 0, 0, 0.044, 0.21],
    [-0.048, 0.01, -0.018, -0.32, -0.22, 0.18, 0.038, 0.2],
    [0.048, 0.01, -0.018, -0.32, 0.22, -0.18, 0.038, 0.2],
    [-0.082, -0.015, 0.005, -0.22, -0.45, 0.28, 0.032, 0.19],
    [0.082, -0.015, 0.005, -0.22, 0.45, -0.28, 0.032, 0.19],
    [-0.024, -0.045, -0.028, -0.45, -0.1, 0.08, 0.03, 0.16],
    [0.026, -0.045, -0.028, -0.45, 0.1, -0.08, 0.03, 0.16],
  ];
  for (const [x, y, z, rx, ry, rz, rad, len] of backLocks) {
    const m = track(new THREE.Mesh(makeLock(rad, len, 0.5), mats.hair));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    hairTail.add(m);
  }

  return { hairTail, hairBangs };
}
