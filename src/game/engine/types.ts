import { SurvivalWorldState } from '../survival/types';
import { SurvivalSandboxLayer } from '../survivalWorld';
import {
  ArenaMap,
  FighterEntity,
  FloatingTextEntity,
  HazardZoneEntity,
  KillFeedItem,
  MatchConfig,
  ParticleEntity,
  PickupEntity,
  ProjectileEntity,
  TurretEntity,
} from '../types';

export interface BeamFX {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface SlashFX {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ArenaWorldState {
  config: MatchConfig;
  arena: ArenaMap;
  fighters: FighterEntity[];
  projectiles: ProjectileEntity[];
  hazards: HazardZoneEntity[];
  turrets: TurretEntity[];
  pickups: PickupEntity[];
  particles: ParticleEntity[];
  floatingTexts: FloatingTextEntity[];
  beams: BeamFX[];
  slashes: SlashFX[];
  killFeed: KillFeedItem[];
  teamAKills: number;
  teamBKills: number;
  timeRemaining: number;
  elapsed: number;
  steamCycleTimer: number;
  finished: boolean;
  winnerTeam: 'A' | 'B' | 'DRAW' | null;
  survivalLayer?: SurvivalSandboxLayer;
  survivalState?: SurvivalWorldState;
}
