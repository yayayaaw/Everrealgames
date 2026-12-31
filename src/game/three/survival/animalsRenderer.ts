import * as THREE from 'three';
import { AnimalEntity, AnimalSpecies } from '../../survival/types';

interface AnimalRigEntry {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  legs: THREE.Mesh[];
  species: AnimalSpecies;
}

/**
 * Renders detailed composite 3D procedural animals (Cow, Goat, Sheep, Chicken, Deer)
 * with articulated legs, neck/head grazing dip, and resting pose.
 */
export class SurvivalAnimalsRenderer {
  private group = new THREE.Group();
  private entries = new Map<string, AnimalRigEntry>();
  private sharedMats: Record<string, THREE.MeshStandardMaterial> = {};
  private disposables: { dispose: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    const mkMat = (hex: number, roughness = 0.85) => {
      const m = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0.02 });
      this.disposables.push(m);
      return m;
    };
    this.sharedMats = {
      cowWhite: mkMat(0xf1efe9, 0.84),
      cowPatch: mkMat(0x2d2a28, 0.86),
      pinkSnout: mkMat(0xe5a9a2, 0.72),
      horn: mkMat(0xd6cbb8, 0.55),
      wool: mkMat(0xf5f2ea, 0.96),
      goatCoat: mkMat(0xc7bca8, 0.88),
      sheepFace: mkMat(0x3a3734, 0.82),
      chickenBody: mkMat(0xf4eee0, 0.85),
      chickenComb: mkMat(0xd94338, 0.7),
      beak: mkMat(0xe59c36, 0.6),
      deerCoat: mkMat(0x9d6b43, 0.84),
      deerBelly: mkMat(0xe6dcc8, 0.88),
      eye: mkMat(0x111317, 0.25),
    };

    scene.add(this.group);
  }

  private buildAnimalRig(species: AnimalSpecies): AnimalRigEntry {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    const neckPivot = new THREE.Group();
    const legs: THREE.Mesh[] = [];

    const addPart = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number
    ): THREE.Mesh => {
      this.disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    if (species === 'cow') {
      bodyPivot.position.y = 0.62;
      addPart(bodyPivot, new THREE.BoxGeometry(0.68, 0.56, 1.24), this.sharedMats.cowWhite, 0, 0.22, 0);
      addPart(bodyPivot, new THREE.BoxGeometry(0.7, 0.34, 0.45), this.sharedMats.cowPatch, 0, 0.32, 0.14);
      addPart(bodyPivot, new THREE.BoxGeometry(0.69, 0.28, 0.34), this.sharedMats.cowPatch, 0, 0.2, -0.35);

      neckPivot.position.set(0, 0.34, 0.58);
      addPart(neckPivot, new THREE.BoxGeometry(0.36, 0.36, 0.42), this.sharedMats.cowWhite, 0, 0.1, 0.18);
      addPart(neckPivot, new THREE.BoxGeometry(0.38, 0.22, 0.22), this.sharedMats.pinkSnout, 0, 0.02, 0.38);
      addPart(neckPivot, new THREE.ConeGeometry(0.05, 0.2, 6), this.sharedMats.horn, -0.17, 0.3, 0.18).rotation.z = 0.4;
      addPart(neckPivot, new THREE.ConeGeometry(0.05, 0.2, 6), this.sharedMats.horn, 0.17, 0.3, 0.18).rotation.z = -0.4;
      addPart(neckPivot, new THREE.SphereGeometry(0.04, 6, 6), this.sharedMats.eye, -0.18, 0.18, 0.32);
      addPart(neckPivot, new THREE.SphereGeometry(0.04, 6, 6), this.sharedMats.eye, 0.18, 0.18, 0.32);
      bodyPivot.add(neckPivot);

      for (const [lx, lz] of [
        [-0.22, 0.42],
        [0.22, 0.42],
        [-0.22, -0.42],
        [0.22, -0.42],
      ]) {
        const leg = addPart(bodyPivot, new THREE.BoxGeometry(0.14, 0.6, 0.14), this.sharedMats.cowPatch, lx, -0.3, lz);
        legs.push(leg);
      }
    } else if (species === 'sheep') {
      bodyPivot.position.y = 0.42;
      addPart(bodyPivot, new THREE.DodecahedronGeometry(0.45, 1), this.sharedMats.wool, 0, 0.18, 0).scale.set(0.95, 0.88, 1.32);
      neckPivot.position.set(0, 0.24, 0.46);
      addPart(neckPivot, new THREE.BoxGeometry(0.24, 0.24, 0.32), this.sharedMats.sheepFace, 0, 0.04, 0.14);
      addPart(neckPivot, new THREE.BoxGeometry(0.14, 0.08, 0.12), this.sharedMats.sheepFace, -0.15, 0.1, 0.1);
      addPart(neckPivot, new THREE.BoxGeometry(0.14, 0.08, 0.12), this.sharedMats.sheepFace, 0.15, 0.1, 0.1);
      bodyPivot.add(neckPivot);

      for (const [lx, lz] of [
        [-0.18, 0.26],
        [0.18, 0.26],
        [-0.18, -0.26],
        [0.18, -0.26],
      ]) {
        legs.push(addPart(bodyPivot, new THREE.BoxGeometry(0.1, 0.42, 0.1), this.sharedMats.sheepFace, lx, -0.21, lz));
      }
    } else if (species === 'goat') {
      bodyPivot.position.y = 0.46;
      addPart(bodyPivot, new THREE.BoxGeometry(0.36, 0.36, 0.78), this.sharedMats.goatCoat, 0, 0.16, 0);
      neckPivot.position.set(0, 0.28, 0.36);
      addPart(neckPivot, new THREE.BoxGeometry(0.2, 0.28, 0.28), this.sharedMats.goatCoat, 0, 0.12, 0.12);
      addPart(neckPivot, new THREE.ConeGeometry(0.035, 0.24, 5), this.sharedMats.horn, -0.07, 0.32, 0.08).rotation.x = -0.35;
      addPart(neckPivot, new THREE.ConeGeometry(0.035, 0.24, 5), this.sharedMats.horn, 0.07, 0.32, 0.08).rotation.x = -0.35;
      bodyPivot.add(neckPivot);

      for (const [lx, lz] of [
        [-0.13, 0.26],
        [0.13, 0.26],
        [-0.13, -0.26],
        [0.13, -0.26],
      ]) {
        legs.push(addPart(bodyPivot, new THREE.BoxGeometry(0.09, 0.44, 0.09), this.sharedMats.sheepFace, lx, -0.22, lz));
      }
    } else if (species === 'chicken') {
      bodyPivot.position.y = 0.2;
      addPart(bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), this.sharedMats.chickenBody, 0, 0.12, 0).scale.set(0.85, 0.9, 1.25);
      neckPivot.position.set(0, 0.2, 0.16);
      addPart(neckPivot, new THREE.SphereGeometry(0.11, 8, 8), this.sharedMats.chickenBody, 0, 0.08, 0.04);
      addPart(neckPivot, new THREE.ConeGeometry(0.04, 0.1, 5), this.sharedMats.beak, 0, 0.07, 0.16).rotation.x = Math.PI / 2;
      addPart(neckPivot, new THREE.BoxGeometry(0.04, 0.08, 0.1), this.sharedMats.chickenComb, 0, 0.2, 0.04);
      bodyPivot.add(neckPivot);
      legs.push(addPart(bodyPivot, new THREE.BoxGeometry(0.04, 0.2, 0.04), this.sharedMats.beak, -0.07, -0.08, 0));
      legs.push(addPart(bodyPivot, new THREE.BoxGeometry(0.04, 0.2, 0.04), this.sharedMats.beak, 0.07, -0.08, 0));
    } else {
      // Deer
      bodyPivot.position.y = 0.68;
      addPart(bodyPivot, new THREE.BoxGeometry(0.42, 0.42, 1.05), this.sharedMats.deerCoat, 0, 0.18, 0);
      addPart(bodyPivot, new THREE.BoxGeometry(0.36, 0.14, 0.78), this.sharedMats.deerBelly, 0, -0.02, 0);
      neckPivot.position.set(0, 0.34, 0.45);
      addPart(neckPivot, new THREE.BoxGeometry(0.18, 0.42, 0.22), this.sharedMats.deerCoat, 0, 0.18, 0.06);
      addPart(neckPivot, new THREE.BoxGeometry(0.22, 0.2, 0.34), this.sharedMats.deerCoat, 0, 0.38, 0.16);
      addPart(neckPivot, new THREE.ConeGeometry(0.03, 0.38, 5), this.sharedMats.horn, -0.1, 0.62, 0.1).rotation.z = 0.28;
      addPart(neckPivot, new THREE.ConeGeometry(0.03, 0.38, 5), this.sharedMats.horn, 0.1, 0.62, 0.1).rotation.z = -0.28;
      bodyPivot.add(neckPivot);

      for (const [lx, lz] of [
        [-0.14, 0.36],
        [0.14, 0.36],
        [-0.14, -0.36],
        [0.14, -0.36],
      ]) {
        legs.push(addPart(bodyPivot, new THREE.BoxGeometry(0.09, 0.68, 0.09), this.sharedMats.deerCoat, lx, -0.34, lz));
      }
    }

    root.add(bodyPivot);
    return { root, bodyPivot, neckPivot, legs, species };
  }

  public sync(animals: AnimalEntity[], dt: number, elapsed: number): void {
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      let entry = this.entries.get(a.id);
      if (!entry) {
        entry = this.buildAnimalRig(a.species);
        this.group.add(entry.root);
        this.entries.set(a.id, entry);
      }

      entry.root.position.set(a.x, a.y, a.z);
      entry.root.rotation.y = a.rotationY;

      const isWalking = a.state === 'walk' || a.state === 'react';
      const isResting = a.state === 'rest';
      const isGrazing = a.state === 'graze';

      const baseBodyY =
        a.species === 'cow'
          ? 0.62
          : a.species === 'deer'
          ? 0.68
          : a.species === 'goat'
          ? 0.46
          : a.species === 'sheep'
          ? 0.42
          : 0.2;

      const targetBodyY = isResting ? baseBodyY * 0.56 : baseBodyY;
      entry.bodyPivot.position.y = THREE.MathUtils.damp(entry.bodyPivot.position.y, targetBodyY, 8, dt);

      const targetNeckPitch = isGrazing
        ? 0.62 + Math.sin(elapsed * 4.2 + i) * 0.14
        : isResting
        ? 0.18
        : 0.04;
      entry.neckPivot.rotation.x = THREE.MathUtils.damp(entry.neckPivot.rotation.x, targetNeckPitch, 7, dt);

      for (let l = 0; l < entry.legs.length; l++) {
        const leg = entry.legs[l];
        const swing = isWalking ? Math.sin(a.walkPhase + (l % 2 === 0 ? 0 : Math.PI)) * 0.42 : 0;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, isResting ? 1.15 : swing, 10, dt);
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.disposables.forEach((d) => d.dispose());
    this.entries.clear();
  }
}
