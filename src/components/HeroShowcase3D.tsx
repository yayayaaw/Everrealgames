import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  animateShowcaseRig,
  buildHeroRig,
  buildHeroRigAsync,
  disposeHeroRig,
  HeroRig,
} from '../game/three/characterModels';
import {
  getRegisteredHeroModelConfig,
  isHeroModelCached,
  preloadHeroManifest,
} from '../game/three/gltfCharacterLoader';
import {
  createContactShadowTexture,
  createPlatformDeckTexture,
  detectSoftwareWebGL,
} from '../game/three/materials';

export type ShowcaseZoomMode = 'full' | 'medium';

const DEFAULT_YAW = 0.26;

interface HeroShowcase3DProps {
  heroId: string;
  zoomMode?: ShowcaseZoomMode;
  variant?: 'showcase' | 'home';
  interactive?: boolean;
  resetSignal?: number;
  previewAttackSignal?: number;
  className?: string;
}

export const HeroShowcase3D: React.FC<HeroShowcase3DProps> = ({
  heroId,
  zoomMode = 'full',
  variant = 'showcase',
  interactive = true,
  resetSignal = 0,
  previewAttackSignal = 0,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  // Mutable refs read by the persistent WebGL loop without tearing down the renderer
  const heroIdRef = useRef(heroId);
  const interactiveRef = useRef(interactive);
  const variantRef = useRef(variant);
  const targetZoomFactorRef = useRef(zoomMode === 'medium' ? 1 : 0);
  const currentZoomFactorRef = useRef(zoomMode === 'medium' ? 1 : 0);
  const targetYawRef = useRef(DEFAULT_YAW);
  const currentYawRef = useRef(DEFAULT_YAW);
  const angularVelRef = useRef(0);
  const isDraggingRef = useRef(false);
  const activePointerRef = useRef<number | null>(null);
  const lastPointerXRef = useRef(0);
  const previewAttackTimerRef = useRef(0);
  const switchScaleRef = useRef(0.96);

  heroIdRef.current = heroId;
  interactiveRef.current = interactive;
  variantRef.current = variant;

  useEffect(() => {
    targetZoomFactorRef.current = zoomMode === 'medium' ? 1 : 0;
  }, [zoomMode]);

  useEffect(() => {
    if (resetSignal > 0) {
      targetYawRef.current = DEFAULT_YAW;
      targetZoomFactorRef.current = zoomMode === 'medium' ? 1 : 0;
      angularVelRef.current = 0;
    }
  }, [resetSignal, zoomMode]);

  useEffect(() => {
    if (previewAttackSignal > 0) {
      previewAttackTimerRef.current = 0.45;
    }
  }, [previewAttackSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setSceneReady(false);
    let isDisposed = false;
    let initRafId = 0;
    let frameId = 0;
    let cleanupFn = () => {};

    initRafId = requestAnimationFrame(() => {
      if (isDisposed || !container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const isCompactViewport = (container.clientWidth || window.innerWidth) < 820;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: true,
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
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.25 : 1.5)
      );
      renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = interactiveRef.current ? 'none' : 'auto';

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

      const scene = new THREE.Scene();
      const bgHex = variantRef.current === 'home' ? 0x07080a : 0x090b0f;
      scene.fog = new THREE.FogExp2(bgHex, 0.042);

      // Procedural Studio PMREM Reflections (skip heavy compile on software GL)
      let pmremTex: THREE.Texture | null = null;
      if (!isSoftwareGl) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmremTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = pmremTex;
        pmrem.dispose();
      }

    // 3-Point Monochrome Studio Lighting Rig (Bias tuned to eliminate thin-plate shadow acne)
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x111318, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.05);
    keyLight.position.set(2.8, 5.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    const shadowSize = isCompactViewport ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -0.8;
    keyLight.shadow.bias = -0.0014;
    keyLight.shadow.normalBias = 0.035;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf1f5f9, 1.35);
    rimLight.position.set(-3.2, 3.6, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.52);
    fillLight.position.set(-2.8, 1.6, 2.4);
    scene.add(fillLight);

    // Futuristic Circular Metallic Showcase Platform
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const deckTex = createPlatformDeckTexture(maxAniso);
    const pedestalGroup = new THREE.Group();

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.42,
      metalness: 0.78,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.32,
      metalness: 0.82,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbe2ec,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.4,
    });

    const outerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.38, 0.12, 56), plinthMat);
    outerBase.position.y = -0.06;
    outerBase.receiveShadow = true;
    pedestalGroup.add(outerBase);

    const deckPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.1, 0.032, 56), deckMat);
    deckPlate.position.y = 0.014;
    deckPlate.receiveShadow = true;
    pedestalGroup.add(deckPlate);

    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.012, 8, 64), trimMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.031;
    pedestalGroup.add(trimRing);

    const outerBevelRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.014, 8, 64), plinthMat);
    outerBevelRing.rotation.x = Math.PI / 2;
    outerBevelRing.position.y = 0.002;
    pedestalGroup.add(outerBevelRing);

    const subtleHaloRing = new THREE.Mesh(
      new THREE.RingGeometry(1.32, 1.36, 64),
      new THREE.MeshBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
      })
    );
    subtleHaloRing.rotation.x = -Math.PI / 2;
    subtleHaloRing.position.y = 0.004;
    pedestalGroup.add(subtleHaloRing);
    scene.add(pedestalGroup);

    // Subtle Atmospheric Studio Dust Motes (strictly monochrome cool silver-grey)
    const particleCount = 18;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 4.2;
      pPositions[i * 3 + 1] = 0.25 + Math.random() * 2.4;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 3.6;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xdbe2ec,
      size: 0.024,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const motes = new THREE.Points(particleGeo, particleMat);
    scene.add(motes);

    // Camera with Smooth Exponential Zoom Damping (Full Body <-> Upper-Body Close-Up)
    const aspect = (container.clientWidth || 16) / (container.clientHeight || 9);
    const camera = new THREE.PerspectiveCamera(35, aspect, 0.2, 40);
    let camZ = 4.45;
    let camY = 1.38;
    let lookY = 0.98;
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, lookY, 0);

    const shadowTex = createContactShadowTexture();
    let mountedHeroId = '';
    let activeRig: HeroRig | null = null;
    let mountSeq = 0;

    const attachRig = (rig: HeroRig, id: string) => {
      if (activeRig) {
        scene.remove(activeRig.root);
        disposeHeroRig(activeRig);
        activeRig = null;
      }
      rig.root.position.y = 0.03;
      rig.bodyGroup.rotation.y = currentYawRef.current;
      const baseScale = id === 'bastion' ? 1.15 : id === 'zephyr' ? 0.97 : 1.0;
      switchScaleRef.current = 0.96;
      rig.bodyGroup.scale.setScalar(baseScale * switchScaleRef.current);
      scene.add(rig.root);
      activeRig = rig;
    };

    const mountHero = (id: string) => {
      mountedHeroId = id;
      const seq = ++mountSeq;

      // Immediate mount when cached GLTF/GLB or procedural hero is ready synchronously
      if (!getRegisteredHeroModelConfig(id) || isHeroModelCached(id)) {
        const rig = buildHeroRig(id, 'A', true, shadowTex, { showRing: false, maxAnisotropy: maxAniso });
        attachRig(rig, id);
        return;
      }

      // Cold-start async load for registered GLB hero (never flashes old robot geometry)
      buildHeroRigAsync(id, 'A', true, shadowTex, { showRing: false, maxAnisotropy: maxAniso }).then(
        (rig) => {
          if (isDisposed || seq !== mountSeq) {
            disposeHeroRig(rig);
            return;
          }
          attachRig(rig, id);
        }
      );
    };
    mountHero(heroIdRef.current);

    // Ensure external manifest entries added after initial bundle also upgrade seamlessly
    preloadHeroManifest().then((manifest) => {
      if (isDisposed) return;
      const currentId = heroIdRef.current;
      if (manifest[currentId] && activeRig && !activeRig.isGlb) {
        mountHero(currentId);
      }
    });

      if (isSoftwareGl) {
        renderer.render(scene, camera);
      } else {
        renderer.render(scene, camera);
      }
      setSceneReady(true);

      const onResize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const resizeObs = new ResizeObserver(onResize);
      resizeObs.observe(container);

      let lastTime = performance.now();
      let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      frameId = window.setTimeout(cb, 33);
    };

    const tick = () => {
      if (isDisposed) return;

      if (document.visibilityState === 'hidden') {
        lastTime = performance.now();
        frameId = window.setTimeout(tick, 250);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (heroIdRef.current !== mountedHeroId) {
        mountHero(heroIdRef.current);
      }

      if (!contextLost) {
        if (activeRig) {
          // Manual drag inertia ONLY when interactive (Home stays static in default stance)
          if (interactiveRef.current && !isDraggingRef.current && Math.abs(angularVelRef.current) > 0.001) {
            targetYawRef.current += angularVelRef.current * dt;
            angularVelRef.current *= Math.exp(-5.2 * dt);
          }
          currentYawRef.current = THREE.MathUtils.damp(currentYawRef.current, targetYawRef.current, 12, dt);
          activeRig.bodyGroup.rotation.y = currentYawRef.current;

          // Smooth scale settle on hero change
          switchScaleRef.current = THREE.MathUtils.damp(switchScaleRef.current, 1, 14, dt);
          const baseScale = mountedHeroId === 'bastion' ? 1.15 : mountedHeroId === 'zephyr' ? 0.97 : 1.0;
          activeRig.bodyGroup.scale.setScalar(baseScale * switchScaleRef.current);

          if (previewAttackTimerRef.current > 0) {
            previewAttackTimerRef.current = Math.max(0, previewAttackTimerRef.current - dt);
          }
          animateShowcaseRig(activeRig, elapsed, dt, previewAttackTimerRef.current);
        }

        // Smooth continuous zoom interpolation (0 = Full Body, 1 = Upper-Body Close-Up)
        currentZoomFactorRef.current = THREE.MathUtils.damp(
          currentZoomFactorRef.current,
          targetZoomFactorRef.current,
          8.5,
          dt
        );
        const zf = currentZoomFactorRef.current;
        const narrowBoost = camera.aspect < 1.1 ? 0.45 : 0;
        const targetZ = THREE.MathUtils.lerp(4.45, 2.22, zf) + narrowBoost;
        const targetY = THREE.MathUtils.lerp(1.38, 1.56, zf);
        const targetLookY = THREE.MathUtils.lerp(0.98, 1.42, zf);

        camZ = THREE.MathUtils.damp(camZ, targetZ, 9, dt);
        camY = THREE.MathUtils.damp(camY, targetY, 9, dt);
        lookY = THREE.MathUtils.damp(lookY, targetLookY, 9, dt);

        camera.position.set(0, camY, camZ);
        camera.lookAt(0, lookY, 0);

        // Transform-only ambient mote drift (zero per-frame CPU BufferAttribute uploads)
        motes.rotation.y = elapsed * 0.055;
        motes.position.y = Math.sin(elapsed * 0.45) * 0.08;

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

      frameId = requestAnimationFrame(tick);

      cleanupFn = () => {
        resizeObs.disconnect();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        if (activeRig) disposeHeroRig(activeRig);
        shadowTex.dispose();
        deckTex.dispose();
        pmremTex?.dispose();
        particleGeo.dispose();
        particleMat.dispose();
        pedestalGroup.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.geometry.dispose();
            (m.material as THREE.Material).dispose();
          }
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      isDisposed = true;
      cancelAnimationFrame(initRafId);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      cleanupFn();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || activePointerRef.current !== null) return;
    activePointerRef.current = e.pointerId;
    isDraggingRef.current = true;
    lastPointerXRef.current = e.clientX;
    angularVelRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if capture unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || activePointerRef.current !== e.pointerId) return;
    const dx = e.clientX - lastPointerXRef.current;
    lastPointerXRef.current = e.clientX;
    const deltaAngle = dx * 0.011;
    targetYawRef.current += deltaAngle;
    angularVelRef.current = deltaAngle * 35;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    activePointerRef.current = null;
    isDraggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!interactive) return;
    targetZoomFactorRef.current = THREE.MathUtils.clamp(
      targetZoomFactorRef.current - e.deltaY * 0.0014,
      0,
      1
    );
  };

  if (webglFailed) {
    return (
      <div className={`flex items-center justify-center bg-[#090B0F] text-xs text-slate-400 ${className}`}>
        Pratinjau 3D tidak tersedia pada perangkat ini.
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onWheel={handleWheel}
      style={{ touchAction: interactive ? 'none' : 'auto' }}
      className={`relative w-full h-full select-none transition-opacity duration-200 ${
        sceneReady ? 'opacity-100' : 'opacity-0'
      } ${interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'} ${className}`}
    />
  );
};
