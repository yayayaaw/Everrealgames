import React, { useEffect, useRef } from 'react';
import { ArrowUp, Crosshair, Flame, Shield, Zap } from 'lucide-react';
import { HeroDefinition } from '../game/types';

interface SkillControlsProps {
  hero: HeroDefinition;
  scale?: number;
  compact?: boolean;
  survivalMode?: boolean;
  skill1Cd: number;
  ultCd: number;
  dashCd: number;
  dashCharges: number;
  onAction: (action: 'attack' | 'skill1' | 'ultimate' | 'dash' | 'jump', pressed: boolean) => void;
}

export const SkillControls: React.FC<SkillControlsProps> = ({
  hero,
  scale = 1,
  compact = false,
  survivalMode = false,
  skill1Cd,
  ultCd,
  dashCd,
  dashCharges,
  onAction,
}) => {
  const atkSize = (compact ? 58 : 74) * scale;
  const subSize = (compact ? 44 : 54) * scale;
  const activePointersRef = useRef<Record<'attack' | 'skill1' | 'ultimate' | 'dash' | 'jump', number | null>>({
    attack: null,
    skill1: null,
    ultimate: null,
    dash: null,
    jump: null,
  });
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  useEffect(() => {
    const releaseAll = () => {
      (['attack', 'skill1', 'ultimate', 'dash', 'jump'] as const).forEach((act) => {
        if (activePointersRef.current[act] !== null) {
          activePointersRef.current[act] = null;
          onActionRef.current(act, false);
        }
      });
    };
    window.addEventListener('blur', releaseAll);
    return () => window.removeEventListener('blur', releaseAll);
  }, []);

  const bindTouch = (action: 'attack' | 'skill1' | 'ultimate' | 'dash' | 'jump') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      activePointersRef.current[action] = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
      onAction(action, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current[action] !== e.pointerId) return;
      e.preventDefault();
      activePointersRef.current[action] = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      onAction(action, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current[action] !== e.pointerId) return;
      activePointersRef.current[action] = null;
      onAction(action, false);
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current[action] !== e.pointerId) return;
      activePointersRef.current[action] = null;
      onAction(action, false);
    },
  });

  const renderSkillButton = (
    action: 'skill1' | 'ultimate' | 'dash',
    label: string,
    cd: number,
    maxCd: number,
    icon: React.ReactNode,
    highlightClass: string,
    extraBadge?: string
  ) => {
    const onCooldown = cd > 0.05 && !(action === 'dash' && dashCharges > 0);
    const pct = maxCd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;

    return (
      <button
        type="button"
        {...bindTouch(action)}
        style={{ width: subSize, height: subSize, touchAction: 'none' }}
        className={`relative rounded-full border flex flex-col items-center justify-center transition-transform active:scale-95 select-none ${
          onCooldown
            ? 'border-white/10 bg-[#0B0D11]/90 text-slate-500'
            : `${highlightClass} text-white shadow-lg`
        }`}
      >
        {onCooldown && (
          <div
            style={{ height: `${pct}%` }}
            className="absolute bottom-0 left-0 right-0 rounded-full bg-black/70 pointer-events-none"
          />
        )}
        <div className="relative z-10 flex flex-col items-center pointer-events-none">
          {onCooldown ? (
            <span className="font-mono-num text-xs font-bold text-slate-200">
              {cd.toFixed(1)}
            </span>
          ) : (
            <>
              {icon}
              <span className="text-[9px] font-semibold tracking-tight mt-0.5 leading-none">
                {label}
              </span>
            </>
          )}
        </div>
        {extraBadge && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-200 text-slate-950 font-mono-num text-[10px] font-bold flex items-center justify-center pointer-events-none">
            {extraBadge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className="relative select-none"
      style={{
        width: compact ? 155 * scale : 200 * scale,
        height: compact ? 140 * scale : 178 * scale,
        touchAction: 'none',
      }}
    >
      {/* Dash (bottom-left of cluster) */}
      <div className="absolute bottom-1 left-0">
        {renderSkillButton(
          'dash',
          'DASH',
          dashCd,
          hero.skills.dash.cooldown,
          <Zap className="w-4 h-4 text-slate-200" />,
          'border-white/25 bg-[#161920]/95 hover:bg-[#222630]',
          hero.id === 'zephyr' ? String(dashCharges) : undefined
        )}
      </div>

      {/* Skill 1 (top-left arc) */}
      <div className="absolute top-5 left-4">
        {renderSkillButton(
          'skill1',
          'SKILL',
          skill1Cd,
          hero.skills.skill1.cooldown,
          <Shield className="w-4 h-4 text-slate-100" />,
          'border-slate-300/45 bg-[#1B2029]/95 hover:bg-[#262C38]'
        )}
      </div>

      {/* Ultimate (top-right arc) */}
      <div className="absolute top-0 right-2">
        {renderSkillButton(
          'ultimate',
          'ULTI',
          ultCd,
          hero.skills.ultimate.cooldown,
          <Flame className="w-4 h-4 text-amber-300" />,
          'border-amber-400/50 bg-[#1F1A12]/95 hover:bg-[#2C2418]'
        )}
      </div>

      {/* Jump button (Survival open-world exploration) */}
      {survivalMode && (
        <div className="absolute -left-14 bottom-1">
          <button
            type="button"
            {...bindTouch('jump')}
            style={{ width: subSize, height: subSize, touchAction: 'none' }}
            className="rounded-full border border-white/25 bg-[#161920]/95 hover:bg-[#222630] text-white shadow-lg flex flex-col items-center justify-center active:scale-95 select-none"
          >
            <ArrowUp className="w-4 h-4 text-slate-100 pointer-events-none" />
            <span className="text-[9px] font-semibold tracking-tight mt-0.5 leading-none pointer-events-none">
              LOMPAT
            </span>
          </button>
        </div>
      )}

      {/* Basic Attack (primary bottom-right thumb anchor) */}
      <button
        type="button"
        {...bindTouch('attack')}
        style={{ width: atkSize, height: atkSize, touchAction: 'none' }}
        className="absolute bottom-0 right-0 rounded-full border-2 border-slate-200/80 bg-gradient-to-b from-[#2A2F3A] to-[#12151B] text-white shadow-xl active:scale-92 transition-transform flex flex-col items-center justify-center select-none"
      >
        <Crosshair className="w-6 h-6 text-slate-100 pointer-events-none" />
        <span className="text-[10px] font-bold tracking-wider mt-0.5 pointer-events-none">SERANG</span>
      </button>
    </div>
  );
};
