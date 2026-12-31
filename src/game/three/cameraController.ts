import * as THREE from 'three';
import { getGroundHeightAtWorld } from '../survivalWorld';
import { CameraMode, FighterEntity } from '../types';
import { ArenaColliderBox, toWorldX, toWorldZ } from './arenaEnvironment';
import { ArenaMap } from '../types';

const _rayOrigin = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export function getCameraForward2D(yaw: number): { x: number; z: number; angle: number } {
  const x = -Math.sin(yaw);
  const z = -Math.cos(yaw);
  return { x, z, angle: Math.atan2(z, x) };
}

/**
 * Converts screen-relative joystick/WASD input (rawX right, rawY down/back)
 * into world physics X/Y movement aligned with the active Third-Person camera yaw.
 */
export function screenInputToWorldMove(
  rawX: number,
  rawY: number,
  yaw: number
): { moveX: number; moveY: number } {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const forwardAmt = -rawY;
  const rightAmt = rawX;

  return {
    moveX: fwdX * forwardAmt + rightX * rightAmt,
    moveY: fwdZ * forwardAmt + rightZ * rightAmt,
  };
}

function intersectRayAabb(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  maxDist: number,
  box: ArenaColliderBox,
  pad = 0.34
): number | null {
  const minX = box.minX - pad;
  const maxX = box.maxX + pad;
  const minY = box.minY - pad;
  const maxY = box.maxY + pad;
  const minZ = box.minZ - pad;
  const maxZ = box.maxZ + pad;

  let tMin = 0;
  let tMax = maxDist;

  // X slab
  if (Math.abs(dir.x) < 1e-6) {
    if (origin.x < minX || origin.x > maxX) return null;
  } else {
    const inv = 1 / dir.x;
    let t1 = (minX - origin.x) * inv;
    let t2 = (maxX - origin.x) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(dir.y) < 1e-6) {
    if (origin.y < minY || origin.y > maxY) return null;
  } else {
    const inv = 1 / dir.y;
    let t1 = (minY - origin.y) * inv;
    let t2 = (maxY - origin.y) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(dir.z) < 1e-6) {
    if (origin.z < minZ || origin.z > maxZ) return null;
  } else {
    const inv = 1 / dir.z;
    let t1 = (minZ - origin.z) * inv;
    let t2 = (maxZ - origin.z) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin > 0.05 && tMin <= maxDist ? tMin : null;
}

export class ArenaCameraController {
  private mode: CameraMode = 'tactical';

  // Tactical isometric follow state
  private tacTargetX = 0;
  private tacTargetZ = 0;
  private tacInitialized = false;

  // Third-person GTA follow state
  public yaw = -Math.PI / 2; // faces +X spawn direction
  public pitch = 0.27;
  public distance = 5.4;

  private smoothYaw = -Math.PI / 2;
  private smoothPitch = 0.27;
  private smoothDistance = 5.4;
  private safeDistance = 5.4;
  private tpTargetX = 0;
  private tpTargetY = 1.35;
  private tpTargetZ = 0;
  private tpInitialized = false;

  public setMode(mode: CameraMode, fighterAngle?: number) {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'third_person') {
      if (typeof fighterAngle === 'number') {
        this.resetBehindAngle(fighterAngle);
      }
      this.tpInitialized = false;
    } else {
      this.tacInitialized = false;
    }
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public resetBehindAngle(fighterAngle: number) {
    const nextYaw = -fighterAngle - Math.PI / 2;
    this.yaw = nextYaw;
    this.smoothYaw = nextYaw;
    this.pitch = 0.27;
    this.smoothPitch = 0.27;
  }

  public rotate(deltaYawRad: number, deltaPitchRad: number) {
    this.yaw -= deltaYawRad;
    this.pitch = THREE.MathUtils.clamp(this.pitch + deltaPitchRad, -0.14, 0.88);
  }

  public zoom(deltaDistance: number) {
    this.distance = THREE.MathUtils.clamp(this.distance + deltaDistance, 3.3, 9.2);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    arena: ArenaMap,
    targetFighter: FighterEntity | null,
    colliders: ArenaColliderBox[],
    dt: number,
    isLocal2P: boolean,
    overrideGroundY?: number
  ): { targetX: number; targetY: number; targetZ: number } {
    const effectiveMode: CameraMode = isLocal2P ? 'tactical' : this.mode;

    let rawX = 0;
    let rawZ = 0;
    let rawZOffset = 0;
    if (targetFighter) {
      rawX = toWorldX(targetFighter.x, arena);
      rawZ = toWorldZ(targetFighter.y, arena);
      rawZOffset = targetFighter.z ?? 0;
    }
    const groundY = overrideGroundY ?? getGroundHeightAtWorld(arena.id, rawX, rawZ);
    const charY = groundY + rawZOffset;

    if (effectiveMode === 'tactical') {
      if (!this.tacInitialized) {
        this.tacTargetX = rawX;
        this.tacTargetZ = rawZ;
        this.tacInitialized = true;
      } else {
        this.tacTargetX = THREE.MathUtils.damp(this.tacTargetX, rawX, 11.5, dt);
        this.tacTargetZ = THREE.MathUtils.damp(this.tacTargetZ, rawZ, 11.5, dt);
      }

      const targetFov = 42;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
        camera.updateProjectionMatrix();
      }

      const aspectScale = camera.aspect < 1.5 ? 1.15 : 1.0;
      const modeScale = isLocal2P ? 1.25 : 1.0;
      const camHeight = 16.8 * aspectScale * modeScale;
      const camBack = 13.8 * aspectScale * modeScale;

      camera.position.set(this.tacTargetX, charY + camHeight, this.tacTargetZ + camBack);
      camera.lookAt(this.tacTargetX, charY + 0.7, this.tacTargetZ);
      return { targetX: this.tacTargetX, targetY: charY, targetZ: this.tacTargetZ };
    }

    // --- GTA-Style Third-Person Camera ---
    const pivotYTarget = charY + 1.32;
    if (!this.tpInitialized) {
      this.tpTargetX = rawX;
      this.tpTargetY = pivotYTarget;
      this.tpTargetZ = rawZ;
      this.smoothYaw = this.yaw;
      this.smoothPitch = this.pitch;
      this.smoothDistance = this.distance;
      this.safeDistance = this.distance;
      this.tpInitialized = true;
    } else {
      this.tpTargetX = THREE.MathUtils.damp(this.tpTargetX, rawX, 16, dt);
      this.tpTargetY = THREE.MathUtils.damp(this.tpTargetY, pivotYTarget, 14, dt);
      this.tpTargetZ = THREE.MathUtils.damp(this.tpTargetZ, rawZ, 16, dt);
      this.smoothYaw = THREE.MathUtils.damp(this.smoothYaw, this.yaw, 18, dt);
      this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, this.pitch, 18, dt);
      this.smoothDistance = THREE.MathUtils.damp(this.smoothDistance, this.distance, 12, dt);
    }

    const targetFov = 54;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
      camera.updateProjectionMatrix();
    }

    const fwdX = -Math.sin(this.smoothYaw);
    const fwdZ = -Math.cos(this.smoothYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    // Subtle right-shoulder offset so full hero silhouette remains clearly framed
    const shoulderOffset = 0.36 * (this.smoothDistance / 5.4);
    const lookX = this.tpTargetX + rightX * shoulderOffset;
    const lookY = this.tpTargetY;
    const lookZ = this.tpTargetZ + rightZ * shoulderOffset;

    const horiz = Math.cos(this.smoothPitch) * this.smoothDistance;
    const vert = Math.sin(this.smoothPitch) * this.smoothDistance;

    _rayOrigin.set(lookX, lookY, lookZ);
    _desiredPos.set(
      lookX - fwdX * horiz,
      lookY + vert,
      lookZ - fwdZ * horiz
    );

    _rayDir.subVectors(_desiredPos, _rayOrigin);
    const desiredLen = _rayDir.length() || 1;
    _rayDir.divideScalar(desiredLen);

    let minAllowedDist = desiredLen;
    for (let i = 0; i < colliders.length; i++) {
      const hit = intersectRayAabb(_rayOrigin, _rayDir, desiredLen, colliders[i], 0.36);
      if (hit !== null && hit < minAllowedDist) {
        minAllowedDist = Math.max(1.35, hit - 0.12);
      }
    }

    // Ground terrain clearance so low camera angles never sink into hills
    const testGroundY = getGroundHeightAtWorld(arena.id, _desiredPos.x, _desiredPos.z);
    if (_desiredPos.y < testGroundY + 0.48) {
      const dy = _rayDir.y;
      if (dy < -0.02) {
        const clampedT = (testGroundY + 0.48 - _rayOrigin.y) / dy;
        if (clampedT > 1.25 && clampedT < minAllowedDist) {
          minAllowedDist = clampedT;
        }
      }
    }

    // Fast retract on obstacle, smooth relax back out
    const retractSpeed = minAllowedDist < this.safeDistance ? 24 : 7.5;
    this.safeDistance = THREE.MathUtils.damp(this.safeDistance, minAllowedDist, retractSpeed, dt);

    const finalX = _rayOrigin.x + _rayDir.x * this.safeDistance;
    const finalGroundY = getGroundHeightAtWorld(arena.id, finalX, _rayOrigin.z + _rayDir.z * this.safeDistance);
    const finalY = Math.max(finalGroundY + 0.45, _rayOrigin.y + _rayDir.y * this.safeDistance);
    const finalZ = _rayOrigin.z + _rayDir.z * this.safeDistance;

    camera.position.set(finalX, finalY, finalZ);
    // Look slightly ahead along camera forward direction for natural GTA framing
    _lookTarget.set(
      lookX + fwdX * 1.4,
      lookY - 0.14,
      lookZ + fwdZ * 1.4
    );
    camera.lookAt(_lookTarget);

    return { targetX: this.tpTargetX, targetY: charY, targetZ: this.tpTargetZ };
  }
}
