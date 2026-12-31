import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArenaAtmosphereHandles,
  buildArenaEnvironment,
  BuiltArenaScene,
  configureArenaAtmosphere,
} from '../game/three/arenaEnvironment';
import { createInitialSurvivalState } from '../game/survival';
import { SURVIVAL_WORLD_ID } from '../game/survivalWorld';
import { detectSoftwareWebGL } from '../game/three/materials';
import {
  createSurvivalSkyExtras,
  SurvivalAnimalsRenderer,
  SurvivalNodesRenderer,
  SurvivalSkyExtras,
  updateSurvivalDayNightAtmosphere,
} from '../game/three/survival';
import { ArenaMap } from '../game/types';

export type ArenaPreviewPreset = 'panorama' | 'center' | 'base_a' | 'aerial';

interface ArenaPreview3DProps {
  arena: ArenaMap;
  preset: ArenaPreviewPreset;
  autoRotate: boolean;
  presetTrigger: number;
  className?: string;
}

function getPresetCameraVectors(preset: ArenaPreviewPreset): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  switch (preset) {
    case 'center':
      return { pos: [0, 8.5, 19.5], target: [0, 1.0, 0] };
    case 'base_a':
      return { pos: [-26, 9.5, 14.5], target: [-11, 1.0, 0] };
    case 'aerial':
      return { pos: [0, 32, 22], target: [0, 0, 0] };
    case 'panorama':
    default:
      return { pos: [-22, 16, 28], target: [0, 1.2, 0] };
  }
}

export const ArenaPreview3D: React.FC<ArenaPreview3DProps> = ({
  arena,
  preset,
  autoRotate,
  presetTrigger,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const arenaRef = useRef(arena);
  const autoRotateRef = useRef(autoRotate);
  arenaRef.current = arena;
  autoRotateRef.current = autoRotate;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const builtRef = useRef<BuiltArenaScene | null>(null);
  const atmoRef = useRef<ArenaAtmosphereHandles | null>(null);
  const survivalNodesRef = useRef<SurvivalNodesRenderer | null>(null);
  const survivalAnimalsRef = useRef<SurvivalAnimalsRenderer | null>(null);
  const survivalSkyRef = useRef<SurvivalSkyExtras | null>(null);
  const previewSurvivalStateRef = useRef<ReturnType<typeof createInitialSurvivalState> | null>(null);
  const getPreviewSurvivalState = () => {
    if (!previewSurvivalStateRef.current) {
      previewSurvivalStateRef.current = createInitialSurvivalState(2026);
    }
    return previewSurvivalStateRef.current;
  };

  const transitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(-22, 16, 28),
    target: new THREE.Vector3(0, 1.2, 0),
  });

  // Trigger smooth camera preset transitions when preset changes
  useEffect(() => {
    const vecs = getPresetCameraVectors(preset);
    transitionRef.current.pos.set(...vecs.pos);
    transitionRef.current.target.set(...vecs.target);
    transitionRef.current.active = true;
  }, [preset, presetTrigger]);

  // Swap shared 3D arena assets whenever selected arena changes
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    // Dispose previous arena & atmosphere cleanly
    if (builtRef.current) {
      scene.remove(builtRef.current.group);
      builtRef.current.disposables.forEach((d) => d.dispose());
      builtRef.current = null;
    }
    if (atmoRef.current) {
      scene.remove(atmoRef.current.skyMesh);
      scene.remove(atmoRef.current.keyLight);
      scene.remove(atmoRef.current.keyLight.target);
      scene.remove(atmoRef.current.rimLight);
      scene.remove(atmoRef.current.hemiLight);
      atmoRef.current.disposables.forEach((d) => d.dispose());
      atmoRef.current = null;
    }

    if (survivalNodesRef.current) {
      survivalNodesRef.current.dispose();
      survivalNodesRef.current = null;
    }
    if (survivalAnimalsRef.current) {
      survivalAnimalsRef.current.dispose();
      survivalAnimalsRef.current = null;
    }
    if (survivalSkyRef.current) {
      scene.remove(survivalSkyRef.current.sunDisc);
      scene.remove(survivalSkyRef.current.moonDisc);
      scene.remove(survivalSkyRef.current.cloudsInstanced);
      survivalSkyRef.current.disposables.forEach((d) => d.dispose());
      survivalSkyRef.current = null;
    }

    const isSoftwareGl = detectSoftwareWebGL();
    const isCompact = (mountRef.current?.clientWidth || window.innerWidth) < 820;
    const shadowMapDim = isCompact ? 512 : 1024;
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const atmo = configureArenaAtmosphere(scene, renderer, arena, !isSoftwareGl, shadowMapDim);
    const built = buildArenaEnvironment(arena, maxAniso);
    scene.add(built.group);

    if (arena.id === SURVIVAL_WORLD_ID) {
      const st = getPreviewSurvivalState();
      survivalNodesRef.current = new SurvivalNodesRenderer(scene, maxAniso);
      survivalNodesRef.current.sync(st.nodes, st.plots, 0);
      survivalAnimalsRef.current = new SurvivalAnimalsRenderer(scene);
      survivalAnimalsRef.current.sync(st.animals, 0.016, 0);
      survivalSkyRef.current = createSurvivalSkyExtras(scene);
      updateSurvivalDayNightAtmosphere(scene, atmo, survivalSkyRef.current, 0.42, 0, 0, 0, 0);
    }

    atmoRef.current = atmo;
    builtRef.current = built;

    if (cameraRef.current) {
      renderer.render(scene, cameraRef.current);
    }
  }, [arena]);

  // Initialize persistent WebGLRenderer + OrbitControls after 1 rAF so page header & cards paint first
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setSceneReady(false);
    let disposed = false;
    let initRafId = 0;
    let frameId = 0;
    let cleanupFn = () => {};

    initRafId = requestAnimationFrame(() => {
      if (disposed || !container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const isCompact = (container.clientWidth || window.innerWidth) < 820;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglFailed(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompact ? 1.35 : 1.75)
      );
      renderer.setSize(container.clientWidth || 720, container.clientHeight || 420);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';

      let contextLost = false;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const onContextRestored = () => {
        contextLost = false;
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const aspect = (container.clientWidth || 16) / (container.clientHeight || 9);
      const camera = new THREE.PerspectiveCamera(46, aspect, 0.4, 280);
      cameraRef.current = camera;
      const initialVecs = getPresetCameraVectors(preset);
      camera.position.set(...initialVecs.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialVecs.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.enablePan = true;
      controls.minDistance = 12;
      controls.maxDistance = 64;
      controls.minPolarAngle = 0.22;
      controls.maxPolarAngle = Math.PI / 2 - 0.06;
      controls.autoRotateSpeed = 0.55;

      const onControlStart = () => {
        transitionRef.current.active = false;
      };
      controls.addEventListener('start', onControlStart);

      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const shadowMapDim = isCompact ? 512 : 1024;
      atmoRef.current = configureArenaAtmosphere(
        scene,
        renderer,
        arenaRef.current,
        !isSoftwareGl,
        shadowMapDim
      );
      builtRef.current = buildArenaEnvironment(arenaRef.current, maxAniso);
      scene.add(builtRef.current.group);

      if (arenaRef.current.id === SURVIVAL_WORLD_ID && atmoRef.current) {
        const st = getPreviewSurvivalState();
        survivalNodesRef.current = new SurvivalNodesRenderer(scene, maxAniso);
        survivalNodesRef.current.sync(st.nodes, st.plots, 0);
        survivalAnimalsRef.current = new SurvivalAnimalsRenderer(scene);
        survivalAnimalsRef.current.sync(st.animals, 0.016, 0);
        survivalSkyRef.current = createSurvivalSkyExtras(scene);
        updateSurvivalDayNightAtmosphere(scene, atmoRef.current, survivalSkyRef.current, 0.42, 0, 0, 0, 0);
      }

      controls.update();
      renderer.render(scene, camera);
      setSceneReady(true);

      const onResize = () => {
        const w = container.clientWidth || 720;
        const h = container.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(container);

      let lastTime = performance.now();
      let elapsed = 0;

      const afterDraw = (cb: () => void) => {
        frameId = window.setTimeout(cb, 33);
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        if (!contextLost) {
          const built = builtRef.current;
          if (built) {
            for (const pGroup of built.pickupMeshes.values()) {
              const crystal = pGroup.getObjectByName('crystal');
              if (crystal) {
                crystal.rotation.y += dt * 2.0;
                crystal.position.y = 0.92 + Math.sin(elapsed * 3.2) * 0.14;
              }
            }
            for (const vent of built.hazardVents) {
              const mat = vent.material as THREE.MeshStandardMaterial;
              mat.emissiveIntensity = 0.65 + Math.sin(elapsed * 3.5) * 0.25;
            }
            if (arenaRef.current.id === SURVIVAL_WORLD_ID && atmoRef.current && survivalSkyRef.current) {
              updateSurvivalDayNightAtmosphere(
                scene,
                atmoRef.current,
                survivalSkyRef.current,
                0.42,
                0,
                0,
                0,
                elapsed
              );
              survivalAnimalsRef.current?.sync(getPreviewSurvivalState().animals, dt, elapsed);
            }
          }

          if (transitionRef.current.active) {
            const t = transitionRef.current;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, t.pos.x, 7.5, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, t.pos.y, 7.5, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, t.pos.z, 7.5, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, t.target.x, 8.5, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, t.target.y, 8.5, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, t.target.z, 8.5, dt);
            if (
              camera.position.distanceTo(t.pos) < 0.08 &&
              controls.target.distanceTo(t.target) < 0.05
            ) {
              t.active = false;
            }
          }

          controls.autoRotate =
            !isSoftwareGl && autoRotateRef.current && !transitionRef.current.active;
          controls.update();
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      frameId = requestAnimationFrame(tick);

      cleanupFn = () => {
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        if (survivalNodesRef.current) {
          survivalNodesRef.current.dispose();
          survivalNodesRef.current = null;
        }
        if (survivalAnimalsRef.current) {
          survivalAnimalsRef.current.dispose();
          survivalAnimalsRef.current = null;
        }
        if (survivalSkyRef.current) {
          survivalSkyRef.current.disposables.forEach((d) => d.dispose());
          survivalSkyRef.current = null;
        }
        if (builtRef.current) {
          builtRef.current.disposables.forEach((d) => d.dispose());
          builtRef.current = null;
        }
        if (atmoRef.current) {
          atmoRef.current.disposables.forEach((d) => d.dispose());
          atmoRef.current = null;
        }
        renderer.dispose();
        renderer.domElement.remove();
        rendererRef.current = null;
        cameraRef.current = null;
        sceneRef.current = null;
      };
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(initRafId);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      cleanupFn();
    };
  }, []);

  if (webglFailed) {
    return (
      <div className={`flex items-center justify-center bg-[#090B0F] text-sm text-slate-400 ${className}`}>
        Preview 3D tidak tersedia pada perangkat ini ({arena.name}).
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full cursor-grab active:cursor-grabbing transition-opacity duration-200 ${
        sceneReady ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    />
  );
};
