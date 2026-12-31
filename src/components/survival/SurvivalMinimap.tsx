import React, { useEffect, useRef } from 'react';
import {
  getRiverCenterX,
  getRiverHalfWidth,
  LAKE_CENTER_X,
  LAKE_CENTER_Z,
  LAKE_RADIUS_X,
  LAKE_RADIUS_Z,
  SURVIVAL_WORLD_HALF_EXTENT,
} from '../../game/survival/biomes';
import { SurvivalWorldState } from '../../game/survival/types';

interface SurvivalMinimapProps {
  state: SurvivalWorldState;
  playerX: number; // world meters
  playerZ: number; // world meters
  playerAngle: number; // radians
  onOpenFullMap: () => void;
}

export const SurvivalMinimap: React.FC<SurvivalMinimapProps> = ({
  state,
  playerX,
  playerZ,
  playerAngle,
  onOpenFullMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render static biome & water terrain once onto offscreen canvas for <0.3ms redraws
  const getBgLayer = (w: number, h: number): HTMLCanvasElement => {
    if (bgCanvasRef.current && bgCanvasRef.current.width === w && bgCanvasRef.current.height === h) {
      return bgCanvasRef.current;
    }
    const bg = document.createElement('canvas');
    bg.width = w;
    bg.height = h;
    const bctx = bg.getContext('2d')!;
    const half = SURVIVAL_WORLD_HALF_EXTENT;
    const toPx = (wx: number, wz: number) => ({
      x: ((wx + half) / (half * 2)) * w,
      y: ((wz + half) / (half * 2)) * h,
    });

    bctx.fillStyle = '#1b2b1d';
    bctx.fillRect(0, 0, w, h);

    // Subtle forest shading
    bctx.fillStyle = '#142216';
    bctx.fillRect(0, 0, w * 0.7, h * 0.36);

    // Pasture zone (SE)
    const pas = toPx(58, 52);
    bctx.fillStyle = '#2d4827';
    bctx.beginPath();
    bctx.arc(pas.x, pas.y, (38 / (half * 2)) * w, 0, Math.PI * 2);
    bctx.fill();

    // Mountain zone (NE)
    const mtn = toPx(118, -96);
    bctx.fillStyle = '#3d424b';
    bctx.beginPath();
    bctx.arc(mtn.x, mtn.y, (46 / (half * 2)) * w, 0, Math.PI * 2);
    bctx.fill();

    // River path
    bctx.strokeStyle = '#3682a1';
    bctx.lineWidth = Math.max(3, ((getRiverHalfWidth(0) * 2) / (half * 2)) * w);
    bctx.lineCap = 'round';
    bctx.beginPath();
    for (let wz = -half; wz <= half; wz += 12) {
      const pt = toPx(getRiverCenterX(wz), wz);
      if (wz === -half) bctx.moveTo(pt.x, pt.y);
      else bctx.lineTo(pt.x, pt.y);
    }
    bctx.stroke();

    // Lake
    const lk = toPx(LAKE_CENTER_X, LAKE_CENTER_Z);
    bctx.fillStyle = '#2e7290';
    bctx.beginPath();
    bctx.ellipse(
      lk.x,
      lk.y,
      (LAKE_RADIUS_X / (half * 2)) * w,
      (LAKE_RADIUS_Z / (half * 2)) * h,
      0,
      0,
      Math.PI * 2
    );
    bctx.fill();

    bgCanvasRef.current = bg;
    return bg;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = SURVIVAL_WORLD_HALF_EXTENT;
    const toPx = (wx: number, wz: number) => ({
      x: ((wx + half) / (half * 2)) * w,
      y: ((wz + half) / (half * 2)) * h,
    });

    // Blit cached static terrain in 1 drawImage call
    ctx.drawImage(getBgLayer(w, h), 0, 0);

    // Fog-of-war overlay on unexplored cells
    const n = state.discoveredGridSize;
    const cellW = w / n;
    const cellH = h / n;
    ctx.fillStyle = 'rgba(6, 8, 11, 0.72)';
    for (let gz = 0; gz < n; gz++) {
      for (let gx = 0; gx < n; gx++) {
        if (!state.discoveredGrid[gz * n + gx]) {
          ctx.fillRect(gx * cellW, gz * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }

    // Home marker & custom pins
    for (const mk of state.markers) {
      if (mk.kind !== 'home' && mk.kind !== 'pin') continue;
      const pt = toPx(mk.x, mk.z);
      ctx.fillStyle = mk.kind === 'home' ? '#f8fafc' : '#fbbf24';
      ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
    }

    // Player facing cone + marker
    const p = toPx(playerX, playerZ);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(playerAngle);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, -6.5);
    ctx.lineTo(15, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }, [state.discoveredGrid, state.discoveredGridSize, state.markers, playerX, playerZ, playerAngle]);

  return (
    <button
      onClick={onOpenFullMap}
      title="Buka Peta Dunia (M)"
      className="group relative w-[96px] h-[96px] sm:w-[112px] sm:h-[112px] rounded-xl border border-white/20 bg-[#0A0C10]/95 overflow-hidden shadow-xl hover:border-white/45 active:scale-[0.98] transition-[transform,border-color] shrink-0"
    >
      <canvas ref={canvasRef} width={120} height={120} className="w-full h-full block" />
      <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-mono-num font-bold text-white/60">
        U
      </span>
      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-semibold text-slate-200 border border-white/10">
        PETA
      </span>
    </button>
  );
};
