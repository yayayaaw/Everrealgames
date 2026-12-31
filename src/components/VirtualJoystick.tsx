import React, { useEffect, useRef, useState } from 'react';

interface VirtualJoystickProps {
  sizeScale?: number;
  label?: string;
  accentColor?: string;
  compact?: boolean;
  onChange: (vx: number, vy: number) => void;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  sizeScale = 1,
  label,
  accentColor = '#E2E8F0',
  compact = false,
  onChange,
}) => {
  const baseRadius = (compact ? 42 : 54) * sizeScale;
  const hitRadius = baseRadius + 18;
  const knobRadius = (compact ? 18 : 23) * sizeScale;
  const [active, setActive] = useState(false);

  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setKnobTransform = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobTransform(0, 0);
    onChangeRef.current(0, 0);
  };

  useEffect(() => {
    const onBlur = () => {
      if (pointerIdRef.current !== null) resetStick();
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const maxDist = Math.max(12, baseRadius - knobRadius * 0.35);

    let clampedX = dx;
    let clampedY = dy;
    if (dist > maxDist && dist > 0) {
      clampedX = (dx / dist) * maxDist;
      clampedY = (dy / dist) * maxDist;
    }

    // Zero-latency direct compositor update on the thumb knob
    setKnobTransform(clampedX, clampedY);

    const rawNorm = Math.min(1, dist / maxDist);
    if (rawNorm < 0.05) {
      onChangeRef.current(0, 0);
    } else {
      const scaledNorm = (rawNorm - 0.05) / 0.95;
      const ang = Math.atan2(dy, dx);
      onChangeRef.current(Math.cos(ang) * scaledNorm, Math.sin(ang) * scaledNorm);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    pointerIdRef.current = e.pointerId;
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      centerRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
    setActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    resetStick();
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      style={{
        width: hitRadius * 2,
        height: hitRadius * 2,
        touchAction: 'none',
      }}
      className="relative flex items-center justify-center select-none cursor-pointer"
    >
      <div
        style={{ width: baseRadius * 2, height: baseRadius * 2 }}
        className={`relative flex items-center justify-center rounded-full border transition-colors pointer-events-none ${
          active
            ? 'border-slate-300/50 bg-[#0C0E13]/85'
            : 'border-white/15 bg-[#0A0C10]/65'
        }`}
      >
        <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
        {label && (
          <span className="absolute -top-5 text-[10px] font-semibold tracking-wider text-slate-300 pointer-events-none">
            {label}
          </span>
        )}
        <div
          ref={knobRef}
          style={{
            width: knobRadius * 2,
            height: knobRadius * 2,
            transform: 'translate3d(0px, 0px, 0)',
            borderColor: active ? accentColor : 'rgba(203, 213, 225, 0.45)',
            backgroundColor: active ? 'rgba(226, 232, 240, 0.25)' : 'rgba(30, 34, 42, 0.92)',
          }}
          className="rounded-full border-2 shadow-lg pointer-events-none flex items-center justify-center will-change-transform"
        >
          <div className="w-2.5 h-2.5 rounded-full bg-white/85" />
        </div>
      </div>
    </div>
  );
};
