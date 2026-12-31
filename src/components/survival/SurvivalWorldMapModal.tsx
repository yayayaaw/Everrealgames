import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, MapPin, Minus, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import {
  classifySurvivalBiome,
  getBiomeDisplayName,
  getRiverCenterX,
  getRiverHalfWidth,
  LAKE_CENTER_X,
  LAKE_CENTER_Z,
  LAKE_RADIUS_X,
  LAKE_RADIUS_Z,
  SURVIVAL_WORLD_HALF_EXTENT,
} from '../../game/survival/biomes';
import { SurvivalWorldState } from '../../game/survival/types';

interface SurvivalWorldMapModalProps {
  state: SurvivalWorldState;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  onToggleMarker: (wx: number, wz: number) => void;
  onClose: () => void;
}

const TERRAIN_CACHE_PX = 720;

export const SurvivalWorldMapModal: React.FC<SurvivalWorldMapModalProps> = ({
  state,
  playerX,
  playerZ,
  playerAngle,
  onToggleMarker,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.1);
  const [pan, setPan] = useState<{ x: number; z: number }>({ x: playerX, z: playerZ });
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number; moved: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
    moved: 0,
  });

  // Pre-render static world biomes, river, lake, and grid to an offscreen canvas once
  const terrainCache = useMemo(() => {
    const off = document.createElement('canvas');
    off.width = TERRAIN_CACHE_PX;
    off.height = TERRAIN_CACHE_PX;
    const octx = off.getContext('2d');
    if (!octx) return off;

    const half = SURVIVAL_WORLD_HALF_EXTENT;
    const toOff = (wx: number, wz: number) => ({
      x: ((wx + half) / (half * 2)) * TERRAIN_CACHE_PX,
      y: ((wz + half) / (half * 2)) * TERRAIN_CACHE_PX,
    });
    const pxPerMeter = TERRAIN_CACHE_PX / (half * 2);

    octx.fillStyle = '#213621';
    octx.fillRect(0, 0, TERRAIN_CACHE_PX, TERRAIN_CACHE_PX);

    // Forest North & East Zones
    octx.fillStyle = '#182b18';
    octx.fillRect(0, 0, TERRAIN_CACHE_PX * 0.72, TERRAIN_CACHE_PX * 0.38);

    // Homestead clearing
    const hs = toOff(0, 0);
    octx.fillStyle = '#33522b';
    octx.beginPath();
    octx.arc(hs.x, hs.y, 26 * pxPerMeter, 0, Math.PI * 2);
    octx.fill();

    // Pasture zone
    const pas = toOff(58, 52);
    octx.fillStyle = '#3c5e2f';
    octx.beginPath();
    octx.arc(pas.x, pas.y, 40 * pxPerMeter, 0, Math.PI * 2);
    octx.fill();

    // Mountain zone
    const mtn = toOff(118, -96);
    octx.fillStyle = '#474c54';
    octx.beginPath();
    octx.arc(mtn.x, mtn.y, 48 * pxPerMeter, 0, Math.PI * 2);
    octx.fill();

    // River
    octx.strokeStyle = '#3684a3';
    octx.lineWidth = Math.max(4, getRiverHalfWidth(0) * 2 * pxPerMeter);
    octx.lineCap = 'round';
    octx.beginPath();
    for (let wz = -half; wz <= half; wz += 4) {
      const pt = toOff(getRiverCenterX(wz), wz);
      if (wz === -half) octx.moveTo(pt.x, pt.y);
      else octx.lineTo(pt.x, pt.y);
    }
    octx.stroke();

    // Lake
    const lk = toOff(LAKE_CENTER_X, LAKE_CENTER_Z);
    octx.fillStyle = '#2d7594';
    octx.beginPath();
    octx.ellipse(lk.x, lk.y, LAKE_RADIUS_X * pxPerMeter, LAKE_RADIUS_Z * pxPerMeter, 0, 0, Math.PI * 2);
    octx.fill();

    // Grid lines
    octx.strokeStyle = 'rgba(255,255,255,0.06)';
    octx.lineWidth = 1;
    for (let g = -150; g <= 150; g += 50) {
      const a = toOff(g, -half);
      const b = toOff(g, half);
      octx.beginPath();
      octx.moveTo(a.x, a.y);
      octx.lineTo(b.x, b.y);
      octx.stroke();

      const c = toOff(-half, g);
      const d = toOff(half, g);
      octx.beginPath();
      octx.moveTo(c.x, c.y);
      octx.lineTo(d.x, d.y);
      octx.stroke();
    }

    return off;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = SURVIVAL_WORLD_HALF_EXTENT;
    const scale = (Math.min(w, h) / (half * 2)) * zoom;

    const worldToScreen = (wx: number, wz: number) => ({
      x: w / 2 + (wx - pan.x) * scale,
      y: h / 2 + (wz - pan.z) * scale,
    });

    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, w, h);

    // Blit cached terrain
    const topL = worldToScreen(-half, -half);
    const sizePx = half * 2 * scale;
    ctx.drawImage(terrainCache, topL.x, topL.y, sizePx, sizePx);

    // Structures & Farm Plots
    for (const pl of state.plots) {
      const pt = worldToScreen(pl.x, pl.z);
      ctx.fillStyle = '#8b5e34';
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    for (const st of state.structures) {
      const pt = worldToScreen(st.x, st.z);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
    }

    // Fog-of-war unexplored grid
    const n = state.discoveredGridSize;
    const cellMeters = (half * 2) / n;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.78)';
    for (let gz = 0; gz < n; gz++) {
      for (let gx = 0; gx < n; gx++) {
        if (!state.discoveredGrid[gz * n + gx]) {
          const c = worldToScreen(-half + gx * cellMeters, -half + gz * cellMeters);
          const cs = cellMeters * scale;
          ctx.fillRect(c.x, c.y, Math.ceil(cs), Math.ceil(cs));
        }
      }
    }

    // Markers
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const mk of state.markers) {
      const pt = worldToScreen(mk.x, mk.z);
      const color =
        mk.kind === 'home'
          ? '#ffffff'
          : mk.kind === 'pin'
          ? '#fbbf24'
          : mk.kind === 'water'
          ? '#7dd3fc'
          : '#cbd5e1';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, mk.kind === 'home' || mk.kind === 'pin' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(9, 11, 15, 0.85)';
      const tw = ctx.measureText(mk.label).width + 10;
      ctx.fillRect(pt.x - tw / 2, pt.y - 22, tw, 15);
      ctx.fillStyle = color;
      ctx.fillText(mk.label, pt.x, pt.y - 11);
    }

    // Player cone & marker
    const pl = worldToScreen(playerX, playerZ);
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(playerAngle);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, -9);
    ctx.lineTo(22, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [terrainCache, state, playerX, playerZ, playerAngle, zoom, pan]);

  const handleCanvasClick = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((clientY - rect.top) / rect.height) * canvas.height;
    const half = SURVIVAL_WORLD_HALF_EXTENT;
    const scale = (Math.min(canvas.width, canvas.height) / (half * 2)) * zoom;
    const wx = pan.x + (cx - canvas.width / 2) / scale;
    const wz = pan.z + (cy - canvas.height / 2) / scale;
    if (Math.abs(wx) <= half && Math.abs(wz) <= half) {
      onToggleMarker(wx, wz);
    }
  };

  const exploredCount = state.discoveredGrid.filter(Boolean).length;
  const exploredPct = Math.round((exploredCount / state.discoveredGrid.length) * 100);
  const currentBiome = getBiomeDisplayName(classifySurvivalBiome(playerX, playerZ));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-5"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-4xl h-[90vh] flex flex-col rounded-2xl va-panel overflow-hidden"
      >
        <header className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-xl font-bold text-white leading-none">
              Peta Dunia Everreal Wilds
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">
              {currentBiome} · Terjelajahi <span className="font-mono-num text-slate-200">{exploredPct}%</span> · Ketuk peta untuk pasang/hapus Penanda
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Peta"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl va-btn-ghost text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="relative flex-1 min-h-0 overflow-hidden bg-[#080A0D]">
          <canvas
            ref={canvasRef}
            width={880}
            height={520}
            className="w-full h-full block cursor-crosshair"
            onPointerDown={(e) => {
              dragRef.current = {
                active: true,
                lastX: e.clientX,
                lastY: e.clientY,
                moved: 0,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              dragRef.current.moved += Math.hypot(dx, dy);
              setPan((prev) => ({
                x: Math.max(-160, Math.min(160, prev.x - dx / (2.4 * zoom))),
                z: Math.max(-160, Math.min(160, prev.z - dy / (2.4 * zoom))),
              }));
            }}
            onPointerUp={(e) => {
              if (!dragRef.current.active) return;
              const wasTap = dragRef.current.moved < 6;
              dragRef.current.active = false;
              if (wasTap) {
                handleCanvasClick(e.clientX, e.clientY);
              }
            }}
            onWheel={(e) => {
              setZoom((z) => Math.max(0.75, Math.min(2.8, z - e.deltaY * 0.0015)));
            }}
          />

          {/* Map Controls */}
          <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
            <button
              onClick={() => setZoom((z) => Math.min(2.8, z + 0.3))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg va-panel text-white hover:border-white/25"
              title="Perbesar"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.75, z - 0.3))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg va-panel text-white hover:border-white/25"
              title="Perkecil"
            >
              <Minus className="w-4 h-4" />
            </button>
            {state.homePos && (
              <button
                onClick={() => setPan({ x: state.homePos!.x, z: state.homePos!.z })}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg va-panel text-white hover:border-white/25"
                title="Pusatkan ke Rumah"
              >
                <Home className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setPan({ x: playerX, z: playerZ })}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg va-panel text-amber-300 hover:border-white/25"
              title="Pusatkan ke Posisi Saya"
            >
              <MapPin className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

