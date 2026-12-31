export type ScreenId =
  | 'menu'
  | 'modes'
  | 'characters'
  | 'arenas'
  | 'lobby'
  | 'arena'
  | 'results'
  | 'settings';

export type GameModeId = 'solo_1v1' | 'solo_3v3' | 'pvp_p2p' | 'local_2p' | 'survival';
export type BotDifficulty = 'easy' | 'normal' | 'hard';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type LocalLayoutMode = 'split' | 'tabletop';
export type CameraMode = 'tactical' | 'third_person';

export type HeroRole = 'Fighter' | 'Marksman' | 'Tank' | 'Mage' | 'Assassin';

export interface SkillDefinition {
  name: string;
  description: string;
  cooldown: number; // seconds
  range: number;
  damageMultiplier: number;
  type: 'slash' | 'projectile' | 'aoe' | 'buff' | 'dash_strike' | 'beam' | 'vortex';
}

export interface HeroDefinition {
  id: string;
  name: string;
  title: string;
  role: HeroRole;
  portrait: string;
  accentColor: string;
  unlockCost: number; // 0 = unlocked by default
  weaponName: string;
  attackType: 'melee' | 'ranged';
  stats: {
    maxHp: number;
    armor: number; // flat damage reduction % (0-45)
    moveSpeed: number; // px/sec
    attackDamage: number;
    attackRange: number;
    attackCooldown: number; // seconds
    critChance: number; // 0-1
  };
  skills: {
    skill1: SkillDefinition;
    ultimate: SkillDefinition;
    dash: {
      name: string;
      cooldown: number;
      distance: number;
      invulnTime: number;
    };
  };
}

export interface RectObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'wall' | 'pillar' | 'hazard';
}

export interface ArenaMap {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  height: number;
  floorColor: string;
  gridColor: string;
  accentColor: string;
  wallColor: string;
  obstacles: RectObstacle[];
  teamASpawns: { x: number; y: number }[];
  teamBSpawns: { x: number; y: number }[];
  healPads: { x: number; y: number; radius: number }[];
  powerRunePos: { x: number; y: number };
  speedPads: { x: number; y: number; radius: number }[];
  turrets: {
    team: 'A' | 'B';
    x: number;
    y: number;
    maxHp: number;
  }[];
}

export interface FighterEntity {
  id: string;
  name: string;
  heroId: string;
  team: 'A' | 'B';
  isPlayer: boolean;
  playerSlot: 0 | 1 | 2; // 0 = AI, 1 = P1, 2 = P2
  x: number;
  y: number;
  z?: number; // vertical world offset above ground in meters
  vz?: number; // vertical velocity in m/s
  grounded?: boolean;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  armor: number;
  moveSpeed: number;
  dead: boolean;
  respawnTimer: number;
  spawnProtection: number;
  kills: number;
  deaths: number;
  assists: number;
  damageDealt: number;
  // Cooldowns in seconds remaining
  attackCd: number;
  skill1Cd: number;
  ultCd: number;
  dashCd: number;
  dashCharges: number;
  maxDashCharges: number;
  // Buffs & debuffs
  speedBuffTimer: number;
  powerBuffTimer: number;
  armorBuffTimer: number;
  slowTimer: number;
  stunTimer: number;
  invulnTimer: number;
  // Active dash state
  dashingTimer: number;
  dashVx: number;
  dashVy: number;
  // Visual swing flash & animation timers
  attackAnimTimer: number;
  skillAnimTimer?: number;
  ultAnimTimer?: number;
  hitFlashTimer: number;
  lastDamagedBy?: string;
  lastDamagedTime?: number;
  // AI internal state
  aiState?: 'patrol' | 'chase' | 'attack' | 'retreat' | 'objective';
  aiDecisionTimer?: number;
  aiDodgeDir?: number;
}

export interface ProjectileEntity {
  id: string;
  ownerId: string;
  team: 'A' | 'B';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  piercing?: boolean;
  hitIds: string[];
  kind: 'bullet' | 'rail' | 'kunai' | 'frost' | 'prism';
  slowDuration?: number;
  explodeRadius?: number;
}

export interface HazardZoneEntity {
  id: string;
  ownerId: string;
  team: 'A' | 'B';
  x: number;
  y: number;
  radius: number;
  kind: 'nova' | 'vortex' | 'steam';
  timer: number;
  duration: number;
  damage: number;
  triggered: boolean;
  color: string;
}

export interface TurretEntity {
  id: string;
  team: 'A' | 'B';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  attackCd: number;
  angle: number;
  destroyed: boolean;
}

export interface PickupEntity {
  id: string;
  kind: 'heal' | 'power';
  x: number;
  y: number;
  radius: number;
  active: boolean;
  respawnTimer: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingTextEntity {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  killerTeam: 'A' | 'B';
  victimName: string;
  victimTeam: 'A' | 'B';
  time: number;
}

export interface MatchConfig {
  mode: GameModeId;
  difficulty: BotDifficulty;
  heroId: string;
  p2HeroId: string;
  arenaId: string;
  durationSeconds: number;
  targetKills: number;
  isHost?: boolean;
  roomCode?: string;
}

export interface MatchResult {
  id: string;
  timestamp: number;
  mode: GameModeId;
  arenaId: string;
  heroId: string;
  winnerTeam: 'A' | 'B' | 'DRAW';
  playerTeam: 'A' | 'B';
  teamAKills: number;
  teamBKills: number;
  durationPlayed: number;
  creditsEarned: number;
  fighters: {
    id: string;
    name: string;
    heroId: string;
    team: 'A' | 'B';
    isPlayer: boolean;
    kills: number;
    deaths: number;
    damageDealt: number;
  }[];
}

export interface GameSettings {
  masterVolume: number; // 0-1
  sfxVolume: number; // 0-1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  screenShake: boolean;
  showDamageNumbers: boolean;
  showFps: boolean;
  joystickSize: number; // 0.8 - 1.3
  buttonScale: number; // 0.8 - 1.3
  autoAim: boolean;
  haptics: boolean;
  localLayout: LocalLayoutMode;
  cameraMode: CameraMode;
}

export interface PlayerProgress {
  playerName: string;
  credits: number;
  unlockedHeroes: string[];
  selectedHeroId: string;
  selectedP2HeroId: string;
  selectedArenaId: string;
  stats: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    totalKills: number;
    totalDeaths: number;
    totalDamage: number;
  };
  history: MatchResult[];
  settings: GameSettings;
}

export interface PlayerInputState {
  moveX: number; // -1 to 1
  moveY: number; // -1 to 1
  aimX: number;
  aimY: number;
  attack: boolean;
  skill1: boolean;
  ultimate: boolean;
  dash: boolean;
  jump?: boolean;
  walk?: boolean;
}
