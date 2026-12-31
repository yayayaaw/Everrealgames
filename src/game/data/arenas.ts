import { SURVIVAL_WORLD_ID, SURVIVAL_WORLD_MAP } from '../survivalWorld';
import { ArenaMap } from '../types';

export const ARENAS: ArenaMap[] = [
  {
    id: 'obsidian_core',
    name: 'Obsidian Core',
    subtitle: 'Citadel Tiga Jalur',
    description: 'Arena simetris dengan 4 pilar pelindung, titik heal sayap, dan Power Rune di tengah.',
    width: 1680,
    height: 1020,
    floorColor: '#0D1016',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    accentColor: '#CBD5E1',
    wallColor: '#1E2530',
    obstacles: [
      // Four symmetrical tactical pillars
      { x: 470, y: 240, w: 90, h: 150, type: 'pillar' },
      { x: 470, y: 630, w: 90, h: 150, type: 'pillar' },
      { x: 1120, y: 240, w: 90, h: 150, type: 'pillar' },
      { x: 1120, y: 630, w: 90, h: 150, type: 'pillar' },
      // Mid cover blocks
      { x: 785, y: 170, w: 110, h: 70, type: 'wall' },
      { x: 785, y: 780, w: 110, h: 70, type: 'wall' },
    ],
    teamASpawns: [
      { x: 140, y: 510 },
      { x: 180, y: 360 },
      { x: 180, y: 660 },
    ],
    teamBSpawns: [
      { x: 1540, y: 510 },
      { x: 1500, y: 360 },
      { x: 1500, y: 660 },
    ],
    healPads: [
      { x: 840, y: 95, radius: 36 },
      { x: 840, y: 925, radius: 36 },
    ],
    powerRunePos: { x: 840, y: 510 },
    speedPads: [
      { x: 660, y: 510, radius: 38 },
      { x: 1020, y: 510, radius: 38 },
    ],
    turrets: [
      { team: 'A', x: 310, y: 510, maxHp: 1400 },
      { team: 'B', x: 1370, y: 510, maxHp: 1400 },
    ],
  },
  {
    id: 'titanium_foundry',
    name: 'Titanium Foundry',
    subtitle: 'Kompleks Industri Taktis',
    description: 'Koridor baja rapat dengan ventilasi bahaya berkala dan zona akselerasi di tengah.',
    width: 1600,
    height: 980,
    floorColor: '#101114',
    gridColor: 'rgba(203, 213, 225, 0.07)',
    accentColor: '#F59E0B',
    wallColor: '#252932',
    obstacles: [
      { x: 390, y: 390, w: 75, h: 200, type: 'wall' },
      { x: 1135, y: 390, w: 75, h: 200, type: 'wall' },
      { x: 640, y: 210, w: 120, h: 65, type: 'pillar' },
      { x: 840, y: 210, w: 120, h: 65, type: 'pillar' },
      { x: 640, y: 705, w: 120, h: 65, type: 'pillar' },
      { x: 840, y: 705, w: 120, h: 65, type: 'pillar' },
      // Hazard steam vents
      { x: 620, y: 455, w: 70, h: 70, type: 'hazard' },
      { x: 910, y: 455, w: 70, h: 70, type: 'hazard' },
    ],
    teamASpawns: [
      { x: 130, y: 490 },
      { x: 160, y: 320 },
      { x: 160, y: 660 },
    ],
    teamBSpawns: [
      { x: 1470, y: 490 },
      { x: 1440, y: 320 },
      { x: 1440, y: 660 },
    ],
    healPads: [
      { x: 800, y: 110, radius: 36 },
      { x: 800, y: 870, radius: 36 },
    ],
    powerRunePos: { x: 800, y: 490 },
    speedPads: [
      { x: 800, y: 350, radius: 40 },
      { x: 800, y: 630, radius: 40 },
    ],
    turrets: [
      { team: 'A', x: 270, y: 490, maxHp: 1450 },
      { team: 'B', x: 1330, y: 490, maxHp: 1450 },
    ],
  },
  {
    id: 'cryo_rift',
    name: 'Cryo Rift',
    subtitle: 'Sirkuit Terbuka Jarak Jauh',
    description: 'Medan terbuka bersalju abu-abu dengan jalur flank cepat dan duel jarak jauh intens.',
    width: 1740,
    height: 1040,
    floorColor: '#0A0E14',
    gridColor: 'rgba(148, 163, 184, 0.09)',
    accentColor: '#94A3B8',
    wallColor: '#1A2433',
    obstacles: [
      { x: 540, y: 180, w: 80, h: 120, type: 'pillar' },
      { x: 540, y: 740, w: 80, h: 120, type: 'pillar' },
      { x: 1120, y: 180, w: 80, h: 120, type: 'pillar' },
      { x: 1120, y: 740, w: 80, h: 120, type: 'pillar' },
      { x: 830, y: 340, w: 80, h: 80, type: 'pillar' },
      { x: 830, y: 620, w: 80, h: 80, type: 'pillar' },
    ],
    teamASpawns: [
      { x: 140, y: 520 },
      { x: 180, y: 360 },
      { x: 180, y: 680 },
    ],
    teamBSpawns: [
      { x: 1600, y: 520 },
      { x: 1560, y: 360 },
      { x: 1560, y: 680 },
    ],
    healPads: [
      { x: 870, y: 120, radius: 38 },
      { x: 870, y: 920, radius: 38 },
    ],
    powerRunePos: { x: 870, y: 520 },
    speedPads: [
      { x: 460, y: 520, radius: 42 },
      { x: 1280, y: 520, radius: 42 },
    ],
    turrets: [
      { team: 'A', x: 310, y: 520, maxHp: 1350 },
      { team: 'B', x: 1430, y: 520, maxHp: 1350 },
    ],
  },
];

export function getArenaById(id: string): ArenaMap {
  if (id === SURVIVAL_WORLD_ID) return SURVIVAL_WORLD_MAP;
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}
