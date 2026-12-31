import { soundEngine, triggerHaptic } from '../audio';
import {
  FighterEntity,
  GameSettings,
  HazardZoneEntity,
  ProjectileEntity,
} from '../types';
import { clamp, dist, pointInRect } from './math';
import { ArenaWorldState } from './types';

export function spawnParticles(
  world: ArenaWorldState,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 180,
  settings: GameSettings
) {
  const mult =
    settings.graphicsQuality === 'low' ? 0.35 : settings.graphicsQuality === 'medium' ? 0.7 : 1;
  const n = Math.max(1, Math.round(count * mult));
  if (world.particles.length > 260) return;

  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.8) * speed;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      size: 2 + Math.random() * 3.5,
      color,
      life: 0.25 + Math.random() * 0.28,
      maxLife: 0.5,
    });
  }
}

export function addFloatingText(
  world: ArenaWorldState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  settings?: GameSettings
) {
  if (settings && !settings.showDamageNumbers) return;
  if (world.floatingTexts.length > 45) world.floatingTexts.shift();
  world.floatingTexts.push({
    x: x + (Math.random() - 0.5) * 16,
    y: y - 22,
    vy: -48,
    text,
    color,
    life: 0.65,
    maxLife: 0.65,
    scale,
  });
}

export function applyDamage(
  world: ArenaWorldState,
  attacker: FighterEntity | null,
  target: FighterEntity,
  rawDamage: number,
  isCrit: boolean,
  settings: GameSettings,
  playAudio = true
) {
  if (target.dead || target.invulnTimer > 0 || target.spawnProtection > 0) return;

  const powerMult = attacker && attacker.powerBuffTimer > 0 ? 1.25 : 1;
  const armorBonus = target.armorBuffTimer > 0 ? 20 : 0;
  const effectiveArmor = clamp(target.armor + armorBonus, 0, 65);
  let dmg = rawDamage * powerMult * (1 - effectiveArmor / 100);
  if (isCrit) dmg *= 1.55;
  dmg = Math.max(8, Math.round(dmg));

  if (attacker) {
    attacker.damageDealt += dmg;
    target.lastDamagedBy = attacker.id;
    target.lastDamagedTime = world.elapsed;
  }

  target.hitFlashTimer = 0.14;

  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }

  target.hp = Math.max(0, target.hp - dmg);
  addFloatingText(
    world,
    target.x,
    target.y,
    isCrit ? `${dmg}!` : `${dmg}`,
    isCrit ? '#F59E0B' : '#F8FAFC',
    isCrit ? 1.25 : 1,
    settings
  );

  if (playAudio && (target.isPlayer || attacker?.isPlayer)) {
    soundEngine.playHit(isCrit);
    if (target.isPlayer && !attacker?.isPlayer) {
      soundEngine.playHurt();
    }
  }

  spawnParticles(world, target.x, target.y, isCrit ? '#F59E0B' : '#EF4444', 6, 150, settings);

  if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    target.deaths += 1;
    target.respawnTimer = Math.min(6.5, 3.8 + world.elapsed * 0.015);
    target.shield = 0;

    if (attacker && attacker.id !== target.id) {
      attacker.kills += 1;
    }

    if (target.team === 'A') world.teamBKills += 1;
    else world.teamAKills += 1;

    world.killFeed.unshift({
      id: `${world.elapsed}_${target.id}`,
      killerName: attacker ? attacker.name : 'Arena Hazard',
      killerTeam: attacker ? attacker.team : target.team === 'A' ? 'B' : 'A',
      victimName: target.name,
      victimTeam: target.team,
      time: world.elapsed,
    });
    if (world.killFeed.length > 4) world.killFeed.pop();

    spawnParticles(world, target.x, target.y, '#F8FAFC', 18, 240, settings);
    if (playAudio) soundEngine.playKill();
    if (target.isPlayer) triggerHaptic(settings.haptics, 35);
  }
}

export function getAutoAimAngle(
  world: ArenaWorldState,
  fighter: FighterEntity,
  fallbackAngle: number,
  range: number
): number {
  let bestTarget: { x: number; y: number } | null = null;
  let bestDist = range + 140;

  for (const other of world.fighters) {
    if (other.team === fighter.team || other.dead) continue;
    const d = dist(fighter.x, fighter.y, other.x, other.y);
    if (d < bestDist) {
      bestDist = d;
      bestTarget = other;
    }
  }

  if (!bestTarget) {
    for (const t of world.turrets) {
      if (t.team === fighter.team || t.destroyed) continue;
      const d = dist(fighter.x, fighter.y, t.x, t.y);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = t;
      }
    }
  }

  if (bestTarget) {
    return Math.atan2(bestTarget.y - fighter.y, bestTarget.x - fighter.x);
  }
  return fallbackAngle;
}

export function triggerExplosion(
  world: ArenaWorldState,
  proj: ProjectileEntity,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const r = proj.explodeRadius ?? 80;
  const owner = world.fighters.find((f) => f.id === proj.ownerId) ?? null;
  world.slashes.push({
    x: proj.x,
    y: proj.y,
    angle: 0,
    radius: r,
    arc: Math.PI * 2,
    color: proj.color,
    life: 0.25,
    maxLife: 0.25,
  });
  spawnParticles(world, proj.x, proj.y, proj.color, 14, 210, settings);
  if (isAudioActive) {
    soundEngine.playExplosion();
  }
  for (const target of world.fighters) {
    if (target.team === proj.team || target.dead) continue;
    if (dist(proj.x, proj.y, target.x, target.y) <= r + target.radius) {
      applyDamage(world, owner, target, proj.damage, false, settings, isAudioActive);
      if (proj.slowDuration) {
        target.slowTimer = Math.max(target.slowTimer, proj.slowDuration);
      }
    }
  }
}

export function stepTurrets(
  world: ArenaWorldState,
  clampedDt: number,
  isAudioActive: boolean
) {
  for (const t of world.turrets) {
    if (t.destroyed) continue;
    t.attackCd = Math.max(0, t.attackCd - clampedDt);
    const enemy = world.fighters
      .filter((f) => f.team !== t.team && !f.dead && dist(t.x, t.y, f.x, f.y) <= 270)
      .sort((a, b) => dist(t.x, t.y, a.x, a.y) - dist(t.x, t.y, b.x, b.y))[0];

    if (enemy) {
      t.angle = Math.atan2(enemy.y - t.y, enemy.x - t.x);
      if (t.attackCd <= 0) {
        t.attackCd = 1.05;
        if (isAudioActive && enemy.isPlayer) {
          soundEngine.playTurretShoot();
        }
        world.projectiles.push({
          id: `tproj_${world.elapsed}_${t.id}`,
          ownerId: t.id,
          team: t.team,
          x: t.x + Math.cos(t.angle) * 32,
          y: t.y + Math.sin(t.angle) * 32,
          vx: Math.cos(t.angle) * 440,
          vy: Math.sin(t.angle) * 440,
          radius: 9,
          damage: 95,
          color: t.team === 'A' ? '#E2E8F0' : '#EF4444',
          life: 0.75,
          maxLife: 0.75,
          hitIds: [],
          kind: 'bullet',
        });
      }
    }
  }
}

export function stepProjectiles(
  world: ArenaWorldState,
  clampedDt: number,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const nextProjectiles: ProjectileEntity[] = [];
  for (const p of world.projectiles) {
    p.life -= clampedDt;
    if (p.life <= 0) {
      if (p.explodeRadius) {
        triggerExplosion(world, p, settings, isAudioActive);
      }
      continue;
    }

    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;

    if (p.x < 10 || p.x > world.arena.width - 10 || p.y < 10 || p.y > world.arena.height - 10) {
      if (p.explodeRadius) triggerExplosion(world, p, settings, isAudioActive);
      continue;
    }

    let hitWall = false;
    for (const obs of world.arena.obstacles) {
      if (obs.type === 'hazard') continue;
      if (pointInRect(p.x, p.y, obs)) {
        hitWall = true;
        break;
      }
    }
    if (hitWall) {
      spawnParticles(world, p.x, p.y, p.color, 4, 90, settings);
      if (p.explodeRadius) triggerExplosion(world, p, settings, isAudioActive);
      continue;
    }

    let consumed = false;
    const owner = world.fighters.find((f) => f.id === p.ownerId) ?? null;

    for (const target of world.fighters) {
      if (target.team === p.team || target.dead || p.hitIds.includes(target.id)) continue;
      if (dist(p.x, p.y, target.x, target.y) <= p.radius + target.radius) {
        p.hitIds.push(target.id);
        if (p.explodeRadius) {
          triggerExplosion(world, p, settings, isAudioActive);
          consumed = true;
          break;
        } else {
          applyDamage(world, owner, target, p.damage, false, settings, isAudioActive);
          if (p.slowDuration) {
            target.slowTimer = Math.max(target.slowTimer, p.slowDuration);
          }
          if (!p.piercing) {
            consumed = true;
            break;
          }
        }
      }
    }

    if (!consumed) {
      for (const t of world.turrets) {
        if (t.team === p.team || t.destroyed || p.hitIds.includes(t.id)) continue;
        if (dist(p.x, p.y, t.x, t.y) <= p.radius + t.radius) {
          p.hitIds.push(t.id);
          t.hp = Math.max(0, t.hp - Math.round(p.damage));
          addFloatingText(world, t.x, t.y, `${Math.round(p.damage)}`, '#CBD5E1', 0.9, settings);
          if (t.hp <= 0) {
            t.destroyed = true;
            world.finished = true;
            world.winnerTeam = p.team;
          }
          if (!p.piercing) consumed = true;
          break;
        }
      }
    }

    if (!consumed) {
      nextProjectiles.push(p);
    }
  }
  world.projectiles = nextProjectiles;
}

export function stepHazards(
  world: ArenaWorldState,
  clampedDt: number,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const nextHazards: HazardZoneEntity[] = [];
  for (const hz of world.hazards) {
    const prevTimer = hz.timer;
    hz.timer -= clampedDt;
    const owner = world.fighters.find((f) => f.id === hz.ownerId) ?? null;

    if (hz.kind === 'nova' && hz.timer <= 0) {
      world.slashes.push({
        x: hz.x,
        y: hz.y,
        angle: 0,
        radius: hz.radius,
        arc: Math.PI * 2,
        color: hz.color,
        life: 0.28,
        maxLife: 0.28,
      });
      spawnParticles(world, hz.x, hz.y, hz.color, 18, 220, settings);
      if (isAudioActive) soundEngine.playExplosion();
      for (const f of world.fighters) {
        if (f.team === hz.team || f.dead) continue;
        if (dist(hz.x, hz.y, f.x, f.y) <= hz.radius + f.radius) {
          applyDamage(world, owner, f, hz.damage, true, settings, isAudioActive);
          f.slowTimer = Math.max(f.slowTimer, 1.4);
        }
      }
      continue;
    }

    if (hz.kind === 'vortex') {
      const tickNow = Math.floor(prevTimer / 0.45) !== Math.floor(hz.timer / 0.45);
      for (const f of world.fighters) {
        if (f.team === hz.team || f.dead) continue;
        const d = dist(hz.x, hz.y, f.x, f.y);
        if (d <= hz.radius + f.radius) {
          if (d > 14) {
            f.x += ((hz.x - f.x) / d) * 115 * clampedDt;
            f.y += ((hz.y - f.y) / d) * 115 * clampedDt;
          }
          if (tickNow) {
            applyDamage(world, owner, f, hz.damage, false, settings, isAudioActive);
          }
        }
      }
      if (hz.timer > 0) nextHazards.push(hz);
      continue;
    }

    if (hz.kind === 'steam') {
      const tickNow = Math.floor(prevTimer / 0.5) !== Math.floor(hz.timer / 0.5);
      if (tickNow) {
        spawnParticles(world, hz.x, hz.y, '#F59E0B', 6, 110, settings);
        for (const f of world.fighters) {
          if (f.dead) continue;
          if (dist(hz.x, hz.y, f.x, f.y) <= hz.radius + f.radius) {
            applyDamage(world, null, f, hz.damage, false, settings, isAudioActive);
          }
        }
      }
      if (hz.timer > 0) nextHazards.push(hz);
      continue;
    }

    if (hz.timer > 0) nextHazards.push(hz);
  }
  world.hazards = nextHazards;
}
