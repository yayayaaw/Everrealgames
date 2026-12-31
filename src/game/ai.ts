import { getHeroById } from './data/characters';
import { ArenaMap, BotDifficulty, FighterEntity, HazardZoneEntity, PickupEntity, PlayerInputState, ProjectileEntity, TurretEntity } from './types';

export interface WorldSnapshotForAI {
  arena: ArenaMap;
  fighters: FighterEntity[];
  projectiles: ProjectileEntity[];
  hazards: HazardZoneEntity[];
  pickups: PickupEntity[];
  turrets: TurretEntity[];
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function computeBotInput(
  bot: FighterEntity,
  world: WorldSnapshotForAI,
  difficulty: BotDifficulty,
  dt: number
): PlayerInputState {
  const empty: PlayerInputState = {
    moveX: 0,
    moveY: 0,
    aimX: Math.cos(bot.angle),
    aimY: Math.sin(bot.angle),
    attack: false,
    skill1: false,
    ultimate: false,
    dash: false,
  };

  if (bot.dead || bot.stunTimer > 0) return empty;

  const hero = getHeroById(bot.heroId);
  const enemies = world.fighters.filter((f) => f.team !== bot.team && !f.dead);
  const enemyTurret = world.turrets.find((t) => t.team !== bot.team && !t.destroyed);
  const ownSpawn = bot.team === 'A' ? world.arena.teamASpawns[0] : world.arena.teamBSpawns[0];

  // Find nearest enemy fighter
  let nearestEnemy: FighterEntity | null = null;
  let nearestDist = Infinity;
  for (const e of enemies) {
    const d = dist(bot.x, bot.y, e.x, e.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearestEnemy = e;
    }
  }

  // Update AI decision timer
  bot.aiDecisionTimer = (bot.aiDecisionTimer ?? 0) - dt;
  const hpRatio = bot.hp / bot.maxHp;

  const retreatThreshold = difficulty === 'hard' ? 0.28 : difficulty === 'normal' ? 0.22 : 0.12;
  const dodgeEnabled = difficulty !== 'easy';

  let targetX = world.arena.powerRunePos.x;
  let targetY = world.arena.powerRunePos.y;
  let desiredRange = hero.attackType === 'melee' ? hero.stats.attackRange * 0.78 : hero.stats.attackRange * 0.85;
  let shouldRetreat = false;

  // 1. Check if low HP -> retreat toward heal pad or spawn
  if (hpRatio < retreatThreshold) {
    shouldRetreat = true;
    const activeHeal = world.pickups
      .filter((p) => p.kind === 'heal' && p.active)
      .sort((a, b) => dist(bot.x, bot.y, a.x, a.y) - dist(bot.x, bot.y, b.x, b.y))[0];

    if (activeHeal && dist(bot.x, bot.y, activeHeal.x, activeHeal.y) < 480) {
      targetX = activeHeal.x;
      targetY = activeHeal.y;
    } else {
      targetX = ownSpawn.x;
      targetY = ownSpawn.y;
    }
  } else if (nearestEnemy) {
    // Check if an active power rune is very close
    const powerPickup = world.pickups.find((p) => p.kind === 'power' && p.active);
    if (powerPickup && dist(bot.x, bot.y, powerPickup.x, powerPickup.y) < 180 && nearestDist > 210) {
      targetX = powerPickup.x;
      targetY = powerPickup.y;
    } else {
      targetX = nearestEnemy.x;
      targetY = nearestEnemy.y;
    }
  } else if (enemyTurret) {
    targetX = enemyTurret.x;
    targetY = enemyTurret.y;
  }

  // 2. Movement vector calculation
  let moveX = 0;
  let moveY = 0;
  const dxToTarget = targetX - bot.x;
  const dyToTarget = targetY - bot.y;
  const dToTarget = Math.hypot(dxToTarget, dyToTarget) || 1;

  if (shouldRetreat) {
    moveX = dxToTarget / dToTarget;
    moveY = dyToTarget / dToTarget;
    // Use dash to escape if enemy is chasing closely
    if (difficulty !== 'easy' && nearestEnemy && nearestDist < 220 && bot.dashCharges > 0 && bot.dashCd <= 0) {
      empty.dash = true;
    }
  } else if (nearestEnemy) {
    // Maintain optimal combat range (kite if ranged, close gap if melee)
    if (dToTarget > desiredRange + 15) {
      moveX = dxToTarget / dToTarget;
      moveY = dyToTarget / dToTarget;
    } else if (hero.attackType === 'ranged' && dToTarget < desiredRange * 0.55 && difficulty !== 'easy') {
      // Kite backwards
      moveX = -dxToTarget / dToTarget;
      moveY = -dyToTarget / dToTarget;
    } else {
      // Strafe laterally while fighting
      const strafeSign = (bot.id.charCodeAt(bot.id.length - 1) % 2 === 0 ? 1 : -1) *
        (Math.sin((bot.aiDecisionTimer ?? 0) * 1.5) >= 0 ? 1 : -1);
      moveX = (-dyToTarget / dToTarget) * 0.7 * strafeSign;
      moveY = (dxToTarget / dToTarget) * 0.7 * strafeSign;
    }
  } else {
    moveX = dxToTarget / dToTarget;
    moveY = dyToTarget / dToTarget;
  }

  // 3. Dodge incoming projectiles or hazards on Normal/Hard
  if (dodgeEnabled) {
    for (const p of world.projectiles) {
      if (p.team === bot.team) continue;
      const dp = dist(bot.x, bot.y, p.x, p.y);
      if (dp < 150) {
        const dot = (bot.x - p.x) * p.vx + (bot.y - p.y) * p.vy;
        if (dot > 0) {
          // Heading toward bot: sidestep perpendicular
          const pLen = Math.hypot(p.vx, p.vy) || 1;
          const perpX = -p.vy / pLen;
          const perpY = p.vx / pLen;
          moveX += perpX * 1.25;
          moveY += perpY * 1.25;
          if (difficulty === 'hard' && dp < 90 && bot.dashCharges > 0 && bot.dashCd <= 0) {
            empty.dash = true;
          }
          break;
        }
      }
    }

    for (const hz of world.hazards) {
      if (hz.team === bot.team && hz.kind !== 'steam') continue;
      const dh = dist(bot.x, bot.y, hz.x, hz.y);
      if (dh < hz.radius + 35) {
        const awayX = (bot.x - hz.x) / (dh || 1);
        const awayY = (bot.y - hz.y) / (dh || 1);
        moveX += awayX * 1.5;
        moveY += awayY * 1.5;
      }
    }
  }

  // Avoid stepping into obstacle center directly (simple repulsion)
  for (const obs of world.arena.obstacles) {
    if (obs.type === 'hazard') continue;
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    const dobs = dist(bot.x, bot.y, cx, cy);
    const avoidR = Math.max(obs.w, obs.h) * 0.65 + bot.radius + 14;
    if (dobs < avoidR) {
      moveX += ((bot.x - cx) / (dobs || 1)) * 1.3;
      moveY += ((bot.y - cy) / (dobs || 1)) * 1.3;
    }
  }

  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 0.05) {
    empty.moveX = moveX / moveLen;
    empty.moveY = moveY / moveLen;
  }

  // 4. Aiming & Combat triggers
  let aimTargetX = targetX;
  let aimTargetY = targetY;

  if (nearestEnemy) {
    // Lead shot slightly on Hard
    const lead = difficulty === 'hard' && hero.attackType === 'ranged' ? 0.16 : 0;
    aimTargetX = nearestEnemy.x + nearestEnemy.vx * lead;
    aimTargetY = nearestEnemy.y + nearestEnemy.vy * lead;

    // Slight aim jitter on Easy so players have breathing room
    if (difficulty === 'easy') {
      aimTargetX += Math.sin(performance.now() * 0.004) * 35;
      aimTargetY += Math.cos(performance.now() * 0.005) * 35;
    }
  }

  const aimDx = aimTargetX - bot.x;
  const aimDy = aimTargetY - bot.y;
  const aimLen = Math.hypot(aimDx, aimDy) || 1;
  empty.aimX = aimDx / aimLen;
  empty.aimY = aimDy / aimLen;

  const engageRange = hero.stats.attackRange + 20;
  if (nearestEnemy && nearestDist <= engageRange) {
    empty.attack = true;
  } else if (enemyTurret && dist(bot.x, bot.y, enemyTurret.x, enemyTurret.y) <= engageRange) {
    empty.attack = true;
  }

  // Skill usage probability scaled by difficulty
  const skillGate = difficulty === 'hard' ? 1.0 : difficulty === 'normal' ? 0.65 : 0.3;
  if (nearestEnemy && !shouldRetreat) {
    if (bot.skill1Cd <= 0 && nearestDist <= hero.skills.skill1.range * 0.95) {
      if (Math.random() < skillGate) empty.skill1 = true;
    }
    if (bot.ultCd <= 0 && nearestDist <= hero.skills.ultimate.range * 0.9) {
      if (nearestEnemy.hp < nearestEnemy.maxHp * 0.7 || enemies.filter((e) => dist(bot.x, bot.y, e.x, e.y) < 220).length >= 2 || difficulty === 'hard') {
        if (Math.random() < skillGate) empty.ultimate = true;
      }
    }
    // Gap close dash for melee on Normal/Hard
    if (hero.attackType === 'melee' && difficulty !== 'easy' && nearestDist > hero.stats.attackRange + 55 && nearestDist < 240 && bot.dashCharges > 0 && bot.dashCd <= 0) {
      empty.dash = true;
    }
  }

  return empty;
}
