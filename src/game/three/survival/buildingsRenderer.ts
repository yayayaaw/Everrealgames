import * as THREE from 'three';
import { BLUEPRINTS_BY_KIND } from '../../survival/buildings';
import { GhostBuildState, PlacedStructure, StructureKind } from '../../survival/types';
import { createNaturalStoneTexture, createRoofShingleTexture, createWoodPlankTexture } from './textures';

/**
 * Renders modular 3D wooden/stone home structures, interior furniture,
 * animated hinged doors, warm lamps/campfires, and live translucent Ghost Preview.
 */
export class SurvivalBuildingsRenderer {
  private group = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];

  private woodMat!: THREE.MeshStandardMaterial;
  private darkWoodMat!: THREE.MeshStandardMaterial;
  private shingleMat!: THREE.MeshStandardMaterial;
  private stoneMat!: THREE.MeshStandardMaterial;
  private glassMat!: THREE.MeshPhysicalMaterial;
  private fabricMat!: THREE.MeshStandardMaterial;
  private woolMat!: THREE.MeshStandardMaterial;
  private metalMat!: THREE.MeshStandardMaterial;
  private foliageMat!: THREE.MeshStandardMaterial;
  private emberMat!: THREE.MeshStandardMaterial;

  private structureGroups = new Map<
    string,
    {
      root: THREE.Group;
      doorPivot?: THREE.Group;
      pointLight?: THREE.PointLight;
      lampGlow?: THREE.Mesh;
      kind: StructureKind;
    }
  >();

  private ghostGroup = new THREE.Group();
  private ghostKind: StructureKind | null = null;
  private ghostValidMat!: THREE.MeshBasicMaterial;
  private ghostInvalidMat!: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, anisotropy: number) {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const woodTex = track(createWoodPlankTexture(anisotropy));
    const roofTex = track(createRoofShingleTexture(anisotropy));
    const stoneTex = track(createNaturalStoneTexture(anisotropy));

    this.woodMat = track(
      new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb78a60, roughness: 0.78 })
    );
    this.darkWoodMat = track(
      new THREE.MeshStandardMaterial({ map: woodTex, color: 0x6f4c30, roughness: 0.82 })
    );
    this.shingleMat = track(
      new THREE.MeshStandardMaterial({ map: roofTex, color: 0x6e4e3a, roughness: 0.85 })
    );
    this.stoneMat = track(
      new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x868c94, roughness: 0.9 })
    );
    this.glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.42,
        roughness: 0.15,
        metalness: 0.1,
      })
    );
    this.fabricMat = track(
      new THREE.MeshStandardMaterial({ color: 0x4b647d, roughness: 0.88 })
    );
    this.woolMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.92 })
    );
    this.metalMat = track(
      new THREE.MeshStandardMaterial({ color: 0x505862, roughness: 0.45, metalness: 0.72 })
    );
    this.foliageMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3d7d38, roughness: 0.82 })
    );
    this.emberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6a1a,
        emissiveIntensity: 1.8,
        roughness: 0.4,
      })
    );

    this.ghostValidMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    this.ghostInvalidMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );

    this.ghostGroup.visible = false;
    this.group.add(this.ghostGroup);
    scene.add(this.group);
  }

  private buildStructureMesh(st: PlacedStructure): {
    root: THREE.Group;
    doorPivot?: THREE.Group;
    pointLight?: THREE.PointLight;
    lampGlow?: THREE.Mesh;
  } {
    const root = new THREE.Group();
    const bp = BLUEPRINTS_BY_KIND[st.kind];
    let doorPivot: THREE.Group | undefined;
    let pointLight: THREE.PointLight | undefined;
    let lampGlow: THREE.Mesh | undefined;

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    switch (st.kind) {
      case 'foundation': {
        addBox(root, bp.sizeX, 0.34, bp.sizeZ, 0, 0.17, 0, this.stoneMat);
        addBox(root, bp.sizeX - 0.06, 0.09, bp.sizeZ - 0.06, 0, 0.375, 0, this.woodMat);
        break;
      }
      case 'floor': {
        addBox(root, bp.sizeX, bp.sizeY, bp.sizeZ, 0, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, bp.sizeX, 0.05, 0.14, 0, 0.04, -bp.sizeZ / 2 + 0.08, this.darkWoodMat);
        addBox(root, bp.sizeX, 0.05, 0.14, 0, 0.04, bp.sizeZ / 2 - 0.08, this.darkWoodMat);
        break;
      }
      case 'wall': {
        addBox(root, bp.sizeX, bp.sizeY, bp.sizeZ, 0, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, bp.sizeX + 0.04, 0.14, bp.sizeZ + 0.04, 0, 0.07, 0, this.darkWoodMat);
        addBox(root, bp.sizeX + 0.04, 0.14, bp.sizeZ + 0.04, 0, bp.sizeY - 0.07, 0, this.darkWoodMat);
        break;
      }
      case 'wall_window': {
        // Left, right, bottom, top wall segments leaving centered window aperture
        addBox(root, 0.85, bp.sizeY, bp.sizeZ, -1.075, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, 0.85, bp.sizeY, bp.sizeZ, 1.075, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, 1.3, 0.95, bp.sizeZ, 0, 0.475, 0, this.woodMat);
        addBox(root, 1.3, 0.65, bp.sizeZ, 0, 2.425, 0, this.woodMat);
        // Sill & mullions + translucent glass
        addBox(root, 1.36, 0.08, bp.sizeZ + 0.08, 0, 0.96, 0, this.darkWoodMat);
        addBox(root, 1.24, 1.12, 0.04, 0, 1.54, 0, this.glassMat);
        addBox(root, 0.06, 1.12, 0.08, 0, 1.54, 0, this.darkWoodMat);
        break;
      }
      case 'doorway': {
        // Frame: left, right, header lintel
        addBox(root, 0.92, bp.sizeY, bp.sizeZ, -1.04, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, 0.92, bp.sizeY, bp.sizeZ, 1.04, bp.sizeY / 2, 0, this.woodMat);
        addBox(root, 1.16, 0.55, bp.sizeZ, 0, bp.sizeY - 0.275, 0, this.woodMat);
        addBox(root, 1.22, 0.09, bp.sizeZ + 0.06, -0.0, 2.18, 0, this.darkWoodMat);

        // Hinged swinging door leaf pivoted at left jamb (-0.56)
        doorPivot = new THREE.Group();
        doorPivot.position.set(-0.56, 0, 0);
        addBox(doorPivot, 1.1, 2.15, 0.09, 0.55, 1.08, 0, this.darkWoodMat);
        addBox(doorPivot, 0.14, 0.07, 0.16, 0.94, 1.02, 0, this.metalMat);
        root.add(doorPivot);
        break;
      }
      case 'roof': {
        // Pitched gable prism simulated cleanly with angled roof slabs
        const slabGeo = new THREE.BoxGeometry(bp.sizeX, 0.14, 1.92);
        const leftSlope = new THREE.Mesh(slabGeo, this.shingleMat);
        leftSlope.position.set(0, 0.52, -0.78);
        leftSlope.rotation.x = 0.46;
        leftSlope.castShadow = true;
        leftSlope.receiveShadow = true;

        const rightSlope = new THREE.Mesh(slabGeo, this.shingleMat);
        rightSlope.position.set(0, 0.52, 0.78);
        rightSlope.rotation.x = -0.46;
        rightSlope.castShadow = true;
        rightSlope.receiveShadow = true;

        const ridge = new THREE.Mesh(new THREE.BoxGeometry(bp.sizeX + 0.1, 0.18, 0.22), this.darkWoodMat);
        ridge.position.set(0, 0.94, 0);
        root.add(leftSlope, rightSlope, ridge);
        break;
      }
      case 'stairs': {
        const steps = 6;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          addBox(
            root,
            bp.sizeX,
            0.24,
            bp.sizeZ / steps + 0.06,
            0,
            t * bp.sizeY - 0.12,
            -bp.sizeZ / 2 + t * bp.sizeZ,
            this.woodMat
          );
        }
        break;
      }
      case 'pillar': {
        addBox(root, 0.28, bp.sizeY, 0.28, 0, bp.sizeY / 2, 0, this.darkWoodMat);
        addBox(root, 0.38, 0.18, 0.38, 0, 0.09, 0, this.stoneMat);
        break;
      }
      case 'bed': {
        // Wooden frame + legs + mattress + pillow + blanket
        addBox(root, 1.24, 0.22, 2.1, 0, 0.24, 0, this.darkWoodMat);
        addBox(root, 1.26, 0.72, 0.12, 0, 0.36, -0.99, this.darkWoodMat);
        addBox(root, 1.12, 0.18, 1.92, 0, 0.42, 0, this.woolMat);
        addBox(root, 1.14, 0.14, 1.25, 0, 0.46, 0.32, this.fabricMat);
        addBox(root, 0.72, 0.12, 0.36, 0, 0.54, -0.72, this.woolMat);
        break;
      }
      case 'table': {
        addBox(root, 1.45, 0.09, 0.95, 0, 0.74, 0, this.woodMat);
        for (const lx of [-0.62, 0.62]) {
          for (const lz of [-0.38, 0.38]) {
            addBox(root, 0.09, 0.7, 0.09, lx, 0.35, lz, this.darkWoodMat);
          }
        }
        break;
      }
      case 'chair': {
        addBox(root, 0.52, 0.07, 0.52, 0, 0.45, 0, this.woodMat);
        addBox(root, 0.52, 0.5, 0.07, 0, 0.72, -0.22, this.darkWoodMat);
        for (const lx of [-0.2, 0.2]) {
          for (const lz of [-0.2, 0.2]) {
            addBox(root, 0.06, 0.45, 0.06, lx, 0.225, lz, this.darkWoodMat);
          }
        }
        break;
      }
      case 'cabinet': {
        addBox(root, 1.32, 1.52, 0.58, 0, 0.76, 0, this.darkWoodMat);
        addBox(root, 0.58, 1.32, 0.05, -0.31, 0.78, 0.28, this.woodMat);
        addBox(root, 0.58, 1.32, 0.05, 0.31, 0.78, 0.28, this.woodMat);
        addBox(root, 0.05, 0.14, 0.07, -0.08, 0.8, 0.32, this.metalMat);
        addBox(root, 0.05, 0.14, 0.07, 0.08, 0.8, 0.32, this.metalMat);
        break;
      }
      case 'shelf': {
        addBox(root, 0.08, 1.48, 0.44, -0.58, 0.74, 0, this.darkWoodMat);
        addBox(root, 0.08, 1.48, 0.44, 0.58, 0.74, 0, this.darkWoodMat);
        for (const sy of [0.22, 0.76, 1.32]) {
          addBox(root, 1.24, 0.06, 0.44, 0, sy, 0, this.woodMat);
        }
        addBox(root, 0.18, 0.24, 0.18, -0.25, 0.9, 0, this.stoneMat);
        addBox(root, 0.22, 0.18, 0.22, 0.2, 1.43, 0, this.fabricMat);
        break;
      }
      case 'lamp': {
        addBox(root, 0.14, 1.15, 0.14, 0, 0.58, 0, this.darkWoodMat);
        addBox(root, 0.34, 0.08, 0.34, 0, 0.04, 0, this.stoneMat);
        lampGlow = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.26, 0.22),
          new THREE.MeshStandardMaterial({
            color: 0xffedd5,
            emissive: 0xffb347,
            emissiveIntensity: st.lampOn ? 1.8 : 0.0,
            roughness: 0.25,
          })
        );
        lampGlow.position.set(0, 1.24, 0);
        root.add(lampGlow);
        addBox(root, 0.28, 0.06, 0.28, 0, 1.38, 0, this.metalMat);
        pointLight = new THREE.PointLight(0xffb86c, st.lampOn ? 3.2 : 0, 11, 1.6);
        pointLight.position.set(0, 1.25, 0);
        root.add(pointLight);
        break;
      }
      case 'campfire': {
        for (let s = 0; s < 8; s++) {
          const ang = (s / 8) * Math.PI * 2;
          addBox(root, 0.24, 0.18, 0.24, Math.cos(ang) * 0.44, 0.09, Math.sin(ang) * 0.44, this.stoneMat);
        }
        const log1 = addBox(root, 0.72, 0.12, 0.14, 0, 0.12, 0, this.darkWoodMat);
        log1.rotation.y = 0.55;
        const log2 = addBox(root, 0.72, 0.12, 0.14, 0, 0.14, 0, this.darkWoodMat);
        log2.rotation.y = -0.6;
        const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), this.emberMat);
        ember.position.set(0, 0.2, 0);
        root.add(ember);
        pointLight = new THREE.PointLight(0xff9248, 3.8, 13, 1.6);
        pointLight.position.set(0, 0.65, 0);
        root.add(pointLight);
        break;
      }
      case 'decor': {
        addBox(root, 0.46, 0.34, 0.46, 0, 0.17, 0, this.darkWoodMat);
        const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), this.foliageMat);
        plant.position.set(0, 0.5, 0);
        plant.castShadow = true;
        root.add(plant);
        break;
      }
    }

    root.position.set(st.x, st.y, st.z);
    root.rotation.y = st.rotationY;
    return { root, doorPivot, pointLight, lampGlow };
  }

  public sync(
    structures: PlacedStructure[],
    ghost: GhostBuildState,
    dt: number,
    elapsed: number
  ): void {
    const activeIds = new Set<string>();

    for (const st of structures) {
      activeIds.add(st.id);
      let entry = this.structureGroups.get(st.id);
      if (!entry || entry.kind !== st.kind) {
        if (entry) this.group.remove(entry.root);
        const built = this.buildStructureMesh(st);
        this.group.add(built.root);
        entry = { ...built, kind: st.kind };
        this.structureGroups.set(st.id, entry);
      }

      if (entry.doorPivot) {
        const targetAngle = st.doorOpen ? 1.45 : 0;
        entry.doorPivot.rotation.y = THREE.MathUtils.damp(
          entry.doorPivot.rotation.y,
          targetAngle,
          12,
          dt
        );
      }

      if (entry.pointLight && st.kind === 'lamp') {
        entry.pointLight.intensity = st.lampOn ? 3.2 : 0;
        if (entry.lampGlow) {
          (entry.lampGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = st.lampOn
            ? 1.8
            : 0;
        }
      }

      if (entry.pointLight && st.kind === 'campfire') {
        entry.pointLight.intensity = 3.5 + Math.sin(elapsed * 9.5 + st.x) * 0.45;
      }
    }

    for (const [id, entry] of this.structureGroups.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(entry.root);
        this.structureGroups.delete(id);
      }
    }

    // Sync translucent ghost preview
    this.ghostGroup.visible = ghost.active;
    if (ghost.active) {
      if (this.ghostKind !== ghost.kind) {
        while (this.ghostGroup.children.length > 0) {
          const ch = this.ghostGroup.children[0] as THREE.Mesh;
          this.ghostGroup.remove(ch);
          ch.geometry?.dispose();
        }
        const bp = BLUEPRINTS_BY_KIND[ghost.kind];
        const previewMesh = new THREE.Mesh(
          new THREE.BoxGeometry(bp.sizeX, bp.sizeY, bp.sizeZ),
          ghost.valid ? this.ghostValidMat : this.ghostInvalidMat
        );
        previewMesh.position.y = bp.sizeY / 2;
        this.ghostGroup.add(previewMesh);
        this.ghostKind = ghost.kind;
      }
      const mesh = this.ghostGroup.children[0] as THREE.Mesh | undefined;
      if (mesh) {
        mesh.material = ghost.valid ? this.ghostValidMat : this.ghostInvalidMat;
      }
      this.ghostGroup.position.set(ghost.x, ghost.y, ghost.z);
      this.ghostGroup.rotation.y = ghost.rotationY;
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.structureGroups.forEach((entry) => {
      entry.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
    });
    this.structureGroups.clear();
    this.disposables.forEach((d) => d.dispose());
  }
}
