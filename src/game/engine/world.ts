import { computeBotInput } from '../ai';
import { getSurfaceForArena, soundEngine, triggerHaptic } from '../audio';
import { getArenaById } from '../data/arenas';
import { getHeroById } from '../data/characters';
import {
  createInitialSurvivalState,
  loadSurvivalProgress,
  resolveSurvivalWorldCollision,
  stepSurvivalGameplay,
} from '../survival';
import { createInitialSurvivalLayer, SURVIVAL_WORLD_SIZE_PX } from '../survivalWorld';
import {
  FighterEntity,
  GameSettings,
  MatchConfig,
  MatchResult,
  PickupEntity,
  PlayerInputState,
  TurretEntity,
} from '../types';
import {
  addFloatingText,
  spawnParticles,
  stepHazards,
  stepProjectiles,
  stepTurrets,
} from './combat';
import { clamp, dist, resolveCircleRect } from './math';
import { handleBasicAttack, handleSkill1, handleUltimate } from './skills';
import { ArenaWorldState } from './types';

export function createInitialWorld(
  config: MatchConfig,
  playerName: string,
  options?: { freshSurvival?: boolean }
): ArenaWorldState {
  soundEngine.resetStepTrackers();
  const arena = getArenaById(config.arenaId);
  const fighters: FighterEntity[] = [];

  const createFighter = (
    id: string,
    name: string,
    heroId: string,
    team: 'A' | 'B',
    isPlayer: boolean,
    playerSlot: 0 | 1 | 2,
    spawnIdx: number
  ): FighterEntity => {
    const hero = getHeroById(heroId);
    const spawns = team === 'A' ? arena.teamASpawns : arena.teamBSpawns;
    const sp = spawns[spawnIdx % spawns.length];
    return {
      id,
      name,
      heroId: hero.id,
      team,
      isPlayer,
      playerSlot,
      x: sp.x,
      y: sp.y,
      z: 0,
      vz: 0,
      grounded: true,
      vx: 0,
      vy: 0,
      angle: team === 'A' ? 0 : Math.PI,
      radius: hero.id === 'bastion' ? 24 : 20,
      hp: hero.stats.maxHp,
      maxHp: hero.stats.maxHp,
      shield: 0,
      armor: hero.stats.armor,
      moveSpeed: hero.stats.moveSpeed,
      dead: false,
      respawnTimer: 0,
      spawnProtection: 1.5,
      kills: 0,
      deaths: 0,
      assists: 0,
      damageDealt: 0,
      attackCd: 0,
      skill1Cd: 0,
      ultCd: 0,
      dashCd: 0,
      dashCharges: hero.id === 'zephyr' ? 2 : 1,
      maxDashCharges: hero.id === 'zephyr' ? 2 : 1,
      speedBuffTimer: 0,
      powerBuffTimer: 0,
      armorBuffTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      invulnTimer: 0,
      dashingTimer: 0,
      dashVx: 0,
      dashVy: 0,
      attackAnimTimer: 0,
      skillAnimTimer: 0,
      ultAnimTimer: 0,
      hitFlashTimer: 0,
    };
  };

  if (config.mode === 'solo_1v1') {
    const botChoices = ['kuro', 'vesper', 'bastion', 'nyx', 'zephyr'].filter((id) => id !== config.heroId);
    const enemyHero = botChoices[Math.floor(Math.random() * botChoices.length)];
    fighters.push(createFighter('p1', playerName || 'Commander', config.heroId, 'A', true, 1, 0));
    fighters.push(createFighter('bot_b1', 'Aegis Bot', enemyHero, 'B', false, 0, 0));
  } else if (config.mode === 'solo_3v3') {
    const pool = ['kuro', 'vesper', 'bastion', 'nyx', 'zephyr'];
    const allyPool = pool.filter((id) => id !== config.heroId);
    fighters.push(createFighter('p1', playerName || 'Commander', config.heroId, 'A', true, 1, 0));
    fighters.push(createFighter('bot_a2', 'Nova AI', allyPool[0], 'A', false, 0, 1));
    fighters.push(createFighter('bot_a3', 'Apex AI', allyPool[1], 'A', false, 0, 2));

    fighters.push(
      createFighter('bot_b1', 'Rival Alpha', pool[(pool.indexOf(config.heroId) + 1) % pool.length], 'B', false, 0, 0)
    );
    fighters.push(
      createFighter('bot_b2', 'Rival Beta', pool[(pool.indexOf(config.heroId) + 2) % pool.length], 'B', false, 0, 1)
    );
    fighters.push(
      createFighter('bot_b3', 'Rival Gamma', pool[(pool.indexOf(config.heroId) + 3) % pool.length], 'B', false, 0, 2)
    );
  } else if (config.mode === 'local_2p') {
    fighters.push(createFighter('p1', 'Player 1', config.heroId, 'A', true, 1, 0));
    fighters.push(createFighter('p2', 'Player 2', config.p2HeroId, 'B', true, 2, 0));
  } else if (config.mode === 'pvp_p2p') {
    fighters.push(createFighter('p1', config.isHost ? (playerName || 'Host') : 'Host', config.heroId, 'A', true, 1, 0));
    fighters.push(
      createFighter('p2', !config.isHost ? (playerName || 'Challenger') : 'Challenger', config.p2HeroId, 'B', true, 2, 0)
    );
  } else if (config.mode === 'survival') {
    fighters.push(createFighter('p1', playerName || 'Penjelajah', config.heroId, 'A', true, 1, 0));
  }

  let survivalState = undefined;
  if (config.mode === 'survival') {
    const saved = !options?.freshSurvival ? loadSurvivalProgress() : null;
    if (saved) {
      survivalState = saved.state;
      fighters[0].x = saved.playerX * 40 + SURVIVAL_WORLD_SIZE_PX / 2;
      fighters[0].y = saved.playerZ * 40 + SURVIVAL_WORLD_SIZE_PX / 2;
      fighters[0].angle = saved.playerAngle;
      fighters[0].hp = saved.state.vitals.hp;
      fighters[0].maxHp = saved.state.vitals.maxHp;
    } else {
      survivalState = createInitialSurvivalState();
    }
  }

  const pickups: PickupEntity[] =
    config.mode === 'survival'
      ? []
      : [
          ...arena.healPads.map((hp, idx) => ({
            id: `heal_${idx}`,
            kind: 'heal' as const,
            x: hp.x,
            y: hp.y,
            radius: hp.radius,
            active: true,
            respawnTimer: 0,
          })),
          {
            id: 'power_center',
            kind: 'power',
            x: arena.powerRunePos.x,
            y: arena.powerRunePos.y,
            radius: 30,
            active: true,
            respawnTimer: 0,
          },
        ];

  const turrets: TurretEntity[] =
    config.mode === 'solo_3v3'
      ? arena.turrets.map((t, idx) => ({
          id: `turret_${t.team}_${idx}`,
          team: t.team,
          x: t.x,
          y: t.y,
          hp: t.maxHp,
          maxHp: t.maxHp,
          radius: 34,
          attackCd: 0,
          angle: t.team === 'A' ? 0 : Math.PI,
          destroyed: false,
        }))
      : [];

  return {
    config,
    arena,
    fighters,
    projectiles: [],
    hazards: [],
    turrets,
    pickups,
    particles: [],
    floatingTexts: [],
    beams: [],
    slashes: [],
    killFeed: [],
    teamAKills: 0,
    teamBKills: 0,
    timeRemaining: config.durationSeconds,
    elapsed: 0,
    steamCycleTimer: 0,
    finished: false,
    winnerTeam: null,
    survivalLayer: config.mode === 'survival' ? createInitialSurvivalLayer() : undefined,
    survivalState,
  };
}

export function stepWorld(
  world: ArenaWorldState,
  inputsByFighterId: Record<string, PlayerInputState>,
  dt: number,
  settings: GameSettings,
  isAudioActive = true
): void {
  if (world.finished) return;

  const clampedDt = Math.min(dt, 0.05);
  const isSurvival = world.config.mode === 'survival';
  const surface = getSurfaceForArena(world.arena.id);
  world.elapsed += clampedDt;
  if (!isSurvival) {
    world.timeRemaining = Math.max(0, world.timeRemaining - clampedDt);
  }

  // Steam hazard vents on Titanium Foundry
  if (world.arena.id === 'titanium_foundry') {
    world.steamCycleTimer += clampedDt;
    const cycle = world.steamCycleTimer % 6.0;
    if (cycle >= 4.2 && cycle - clampedDt < 4.2) {
      for (const obs of world.arena.obstacles) {
        if (obs.type === 'hazard') {
          world.hazards.push({
            id: `steam_${world.elapsed}_${obs.x}`,
            ownerId: 'arena',
            team: 'A',
            x: obs.x + obs.w / 2,
            y: obs.y + obs.h / 2,
            radius: 68,
            kind: 'steam',
            timer: 1.5,
            duration: 1.5,
            damage: 38,
            triggered: false,
            color: '#F59E0B',
          });
        }
      }
    }
  }

  for (const p of world.pickups) {
    if (!p.active) {
      p.respawnTimer -= clampedDt;
      if (p.respawnTimer <= 0) {
        p.active = true;
      }
    }
  }

  // Step fighters
  for (const f of world.fighters) {
    const hero = getHeroById(f.heroId);

    if (f.dead) {
      f.respawnTimer -= clampedDt;
      if (f.respawnTimer <= 0) {
        const spawns = f.team === 'A' ? world.arena.teamASpawns : world.arena.teamBSpawns;
        const sp = spawns[Math.floor(Math.random() * spawns.length)];
        f.x = sp.x;
        f.y = sp.y;
        f.hp = f.maxHp;
        f.shield = 0;
        f.dead = false;
        f.spawnProtection = 1.6;
        f.slowTimer = 0;
        f.stunTimer = 0;
      }
      continue;
    }

    f.attackCd = Math.max(0, f.attackCd - clampedDt);
    f.skill1Cd = Math.max(0, f.skill1Cd - clampedDt);
    f.ultCd = Math.max(0, f.ultCd - clampedDt);
    if (f.dashCharges < f.maxDashCharges) {
      f.dashCd -= clampedDt;
      if (f.dashCd <= 0) {
        f.dashCharges += 1;
        f.dashCd = f.dashCharges < f.maxDashCharges ? hero.skills.dash.cooldown : 0;
      }
    }
    f.speedBuffTimer = Math.max(0, f.speedBuffTimer - clampedDt);
    f.powerBuffTimer = Math.max(0, f.powerBuffTimer - clampedDt);
    f.armorBuffTimer = Math.max(0, f.armorBuffTimer - clampedDt);
    f.slowTimer = Math.max(0, f.slowTimer - clampedDt);
    f.stunTimer = Math.max(0, f.stunTimer - clampedDt);
    f.invulnTimer = Math.max(0, f.invulnTimer - clampedDt);
    f.spawnProtection = Math.max(0, f.spawnProtection - clampedDt);
    f.attackAnimTimer = Math.max(0, f.attackAnimTimer - clampedDt);
    f.skillAnimTimer = Math.max(0, (f.skillAnimTimer ?? 0) - clampedDt);
    f.ultAnimTimer = Math.max(0, (f.ultAnimTimer ?? 0) - clampedDt);
    f.hitFlashTimer = Math.max(0, f.hitFlashTimer - clampedDt);

    let input: PlayerInputState;
    if (f.isPlayer) {
      input = inputsByFighterId[f.id] ?? {
        moveX: 0,
        moveY: 0,
        aimX: Math.cos(f.angle),
        aimY: Math.sin(f.angle),
        attack: false,
        skill1: false,
        ultimate: false,
        dash: false,
      };
    } else {
      input = computeBotInput(
        f,
        {
          arena: world.arena,
          fighters: world.fighters,
          projectiles: world.projectiles,
          hazards: world.hazards,
          pickups: world.pickups,
          turrets: world.turrets,
        },
        world.config.difficulty,
        clampedDt
      );
    }

    if (f.stunTimer > 0) {
      f.vx = 0;
      f.vy = 0;
      continue;
    }

    if (f.dashingTimer > 0) {
      f.dashingTimer -= clampedDt;
      f.vx = f.dashVx;
      f.vy = f.dashVy;
      if (Math.random() < 0.5) {
        spawnParticles(world, f.x, f.y, hero.accentColor, 1, 40, settings);
      }
    } else {
      let speed = f.moveSpeed;
      if (isSurvival && world.survivalState) {
        if (world.survivalState.isCrouching || input.walk) speed *= 0.5;
        else if (input.dash && world.survivalState.vitals.stamina > 3) speed *= 1.32;
        else speed *= 0.92;
      } else {
        if (input.walk) speed *= 0.52;
        if (f.speedBuffTimer > 0) speed *= 1.32;
        if (f.slowTimer > 0) speed *= 0.62;
      }

      for (const pad of world.arena.speedPads) {
        if (dist(f.x, f.y, pad.x, pad.y) < pad.radius + f.radius * 0.5) {
          f.speedBuffTimer = Math.max(f.speedBuffTimer, 1.8);
        }
      }

      const mag = Math.hypot(input.moveX, input.moveY);
      const accelLerp = 1 - Math.exp(-26 * clampedDt);
      if (mag > 0.05) {
        const clampedMag = Math.min(1, mag);
        const nx = input.moveX / mag;
        const ny = input.moveY / mag;
        const targetVx = nx * speed * clampedMag;
        const targetVy = ny * speed * clampedMag;
        f.vx += (targetVx - f.vx) * accelLerp;
        f.vy += (targetVy - f.vy) * accelLerp;
        f.angle = Math.atan2(ny, nx);
      } else {
        f.vx += (0 - f.vx) * accelLerp;
        f.vy += (0 - f.vy) * accelLerp;
        if (Math.hypot(f.vx, f.vy) < 4) {
          f.vx = 0;
          f.vy = 0;
        }
      }

      if (!isSurvival && input.dash && f.dashCharges > 0) {
        f.dashCharges -= 1;
        if (f.dashCd <= 0) f.dashCd = hero.skills.dash.cooldown;
        const dashDirX = mag > 0.1 ? input.moveX / mag : Math.cos(f.angle);
        const dashDirY = mag > 0.1 ? input.moveY / mag : Math.sin(f.angle);
        const dashDuration = 0.16;
        const dashSpeed = hero.skills.dash.distance / dashDuration;
        f.dashingTimer = dashDuration;
        f.dashVx = dashDirX * dashSpeed;
        f.dashVy = dashDirY * dashSpeed;
        f.invulnTimer = Math.max(f.invulnTimer, hero.skills.dash.invulnTime);
        f.angle = Math.atan2(dashDirY, dashDirX);
        if (isAudioActive && f.isPlayer) {
          soundEngine.playDash(hero.id);
          triggerHaptic(settings.haptics, 10);
        }
        spawnParticles(world, f.x, f.y, '#CBD5E1', 6, 110, settings);
      }
    }

    f.x += f.vx * clampedDt;
    f.y += f.vy * clampedDt;

    if (isSurvival && f.isPlayer && world.survivalLayer) {
      const movedMeters = (Math.hypot(f.vx, f.vy) * clampedDt) / 40;
      world.survivalLayer.discoveredDistanceMeters += movedMeters;
      if (world.survivalState) {
        world.survivalState.discoveredDistanceMeters += movedMeters;
      }
    }

    // Vertical Jump & Gravity Physics + Jump/Land Audio
    if (isSurvival || (f.z ?? 0) > 0 || (f.vz ?? 0) !== 0 || input.jump) {
      let fz = f.z ?? 0;
      let fvz = f.vz ?? 0;
      const wasGrounded = f.grounded ?? fz <= 0.001;
      let grounded = wasGrounded;

      if (input.jump && grounded && f.stunTimer <= 0) {
        fvz = 7.6;
        grounded = false;
        if (isSurvival && world.survivalState) {
          world.survivalState.vitals.stamina = Math.max(0, world.survivalState.vitals.stamina - 5);
        }
        if (isAudioActive && f.isPlayer) {
          soundEngine.playJump();
        }
      }
      if (!grounded || fz > 0 || fvz !== 0) {
        fvz -= 22 * clampedDt;
        fz += fvz * clampedDt;
        if (fz <= 0) {
          fz = 0;
          fvz = 0;
          grounded = true;
        }
      }
      if (!wasGrounded && grounded && isAudioActive && f.isPlayer) {
        soundEngine.playLand(surface);
      }
      f.z = fz;
      f.vz = fvz;
      f.grounded = grounded;
    }

    // Walk / Run rhythmic footsteps
    if (isAudioActive && f.isPlayer) {
      soundEngine.tickFootsteps(
        f.id,
        Math.hypot(f.vx, f.vy),
        clampedDt,
        f.grounded ?? true,
        f.dashingTimer > 0,
        surface
      );
    }

    f.x = clamp(f.x, f.radius + 16, world.arena.width - f.radius - 16);
    f.y = clamp(f.y, f.radius + 16, world.arena.height - f.radius - 16);

    if (isSurvival && world.survivalState && f.isPlayer) {
      const wx = (f.x - world.arena.width / 2) / 40;
      const wz = (f.y - world.arena.height / 2) / 40;
      const resolved = resolveSurvivalWorldCollision(world.survivalState, wx, wz, 0.42);
      f.x = resolved.x * 40 + world.arena.width / 2;
      f.y = resolved.z * 40 + world.arena.height / 2;

      const speedNow = Math.hypot(f.vx, f.vy);
      const isMoving = speedNow > 16;
      const isSprinting = isMoving && Boolean(input.dash);
      stepSurvivalGameplay(
        world.survivalState,
        resolved.x,
        resolved.z,
        f.angle,
        isMoving,
        isSprinting,
        clampedDt
      );
      f.hp = world.survivalState.vitals.hp;
      f.maxHp = world.survivalState.vitals.maxHp;
    }

    for (const obs of world.arena.obstacles) {
      if (obs.type === 'hazard') continue;
      const res = resolveCircleRect(f.x, f.y, f.radius, obs);
      f.x = res.x;
      f.y = res.y;
    }

    for (const p of world.pickups) {
      if (!p.active) continue;
      if (dist(f.x, f.y, p.x, p.y) < f.radius + p.radius) {
        if (p.kind === 'heal' && f.hp < f.maxHp) {
          const healAmt = Math.round(f.maxHp * 0.32);
          f.hp = Math.min(f.maxHp, f.hp + healAmt);
          p.active = false;
          p.respawnTimer = 14;
          if (isAudioActive && f.isPlayer) soundEngine.playPickup('heal');
          addFloatingText(world, f.x, f.y, `+${healAmt} HP`, '#34D399', 1.1, settings);
          spawnParticles(world, p.x, p.y, '#34D399', 10, 130, settings);
        } else if (p.kind === 'power') {
          f.powerBuffTimer = 12;
          p.active = false;
          p.respawnTimer = 22;
          if (isAudioActive && f.isPlayer) soundEngine.playPickup('power');
          addFloatingText(world, f.x, f.y, 'POWER +25%', '#F59E0B', 1.15, settings);
          spawnParticles(world, p.x, p.y, '#F59E0B', 14, 160, settings);
        }
      }
    }

    if (!isSurvival) {
      const manualAimMag = Math.hypot(input.aimX, input.aimY);
      const manualAngle = manualAimMag > 0.1 ? Math.atan2(input.aimY, input.aimX) : f.angle;
      const useAutoAim = f.isPlayer ? settings.autoAim : true;

      if (input.attack && f.attackCd <= 0) {
        handleBasicAttack(world, f, hero, manualAngle, useAutoAim, settings, isAudioActive);
      }

      if (input.skill1 && f.skill1Cd <= 0) {
        handleSkill1(world, f, hero, manualAngle, useAutoAim, settings, isAudioActive);
      }

      if (input.ultimate && f.ultCd <= 0) {
        handleUltimate(world, f, hero, manualAngle, useAutoAim, settings, isAudioActive);
      }
    }
  }

  // Fighter vs Fighter soft separation
  for (let i = 0; i < world.fighters.length; i++) {
    const a = world.fighters[i];
    if (a.dead) continue;
    for (let j = i + 1; j < world.fighters.length; j++) {
      const b = world.fighters[j];
      if (b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.radius + b.radius;
      if (d > 0.01 && d < minD) {
        const push = (minD - d) * 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }

  stepTurrets(world, clampedDt, isAudioActive);
  stepProjectiles(world, clampedDt, settings, isAudioActive);
  stepHazards(world, clampedDt, settings, isAudioActive);

  world.particles = world.particles.filter((pt) => {
    pt.life -= clampedDt;
    pt.x += pt.vx * clampedDt;
    pt.y += pt.vy * clampedDt;
    pt.vx *= 0.92;
    pt.vy *= 0.92;
    return pt.life > 0;
  });

  world.floatingTexts = world.floatingTexts.filter((ft) => {
    ft.life -= clampedDt;
    ft.y += ft.vy * clampedDt;
    return ft.life > 0;
  });

  world.beams = world.beams.filter((b) => {
    b.life -= clampedDt;
    return b.life > 0;
  });

  world.slashes = world.slashes.filter((s) => {
    s.life -= clampedDt;
    return s.life > 0;
  });

  if (!isSurvival && !world.finished) {
    if (world.teamAKills >= world.config.targetKills) {
      world.finished = true;
      world.winnerTeam = 'A';
    } else if (world.teamBKills >= world.config.targetKills) {
      world.finished = true;
      world.winnerTeam = 'B';
    } else if (world.timeRemaining <= 0) {
      world.finished = true;
      if (world.teamAKills > world.teamBKills) world.winnerTeam = 'A';
      else if (world.teamBKills > world.teamAKills) world.winnerTeam = 'B';
      else world.winnerTeam = 'DRAW';
    }
  }
}

export function buildMatchResult(world: ArenaWorldState, localPlayerTeam: 'A' | 'B'): MatchResult {
  const winner = world.winnerTeam ?? 'DRAW';
  const won = winner === localPlayerTeam;
  const draw = winner === 'DRAW';
  const creditsEarned = won ? 85 : draw ? 50 : 35;

  return {
    id: `m_${Date.now()}`,
    timestamp: Date.now(),
    mode: world.config.mode,
    arenaId: world.arena.id,
    heroId: world.config.heroId,
    winnerTeam: winner,
    playerTeam: localPlayerTeam,
    teamAKills: world.teamAKills,
    teamBKills: world.teamBKills,
    durationPlayed: Math.round(world.elapsed),
    creditsEarned,
    fighters: world.fighters.map((f) => ({
      id: f.id,
      name: f.name,
      heroId: f.heroId,
      team: f.team,
      isPlayer: f.isPlayer,
      kills: f.kills,
      deaths: f.deaths,
      damageDealt: Math.round(f.damageDealt),
    })),
  };
}
