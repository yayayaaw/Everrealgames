import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { soundEngine } from '../game/audio';
import { getHeroById } from '../game/data/characters';
import { ArenaWorldState, buildMatchResult, createInitialWorld, stepWorld } from '../game/engine';
import { P2PSession } from '../game/p2p';
import {
  clearSurvivalProgress,
  confirmGhostStructurePlacement,
  craftSurvivalRecipe,
  demolishNearestStructure,
  nudgeGhostStructure,
  performSurvivalInteract,
  removeItemFromSlots,
  rotateGhostStructure,
  saveSurvivalProgress,
  selectGhostStructure,
  setEquippedOutfitDirect,
  setEquippedToolDirect,
  toggleCustomMapMarker,
  transferCabinetItem,
  useOrConsumeInventoryItem,
} from '../game/survival';
import { StructureKind, ToolId } from '../game/survival/types';
import { getGroundHeightAtWorld } from '../game/survivalWorld';
import { toWorldX, toWorldZ } from '../game/three/arenaEnvironment';
import { getCameraForward2D, screenInputToWorldMove } from '../game/three/cameraController';
import { ThreeArenaRenderer } from '../game/three/ThreeArenaRenderer';
import {
  CameraMode,
  FighterEntity,
  GameSettings,
  MatchConfig,
  MatchResult,
  PlayerInputState,
} from '../game/types';
import { ArenaHudOverlay, HudSnapshot } from './arena/ArenaHudOverlay';
import { ArenaPauseModal } from './arena/ArenaPauseModal';
import { SkillControls } from './SkillControls';
import { SurvivalActiveModal, SurvivalHud } from './survival/SurvivalHud';
import { VirtualJoystick } from './VirtualJoystick';

interface ArenaScreenProps {
  config: MatchConfig;
  playerName: string;
  settings: GameSettings;
  p2pSession: P2PSession;
  onToggleMute: () => void;
  onUpdateCameraMode: (mode: CameraMode) => void;
  onFinishMatch: (result: MatchResult) => void;
  onExitToMenu: () => void;
}

export const ArenaScreen: React.FC<ArenaScreenProps> = ({
  config,
  playerName,
  settings,
  p2pSession,
  onToggleMute,
  onUpdateCameraMode,
  onFinishMatch,
  onExitToMenu,
}) => {
  const isSurvival = config.mode === 'survival';

  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const camDragLayerRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRendererRef = useRef<ThreeArenaRenderer | null>(null);

  const worldRef = useRef<ArenaWorldState>(createInitialWorld(config, playerName));
  const settingsRef = useRef<GameSettings>(settings);
  const onFinishRef = useRef(onFinishMatch);

  const [paused, setPaused] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [survivalModal, setSurvivalModal] = useState<SurvivalActiveModal>('none');
  const [, setSurvivalUiTick] = useState(0);
  const pausedRef = useRef(false);
  const survivalModalRef = useRef<SurvivalActiveModal>('none');
  survivalModalRef.current = survivalModal;
  const finishedSentRef = useRef(false);

  const [survivalCamOverride, setSurvivalCamOverride] = useState<CameraMode | null>(null);
  const activeCameraMode: CameraMode =
    config.mode === 'local_2p'
      ? 'tactical'
      : isSurvival
      ? survivalCamOverride ?? 'third_person'
      : settings.cameraMode;
  const activeCameraModeRef = useRef<CameraMode>(activeCameraMode);
  activeCameraModeRef.current = activeCameraMode;

  const p1InputRef = useRef<PlayerInputState>({
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    attack: false,
    skill1: false,
    ultimate: false,
    dash: false,
    jump: false,
    walk: false,
  });

  const p2InputRef = useRef<PlayerInputState>({
    moveX: 0,
    moveY: 0,
    aimX: -1,
    aimY: 0,
    attack: false,
    skill1: false,
    ultimate: false,
    dash: false,
  });

  const joy1Ref = useRef({ x: 0, y: 0 });
  const joy2Ref = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const mouseAttackPulseRef = useRef(0);

  const dragCamRef = useRef<{
    pointerId: number | null;
    lastX: number;
    lastY: number;
    movedPx: number;
    isMouse: boolean;
  }>({
    pointerId: null,
    lastX: 0,
    lastY: 0,
    movedPx: 0,
    isMouse: false,
  });

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const w = worldRef.current;
    const p1 = w.fighters[0];
    return {
      teamAKills: 0,
      teamBKills: 0,
      timeRemaining: config.durationSeconds,
      elapsed: 0,
      p1Hp: p1.hp,
      p1MaxHp: p1.maxHp,
      p1Shield: 0,
      p1Skill1Cd: 0,
      p1UltCd: 0,
      p1DashCd: 0,
      p1DashCharges: p1.dashCharges,
      p1Dead: false,
      p1Respawn: 0,
      p1WorldX: 0,
      p1WorldZ: 0,
      p1GroundY: 0,
      discoveredMeters: 0,
      p2Skill1Cd: 0,
      p2UltCd: 0,
      p2DashCd: 0,
      p2DashCharges: 1,
      p2Dead: false,
      killFeed: [],
      fps: 60,
      minimapFighters: [],
    };
  });

  const localPlayerTeam: 'A' | 'B' = config.mode === 'pvp_p2p' && !config.isHost ? 'B' : 'A';
  const localHero = getHeroById(localPlayerTeam === 'A' ? config.heroId : config.p2HeroId);
  const p2Hero = getHeroById(config.p2HeroId);

  const persistSurvivalNow = () => {
    const w = worldRef.current;
    if (!isSurvival || !w.survivalState) return;
    const p1 = w.fighters[0];
    const wx = toWorldX(p1.x, w.arena);
    const wz = toWorldZ(p1.y, w.arena);
    saveSurvivalProgress(w.survivalState, wx, wz, p1.angle);
  };

  const updatePaused = (next: boolean | ((prev: boolean) => boolean)) => {
    setPaused((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (resolved !== prev) {
        soundEngine.playPause(resolved);
        if (resolved) persistSurvivalNow();
      }
      return resolved;
    });
  };

  const toggleCameraMode = () => {
    if (config.mode === 'local_2p') return;
    soundEngine.playClick();
    const next: CameraMode = activeCameraMode === 'third_person' ? 'tactical' : 'third_person';
    if (isSurvival) {
      setSurvivalCamOverride(next);
    } else {
      onUpdateCameraMode(next);
    }
  };

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    onFinishRef.current = onFinishMatch;
  }, [onFinishMatch]);

  useEffect(() => {
    const renderer = threeRendererRef.current;
    if (!renderer) return;
    const playerFighter =
      worldRef.current.fighters.find((f) => f.id === (localPlayerTeam === 'A' ? 'p1' : 'p2')) ??
      worldRef.current.fighters[0];
    renderer.setCameraMode(activeCameraMode, playerFighter?.angle);
  }, [activeCameraMode, localPlayerTeam]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysRef.current.clear();
      joy1Ref.current = { x: 0, y: 0 };
      joy2Ref.current = { x: 0, y: 0 };
      p1InputRef.current.attack = false;
      p1InputRef.current.skill1 = false;
      p1InputRef.current.ultimate = false;
      p1InputRef.current.dash = false;
      p1InputRef.current.jump = false;
      p2InputRef.current.attack = false;
      p2InputRef.current.skill1 = false;
      p2InputRef.current.ultimate = false;
      p2InputRef.current.dash = false;
      if (document.pointerLockElement === camDragLayerRef.current) {
        try {
          document.exitPointerLock();
        } catch {
          // Ignore
        }
      }
    }
  }, [paused]);

  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden && config.mode !== 'pvp_p2p' && !worldRef.current.finished) {
        setPaused(true);
      }
    };
    const onBlur = () => {
      if (config.mode !== 'pvp_p2p' && !worldRef.current.finished) {
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [config.mode]);

  useEffect(() => {
    if (config.mode !== 'pvp_p2p') return;
    p2pSession.onMessage((msg) => {
      if (config.isHost && msg.type === 'guest_input') {
        p2InputRef.current = msg.input;
      } else if (!config.isHost && msg.type === 'world_snapshot') {
        const w = worldRef.current;
        w.teamAKills = msg.teamAKills;
        w.teamBKills = msg.teamBKills;
        w.timeRemaining = msg.timeRemaining;
        w.elapsed = msg.elapsed;
        w.fighters = msg.fighters;
        w.projectiles = msg.projectiles;
        w.hazards = msg.hazards;
        w.pickups = msg.pickups;
        w.killFeed = msg.killFeed;
        w.finished = msg.finished;
        w.winnerTeam = msg.winnerTeam;
      }
    });
  }, [config.mode, config.isHost, p2pSession]);

  // Periodic survival auto-save every 6 seconds & on unmount
  useEffect(() => {
    if (!isSurvival) return;
    const id = window.setInterval(() => {
      persistSurvivalNow();
    }, 6000);
    return () => {
      window.clearInterval(id);
      persistSurvivalNow();
    };
  }, [isSurvival]);

  const setSurvivalModalSynced = (next: SurvivalActiveModal) => {
    setSurvivalModal(next);
    const st = worldRef.current.survivalState;
    if (st) {
      if (next === 'build') {
        const p1 = worldRef.current.fighters[0];
        const wx = toWorldX(p1.x, worldRef.current.arena);
        const wz = toWorldZ(p1.y, worldRef.current.arena);
        selectGhostStructure(st, st.ghostBuild.kind, wx, wz, p1.angle);
      } else {
        st.ghostBuild.active = false;
      }
      setSurvivalUiTick((t) => t + 1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'Escape') {
        const st = worldRef.current.survivalState;
        if (isSurvival && st?.activeStationId) {
          st.activeStationId = null;
          st.activeStationKind = null;
          setSurvivalUiTick((t) => t + 1);
          return;
        }
        if (isSurvival && survivalModalRef.current !== 'none') {
          setSurvivalModalSynced('none');
          return;
        }
        updatePaused((prev) => !prev);
        return;
      }
      if (code === 'KeyP' && !isSurvival) {
        updatePaused((prev) => !prev);
        return;
      }
      if (code === 'KeyV' && !e.repeat && config.mode !== 'local_2p') {
        soundEngine.playClick();
        const next: CameraMode = activeCameraModeRef.current === 'third_person' ? 'tactical' : 'third_person';
        if (config.mode === 'survival') {
          setSurvivalCamOverride(next);
        } else {
          onUpdateCameraMode(next);
        }
        return;
      }

      if (isSurvival && !pausedRef.current && !e.repeat) {
        const st = worldRef.current.survivalState;
        const p1 = worldRef.current.fighters[0];
        if (st && p1) {
          const wx = toWorldX(p1.x, worldRef.current.arena);
          const wz = toWorldZ(p1.y, worldRef.current.arena);
          if (code === 'KeyE') {
            performSurvivalInteract(st, wx, wz, p1.angle, true);
            setSurvivalUiTick((t) => t + 1);
            return;
          }
          if (code === 'KeyI' || code === 'Tab') {
            e.preventDefault();
            setSurvivalModalSynced(survivalModalRef.current === 'bag' ? 'none' : 'bag');
            return;
          }
          if (code === 'KeyK') {
            setSurvivalModalSynced(survivalModalRef.current === 'craft' ? 'none' : 'craft');
            return;
          }
          if (code === 'KeyB') {
            setSurvivalModalSynced(survivalModalRef.current === 'build' ? 'none' : 'build');
            return;
          }
          if (code === 'KeyM') {
            setSurvivalModalSynced(survivalModalRef.current === 'map' ? 'none' : 'map');
            return;
          }
          if (code === 'KeyC') {
            st.isCrouching = !st.isCrouching;
            setSurvivalUiTick((t) => t + 1);
            return;
          }
          if (code === 'KeyR' && survivalModalRef.current === 'build') {
            rotateGhostStructure(st);
            setSurvivalUiTick((t) => t + 1);
            return;
          }
          if (code === 'Enter' && survivalModalRef.current === 'build') {
            confirmGhostStructurePlacement(st, true);
            setSurvivalUiTick((t) => t + 1);
            return;
          }
        }
      }

      keysRef.current.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [config.mode, isSurvival, onUpdateCameraMode]);

  // Deferred 1-rAF Three.js WebGL + Physics Game Loop so HUD & container paint instantaneously
  useEffect(() => {
    const mount = threeMountRef.current;
    if (!mount) return;

    setSceneReady(false);
    let isDisposed = false;
    let frameId = 0;
    let initRafId = 0;
    let threeRenderer: ThreeArenaRenderer | null = null;

    const cleanupMount = { fn: () => {} };

    initRafId = requestAnimationFrame(() => {
      if (isDisposed || !mount) return;

      const rendererInstance = new ThreeArenaRenderer(
        mount,
        worldRef.current,
        settingsRef.current,
        activeCameraModeRef.current
      );
      threeRenderer = rendererInstance;
      threeRendererRef.current = rendererInstance;

      let lastTime = performance.now();
      let hudTimer = 0;
      let netTimer = 0;
      let frameCount = 0;
      let fpsTimer = 0;
      let currentFps = 60;

      const onResize = () => {
        const w = mount.clientWidth || window.innerWidth;
        const h = mount.clientHeight || window.innerHeight;
        rendererInstance.resize(w, h, settingsRef.current);

        const overlay = overlayCanvasRef.current;
        if (overlay) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          overlay.width = Math.round(w * dpr);
          overlay.height = Math.round(h * dpr);
        }
      };
      onResize();
      window.addEventListener('resize', onResize);

      const getCamTarget = (): FighterEntity | null => {
        const world = worldRef.current;
        if (config.mode === 'local_2p') {
          const f1 = world.fighters[0];
          const f2 = world.fighters[1];
          return {
            ...f1,
            x: (f1.x + f2.x) / 2,
            y: (f1.y + f2.y) / 2,
          };
        }
        return (
          world.fighters.find((f) => f.id === (localPlayerTeam === 'A' ? 'p1' : 'p2')) ??
          world.fighters[0]
        );
      };

      // Render immediate opening frame and crossfade canvas in
      rendererInstance.syncAndRender(worldRef.current, getCamTarget(), 0.016, config.mode === 'local_2p');
      setSceneReady(true);

      const afterDraw = (cb: () => void) => {
        const gl = rendererInstance.renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = () => {
        if (isDisposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        frameCount += 1;
        fpsTimer += dt;
        if (fpsTimer >= 0.5) {
          currentFps = Math.round(frameCount / fpsTimer);
          frameCount = 0;
          fpsTimer = 0;
        }

        if (mouseAttackPulseRef.current > 0) {
          mouseAttackPulseRef.current = Math.max(0, mouseAttackPulseRef.current - dt);
        }

        const world = worldRef.current;
        const curSettings = settingsRef.current;

        const keys = keysRef.current;
        let kx1 = 0;
        let ky1 = 0;
        if (keys.has('KeyA') || (config.mode !== 'local_2p' && keys.has('ArrowLeft'))) kx1 -= 1;
        if (keys.has('KeyD') || (config.mode !== 'local_2p' && keys.has('ArrowRight'))) kx1 += 1;
        if (keys.has('KeyW') || (config.mode !== 'local_2p' && keys.has('ArrowUp'))) ky1 -= 1;
        if (keys.has('KeyS') || (config.mode !== 'local_2p' && keys.has('ArrowDown'))) ky1 += 1;

        const rawMv1X = Math.abs(joy1Ref.current.x) > 0.04 ? joy1Ref.current.x : kx1;
        const rawMv1Y = Math.abs(joy1Ref.current.y) > 0.04 ? joy1Ref.current.y : ky1;

        let finalMoveX = rawMv1X;
        let finalMoveY = rawMv1Y;
        let aimX = p1InputRef.current.aimX;
        let aimY = p1InputRef.current.aimY;

        if (activeCameraModeRef.current === 'third_person' && config.mode !== 'local_2p') {
          const camYaw = rendererInstance.getCameraYaw();
          const camRel = screenInputToWorldMove(rawMv1X, rawMv1Y, camYaw);
          finalMoveX = camRel.moveX;
          finalMoveY = camRel.moveY;
          const fwd = getCameraForward2D(camYaw);
          aimX = fwd.x;
          aimY = fwd.z;
        }

        const attackPressed =
          p1InputRef.current.attack ||
          keys.has('KeyJ') ||
          mouseAttackPulseRef.current > 0 ||
          (!isSurvival && keys.has('Space'));

        const jumpPressed =
          Boolean(p1InputRef.current.jump) || (isSurvival && keys.has('Space'));

        const activeInput1: PlayerInputState = {
          ...p1InputRef.current,
          moveX: finalMoveX,
          moveY: finalMoveY,
          aimX,
          aimY,
          attack: attackPressed,
          skill1: p1InputRef.current.skill1 || keys.has('KeyK') || keys.has('KeyQ'),
          ultimate: p1InputRef.current.ultimate || keys.has('KeyL') || keys.has('KeyE'),
          dash: p1InputRef.current.dash || keys.has('ShiftLeft') || keys.has('KeyU'),
          jump: jumpPressed,
          walk: keys.has('KeyC') || keys.has('AltLeft'),
        };

        if (!pausedRef.current && !world.finished) {
          if (config.mode === 'pvp_p2p') {
            if (config.isHost) {
              stepWorld(world, { p1: activeInput1, p2: p2InputRef.current }, dt, curSettings, true);
              netTimer += dt;
              if (netTimer >= 0.04) {
                netTimer = 0;
                p2pSession.send({
                  type: 'world_snapshot',
                  teamAKills: world.teamAKills,
                  teamBKills: world.teamBKills,
                  timeRemaining: world.timeRemaining,
                  elapsed: world.elapsed,
                  finished: world.finished,
                  winnerTeam: world.winnerTeam,
                  fighters: world.fighters,
                  projectiles: world.projectiles,
                  hazards: world.hazards,
                  pickups: world.pickups,
                  killFeed: world.killFeed,
                });
              }
            } else {
              netTimer += dt;
              if (netTimer >= 0.033) {
                netTimer = 0;
                p2pSession.send({ type: 'guest_input', input: activeInput1 });
              }
            }
          } else if (config.mode === 'local_2p') {
            let kx2 = 0;
            let ky2 = 0;
            if (keys.has('ArrowLeft')) kx2 -= 1;
            if (keys.has('ArrowRight')) kx2 += 1;
            if (keys.has('ArrowUp')) ky2 -= 1;
            if (keys.has('ArrowDown')) ky2 += 1;
            const activeInput2: PlayerInputState = {
              ...p2InputRef.current,
              moveX: Math.abs(joy2Ref.current.x) > 0.04 ? joy2Ref.current.x : kx2,
              moveY: Math.abs(joy2Ref.current.y) > 0.04 ? joy2Ref.current.y : ky2,
              attack: p2InputRef.current.attack || keys.has('Numpad1') || keys.has('Comma'),
              skill1: p2InputRef.current.skill1 || keys.has('Numpad2') || keys.has('Period'),
              ultimate: p2InputRef.current.ultimate || keys.has('Numpad3') || keys.has('Slash'),
              dash: p2InputRef.current.dash || keys.has('Enter') || keys.has('ShiftRight'),
            };
            stepWorld(world, { p1: activeInput1, p2: activeInput2 }, dt, curSettings, true);
          } else {
            stepWorld(world, { p1: activeInput1 }, dt, curSettings, true);
          }
        }

        rendererInstance.syncAndRender(world, getCamTarget(), dt, config.mode === 'local_2p');

        const overlay = overlayCanvasRef.current;
        if (overlay) {
          const ctx = overlay.getContext('2d');
          if (ctx) {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = overlay.clientWidth || mount.clientWidth;
            const h = overlay.clientHeight || mount.clientHeight;
            if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) {
              overlay.width = Math.round(w * dpr);
              overlay.height = Math.round(h * dpr);
            }
            ctx.save();
            ctx.scale(dpr, dpr);
            rendererInstance.projectOverlay(ctx, world, w, h);
            ctx.restore();
          }
        }

        if (!isSurvival && world.finished && !finishedSentRef.current) {
          finishedSentRef.current = true;
          const result = buildMatchResult(world, localPlayerTeam);
          if (result.winnerTeam === localPlayerTeam) soundEngine.playVictory();
          else soundEngine.playDefeat();
          setTimeout(() => onFinishRef.current(result), 900);
        }

        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          const trackedFighter =
            world.fighters.find((f) => f.id === (localPlayerTeam === 'A' ? 'p1' : 'p2')) ??
            world.fighters[0];
          const f2 = world.fighters[1] ?? trackedFighter;
          const wx = toWorldX(trackedFighter.x, world.arena);
          const wz = toWorldZ(trackedFighter.y, world.arena);
          const gy = getGroundHeightAtWorld(world.arena.id, wx, wz);

          setHud({
            teamAKills: world.teamAKills,
            teamBKills: world.teamBKills,
            timeRemaining: world.timeRemaining,
            elapsed: world.elapsed,
            p1Hp: trackedFighter.hp,
            p1MaxHp: trackedFighter.maxHp,
            p1Shield: trackedFighter.shield,
            p1Skill1Cd: trackedFighter.skill1Cd,
            p1UltCd: trackedFighter.ultCd,
            p1DashCd: trackedFighter.dashCd,
            p1DashCharges: trackedFighter.dashCharges,
            p1Dead: trackedFighter.dead,
            p1Respawn: trackedFighter.respawnTimer,
            p1WorldX: wx,
            p1WorldZ: wz,
            p1GroundY: gy + (trackedFighter.z ?? 0),
            discoveredMeters: world.survivalLayer?.discoveredDistanceMeters ?? 0,
            p2Skill1Cd: f2.skill1Cd,
            p2UltCd: f2.ultCd,
            p2DashCd: f2.dashCd,
            p2DashCharges: f2.dashCharges,
            p2Dead: f2.dead,
            killFeed: [...world.killFeed],
            fps: currentFps,
            minimapFighters: world.fighters.map((f) => ({
              id: f.id,
              x: f.x,
              y: f.y,
              team: f.team,
              dead: f.dead,
              isPlayer: f.id === trackedFighter.id,
            })),
          });
        }

        if (rendererInstance.isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      frameId = requestAnimationFrame(tick);

      cleanupMount.fn = () => {
        window.removeEventListener('resize', onResize);
        rendererInstance.dispose();
        threeRendererRef.current = null;
      };
    });

    return () => {
      isDisposed = true;
      cancelAnimationFrame(initRafId);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (threeRenderer) {
        cleanupMount.fn();
      }
    };
  }, [config, isSurvival, localPlayerTeam, p2pSession]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (pausedRef.current || activeCameraModeRef.current !== 'third_person') return;
      if (document.pointerLockElement === camDragLayerRef.current) {
        threeRendererRef.current?.rotateThirdPersonCamera(e.movementX * 0.0036, e.movementY * 0.0028);
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, []);

  const handleRestart = () => {
    soundEngine.playConfirm();
    if (isSurvival) {
      clearSurvivalProgress();
      worldRef.current = createInitialWorld(config, playerName, { freshSurvival: true });
      setSurvivalModal('none');
    } else {
      worldRef.current = createInitialWorld(config, playerName);
    }
    finishedSentRef.current = false;
    setPaused(false);
  };

  const arena = worldRef.current.arena;

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#060709] select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(28, 34, 46, 0.45) 0%, rgba(6, 7, 9, 1) 75%)',
      }}
    >
      {/* Dedicated Isolated 3D WebGL Mount with Smooth First-Frame Fade */}
      <div
        ref={threeMountRef}
        className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
          sceneReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Third-Person Camera Drag / Zoom Surface */}
      {config.mode !== 'local_2p' && (
        <div
          ref={camDragLayerRef}
          style={{ touchAction: 'none' }}
          className={`absolute inset-0 z-[5] ${
            activeCameraMode === 'third_person' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
          }`}
          onPointerDown={(e) => {
            if (activeCameraMode !== 'third_person' || paused) return;
            dragCamRef.current = {
              pointerId: e.pointerId,
              lastX: e.clientX,
              lastY: e.clientY,
              movedPx: 0,
              isMouse: e.pointerType === 'mouse',
            };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore if unsupported
            }
          }}
          onPointerMove={(e) => {
            if (dragCamRef.current.pointerId !== e.pointerId || activeCameraMode !== 'third_person') return;
            const dx = e.clientX - dragCamRef.current.lastX;
            const dy = e.clientY - dragCamRef.current.lastY;
            dragCamRef.current.lastX = e.clientX;
            dragCamRef.current.lastY = e.clientY;
            dragCamRef.current.movedPx += Math.hypot(dx, dy);
            threeRendererRef.current?.rotateThirdPersonCamera(dx * 0.0055, dy * 0.0042);
          }}
          onPointerUp={(e) => {
            if (dragCamRef.current.pointerId !== e.pointerId) return;
            const wasQuickMouseClick =
              dragCamRef.current.isMouse && dragCamRef.current.movedPx < 5 && !isSurvival;
            dragCamRef.current.pointerId = null;
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Ignore
            }
            if (wasQuickMouseClick) {
              mouseAttackPulseRef.current = 0.08;
            }
          }}
          onPointerCancel={(e) => {
            if (dragCamRef.current.pointerId === e.pointerId) {
              dragCamRef.current.pointerId = null;
            }
          }}
          onWheel={(e) => {
            if (activeCameraMode !== 'third_person') return;
            threeRendererRef.current?.zoomThirdPersonCamera(e.deltaY * 0.0032);
          }}
        />
      )}

      {/* Projected 2D Overhead HP & Floating Damage Layer */}
      <canvas
        ref={overlayCanvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      />

      {isSurvival && worldRef.current.survivalState ? (
        <SurvivalHud
          state={worldRef.current.survivalState}
          playerX={hud.p1WorldX}
          playerZ={hud.p1WorldZ}
          playerAngle={worldRef.current.fighters[0]?.angle ?? 0}
          settings={settings}
          activeCameraMode={activeCameraMode}
          activeModal={survivalModal}
          fps={hud.fps}
          onSetModal={setSurvivalModalSynced}
          onInteract={() => {
            const st = worldRef.current.survivalState;
            const p1 = worldRef.current.fighters[0];
            if (!st || !p1) return;
            performSurvivalInteract(st, hud.p1WorldX, hud.p1WorldZ, p1.angle, true);
            setSurvivalUiTick((t) => t + 1);
          }}
          onJumpPress={(pressed) => {
            p1InputRef.current.jump = pressed;
          }}
          onSprintPress={(pressed) => {
            p1InputRef.current.dash = pressed;
          }}
          onToggleCrouch={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            st.isCrouching = !st.isCrouching;
            setSurvivalUiTick((t) => t + 1);
          }}
          onCycleTool={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            const ownedTools: ToolId[] = ['none'];
            for (const s of st.inventory) {
              if (s.itemId === 'tool_axe') ownedTools.push('axe');
              else if (s.itemId === 'tool_hoe') ownedTools.push('hoe');
              else if (s.itemId === 'tool_hammer') ownedTools.push('hammer');
              else if (s.itemId === 'tool_sickle') ownedTools.push('sickle');
              else if (s.itemId === 'tool_spear') ownedTools.push('spear');
              else if (s.itemId === 'tool_water_flask') ownedTools.push('water_flask');
            }
            const curIdx = ownedTools.indexOf(st.equippedTool);
            const nextTool = ownedTools[(curIdx + 1) % ownedTools.length];
            setEquippedToolDirect(st, nextTool);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onUseItem={(itemId) => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            useOrConsumeInventoryItem(st, itemId, true);
            setSurvivalUiTick((t) => t + 1);
          }}
          onUnequipTool={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            setEquippedToolDirect(st, 'none');
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onRemoveOuterClothes={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            setEquippedOutfitDirect(st, 'casual');
            soundEngine.playConfirm();
            setSurvivalUiTick((t) => t + 1);
          }}
          onDropItem={(itemId) => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            removeItemFromSlots(st.inventory, itemId, 1);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onCraft={(recipeId) => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            craftSurvivalRecipe(st, recipeId, true);
            setSurvivalUiTick((t) => t + 1);
          }}
          onSelectStructure={(kind: StructureKind) => {
            const st = worldRef.current.survivalState;
            const p1 = worldRef.current.fighters[0];
            if (!st || !p1) return;
            selectGhostStructure(st, kind, hud.p1WorldX, hud.p1WorldZ, p1.angle);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onRotateGhost={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            rotateGhostStructure(st);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onNudgeGhost={(dx, dz) => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            nudgeGhostStructure(st, dx, dz);
            setSurvivalUiTick((t) => t + 1);
          }}
          onConfirmBuild={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            confirmGhostStructurePlacement(st, true);
            setSurvivalUiTick((t) => t + 1);
          }}
          onDemolishBuild={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            demolishNearestStructure(st, hud.p1WorldX, hud.p1WorldZ, true);
            setSurvivalUiTick((t) => t + 1);
          }}
          onToggleMapMarker={(wx, wz) => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            toggleCustomMapMarker(st, wx, wz);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onTransferCabinet={(itemId, dir) => {
            const st = worldRef.current.survivalState;
            if (!st || !st.activeStationId) return;
            transferCabinetItem(st, st.activeStationId, itemId, dir);
            soundEngine.playClick();
            setSurvivalUiTick((t) => t + 1);
          }}
          onCloseStation={() => {
            const st = worldRef.current.survivalState;
            if (!st) return;
            st.activeStationId = null;
            st.activeStationKind = null;
            setSurvivalUiTick((t) => t + 1);
          }}
          onToggleCameraMode={toggleCameraMode}
          onToggleMute={() => {
            soundEngine.playClick();
            onToggleMute();
          }}
          onPause={() => updatePaused(true)}
        />
      ) : (
        <ArenaHudOverlay
          arena={arena}
          config={config}
          localHero={localHero}
          settings={settings}
          hud={hud}
          isSurvival={isSurvival}
          paused={paused}
          finished={worldRef.current.finished}
          activeCameraMode={activeCameraMode}
          onToggleCameraMode={toggleCameraMode}
          onToggleMute={() => {
            soundEngine.playClick();
            onToggleMute();
          }}
          onPause={() => updatePaused(true)}
        />
      )}

      {/* Touch Controls Layer */}
      {config.mode === 'local_2p' ? (
        <>
          <div className="fixed bottom-2 left-2 z-20 flex items-end gap-2 safe-area-pad">
            <VirtualJoystick
              compact
              sizeScale={settings.joystickSize}
              label="P1 GERAK"
              accentColor="#E2E8F0"
              onChange={(vx, vy) => {
                joy1Ref.current = { x: vx, y: vy };
              }}
            />
            <SkillControls
              compact
              hero={localHero}
              scale={settings.buttonScale}
              skill1Cd={hud.p1Skill1Cd}
              ultCd={hud.p1UltCd}
              dashCd={hud.p1DashCd}
              dashCharges={hud.p1DashCharges}
              onAction={(act, pressed) => {
                p1InputRef.current[act] = pressed;
              }}
            />
          </div>

          <div className="fixed bottom-2 right-2 z-20 flex items-end gap-2 safe-area-pad">
            <SkillControls
              compact
              hero={p2Hero}
              scale={settings.buttonScale}
              skill1Cd={hud.p2Skill1Cd}
              ultCd={hud.p2UltCd}
              dashCd={hud.p2DashCd}
              dashCharges={hud.p2DashCharges}
              onAction={(act, pressed) => {
                if (act === 'jump') return;
                p2InputRef.current[act] = pressed;
              }}
            />
            <VirtualJoystick
              compact
              sizeScale={settings.joystickSize}
              label="P2 GERAK"
              accentColor="#EF4444"
              onChange={(vx, vy) => {
                joy2Ref.current = { x: vx, y: vy };
              }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="fixed bottom-3 left-3 z-20 safe-area-pad">
            <VirtualJoystick
              sizeScale={settings.joystickSize}
              accentColor="#F8FAFC"
              onChange={(vx, vy) => {
                joy1Ref.current = { x: vx, y: vy };
              }}
            />
          </div>

          {!isSurvival && (
            <div className="fixed bottom-3 right-3 z-20 safe-area-pad">
              <SkillControls
                hero={localHero}
                scale={settings.buttonScale}
                survivalMode={false}
                skill1Cd={hud.p1Skill1Cd}
                ultCd={hud.p1UltCd}
                dashCd={hud.p1DashCd}
                dashCharges={hud.p1DashCharges}
                onAction={(act, pressed) => {
                  p1InputRef.current[act] = pressed;
                }}
              />
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {paused && (
          <ArenaPauseModal
            config={config}
            settings={settings}
            isSurvival={isSurvival}
            activeCameraMode={activeCameraMode}
            onResume={() => updatePaused(false)}
            onToggleCameraMode={toggleCameraMode}
            onRestart={handleRestart}
            onToggleMute={() => {
              soundEngine.playClick();
              onToggleMute();
            }}
            onExit={() => {
              persistSurvivalNow();
              p2pSession.close();
              onExitToMenu();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
