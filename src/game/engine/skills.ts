import { soundEngine, triggerHaptic } from '../audio';
import { FighterEntity, GameSettings, HeroDefinition } from '../types';
import {
  addFloatingText,
  applyDamage,
  getAutoAimAngle,
  spawnParticles,
} from './combat';
import { clamp, dist, normalizeAngle } from './math';
import { ArenaWorldState } from './types';

export function handleBasicAttack(
  world: ArenaWorldState,
  f: FighterEntity,
  hero: HeroDefinition,
  manualAngle: number,
  useAutoAim: boolean,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const combatAngle = useAutoAim
    ? getAutoAimAngle(world, f, manualAngle, hero.stats.attackRange)
    : manualAngle;

  f.attackCd = hero.stats.attackCooldown;
  f.attackAnimTimer = 0.26;
  f.angle = combatAngle;
  const isCrit = Math.random() < hero.stats.critChance;

  if (isAudioActive && f.isPlayer) {
    soundEngine.playAttack(hero.id);
  }

  if (hero.attackType === 'melee') {
    world.slashes.push({
      x: f.x,
      y: f.y,
      angle: combatAngle,
      radius: hero.stats.attackRange,
      arc: 1.45,
      color: hero.accentColor,
      life: 0.15,
      maxLife: 0.15,
    });

    for (const other of world.fighters) {
      if (other.team === f.team || other.dead) continue;
      const d = dist(f.x, f.y, other.x, other.y);
      if (d <= hero.stats.attackRange + other.radius) {
        const angToTarget = Math.atan2(other.y - f.y, other.x - f.x);
        if (
          Math.abs(normalizeAngle(angToTarget - combatAngle)) <= 1.05 ||
          d < f.radius + other.radius + 14
        ) {
          applyDamage(world, f, other, hero.stats.attackDamage, isCrit, settings, isAudioActive);
        }
      }
    }

    for (const t of world.turrets) {
      if (t.team === f.team || t.destroyed) continue;
      if (dist(f.x, f.y, t.x, t.y) <= hero.stats.attackRange + t.radius) {
        t.hp = Math.max(0, t.hp - hero.stats.attackDamage);
        addFloatingText(world, t.x, t.y, `${hero.stats.attackDamage}`, '#CBD5E1', 0.95, settings);
        if (t.hp <= 0) {
          t.destroyed = true;
          world.finished = true;
          world.winnerTeam = f.team;
        }
      }
    }
  } else {
    const speed = hero.id === 'vesper' ? 760 : 610;
    world.projectiles.push({
      id: `proj_${world.elapsed}_${f.id}_${Math.random()}`,
      ownerId: f.id,
      team: f.team,
      x: f.x + Math.cos(combatAngle) * (f.radius + 8),
      y: f.y + Math.sin(combatAngle) * (f.radius + 8),
      vx: Math.cos(combatAngle) * speed,
      vy: Math.sin(combatAngle) * speed,
      radius: hero.id === 'vesper' ? 5 : 7,
      damage: isCrit ? hero.stats.attackDamage * 1.4 : hero.stats.attackDamage,
      color: hero.accentColor,
      life: hero.stats.attackRange / speed + 0.08,
      maxLife: hero.stats.attackRange / speed + 0.08,
      hitIds: [],
      kind: hero.id === 'vesper' ? 'rail' : 'prism',
    });
  }
}

export function handleSkill1(
  world: ArenaWorldState,
  f: FighterEntity,
  hero: HeroDefinition,
  manualAngle: number,
  useAutoAim: boolean,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const sk = hero.skills.skill1;
  f.skill1Cd = sk.cooldown;
  f.skillAnimTimer = 0.34;
  const skillAngle = useAutoAim
    ? getAutoAimAngle(world, f, manualAngle, sk.range)
    : manualAngle;
  f.angle = skillAngle;
  if (isAudioActive && f.isPlayer) {
    soundEngine.playSkill(hero.id);
    triggerHaptic(settings.haptics, 18);
  }

  const skDamage = hero.stats.attackDamage * sk.damageMultiplier;

  if (hero.id === 'kuro') {
    world.slashes.push({
      x: f.x,
      y: f.y,
      angle: skillAngle,
      radius: sk.range,
      arc: 1.7,
      color: '#E2E8F0',
      life: 0.24,
      maxLife: 0.24,
    });
    world.projectiles.push({
      id: `sk_${world.elapsed}_${f.id}`,
      ownerId: f.id,
      team: f.team,
      x: f.x + Math.cos(skillAngle) * 20,
      y: f.y + Math.sin(skillAngle) * 20,
      vx: Math.cos(skillAngle) * 520,
      vy: Math.sin(skillAngle) * 520,
      radius: 26,
      damage: skDamage,
      color: '#E2E8F0',
      life: 0.36,
      maxLife: 0.36,
      piercing: true,
      hitIds: [],
      kind: 'frost',
      slowDuration: 1.6,
    });
  } else if (hero.id === 'vesper') {
    world.projectiles.push({
      id: `sk_${world.elapsed}_${f.id}`,
      ownerId: f.id,
      team: f.team,
      x: f.x + Math.cos(skillAngle) * 22,
      y: f.y + Math.sin(skillAngle) * 22,
      vx: Math.cos(skillAngle) * 620,
      vy: Math.sin(skillAngle) * 620,
      radius: 10,
      damage: skDamage,
      color: '#CBD5E1',
      life: 0.6,
      maxLife: 0.6,
      hitIds: [],
      kind: 'frost',
      slowDuration: 2.0,
      explodeRadius: 95,
    });
  } else if (hero.id === 'bastion') {
    f.shield += 320;
    f.speedBuffTimer = Math.max(f.speedBuffTimer, 3.0);
    f.armorBuffTimer = Math.max(f.armorBuffTimer, 3.0);
    addFloatingText(world, f.x, f.y, '+320 SHIELD', '#F59E0B', 1.1, settings);
    world.slashes.push({
      x: f.x,
      y: f.y,
      angle: 0,
      radius: sk.range,
      arc: Math.PI * 2,
      color: '#F59E0B',
      life: 0.28,
      maxLife: 0.28,
    });
    for (const other of world.fighters) {
      if (other.team === f.team || other.dead) continue;
      if (dist(f.x, f.y, other.x, other.y) <= sk.range + other.radius) {
        applyDamage(world, f, other, skDamage, false, settings, isAudioActive);
      }
    }
  } else if (hero.id === 'nyx') {
    const tx = clamp(f.x + Math.cos(skillAngle) * 190, 40, world.arena.width - 40);
    const ty = clamp(f.y + Math.sin(skillAngle) * 190, 40, world.arena.height - 40);
    world.hazards.push({
      id: `nova_${world.elapsed}_${f.id}`,
      ownerId: f.id,
      team: f.team,
      x: tx,
      y: ty,
      radius: 105,
      kind: 'nova',
      timer: 0.6,
      duration: 0.6,
      damage: skDamage,
      triggered: false,
      color: '#CBD5E1',
    });
  } else if (hero.id === 'zephyr') {
    [-0.22, 0, 0.22].forEach((offset, idx) => {
      const a = skillAngle + offset;
      world.projectiles.push({
        id: `kunai_${world.elapsed}_${f.id}_${idx}`,
        ownerId: f.id,
        team: f.team,
        x: f.x + Math.cos(a) * 20,
        y: f.y + Math.sin(a) * 20,
        vx: Math.cos(a) * 680,
        vy: Math.sin(a) * 680,
        radius: 7,
        damage: skDamage * 0.52,
        color: '#E2E8F0',
        life: 0.45,
        maxLife: 0.45,
        hitIds: [],
        kind: 'kunai',
        slowDuration: 1.1,
      });
    });
  }
}

export function handleUltimate(
  world: ArenaWorldState,
  f: FighterEntity,
  hero: HeroDefinition,
  manualAngle: number,
  useAutoAim: boolean,
  settings: GameSettings,
  isAudioActive: boolean
) {
  const ult = hero.skills.ultimate;
  f.ultCd = ult.cooldown;
  f.ultAnimTimer = 0.48;
  const ultAngle = useAutoAim
    ? getAutoAimAngle(world, f, manualAngle, ult.range)
    : manualAngle;
  f.angle = ultAngle;
  if (isAudioActive && f.isPlayer) {
    soundEngine.playUltimate(hero.id);
    triggerHaptic(settings.haptics, 28);
  }
  const ultDamage = hero.stats.attackDamage * ult.damageMultiplier;

  if (hero.id === 'kuro') {
    f.shield += 220;
    f.speedBuffTimer = Math.max(f.speedBuffTimer, 2.5);
    world.slashes.push({
      x: f.x,
      y: f.y,
      angle: 0,
      radius: ult.range,
      arc: Math.PI * 2,
      color: '#E2E8F0',
      life: 0.35,
      maxLife: 0.35,
    });
    spawnParticles(world, f.x, f.y, '#E2E8F0', 22, 260, settings);
    for (const other of world.fighters) {
      if (other.team === f.team || other.dead) continue;
      if (dist(f.x, f.y, other.x, other.y) <= ult.range + other.radius) {
        applyDamage(world, f, other, ultDamage, true, settings, isAudioActive);
      }
    }
  } else if (hero.id === 'vesper') {
    const len = ult.range;
    const x2 = f.x + Math.cos(ultAngle) * len;
    const y2 = f.y + Math.sin(ultAngle) * len;
    world.beams.push({
      x1: f.x,
      y1: f.y,
      x2,
      y2,
      color: '#F8FAFC',
      life: 0.32,
      maxLife: 0.32,
      width: 18,
    });
    const dx = x2 - f.x;
    const dy = y2 - f.y;
    const l2 = dx * dx + dy * dy || 1;
    for (const other of world.fighters) {
      if (other.team === f.team || other.dead) continue;
      const t = clamp(((other.x - f.x) * dx + (other.y - f.y) * dy) / l2, 0, 1);
      const px = f.x + t * dx;
      const py = f.y + t * dy;
      if (dist(px, py, other.x, other.y) <= other.radius + 18) {
        applyDamage(world, f, other, ultDamage, true, settings, isAudioActive);
      }
    }
  } else if (hero.id === 'bastion') {
    f.x = clamp(f.x + Math.cos(ultAngle) * 75, f.radius + 16, world.arena.width - f.radius - 16);
    f.y = clamp(f.y + Math.sin(ultAngle) * 75, f.radius + 16, world.arena.height - f.radius - 16);
    world.slashes.push({
      x: f.x,
      y: f.y,
      angle: 0,
      radius: ult.range,
      arc: Math.PI * 2,
      color: '#F59E0B',
      life: 0.38,
      maxLife: 0.38,
    });
    spawnParticles(world, f.x, f.y, '#F59E0B', 24, 240, settings);
    for (const other of world.fighters) {
      if (other.team === f.team || other.dead) continue;
      if (dist(f.x, f.y, other.x, other.y) <= ult.range + other.radius) {
        other.stunTimer = Math.max(other.stunTimer, 1.5);
        addFloatingText(world, other.x, other.y, 'STUNNED', '#F59E0B', 1.15, settings);
        applyDamage(world, f, other, ultDamage, false, settings, isAudioActive);
      }
    }
  } else if (hero.id === 'nyx') {
    const vx = clamp(f.x + Math.cos(ultAngle) * 210, 80, world.arena.width - 80);
    const vy = clamp(f.y + Math.sin(ultAngle) * 210, 80, world.arena.height - 80);
    world.hazards.push({
      id: `vortex_${world.elapsed}_${f.id}`,
      ownerId: f.id,
      team: f.team,
      x: vx,
      y: vy,
      radius: 145,
      kind: 'vortex',
      timer: 2.4,
      duration: 2.4,
      damage: ultDamage * 0.32,
      triggered: false,
      color: '#CBD5E1',
    });
  } else if (hero.id === 'zephyr') {
    const nearest = world.fighters
      .filter((e) => e.team !== f.team && !e.dead)
      .sort((a, b) => dist(f.x, f.y, a.x, a.y) - dist(f.x, f.y, b.x, b.y))[0];

    if (nearest && dist(f.x, f.y, nearest.x, nearest.y) <= ult.range + 40) {
      f.invulnTimer = 0.45;
      f.speedBuffTimer = Math.max(f.speedBuffTimer, 2.2);
      world.beams.push({
        x1: f.x,
        y1: f.y,
        x2: nearest.x,
        y2: nearest.y,
        color: '#F8FAFC',
        life: 0.25,
        maxLife: 0.25,
        width: 8,
      });
      f.x = clamp(nearest.x - Math.cos(ultAngle) * 32, f.radius + 16, world.arena.width - f.radius - 16);
      f.y = clamp(nearest.y - Math.sin(ultAngle) * 32, f.radius + 16, world.arena.height - f.radius - 16);
      applyDamage(world, f, nearest, ultDamage, true, settings, isAudioActive);
    } else {
      f.speedBuffTimer = Math.max(f.speedBuffTimer, 2.5);
      world.slashes.push({
        x: f.x,
        y: f.y,
        angle: ultAngle,
        radius: 130,
        arc: Math.PI * 1.4,
        color: '#F8FAFC',
        life: 0.25,
        maxLife: 0.25,
      });
    }
  }
}
