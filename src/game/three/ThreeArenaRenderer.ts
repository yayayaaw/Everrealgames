import * as THREE from 'three';
import { ArenaWorldState } from '../engine';
import { getSurvivalWalkableHeightAtWorld, WATER_LEVEL } from '../survival';
import { getGroundHeightAtWorld, SURVIVAL_WORLD_ID } from '../survivalWorld';
import { CameraMode, FighterEntity, GameSettings } from '../types';
import {
  ArenaAtmosphereHandles,
  buildArenaEnvironment,
  BuiltArenaScene,
  configureArenaAtmosphere,
  toWorldX,
  toWorldZ,
  WORLD_SCALE,
} from './arenaEnvironment';
import { ArenaCameraController } from './cameraController';
import { animateHeroRig, buildHeroRig, buildHeroRigAsync, disposeHeroRig, HeroRig } from './characterModels';
import { getRegisteredHeroModelConfig, preloadHeroManifest } from './gltfCharacterLoader';
import { createContactShadowTexture, detectSoftwareWebGL } from './materials';
import {
  animateSurvivalCharacterRig,
  buildSurvivalCharacterRig,
  createSurvivalSkyExtras,
  disposeSurvivalCharacterRig,
  SurvivalAnimalsRenderer,
  SurvivalBuildingsRenderer,
  SurvivalCharacterRig,
  SurvivalNodesRenderer,
  SurvivalSkyExtras,
  syncSurvivalCharacterAppearance,
  updateSurvivalDayNightAtmosphere,
} from './survival';

const _projVec = new THREE.Vector3();

export class ThreeArenaRenderer {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private atmosphere: ArenaAtmosphereHandles;
  private arenaBuilt: BuiltArenaScene | null = null;
  private heroRigs = new Map<string, HeroRig>();
  private projMeshes = new Map<string, THREE.Mesh>();
  private hazardMeshes = new Map<string, THREE.Group>();
  private fxObjects: { mesh: THREE.Object3D; life: number }[] = [];
  private particleMeshes: THREE.Mesh[] = [];
  private shadowTex: THREE.CanvasTexture;

  private cameraController = new ArenaCameraController();

  // Dedicated Survival 3D Subsystem Handles
  private survivalCharRig: SurvivalCharacterRig | null = null;
  private survivalNodes: SurvivalNodesRenderer | null = null;
  private survivalBuildings: SurvivalBuildingsRenderer | null = null;
  private survivalAnimals: SurvivalAnimalsRenderer | null = null;
  private survivalSkyExtras: SurvivalSkyExtras | null = null;

  // Shared FX geometries
  private projSphereGeo = new THREE.SphereGeometry(0.22, 10, 8);
  private kunaiGeo = new THREE.ConeGeometry(0.14, 0.55, 4);
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

  private seenSlashes = new WeakSet<object>();
  private seenBeams = new WeakSet<object>();
  private contextLost = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    world: ArenaWorldState,
    settings: GameSettings,
    initialCameraMode?: CameraMode
  ) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    const dpr = this.computeDpr(settings);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 450);

    const shadowsOn = !this.isSoftwareGl && settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const isCompactViewport = (container.clientWidth || window.innerWidth) < 820;
    const shadowMapDim =
      settings.graphicsQuality === 'high' && !isCompactViewport
        ? 2048
        : isCompactViewport
        ? 512
        : 1024;

    // Shared AAA atmospheric setup (matches ArenaPreview3D identically)
    this.atmosphere = configureArenaAtmosphere(
      this.scene,
      this.renderer,
      world.arena,
      shadowsOn,
      shadowMapDim
    );

    const startMode: CameraMode =
      world.config.mode === 'local_2p'
        ? 'tactical'
        : initialCameraMode ?? (world.config.mode === 'survival' ? 'third_person' : settings.cameraMode);

    const aspect = (container.clientWidth || 16) / (container.clientHeight || 9);
    this.camera = new THREE.PerspectiveCamera(startMode === 'third_person' ? 54 : 42, aspect, 0.35, 280);
    const playerFighter = world.fighters.find((f) => f.isPlayer) ?? world.fighters[0];
    this.cameraController.setMode(startMode, playerFighter?.angle ?? 0);

    // Build Arena Environment & Hero Rigs
    this.shadowTex = createContactShadowTexture();
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.arenaBuilt = buildArenaEnvironment(world.arena, maxAniso);
    this.scene.add(this.arenaBuilt.group);

    const isSurvivalMode = world.config.mode === 'survival' && Boolean(world.survivalState);

    if (isSurvivalMode) {
      this.survivalSkyExtras = createSurvivalSkyExtras(this.scene);
      this.survivalNodes = new SurvivalNodesRenderer(this.scene, maxAniso);
      this.survivalBuildings = new SurvivalBuildingsRenderer(this.scene, maxAniso);
      this.survivalAnimals = new SurvivalAnimalsRenderer(this.scene);
      this.survivalCharRig = buildSurvivalCharacterRig(this.shadowTex);
      this.scene.add(this.survivalCharRig.root);
    } else {
      const tryUpgradeGlb = (f: FighterEntity) => {
        const existing = this.heroRigs.get(f.id);
        if (existing?.isGlb || !getRegisteredHeroModelConfig(f.heroId)) return;
        buildHeroRigAsync(f.heroId, f.team, f.isPlayer, this.shadowTex, { maxAnisotropy: maxAniso }).then(
          (glbRig) => {
            if (this.disposed || !glbRig.isGlb) {
              if (this.disposed) disposeHeroRig(glbRig);
              return;
            }
            const old = this.heroRigs.get(f.id);
            if (old) {
              glbRig.root.position.copy(old.root.position);
              glbRig.bodyGroup.rotation.copy(old.bodyGroup.rotation);
              this.scene.remove(old.root);
              disposeHeroRig(old);
            }
            this.scene.add(glbRig.root);
            this.heroRigs.set(f.id, glbRig);
          }
        );
      };

      for (const f of world.fighters) {
        const rig = buildHeroRig(f.heroId, f.team, f.isPlayer, this.shadowTex, { maxAnisotropy: maxAniso });
        this.scene.add(rig.root);
        this.heroRigs.set(f.id, rig);
        tryUpgradeGlb(f);
      }

      preloadHeroManifest().then(() => {
        if (this.disposed) return;
        for (const f of world.fighters) {
          tryUpgradeGlb(f);
        }
      });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraMode(mode: CameraMode, fighterAngle?: number) {
    this.cameraController.setMode(mode, fighterAngle);
  }

  public getCameraMode(): CameraMode {
    return this.cameraController.getMode();
  }

  public getCameraYaw(): number {
    return this.cameraController.yaw;
  }

  public rotateThirdPersonCamera(dxRad: number, dyRad: number) {
    this.cameraController.rotate(dxRad, dyRad);
  }

  public zoomThirdPersonCamera(deltaDist: number) {
    this.cameraController.zoom(deltaDist);
  }

  public resetCameraBehindAngle(fighterAngle: number) {
    this.cameraController.resetBehindAngle(fighterAngle);
  }

  private computeDpr(settings: GameSettings): number {
    if (this.isSoftwareGl) return 1;
    if (settings.graphicsQuality === 'low') return 1;
    if (settings.graphicsQuality === 'medium') return Math.min(window.devicePixelRatio || 1, 1.35);
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  public resize(width: number, height: number, settings: GameSettings) {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computeDpr(settings));
    this.renderer.setSize(width, height);
  }

  public syncAndRender(
    world: ArenaWorldState,
    cameraTarget: FighterEntity | null,
    dt: number,
    isLocal2P: boolean
  ) {
    if (this.contextLost) return;
    const { arena } = world;
    const isSurvival = arena.id === SURVIVAL_WORLD_ID;

    // 1. Sync Fighters OR Dedicated Survival Character + Open World Elements
    let overrideCamGroundY: number | undefined;
    if (isSurvival && world.survivalState && this.survivalCharRig) {
      const p1 = world.fighters[0];
      const wx = toWorldX(p1.x, arena);
      const wz = toWorldZ(p1.y, arena);
      const walkableY = getSurvivalWalkableHeightAtWorld(world.survivalState, wx, wz);
      overrideCamGroundY = walkableY;

      syncSurvivalCharacterAppearance(
        this.survivalCharRig,
        world.survivalState.equippedOutfit,
        world.survivalState.equippedTool
      );
      animateSurvivalCharacterRig(
        this.survivalCharRig,
        wx,
        wz,
        walkableY,
        p1.z ?? 0,
        p1.angle,
        Math.hypot(p1.vx, p1.vy),
        p1.grounded ?? true,
        world.survivalState.isCrouching,
        world.survivalState.activity,
        world.survivalState.activityTimer,
        world.elapsed,
        dt
      );

      this.survivalNodes?.sync(world.survivalState.nodes, world.survivalState.plots, world.elapsed);
      this.survivalBuildings?.sync(
        world.survivalState.structures,
        world.survivalState.ghostBuild,
        dt,
        world.elapsed
      );
      this.survivalAnimals?.sync(world.survivalState.animals, dt, world.elapsed);

      if (this.arenaBuilt) {
        const water = this.arenaBuilt.group.getObjectByName('survival_water');
        if (water) {
          water.position.y = WATER_LEVEL + Math.sin(world.elapsed * 1.4) * 0.025;
        }
      }
    } else {
      for (const f of world.fighters) {
        let rig = this.heroRigs.get(f.id);
        if (!rig) {
          rig = buildHeroRig(f.heroId, f.team, f.isPlayer, this.shadowTex);
          this.scene.add(rig.root);
          this.heroRigs.set(f.id, rig);
        }
        const wx = toWorldX(f.x, arena);
        const wz = toWorldZ(f.y, arena);
        const groundY = getGroundHeightAtWorld(arena.id, wx, wz);
        animateHeroRig(rig, f, wx, wz, world.elapsed, dt, groundY);
      }
    }

    // 2. Sync Pickups & Turrets & Ambient Vents
    if (this.arenaBuilt) {
      for (const p of world.pickups) {
        const pGroup = this.arenaBuilt.pickupMeshes.get(p.id);
        if (!pGroup) continue;
        const crystal = pGroup.getObjectByName('crystal');
        if (crystal) {
          crystal.visible = p.active;
          crystal.rotation.y += dt * 2.2;
          crystal.position.y = 0.92 + Math.sin(world.elapsed * 3.5) * 0.14;
        }
      }

      for (const t of world.turrets) {
        const tm = this.arenaBuilt.turretMeshes.get(t.id);
        if (!tm) continue;
        tm.root.visible = !t.destroyed;
        if (!t.destroyed) {
          tm.head.rotation.y = Math.PI / 2 - t.angle;
        }
      }

      const cycle = world.steamCycleTimer % 6.0;
      const warning = cycle >= 2.8 && cycle < 4.2;
      const activeSteam = cycle >= 4.2;
      for (const vent of this.arenaBuilt.hazardVents) {
        const mat = vent.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = activeSteam ? 1.8 : warning ? 0.9 + Math.sin(world.elapsed * 16) * 0.4 : 0.25;
      }
    }

    // 3. Sync Projectiles
    const activeProjIds = new Set<string>();
    for (const p of world.projectiles) {
      activeProjIds.add(p.id);
      let mesh = this.projMeshes.get(p.id);
      if (!mesh) {
        const colorHex = p.team === 'A' ? 0xe2e8f0 : 0xef4444;
        const mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 1.8,
          roughness: 0.2,
        });
        mesh = new THREE.Mesh(p.kind === 'kunai' ? this.kunaiGeo : this.projSphereGeo, mat);
        if (p.kind === 'rail') mesh.scale.set(0.7, 0.7, 2.2);
        else if (p.kind === 'frost') mesh.scale.setScalar(1.35);
        this.scene.add(mesh);
        this.projMeshes.set(p.id, mesh);
      }
      const pwx = toWorldX(p.x, arena);
      const pwz = toWorldZ(p.y, arena);
      const pgY = getGroundHeightAtWorld(arena.id, pwx, pwz);
      mesh.position.set(pwx, pgY + 0.95, pwz);
      const pAng = Math.atan2(p.vx, p.vy);
      mesh.rotation.set(p.kind === 'kunai' ? Math.PI / 2 : 0, pAng, 0);
    }
    for (const [id, mesh] of this.projMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.projMeshes.delete(id);
      }
    }

    // 4. Sync Hazard Zones
    const activeHzIds = new Set<string>();
    for (const hz of world.hazards) {
      activeHzIds.add(hz.id);
      let hg = this.hazardMeshes.get(hz.id);
      if (!hg) {
        hg = new THREE.Group();
        const r = hz.radius * WORLD_SCALE;
        const col = hz.kind === 'steam' ? 0xf59e0b : hz.team === 'A' ? 0xe2e8f0 : 0xef4444;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r * 0.88, r, 32),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        hg.add(ring);

        const fill = new THREE.Mesh(
          new THREE.CircleGeometry(r * 0.88, 32),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false })
        );
        fill.rotation.x = -Math.PI / 2;
        fill.position.y = 0.04;
        fill.name = 'fill';
        hg.add(fill);

        const hwx = toWorldX(hz.x, arena);
        const hwz = toWorldZ(hz.y, arena);
        hg.position.set(hwx, getGroundHeightAtWorld(arena.id, hwx, hwz), hwz);
        this.scene.add(hg);
        this.hazardMeshes.set(hz.id, hg);
      }
      if (hz.kind === 'vortex') {
        hg.rotation.y += dt * 4.5;
      } else if (hz.kind === 'nova') {
        const fill = hg.getObjectByName('fill');
        if (fill) {
          const p = Math.max(0.1, 1 - hz.timer / hz.duration);
          fill.scale.setScalar(p);
        }
      }
    }
    for (const [id, hg] of this.hazardMeshes.entries()) {
      if (!activeHzIds.has(id)) {
        this.scene.remove(hg);
        hg.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.geometry.dispose();
            (m.material as THREE.Material).dispose();
          }
        });
        this.hazardMeshes.delete(id);
      }
    }

    // 5. Spawn 3D Slash Arcs & Orbital Beams
    for (const s of world.slashes) {
      if (this.seenSlashes.has(s)) continue;
      this.seenSlashes.add(s);
      const r = s.radius * WORLD_SCALE;
      const ringGeo = new THREE.RingGeometry(Math.max(0.2, r * 0.72), r, 24, 1, -s.arc / 2, s.arc);
      const mat = new THREE.MeshBasicMaterial({
        color: s.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = s.angle;
      const swx = toWorldX(s.x, arena);
      const swz = toWorldZ(s.y, arena);
      mesh.position.set(swx, getGroundHeightAtWorld(arena.id, swx, swz) + 0.75, swz);
      this.scene.add(mesh);
      this.fxObjects.push({ mesh, life: s.maxLife });
    }

    for (const b of world.beams) {
      if (this.seenBeams.has(b)) continue;
      this.seenBeams.add(b);
      const x1 = toWorldX(b.x1, arena);
      const z1 = toWorldZ(b.y1, arena);
      const x2 = toWorldX(b.x2, arena);
      const z2 = toWorldZ(b.y2, arena);
      const len = Math.hypot(x2 - x1, z2 - z1) || 1;
      const cylGeo = new THREE.CylinderGeometry(0.16, 0.16, len, 8);
      const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(cylGeo, mat);
      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;
      mesh.position.set(midX, getGroundHeightAtWorld(arena.id, midX, midZ) + 0.95, midZ);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      mesh.rotation.x = Math.PI / 2;
      this.scene.add(mesh);
      this.fxObjects.push({ mesh, life: b.maxLife });
    }

    // Decay transient 3D FX
    const nextFx: typeof this.fxObjects = [];
    for (const fx of this.fxObjects) {
      fx.life -= dt;
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        const m = fx.mesh as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      } else {
        const mat = (fx.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(1, fx.life * 4);
        nextFx.push(fx);
      }
    }
    this.fxObjects = nextFx;

    // 6. Sync 3D Impact Particles
    const maxP = Math.min(world.particles.length, 48);
    while (this.particleMeshes.length < maxP) {
      const m = new THREE.Mesh(this.particleGeo, new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      this.scene.add(m);
      this.particleMeshes.push(m);
    }
    for (let i = 0; i < this.particleMeshes.length; i++) {
      const m = this.particleMeshes[i];
      if (i < maxP) {
        const pt = world.particles[i];
        const ptx = toWorldX(pt.x, arena);
        const ptz = toWorldZ(pt.y, arena);
        const pty = getGroundHeightAtWorld(arena.id, ptx, ptz);
        m.visible = true;
        m.position.set(ptx, pty + 0.75 + (1 - pt.life / pt.maxLife) * 0.5, ptz);
        (m.material as THREE.MeshBasicMaterial).color.set(pt.color);
        const s = Math.max(0.3, pt.life / pt.maxLife);
        m.scale.setScalar(s);
      } else {
        m.visible = false;
      }
    }

    // 7. Dual Camera System (Classic Tactical OR GTA Third-Person with Collisions)
    const colliders = this.arenaBuilt ? this.arenaBuilt.colliders : [];
    const camAnchor = this.cameraController.update(
      this.camera,
      arena,
      cameraTarget,
      colliders,
      dt,
      isLocal2P,
      overrideCamGroundY
    );

    // Keep sky dome & dynamic Day/Night survival atmosphere centered around active player
    this.atmosphere.skyMesh.position.set(camAnchor.targetX, 0, camAnchor.targetZ);
    if (isSurvival && world.survivalState && this.survivalSkyExtras) {
      updateSurvivalDayNightAtmosphere(
        this.scene,
        this.atmosphere,
        this.survivalSkyExtras,
        world.survivalState.worldTime,
        camAnchor.targetX,
        camAnchor.targetY,
        camAnchor.targetZ,
        world.elapsed
      );
    }

    this.renderer.render(this.scene, this.camera);
  }

  public projectOverlay(
    ctx: CanvasRenderingContext2D,
    world: ArenaWorldState,
    width: number,
    height: number
  ) {
    ctx.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const { arena } = world;
    const isSurvival = world.config.mode === 'survival';
    const project = (wx: number, wy: number, wz: number) => {
      _projVec.set(wx, wy, wz).project(this.camera);
      if (_projVec.z > 1 || _projVec.z < -1) return null;
      return {
        x: (_projVec.x * 0.5 + 0.5) * width,
        y: (-_projVec.y * 0.5 + 0.5) * height,
      };
    };

    // Overhead HP Bars & Names (hidden in Survival solo exploration for cleaner third-person immersion)
    if (!isSurvival) {
      for (const f of world.fighters) {
        if (f.dead) continue;
        const wx = toWorldX(f.x, arena);
        const wz = toWorldZ(f.y, arena);
        const gy = getGroundHeightAtWorld(arena.id, wx, wz) + (f.z ?? 0);
        const screen = project(wx, gy + 2.18, wz);
        if (!screen) continue;

        const barW = 58;
        const barH = 6;
        const bx = Math.round(screen.x - barW / 2);
        const by = Math.round(screen.y);

        ctx.fillStyle = '#E2E8F0';
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.name, screen.x, by - 5);

        ctx.fillStyle = 'rgba(7, 8, 10, 0.85)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

        ctx.fillStyle = f.team === 'A' ? '#E2E8F0' : '#EF4444';
        ctx.fillRect(bx, by, Math.max(0, barW * (f.hp / f.maxHp)), barH);

        if (f.shield > 0) {
          const sw = Math.min(barW, barW * (f.shield / f.maxHp));
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(bx, by + barH - 2, sw, 2);
        }

        if (f.stunTimer > 0) {
          ctx.fillStyle = '#F59E0B';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText('STUN', screen.x, by - 18);
        }
      }
    }

    // Turret HP Bars
    for (const t of world.turrets) {
      if (t.destroyed) continue;
      const screen = project(toWorldX(t.x, arena), 2.4, toWorldZ(t.y, arena));
      if (!screen) continue;
      const bw = 64;
      ctx.fillStyle = 'rgba(7, 8, 10, 0.85)';
      ctx.fillRect(screen.x - bw / 2 - 1, screen.y - 1, bw + 2, 8);
      ctx.fillStyle = t.team === 'A' ? '#CBD5E1' : '#EF4444';
      ctx.fillRect(screen.x - bw / 2, screen.y, bw * (t.hp / t.maxHp), 6);
    }

    // Floating Damage & Heal Numbers
    for (const ft of world.floatingTexts) {
      const fwx = toWorldX(ft.x, arena);
      const fwz = toWorldZ(ft.y, arena);
      const fgy = getGroundHeightAtWorld(arena.id, fwx, fwz);
      const screen = project(fwx, fgy + 1.85 + (1 - ft.life / ft.maxLife) * 1.1, fwz);
      if (!screen) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = `700 ${Math.round(13 * ft.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, screen.x, screen.y);
      ctx.restore();
    }
  }

  public dispose() {
    this.disposed = true;
    for (const mesh of this.projMeshes.values()) {
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    for (const hg of this.hazardMeshes.values()) {
      this.scene.remove(hg);
    }
    for (const fx of this.fxObjects) {
      this.scene.remove(fx.mesh);
      const m = fx.mesh as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const pm of this.particleMeshes) {
      this.scene.remove(pm);
      (pm.material as THREE.Material).dispose();
    }
    if (this.arenaBuilt) {
      for (const d of this.arenaBuilt.disposables) d.dispose();
    }
    for (const d of this.atmosphere.disposables) {
      d.dispose();
    }
    if (this.survivalNodes) this.survivalNodes.dispose();
    if (this.survivalBuildings) this.survivalBuildings.dispose();
    if (this.survivalAnimals) this.survivalAnimals.dispose();
    if (this.survivalCharRig) disposeSurvivalCharacterRig(this.survivalCharRig);
    if (this.survivalSkyExtras) {
      this.scene.remove(this.survivalSkyExtras.sunDisc);
      this.scene.remove(this.survivalSkyExtras.moonDisc);
      this.scene.remove(this.survivalSkyExtras.cloudsInstanced);
      this.survivalSkyExtras.disposables.forEach((d) => d.dispose());
    }
    this.heroRigs.forEach((rig) => disposeHeroRig(rig));
    this.projSphereGeo.dispose();
    this.kunaiGeo.dispose();
    this.particleGeo.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
