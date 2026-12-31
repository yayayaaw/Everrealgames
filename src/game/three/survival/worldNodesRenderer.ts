import * as THREE from 'three';
import { TilledPlot, WorldResourceNode } from '../../survival/types';
import { createNaturalStoneTexture, createTilledSoilTexture, createTreeBarkTexture } from './textures';

/**
 * Renders all interactive trees (oak, pine, birch, stumps, saplings), rocks, ores,
 * berry bushes, herbs, grass tufts, and 3D tilled soil plots with crops.
 * Reuses shared geometries/materials and InstancedMesh batches for mobile speed.
 */
export class SurvivalNodesRenderer {
  private group = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];

  private trunkMesh!: THREE.InstancedMesh;
  private birchTrunkMesh!: THREE.InstancedMesh;
  private oakCanopyMesh!: THREE.InstancedMesh;
  private pineCanopyMesh!: THREE.InstancedMesh;
  private birchCanopyMesh!: THREE.InstancedMesh;
  private stumpMesh!: THREE.InstancedMesh;
  private saplingMesh!: THREE.InstancedMesh;
  private rockMesh!: THREE.InstancedMesh;
  private oreCrystalMesh!: THREE.InstancedMesh;
  private bushMesh!: THREE.InstancedMesh;
  private berryDotMesh!: THREE.InstancedMesh;

  private plotGroup = new THREE.Group();
  private plotMeshes = new Map<string, { root: THREE.Group; stageMeshes: THREE.Object3D[] }>();

  private soilMat!: THREE.MeshStandardMaterial;
  private wetSoilMat!: THREE.MeshStandardMaterial;
  private plotGeo!: THREE.BoxGeometry;
  private wheatMat!: THREE.MeshStandardMaterial;
  private sproutMat!: THREE.MeshStandardMaterial;
  private berryFruitMat!: THREE.MeshStandardMaterial;
  private stalkGeo!: THREE.CylinderGeometry;
  private grainHeadGeo!: THREE.ConeGeometry;
  private berryDotGeo!: THREE.SphereGeometry;

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene, anisotropy: number) {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const barkTex = track(createTreeBarkTexture(anisotropy));
    const stoneTex = track(createNaturalStoneTexture(anisotropy));
    const soilTex = track(createTilledSoilTexture(anisotropy));

    const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.34, 2.7, 7));
    trunkGeo.translate(0, 1.35, 0);
    const trunkMat = track(
      new THREE.MeshStandardMaterial({ map: barkTex, color: 0x7c583c, roughness: 0.92 })
    );
    const birchMat = track(
      new THREE.MeshStandardMaterial({ map: barkTex, color: 0xd8dad6, roughness: 0.85 })
    );

    const oakCanopyGeo = track(new THREE.DodecahedronGeometry(1.45, 1));
    oakCanopyGeo.translate(0, 3.25, 0);
    const oakCanopyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3b7634, roughness: 0.86, metalness: 0.0 })
    );

    const pineCanopyGeo = track(new THREE.ConeGeometry(1.42, 3.8, 7));
    pineCanopyGeo.translate(0, 3.7, 0);
    const pineCanopyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x265432, roughness: 0.88 })
    );

    const birchCanopyGeo = track(new THREE.IcosahedronGeometry(1.25, 1));
    birchCanopyGeo.translate(0, 3.15, 0);
    const birchCanopyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x5d9942, roughness: 0.84 })
    );

    const stumpGeo = track(new THREE.CylinderGeometry(0.28, 0.36, 0.52, 7));
    stumpGeo.translate(0, 0.26, 0);

    const saplingGeo = track(new THREE.ConeGeometry(0.32, 0.95, 6));
    saplingGeo.translate(0, 0.48, 0);

    const rockGeo = track(new THREE.DodecahedronGeometry(0.75, 0));
    rockGeo.translate(0, 0.45, 0);
    const rockMat = track(
      new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x828890, roughness: 0.9 })
    );
    const oreCrystalGeo = track(new THREE.OctahedronGeometry(0.22, 0));
    const oreCrystalMat = track(
      new THREE.MeshStandardMaterial({ color: 0xb47b52, roughness: 0.42, metalness: 0.65 })
    );

    const bushGeo = track(new THREE.DodecahedronGeometry(0.55, 1));
    bushGeo.translate(0, 0.42, 0);
    const bushMat = track(
      new THREE.MeshStandardMaterial({ color: 0x458038, roughness: 0.86 })
    );

    const dotGeo = track(new THREE.SphereGeometry(0.08, 6, 5));
    const dotMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));

    const MAX_NODES = 340;
    this.trunkMesh = track(new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_NODES));
    this.birchTrunkMesh = track(new THREE.InstancedMesh(trunkGeo, birchMat, 140));
    this.oakCanopyMesh = track(new THREE.InstancedMesh(oakCanopyGeo, oakCanopyMat, 220));
    this.pineCanopyMesh = track(new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, 220));
    this.birchCanopyMesh = track(new THREE.InstancedMesh(birchCanopyGeo, birchCanopyMat, 140));
    this.stumpMesh = track(new THREE.InstancedMesh(stumpGeo, trunkMat, 260));
    this.saplingMesh = track(new THREE.InstancedMesh(saplingGeo, birchCanopyMat, 260));
    this.rockMesh = track(new THREE.InstancedMesh(rockGeo, rockMat, 180));
    this.oreCrystalMesh = track(new THREE.InstancedMesh(oreCrystalGeo, oreCrystalMat, 180));
    this.bushMesh = track(new THREE.InstancedMesh(bushGeo, bushMat, 260));
    this.berryDotMesh = track(new THREE.InstancedMesh(dotGeo, dotMat, 260));

    [
      this.trunkMesh,
      this.birchTrunkMesh,
      this.oakCanopyMesh,
      this.pineCanopyMesh,
      this.birchCanopyMesh,
      this.stumpMesh,
      this.rockMesh,
    ].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
    });

    [this.saplingMesh, this.oreCrystalMesh, this.bushMesh, this.berryDotMesh].forEach((m) => {
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
    });

    // Shared farm plot assets
    this.plotGeo = track(new THREE.BoxGeometry(1.25, 0.14, 1.25));
    this.soilMat = track(
      new THREE.MeshStandardMaterial({ map: soilTex, color: 0x7b5b3e, roughness: 0.95 })
    );
    this.wetSoilMat = track(
      new THREE.MeshStandardMaterial({ map: soilTex, color: 0x4b3421, roughness: 0.72 })
    );
    this.sproutMat = track(new THREE.MeshStandardMaterial({ color: 0x5ca140, roughness: 0.8 }));
    this.wheatMat = track(new THREE.MeshStandardMaterial({ color: 0xe3b857, roughness: 0.75 }));
    this.berryFruitMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
    this.stalkGeo = track(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 5));
    this.grainHeadGeo = track(new THREE.ConeGeometry(0.075, 0.24, 5));
    this.berryDotGeo = track(new THREE.SphereGeometry(0.075, 6, 5));

    this.group.add(this.plotGroup);
    scene.add(this.group);
  }

  public sync(nodes: WorldResourceNode[], plots: TilledPlot[], timeSec: number): void {
    let trunkIdx = 0;
    let birchTrunkIdx = 0;
    let oakIdx = 0;
    let pineIdx = 0;
    let birchCanIdx = 0;
    let stumpIdx = 0;
    let saplingIdx = 0;
    let rockIdx = 0;
    let oreIdx = 0;
    let bushIdx = 0;
    let berryIdx = 0;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const wobble =
        n.shakeTimer > 0 ? Math.sin(timeSec * 46) * 0.09 * (n.shakeTimer / 0.28) : 0;

      if (n.kind.startsWith('tree_')) {
        if (n.treeStage === 'stump') {
          if (stumpIdx < 260) {
            this.dummy.position.set(n.x, n.y - 0.04, n.z);
            this.dummy.rotation.set(0, n.rotationY, 0);
            this.dummy.scale.setScalar(n.scale);
            this.dummy.updateMatrix();
            this.stumpMesh.setMatrixAt(stumpIdx++, this.dummy.matrix);
          }
          continue;
        }
        if (n.treeStage === 'sapling') {
          if (saplingIdx < 260) {
            this.dummy.position.set(n.x, n.y - 0.02, n.z);
            this.dummy.rotation.set(0, n.rotationY, 0);
            this.dummy.scale.setScalar(0.85 * n.scale);
            this.dummy.updateMatrix();
            this.saplingMesh.setMatrixAt(saplingIdx++, this.dummy.matrix);
          }
          continue;
        }

        // Intact Tree
        this.dummy.position.set(n.x, n.y - 0.08, n.z);
        this.dummy.rotation.set(wobble, n.rotationY, wobble * 0.7);
        this.dummy.scale.setScalar(n.scale);
        this.dummy.updateMatrix();

        if (n.kind === 'tree_birch') {
          if (birchTrunkIdx < 140) this.birchTrunkMesh.setMatrixAt(birchTrunkIdx++, this.dummy.matrix);
          if (birchCanIdx < 140) this.birchCanopyMesh.setMatrixAt(birchCanIdx++, this.dummy.matrix);
        } else if (n.kind === 'tree_pine') {
          if (trunkIdx < 340) this.trunkMesh.setMatrixAt(trunkIdx++, this.dummy.matrix);
          if (pineIdx < 220) this.pineCanopyMesh.setMatrixAt(pineIdx++, this.dummy.matrix);
        } else {
          if (trunkIdx < 340) this.trunkMesh.setMatrixAt(trunkIdx++, this.dummy.matrix);
          if (oakIdx < 220) this.oakCanopyMesh.setMatrixAt(oakIdx++, this.dummy.matrix);
        }
      } else if (n.kind.startsWith('rock_') || n.kind === 'ore_iron') {
        if (n.depleted) continue;
        if (rockIdx < 180) {
          this.dummy.position.set(n.x, n.y - 0.1, n.z);
          this.dummy.rotation.set(wobble, n.rotationY, 0);
          this.dummy.scale.set(n.scale * 1.15, n.scale * 0.85, n.scale);
          this.dummy.updateMatrix();
          this.rockMesh.setMatrixAt(rockIdx, this.dummy.matrix);
          this.tmpColor.setHex(
            n.kind === 'rock_flint' ? 0x525760 : n.kind === 'ore_iron' ? 0x6b6f75 : 0x898f96
          );
          this.rockMesh.setColorAt(rockIdx, this.tmpColor);
          rockIdx++;
        }
        if (n.kind === 'ore_iron' && oreIdx < 180) {
          this.dummy.position.set(n.x + 0.16, n.y + 0.45 * n.scale, n.z + 0.12);
          this.dummy.rotation.set(0.3, n.rotationY, 0.2);
          this.dummy.scale.setScalar(n.scale);
          this.dummy.updateMatrix();
          this.oreCrystalMesh.setMatrixAt(oreIdx++, this.dummy.matrix);
        }
      } else {
        // Bushes, herbs, grass tufts
        if (n.depleted) continue;
        if (bushIdx < 260) {
          this.dummy.position.set(n.x, n.y - 0.05, n.z);
          this.dummy.rotation.set(0, n.rotationY, 0);
          const sc = n.kind === 'grass_tuft' ? 0.65 * n.scale : 0.92 * n.scale;
          this.dummy.scale.set(sc * 1.15, sc * 0.82, sc * 1.15);
          this.dummy.updateMatrix();
          this.bushMesh.setMatrixAt(bushIdx, this.dummy.matrix);
          this.tmpColor.setHex(
            n.kind === 'herb_patch' ? 0x3b8c66 : n.kind === 'berry_bush' ? 0x3a6f30 : 0x5f9a44
          );
          this.bushMesh.setColorAt(bushIdx, this.tmpColor);
          bushIdx++;
        }
        if (n.kind === 'berry_bush' && berryIdx < 260) {
          this.dummy.position.set(n.x + 0.15, n.y + 0.46 * n.scale, n.z + 0.1);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.setScalar(1.3);
          this.dummy.updateMatrix();
          this.berryDotMesh.setMatrixAt(berryIdx++, this.dummy.matrix);
        }
      }
    }

    const setCount = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    setCount(this.trunkMesh, trunkIdx);
    setCount(this.birchTrunkMesh, birchTrunkIdx);
    setCount(this.oakCanopyMesh, oakIdx);
    setCount(this.pineCanopyMesh, pineIdx);
    setCount(this.birchCanopyMesh, birchCanIdx);
    setCount(this.stumpMesh, stumpIdx);
    setCount(this.saplingMesh, saplingIdx);
    setCount(this.rockMesh, rockIdx);
    setCount(this.oreCrystalMesh, oreIdx);
    setCount(this.bushMesh, bushIdx);
    setCount(this.berryDotMesh, berryIdx);

    // Sync Tilled Plots & Crops
    const activePlotIds = new Set<string>();
    for (const p of plots) {
      activePlotIds.add(p.id);
      let entry = this.plotMeshes.get(p.id);
      if (!entry) {
        const root = new THREE.Group();
        const mound = new THREE.Mesh(this.plotGeo, p.watered ? this.wetSoilMat : this.soilMat);
        mound.position.y = 0.05;
        mound.receiveShadow = true;
        mound.name = 'mound';
        root.add(mound);

        // Build 3 stage groups toggled by crop state
        const stage1 = new THREE.Group();
        const stage2 = new THREE.Group();
        const stage3 = new THREE.Group();
        for (let ox = -0.32; ox <= 0.32; ox += 0.32) {
          for (let oz = -0.32; oz <= 0.32; oz += 0.32) {
            const s1 = new THREE.Mesh(this.stalkGeo, this.sproutMat);
            s1.scale.set(0.7, 0.35, 0.7);
            s1.position.set(ox, 0.18, oz);
            stage1.add(s1);

            const s2 = new THREE.Mesh(this.stalkGeo, this.sproutMat);
            s2.scale.set(0.9, 0.72, 0.9);
            s2.position.set(ox, 0.28, oz);
            stage2.add(s2);

            const s3 = new THREE.Mesh(this.stalkGeo, this.wheatMat);
            s3.scale.set(1.0, 1.05, 1.0);
            s3.position.set(ox, 0.38, oz);
            stage3.add(s3);

            const head = new THREE.Mesh(
              p.cropType === 'berry' ? this.berryDotGeo : this.grainHeadGeo,
              p.cropType === 'berry' ? this.berryFruitMat : this.wheatMat
            );
            head.position.set(ox, 0.7, oz);
            stage3.add(head);
          }
        }
        root.add(stage1, stage2, stage3);
        root.position.set(p.x, p.y, p.z);
        this.plotGroup.add(root);
        entry = { root, stageMeshes: [stage1, stage2, stage3] };
        this.plotMeshes.set(p.id, entry);
      }

      const mound = entry.root.getObjectByName('mound') as THREE.Mesh | undefined;
      if (mound) {
        mound.material = p.watered ? this.wetSoilMat : this.soilMat;
      }
      entry.stageMeshes[0].visible = p.cropType !== null && p.stage <= 1;
      entry.stageMeshes[1].visible = p.cropType !== null && p.stage === 2;
      entry.stageMeshes[2].visible = p.cropType !== null && p.stage === 3;
    }

    for (const [id, entry] of this.plotMeshes.entries()) {
      if (!activePlotIds.has(id)) {
        this.plotGroup.remove(entry.root);
        this.plotMeshes.delete(id);
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.disposables.forEach((d) => d.dispose());
    this.plotMeshes.clear();
  }
}
