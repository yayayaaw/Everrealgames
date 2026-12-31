import React from 'react';
import { StructureKind } from '../../game/survival/types';

export const SurvivalItemIcon: React.FC<{ itemId: string; className?: string }> = ({
  itemId,
  className = 'w-5 h-5',
}) => {
  switch (itemId) {
    case 'tool_axe':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 5l5 5-3 3-5-5 3-3z" fill="currentColor" fillOpacity="0.22" />
          <path d="M5 19l9-9" />
          <path d="M14 5c2.5-1 4.8.2 5.5 2.5" />
        </svg>
      );
    case 'tool_hoe':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20L16 8" />
          <path d="M14 6l6 4-2 2.5-4-2.5" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'tool_hammer':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20l9-9" />
          <path d="M11 6l5-2 4 4-2 5-7-7z" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'tool_sickle':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 19l5-5" />
          <path d="M11 14c-1-4.5 2.5-9 8-9-1 4.5-3.5 8-8 9z" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case 'tool_spear':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20L17 7" />
          <polygon points="15,5 20,4 19,9" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'tool_water_flask':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 3h4v3l3.5 3.5a5.5 5.5 0 01-11 0L10 6V3z" fill="#38bdf8" fillOpacity="0.25" />
          <path d="M8 14h8" stroke="#7dd3fc" />
        </svg>
      );
    case 'mat_wood':
    case 'mat_plank':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="7" width="16" height="10" rx="2" fill="#b45309" fillOpacity="0.28" />
          <circle cx="8" cy="12" r="2" />
          <path d="M12 10h6M12 14h5" />
        </svg>
      );
    case 'mat_stone':
    case 'mat_flint':
    case 'mat_iron_ore':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon
            points="6,17 4,11 9,6 16,7 20,13 15,18"
            fill={itemId === 'mat_iron_ore' ? '#94a3b8' : '#64748b'}
            fillOpacity="0.32"
          />
          <path d="M9 6l3 6-6 5M12 12l8 1" />
        </svg>
      );
    case 'mat_leaves':
    case 'mat_grass':
    case 'mat_herb':
    case 'mat_fiber':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19c0-7 5-12 14-13-1 9-6 13-14 13z" fill="#22c55e" fillOpacity="0.24" />
          <path d="M5 19L15 9" />
        </svg>
      );
    case 'mat_wool':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M8 16a4 4 0 01-.5-7.9A5 5 0 0117 9a3.5 3.5 0 01-.5 7H8z" fill="#f8fafc" fillOpacity="0.28" />
        </svg>
      );
    case 'food_berry':
    case 'food_apple':
    case 'food_bread':
    case 'food_wheat':
    case 'food_milk':
    case 'food_egg':
    case 'food_herb_tea':
    case 'food_berry_jam':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle
            cx="12"
            cy="13"
            r="6"
            fill={itemId === 'food_milk' ? '#e2e8f0' : itemId === 'food_herb_tea' ? '#4ade80' : '#f59e0b'}
            fillOpacity="0.26"
          />
          <path d="M12 7c0-2 1.5-3 3-3" />
        </svg>
      );
    case 'seed_wheat':
    case 'seed_berry':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <ellipse cx="9" cy="14" rx="2.5" ry="4" transform="rotate(-25 9 14)" fill="#eab308" fillOpacity="0.3" />
          <ellipse cx="15" cy="10" rx="2.5" ry="4" transform="rotate(20 15 10)" fill="#84cc16" fillOpacity="0.3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 5l5-2 5 2 3 4-3 2v8H7v-8L4 9l3-4z" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );
  }
};

export const SurvivalStructureIcon: React.FC<{ kind: StructureKind; className?: string }> = ({
  kind,
  className = 'w-4 h-4',
}) => {
  switch (kind) {
    case 'foundation':
    case 'floor':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,4 21,9 12,14 3,9" fill="currentColor" fillOpacity="0.2" />
          <path d="M3 13l9 5 9-5" />
        </svg>
      );
    case 'wall':
    case 'wall_window':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4" y="5" width="16" height="14" rx="1" fill="currentColor" fillOpacity="0.18" />
          {kind === 'wall_window' ? (
            <rect x="8" y="8" width="8" height="7" fill="#93c5fd" fillOpacity="0.3" />
          ) : (
            <path d="M4 12h16M12 5v7M8 12v7M16 12v7" />
          )}
        </svg>
      );
    case 'doorway':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M5 20V5h14v15" />
          <rect x="9" y="8" width="6" height="12" fill="currentColor" fillOpacity="0.22" />
          <circle cx="13.5" cy="14" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'roof':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="12,4 22,14 2,14" fill="currentColor" fillOpacity="0.22" />
          <path d="M5 14v5h14v-5" />
        </svg>
      );
    case 'stairs':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 19h16v-4h-4v-4h-4V7H8" />
        </svg>
      );
    case 'bed':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 18v-7h18v7M3 15h18M7 11V8h5v3" />
        </svg>
      );
    case 'campfire':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 4c2 3 4 5 4 8a4 4 0 11-8 0c0-2 1.5-4 4-8z" fill="#fb923c" fillOpacity="0.3" />
          <path d="M5 19l14-2M5 17l14 2" />
        </svg>
      );
    case 'lamp':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M9 18h6M10 21h4M12 3a5 5 0 013.5 8.5c-.8.8-1.5 1.8-1.5 3.5h-4c0-1.7-.7-2.7-1.5-3.5A5 5 0 0112 3z" fill="#fde047" fillOpacity="0.26" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" fillOpacity="0.18" />
          <path d="M5 12h14M12 5v14" />
        </svg>
      );
  }
};
