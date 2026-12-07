/**
 * Pure Gun-Fu combat, projectile, parry, enemy AI, and pickup simulation for RYON.
 */

import { MAX_DT, PLAYER_STAND_HEIGHT } from './constants.js';
import { rectsOverlap, canStandUp } from './physics.js';
import {
  WEAPONS,
  switchWeapon,
  cycleWeapon,
  startReload,
  finishReload,
  addAmmo,
} from './weapons.js';
import { ENEMY_ARCHETYPES, createPickup } from './enemies.js';

function segmentIntersectsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const checks = [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1],
  ];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0];
    const q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export function hasLineOfSight(x1, y1, x2, y2, platforms) {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind !== 'solid') continue;
    if (segmentIntersectsRect(x1, y1, x2, y2, p)) return false;
  }
  return true;
}

function spawnSparks(world, x, y, color, count = 7, speed = 220, gravity = 0) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = speed * (0.4 + Math.random() * 0.8);
    world.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (gravity > 0 ? 90 : 0),
      gravity,
      life: gravity > 0 ? 0.45 + Math.random() * 0.3 : 0.14 + Math.random() * 0.12,
      maxLife: gravity > 0 ? 0.75 : 0.26,
      color,
      size: gravity > 0 ? 3.5 + Math.random() * 4 : 2.5 + Math.random() * 3,
    });
  }
}

function spawnBloodBurst(world, x, y, dir = 1, count = 22, floorY = null) {
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 1.5;
    const angle = (dir > 0 ? 0 : Math.PI) + spread;
    const spd = 120 + Math.random() * 320;
    world.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 130 - Math.random() * 140,
      gravity: 1020,
      isBlood: true,
      floorY: floorY || y + 42,
      life: 0.5 + Math.random() * 0.35,
      maxLife: 0.85,
      color: i % 3 === 0 ? '#8c0d1e' : '#e01e37',
      size: 4.5 + Math.random() * 5.5,
    });
  }
  if (floorY && world.bloodDecals) {
    world.bloodDecals.push({
      x: x + dir * (10 + Math.random() * 24) - 22,
      y: floorY - 3,
      w: 38 + Math.random() * 34,
      h: 6,
      alpha: 0.85,
    });
    if (world.bloodDecals.length > 60) world.bloodDecals.shift();
  }
}

const HURT_LINES = {
  sword: ['Nani...?! My blade...', 'Mercy... please!', 'Argh... my arm!'],
  gun: ["Don't shoot! I'm done!", 'My leg...!', 'I drop my gun!'],
  heavy: ['Ugh... you monster...', 'Too strong...', 'I cannot stand...'],
  soldier: ['Medics...! Fall back!', 'Hit... need cover!', 'Pinned down...!'],
  bolivia_heavy: ['Armor... breached!', 'Commander... help!', 'Out of rounds...'],
  gangster: ['Badsha Bhai will hear!', 'Wait—I know nothing!', 'Please, brother!'],
  cid: ['Backup... need backup!', 'Target is lethal!', 'Comms are down...!'],
  cid_heavy: ['Visor cracked...!', 'Systems failing!', 'Stand down...!'],
  boss: ['Impossible...!', 'You fight like a demon!'],
  commander: ['How did you survive...?', 'Hold the line...!'],
  badsha: ['Wait... I will talk!', 'Solaiman... knows!'],
  charles: ['Security! Get him!', 'You are too late!'],
  charles_final: ['No... this cannot be!', 'Mahi knew too much...'],
};

function pickHurtLine(type) {
  const list = HURT_LINES[type] || HURT_LINES.sword;
  return list[Math.floor(Math.random() * list.length)];
}

function damageEnemy(world, enemy, amount, knockDir, knockback, events) {
  if (!enemy.alive) return;
  enemy.hp -= amount;
  enemy.hitFlashTimer = 0.12;
  const arch = ENEMY_ARCHETYPES[enemy.type] || ENEMY_ARCHETYPES.sword;
  enemy.vx = knockDir * knockback * arch.knockbackResist;
  spawnSparks(world, enemy.x + enemy.w * 0.5, enemy.y + enemy.h * 0.45, '#ff556b', 9, 260);
  events.push('enemy_hit');

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    enemy.aiState = 'dead';
    world.kills += 1;
    world.player.honor += 20;
    spawnSparks(world, enemy.x + enemy.w * 0.5, enemy.y + enemy.h * 0.5, '#ffd166', 14, 320);
    events.push('enemy_kill');

    if (enemy.type === 'boss' || enemy.type === 'commander' || enemy.type === 'badsha' || enemy.type === 'charles' || enemy.type === 'charles_final') {
      world.bossDefeated = true;
      events.push('boss_defeated');
      return;
    }

    // Drop an ammo crate on defeat (always for gunmen/soldiers/CID/heavy gunners, 50% for melee)
    if (enemy.type === 'gun' || enemy.type === 'soldier' || enemy.type === 'cid' || enemy.type === 'bolivia_heavy' || (world.kills % 2 === 1)) {
      world.pickups.push(
        createPickup({
          id: `drop_${enemy.id}_${world.kills}`,
          kind: 'ammo',
          x: enemy.x + enemy.w * 0.5 - 18,
          y: enemy.y + enemy.h - 32,
        })
      );
    }
  } else {
    // Enter 12-second staggered/idle state when dropping to takedown threshold
    const threshold = Math.max(28, enemy.maxHp * 0.36);
    if (enemy.hp <= threshold && !enemy.staggerUsed && enemy.aiState !== 'staggered') {
      enemy.aiState = 'staggered';
      enemy.staggerTimer = 12.0;
      enemy.staggerUsed = true;
      enemy.hurtLine = pickHurtLine(enemy.type);
      enemy.vx = 0;
    }
  }
}

function damagePlayer(world, amount, knockDir, events) {
  const p = world.player;
  if (p.invulnTimer > 0 || p.dashTimer > 0) return; // Dash/slide grants brief i-frames!
  p.hp = Math.max(0, p.hp - amount);
  p.invulnTimer = 0.65;
  p.hitFlashTimer = 0.18;
  p.vx = knockDir * 240;
  p.vy = -180;
  spawnSparks(world, p.x + p.w * 0.5, p.y + p.h * 0.4, '#ff4057', 10, 220);
  world.hitStopTimer = Math.max(world.hitStopTimer, 0.05);
  events.push('player_hit');

  if (p.hp <= 0) {
    // Respawn cleanly at active checkpoint with full health
    const spawn = world.activeSpawn || world.config.world.spawn;
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.invulnTimer = 1.2;
    events.push('player_respawn');
  }
}

function executeKatanaSwing(world, events) {
  const p = world.player;
  const ws = p.weapons;
  const spec = WEAPONS.katana;

  ws.attackCooldown = spec.cooldown;
  ws.attackAnimTimer = 0.16;
  ws.comboIndex = (ws.comboIndex + 1) % 3;
  ws.comboResetTimer = 0.55;
  events.push('katana_swing');

  // Small forward lunge when swinging on ground
  if (p.onGround && p.dashTimer <= 0) {
    p.vx += p.facing * 130;
  }

  const slashBox = {
    x: p.facing > 0 ? p.x + p.w * 0.4 : p.x + p.w * 0.6 - spec.range,
    y: p.y + 6,
    w: spec.range,
    h: p.h - 10,
  };

  world.slashes.push({
    x: p.x + p.w * 0.5 + p.facing * 26,
    y: p.y + p.h * 0.45,
    facing: p.facing,
    combo: ws.comboIndex,
    life: 0.15,
    maxLife: 0.15,
    radius: spec.range * 0.72,
  });

  // Parry/deflect incoming enemy bullets!
  for (let i = 0; i < world.bullets.length; i++) {
    const b = world.bullets[i];
    if (b.owner !== 'enemy') continue;
    const bRect = { x: b.x - 10, y: b.y - 10, w: 20, h: 20 };
    if (rectsOverlap(slashBox, bRect)) {
      b.owner = 'player';
      b.vx = -b.vx * 1.25;
      b.vy = -b.vy;
      b.damage = 32;
      world.hitStopTimer = Math.max(world.hitStopTimer, 0.045);
      spawnSparks(world, b.x, b.y, '#68d3ff', 10, 280);
      events.push('parry');
    }
  }

  let hitAny = false;
  const katanaBonus = (p.upgrades?.katanaLevel || 0) * 10;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (!e.alive) continue;
    if (rectsOverlap(slashBox, e)) {
      damageEnemy(world, e, spec.damage + katanaBonus, p.facing, spec.knockback, events);
      hitAny = true;
    }
  }
  if (hitAny) {
    world.hitStopTimer = Math.max(world.hitStopTimer, spec.hitStop);
  }
}

function executeGunShot(world, weaponId, events) {
  const p = world.player;
  const ws = p.weapons;
  const spec = WEAPONS[weaponId];
  const slot = ws.ammo[weaponId];

  if (!slot || slot.mag <= 0) {
    if (startReload(ws)) {
      events.push('reload_start');
    }
    return;
  }

  slot.mag -= 1;
  ws.attackCooldown = spec.cooldown;
  ws.attackAnimTimer = 0.14;

  // Align bullet spawn directly with the gun barrel tip of Ryon's sprite
  const isRifle = weaponId === 'rifle';
  const muzzleX = p.x + p.w * 0.5 + p.facing * (isRifle ? 50 : 48);
  const muzzleY = p.y + (p.isSliding ? 26 : isRifle ? 22 : 16);
  const spreadAngle = (Math.random() - 0.5) * spec.spread;

  world.bullets.push({
    owner: 'player',
    x: muzzleX,
    y: muzzleY,
    prevX: muzzleX,
    prevY: muzzleY,
    vx: Math.cos(spreadAngle) * spec.bulletSpeed * p.facing,
    vy: Math.sin(spreadAngle) * spec.bulletSpeed,
    damage: spec.damage,
    knockback: spec.knockback,
    hitStop: spec.hitStop,
    life: 1.1,
    color: isRifle ? '#ffd166' : '#7ae2ff',
  });

  // Crisp muzzle flash sparks at exact barrel tip
  spawnSparks(world, muzzleX, muzzleY, '#ffd166', 6, 190);
  events.push(isRifle ? 'rifle_fire' : 'pistol_fire');

  // Auto-reload when magazine hits 0
  if (slot.mag === 0 && slot.reserve > 0) {
    if (startReload(ws)) {
      events.push('reload_start');
    }
  }
}

function stepBullets(world, dt, events) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    let remove = b.life <= 0 || b.x < 0 || b.x > world.bounds.width;
    const bRect = {
      x: Math.min(b.prevX, b.x) - 3,
      y: b.y - 3,
      w: Math.abs(b.x - b.prevX) + 6,
      h: 6,
    };

    // Hit solid platforms/walls
    if (!remove) {
      for (let j = 0; j < world.platforms.length; j++) {
        const plat = world.platforms[j];
        if (plat.kind !== 'solid') continue;
        if (rectsOverlap(bRect, plat)) {
          spawnSparks(world, b.x, b.y, '#9fb0cc', 4, 140);
          remove = true;
          break;
        }
      }
    }

    // Hit targets
    if (!remove && b.owner === 'player') {
      for (let j = 0; j < world.enemies.length; j++) {
        const e = world.enemies[j];
        if (!e.alive) continue;
        if (rectsOverlap(bRect, e)) {
          damageEnemy(world, e, b.damage, Math.sign(b.vx) || 1, b.knockback || 120, events);
          world.hitStopTimer = Math.max(world.hitStopTimer, b.hitStop || 0.02);
          remove = true;
          break;
        }
      }
    } else if (!remove && b.owner === 'enemy') {
      if (rectsOverlap(bRect, world.player)) {
        damagePlayer(world, b.damage, Math.sign(b.vx) || 1, events);
        remove = true;
      }
    }

    if (remove) {
      world.bullets.splice(i, 1);
    }
  }
}

function triggerBossPower(world, boss, player, events) {
  const bx = boss.x + boss.w * 0.5;
  const by = boss.y + boss.h * 0.5;
  const px = player.x + player.w * 0.5;

  if (boss.type === 'boss') {
    // KAGEYAMA: Phantom Shadow Blink behind Ryon + double shockwave slash
    spawnSparks(world, bx, by, '#e03e52', 14, 240);
    const destX = Math.max(boss.patrolMin, Math.min(boss.patrolMax - boss.w, player.x - player.facing * 75));
    boss.x = destX;
    boss.facing = px >= destX ? 1 : -1;
    world.slashes.push({ x: destX + boss.w * 0.5, y: by, facing: boss.facing, combo: 2, life: 0.28, maxLife: 0.28, radius: 105 });
    spawnSparks(world, destX + boss.w * 0.5, by, '#ff556b', 14, 260);
    events.push('katana_swing');
  } else if (boss.type === 'commander') {
    // OPERATION COMMANDER: 3-strike Artillery Mortar Barrage
    for (let k = -1; k <= 1; k++) {
      world.hazards.push({
        kind: 'mortar',
        x: Math.max(boss.patrolMin, Math.min(boss.patrolMax, px + k * 120)),
        y: boss.y + boss.h,
        radius: 64,
        timer: 0.85 + Math.abs(k) * 0.15,
        maxTimer: 1.0,
        damage: 24,
        triggered: false,
      });
    }
  } else if (boss.type === 'badsha') {
    // BADSHA BHAI: Syndicate Fire Wave across arena floor
    const dir = px >= bx ? 1 : -1;
    world.hazards.push({
      kind: 'firewave',
      x: bx,
      y: boss.y + boss.h - 24,
      vx: dir * 480,
      w: 58,
      h: 48,
      timer: 1.6,
      damage: 22,
    });
  } else if (boss.type === 'charles') {
    // CHARLES (Cox's Bazar): Cyan Stun Flashbang Orb
    const dir = px >= bx ? 1 : -1;
    world.bullets.push({
      owner: 'enemy',
      x: bx + dir * 32,
      y: by - 10,
      prevX: bx,
      prevY: by - 10,
      vx: dir * 680,
      vy: -60,
      damage: 20,
      life: 1.6,
      color: '#5ce1ff',
    });
    events.push('enemy_gun_fire');
  } else if (boss.type === 'charles_final') {
    // CHARLES FINAL (NYC): Charging CID Railgun Laser Beam
    world.hazards.push({
      kind: 'laser',
      x: boss.patrolMin,
      y: by - 14,
      w: boss.patrolMax - boss.patrolMin,
      h: 22,
      timer: 0.95,
      maxTimer: 0.95,
      damage: 28,
      triggered: false,
    });
  }
}

function stepHazards(world, dt, events) {
  const hazards = world.hazards;
  if (!hazards || hazards.length === 0) return;
  const p = world.player;

  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.timer -= dt;

    if (h.kind === 'firewave') {
      h.x += h.vx * dt;
      if (Math.random() < 0.5) {
        spawnSparks(world, h.x + h.w * 0.5, h.y + 12, '#ff6b35', 2, 120);
      }
      if (rectsOverlap({ x: h.x, y: h.y, w: h.w, h: h.h }, p)) {
        damagePlayer(world, h.damage, Math.sign(h.vx) || 1, events);
        hazards.splice(i, 1);
        continue;
      }
    } else if (h.kind === 'mortar' && h.timer <= 0 && !h.triggered) {
      h.triggered = true;
      spawnSparks(world, h.x, h.y - 20, '#ffd166', 18, 320, 600);
      if (Math.abs((p.x + p.w * 0.5) - h.x) <= h.radius && Math.abs((p.y + p.h) - h.y) <= 95) {
        damagePlayer(world, h.damage, 1, events);
      }
      hazards.splice(i, 1);
      continue;
    } else if (h.kind === 'laser' && h.timer <= 0 && !h.triggered) {
      h.triggered = true;
      if (rectsOverlap({ x: h.x, y: h.y, w: h.w, h: h.h }, p)) {
        damagePlayer(world, h.damage, -p.facing, events);
      }
      hazards.splice(i, 1);
      continue;
    }

    if (h.timer <= 0) {
      hazards.splice(i, 1);
    }
  }
}

function stepEnemies(world, dt, events) {
  const p = world.player;
  const pCenterX = p.x + p.w * 0.5;
  const pCenterY = p.y + p.h * 0.5;

  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (!e.alive) continue;

    const arch = ENEMY_ARCHETYPES[e.type] || ENEMY_ARCHETYPES.sword;
    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.cooldownTimer > 0) e.cooldownTimer = Math.max(0, e.cooldownTimer - dt);

    const eCenterX = e.x + e.w * 0.5;
    const eCenterY = e.y + e.h * 0.5;
    const dx = pCenterX - eCenterX;
    const dy = pCenterY - eCenterY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const isBossType = e.type === 'boss' || e.type === 'commander' || e.type === 'badsha' || e.type === 'charles' || e.type === 'charles_final';
    const hasLos = hasLineOfSight(eCenterX, eCenterY - 12, pCenterX, pCenterY - 12, world.platforms);
    const seesPlayer = hasLos && absDx <= arch.detectRange && absDy <= (isBossType ? 420 : 150);

    if (isBossType && (seesPlayer || p.x >= world.bounds.width - 1020)) {
      if (!world.bossActive) {
        world.bossActive = true;
        events.push('boss_engaged');
      }
      if (e.powerCooldown === undefined) e.powerCooldown = 3.2;
      e.powerCooldown = Math.max(0, e.powerCooldown - dt);
      if (e.powerCooldown === 0 && e.aiState !== 'staggered') {
        e.powerCooldown = 5.4;
        triggerBossPower(world, e, p, events);
      }
    }

    const isBossP2 = isBossType && e.hp <= e.maxHp * 0.5;
    const speedMult = isBossP2 ? 1.24 : 1;
    const windupMult = isBossP2 ? 0.78 : 1;

    if (e.aiState === 'staggered') {
      // Staggered/idle for 12s while takedown prompt is active — cannot attack or move
      e.vx = 0;
      e.staggerTimer = Math.max(0, (e.staggerTimer || 0) - dt);
      if (e.staggerTimer === 0) {
        e.aiState = seesPlayer ? 'chase' : 'patrol';
      }
      continue;
    }

    if (e.aiState === 'windup') {
      e.vx *= 0.84;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (isBossType) {
          // Distinct fighting styles per boss!
          if (e.type === 'boss') {
            // KAGEYAMA (Tokyo): Fast Iaido dash-slash + smoke-step lunge
            const dashDist = absDx > 150 ? 185 : 95;
            e.x = Math.max(e.patrolMin, Math.min(e.patrolMax - e.w, e.x + e.facing * dashDist));
            const hitBox = {
              x: e.facing > 0 ? e.x + e.w * 0.25 : e.x + e.w * 0.75 - (arch.attackRange + 30),
              y: e.y + 4,
              w: arch.attackRange + 30,
              h: e.h,
            };
            world.slashes.push({
              x: e.x + e.w * 0.5 + e.facing * 34,
              y: e.y + e.h * 0.45,
              facing: e.facing,
              combo: isBossP2 ? 1 : 0,
              life: 0.22,
              maxLife: 0.22,
              radius: 90,
            });
            if (hasLos && rectsOverlap(hitBox, p)) {
              damagePlayer(world, arch.damage, e.facing, events);
            }
          } else if (e.type === 'commander') {
            // OPERATION COMMANDER (Bolivia): Heavy machine-gun burst OR ground-slam shockwave
            if (absDx > 125) {
              const muzzleX = eCenterX + e.facing * 38;
              const muzzleY = e.y + 28;
              world.bullets.push({
                owner: 'enemy',
                x: muzzleX,
                y: muzzleY,
                prevX: muzzleX,
                prevY: muzzleY,
                vx: e.facing * 840,
                vy: (isBossP2 ? (Math.random() - 0.5) * 60 : 0),
                damage: 17,
                life: 1.5,
                color: '#ffd166',
              });
              spawnSparks(world, muzzleX, muzzleY, '#ffd166', 6, 170);
              events.push('enemy_gun_fire');
            } else {
              spawnSparks(world, eCenterX, e.y + e.h, '#ffd166', 16, 260, 500);
              if (hasLos && absDx <= 135 && absDy <= 90) {
                damagePlayer(world, arch.damage + 4, e.facing, events);
              }
            }
          } else if (e.type === 'badsha') {
            // BADSHA BHAI (Dhaka): Quick-draw revolver OR sweeping machete cleave
            if (absDx > 125) {
              const muzzleX = eCenterX + e.facing * 36;
              const muzzleY = e.y + 26;
              world.bullets.push({
                owner: 'enemy',
                x: muzzleX,
                y: muzzleY,
                prevX: muzzleX,
                prevY: muzzleY,
                vx: e.facing * 900,
                vy: 0,
                damage: 20,
                life: 1.5,
                color: '#ff9f43',
              });
              spawnSparks(world, muzzleX, muzzleY, '#ffd166', 6, 180);
              events.push('enemy_gun_fire');
            } else {
              const hitBox = {
                x: e.facing > 0 ? e.x + e.w * 0.25 : e.x + e.w * 0.75 - arch.attackRange,
                y: e.y + 8,
                w: arch.attackRange + 16,
                h: e.h,
              };
              world.slashes.push({
                x: e.x + e.w * 0.5 + e.facing * 30,
                y: e.y + e.h * 0.45,
                facing: e.facing,
                combo: 2,
                life: 0.22,
                maxLife: 0.22,
                radius: 82,
              });
              if (hasLos && rectsOverlap(hitBox, p)) {
                damagePlayer(world, arch.damage, e.facing, events);
              }
            }
          } else if (e.type === 'charles') {
            // CHARLES (Cox's Bazar): Rapid tactical pistol fire + evasive backstep
            const muzzleX = eCenterX + e.facing * 38;
            const muzzleY = e.y + 22;
            world.bullets.push({
              owner: 'enemy',
              x: muzzleX,
              y: muzzleY,
              prevX: muzzleX,
              prevY: muzzleY,
              vx: e.facing * 920,
              vy: 0,
              damage: 18,
              life: 1.5,
              color: '#7ae2ff',
            });
            spawnSparks(world, muzzleX, muzzleY, '#7ae2ff', 5, 160);
            e.x = Math.max(e.patrolMin, Math.min(e.patrolMax - e.w, e.x - e.facing * 45));
            events.push('enemy_gun_fire');
          } else {
            // CHARLES FINAL (New York): Heavy magnum shot OR close-range tactical counter
            if (absDx > 110) {
              const muzzleX = eCenterX + e.facing * 40;
              const muzzleY = e.y + 22;
              world.bullets.push({
                owner: 'enemy',
                x: muzzleX,
                y: muzzleY,
                prevX: muzzleX,
                prevY: muzzleY,
                vx: e.facing * 980,
                vy: 0,
                damage: 24,
                life: 1.5,
                color: '#ff4d67',
              });
              spawnSparks(world, muzzleX, muzzleY, '#ffd166', 8, 210);
              events.push('enemy_gun_fire');
            } else {
              spawnSparks(world, eCenterX, eCenterY, '#5ce1ff', 14, 280);
              if (hasLos && absDx <= 125) {
                damagePlayer(world, arch.damage, e.facing, events);
              }
            }
          }
        } else if (e.type === 'gun' || e.type === 'soldier' || e.type === 'cid' || e.type === 'bolivia_heavy') {
          // Single aimed shot from barrel tip
          const muzzleX = eCenterX + e.facing * 36;
          const muzzleY = e.y + 24;
          world.bullets.push({
            owner: 'enemy',
            x: muzzleX,
            y: muzzleY,
            prevX: muzzleX,
            prevY: muzzleY,
            vx: e.facing * (e.type === 'bolivia_heavy' ? 860 : 820),
            vy: 0,
            damage: arch.damage,
            life: 1.4,
            color: e.type === 'soldier' || e.type === 'bolivia_heavy' ? '#ffd166' : e.type === 'cid' ? '#5ce1ff' : '#ff4d67',
          });
          spawnSparks(world, muzzleX, muzzleY, '#ffd166', 4, 150);
          events.push('enemy_gun_fire');
        } else {
          // Melee strike check (never hits through solid walls)
          const hitBox = {
            x: e.facing > 0 ? e.x + e.w * 0.5 : e.x + e.w * 0.5 - arch.attackRange,
            y: e.y + 8,
            w: arch.attackRange,
            h: e.h - 12,
          };
          if (hasLos && rectsOverlap(hitBox, p)) {
            damagePlayer(world, arch.damage, e.facing, events);
          }
        }
        e.cooldownTimer = arch.cooldown * windupMult;
        e.aiState = 'recover';
        e.stateTimer = 0.24;
      }
    } else if (e.aiState === 'recover') {
      e.vx *= 0.86;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = seesPlayer ? 'chase' : 'patrol';
      }
    } else if (seesPlayer) {
      e.aiState = 'chase';
      e.facing = dx >= 0 ? 1 : -1;

      const triggerDist = isBossType ? (e.type === 'boss' ? 195 : 420) : arch.attackRange;
      if (absDx <= triggerDist && e.cooldownTimer <= 0) {
        e.aiState = 'windup';
        e.stateTimer = arch.windup * windupMult;
        e.vx = 0;
      } else if (e.type === 'gun' || e.type === 'soldier' || e.type === 'cid' || e.type === 'bolivia_heavy' || e.type === 'charles') {
        if (absDx < 175) {
          e.vx = -e.facing * arch.speed * 0.78;
        } else if (absDx > arch.preferredDist) {
          e.vx = e.facing * arch.speed * speedMult;
        } else {
          e.vx *= 0.8;
        }
      } else {
        e.vx = absDx > 34 ? e.facing * arch.speed * speedMult : 0;
      }
    } else {
      e.aiState = 'patrol';
      const targetPatrolVx = e.patrolDir * arch.speed * 0.48;
      e.vx += (targetPatrolVx - e.vx) * Math.min(1, dt * 8);
      e.facing = e.patrolDir;
      if (e.x <= e.patrolMin) {
        e.x = e.patrolMin;
        e.patrolDir = 1;
      } else if (e.x + e.w >= e.patrolMax) {
        e.x = e.patrolMax - e.w;
        e.patrolDir = -1;
      }
    }

    // Apply horizontal motion clamped to enemy's patrol ledge bounds
    e.x = Math.max(e.patrolMin - 30, Math.min(e.patrolMax + 30 - e.w, e.x + e.vx * dt));
  }
}

function stepCompanions(world, dt, events) {
  const allies = world.companions;
  if (!allies || allies.length === 0) return;

  const p = world.player;
  const gravity = world.config?.physics?.gravity || 1950;

  for (let i = 0; i < allies.length; i++) {
    const a = allies[i];
    if (a.fireCooldown > 0) a.fireCooldown = Math.max(0, a.fireCooldown - dt);
    if (a.aimTimer > 0) a.aimTimer = Math.max(0, a.aimTimer - dt);

    const targetX = p.x + a.offsetX * p.facing;
    const dx = targetX - a.x;
    if (Math.abs(dx) > 22) {
      a.vx = Math.sign(dx) * Math.min(360, Math.abs(dx) * 4.2);
      a.facing = Math.sign(dx);
    } else {
      a.vx *= 0.8;
      a.facing = p.facing;
    }

    if (a.onGround && (p.y + p.h < a.y + a.h - 48 || Math.abs(dx) > 260)) {
      a.vy = -660;
      a.onGround = false;
    }

    if (Math.hypot(p.x - a.x, p.y - a.y) > 640) {
      a.x = Math.max(48, p.x - p.facing * 75);
      a.y = p.y - 20;
      a.vx = 0;
      a.vy = 0;
    }

    a.vy = Math.min(1000, a.vy + gravity * dt);
    a.x = Math.max(40, Math.min(world.bounds.width - 40 - a.w, a.x + a.vx * dt));
    const prevBottom = a.y + a.h;
    a.y += a.vy * dt;
    a.onGround = false;

    for (let j = 0; j < world.platforms.length; j++) {
      const plat = world.platforms[j];
      if (!rectsOverlap(a, plat)) continue;
      if (plat.kind === 'oneway') {
        if (a.vy >= 0 && prevBottom <= plat.y + 10) {
          a.y = plat.y - a.h;
          a.vy = 0;
          a.onGround = true;
        }
      } else if (a.vy >= 0) {
        a.y = plat.y - a.h;
        a.vy = 0;
        a.onGround = true;
      }
    }

    if (a.fireCooldown <= 0) {
      const acx = a.x + a.w * 0.5;
      const acy = a.y + 34;
      let bestTarget = null;
      let bestDist = 520;
      for (let k = 0; k < world.enemies.length; k++) {
        const e = world.enemies[k];
        if (!e.alive) continue;
        const ecx = e.x + e.w * 0.5;
        const ecy = e.y + 34;
        const dist = Math.hypot(ecx - acx, ecy - acy);
        if (dist < bestDist && hasLineOfSight(acx, acy, ecx, ecy, world.platforms)) {
          bestDist = dist;
          bestTarget = e;
        }
      }
      if (bestTarget) {
        const dir = bestTarget.x + bestTarget.w * 0.5 >= acx ? 1 : -1;
        a.facing = dir;
        a.aimTimer = 0.7;
        a.fireCooldown = 0.85 + i * 0.18;
        const muzzleX = acx + dir * 24;
        world.bullets.push({
          owner: 'player',
          x: muzzleX,
          y: acy,
          prevX: muzzleX,
          prevY: acy,
          vx: dir * 1360,
          vy: ((bestTarget.y + 34) - acy) * 1.2,
          damage: 11,
          knockback: 60,
          hitStop: 0,
          life: 0.9,
          color: '#68d3ff',
        });
        events.push('ally_fire');
      }
    }
  }
}

function stepPickups(world, events) {
  const p = world.player;
  for (let i = 0; i < world.pickups.length; i++) {
    const pk = world.pickups[i];
    if (pk.collected) continue;
    if (rectsOverlap(p, pk)) {
      pk.collected = true;
      if (pk.kind === 'intel') {
        p.honor += 45;
        p.hp = Math.min(p.maxHp, p.hp + 25);
        world.intelCollected += 1;
        spawnSparks(world, pk.x + pk.w * 0.5, pk.y + pk.h * 0.5, '#5ce1ff', 12, 220);
        events.push('pickup_intel');
      } else {
        addAmmo(p.weapons, 12, 28);
        spawnSparks(world, pk.x + pk.w * 0.5, pk.y + pk.h * 0.5, '#ffd166', 8, 180);
        events.push('pickup_ammo');
      }
    }
  }
}

function stepCheckpoints(world, events) {
  const p = world.player;
  for (let i = 0; i < world.checkpoints.length; i++) {
    const cp = world.checkpoints[i];
    if (cp.activated) continue;
    const cpRect = { x: cp.x - 24, y: cp.y, w: 68, h: 96 };
    if (rectsOverlap(p, cpRect)) {
      cp.activated = true;
      world.activeSpawn = { x: cp.x, y: cp.y + 12 };
      p.hp = Math.min(p.maxHp, p.hp + 25);
      spawnSparks(world, cp.x + 16, cp.y + 32, '#ff556b', 14, 240);
      events.push('checkpoint');
    }
  }
}

export const UPGRADE_COST = 40;

export function applyUpgrade(world, key) {
  const p = world.player;
  if (p.honor < UPGRADE_COST) return false;
  if (key === 'hp') {
    p.honor -= UPGRADE_COST;
    p.upgrades.hpLevel += 1;
    p.maxHp += 25;
    p.hp = p.maxHp;
    return true;
  }
  if (key === 'katana') {
    p.honor -= UPGRADE_COST;
    p.upgrades.katanaLevel += 1;
    return true;
  }
  if (key === 'ammo') {
    p.honor -= UPGRADE_COST;
    p.upgrades.ammoLevel += 1;
    addAmmo(p.weapons, 24, 42);
    return true;
  }
  return false;
}

export function findTakedownTarget(player, enemies, maxRange = 175) {
  const px = player.x + player.w * 0.5;
  const py = player.y + player.h * 0.5;
  let best = null;
  let bestScore = Infinity;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const lowHpThreshold = Math.max(28, e.maxHp * 0.36);
    if (e.hp > lowHpThreshold && e.aiState !== 'staggered') continue;
    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.5;
    const dist = Math.hypot(ex - px, ey - py);
    if (dist <= maxRange) {
      // Prefer enemy Ryon is facing / looking at, then closest
      const facingPenalty = Math.sign(ex - px) === player.facing ? 0 : 45;
      const score = dist + facingPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
  }
  return best;
}

function canStandAt(x, standY, w, platforms) {
  const box = { x: x + 2, y: standY, w: w - 4, h: PLAYER_STAND_HEIGHT };
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind !== 'solid') continue;
    if (rectsOverlap(box, p)) return false;
  }
  return true;
}

function startTakedown(world, target, events) {
  const p = world.player;
  const td = p.takedown;
  const dir = target.x + target.w * 0.5 >= p.x + p.w * 0.5 ? 1 : -1;
  const standDist = (p.weapons.equipped || 'katana') === 'katana' ? 48 : 74;
  const standY = target.y + target.h - PLAYER_STAND_HEIGHT;

  // Check free standing spot beside target; if crouched under an overhang,
  // auto-move to a free standing spot beside target, or refuse if boxed in.
  let chosenX = target.x + (dir > 0 ? -standDist : target.w + standDist - p.w);
  let chosenFacing = dir;
  if (!canStandAt(chosenX, standY, p.w, world.platforms)) {
    const altX = target.x + (dir > 0 ? target.w + standDist - p.w : -standDist);
    if (canStandAt(altX, standY, p.w, world.platforms)) {
      chosenX = altX;
      chosenFacing = -dir;
    } else if (!canStandUp(p, world.platforms)) {
      return false; // Completely boxed in under low blocks — cannot execute
    }
  }

  // Automatically transition Ryon to free standing position for execution
  p.h = PLAYER_STAND_HEIGHT;
  p.isCrouched = false;
  p.isSliding = false;
  p.facing = chosenFacing;

  td.active = true;
  td.enemyType = target.type;
  td.weaponType = p.weapons.equipped || 'katana';
  const isBoss = target.type === 'boss' || target.type === 'commander' || target.type === 'badsha' || target.type === 'charles' || target.type === 'charles_final';
  td.duration = isBoss ? 0.78 : td.weaponType === 'rifle' ? 0.65 : 0.52;
  td.timer = td.duration;
  td.targetId = target.id;
  td.style = td.weaponType;
  td.stage = 0;
  td.startX = p.x;
  td.startY = standY;
  td.targetX = chosenX;
  td.targetY = standY;
  p.y = standY;
  p.invulnTimer = td.duration + 0.4;
  p.grapple.active = false;
  p.grapple.anchor = null;

  world.slowMoTimer = td.duration;
  world.timeScale = 0.25;
  events.push('takedown_start');
  return true;
}

function stepTakedown(world, rawDt, events) {
  const p = world.player;
  const td = p.takedown;
  if (!td.active) return false;

  td.timer = Math.max(0, td.timer - rawDt);
  const progress = 1 - td.timer / Math.max(0.01, td.duration);
  const target = world.enemies.find((e) => e.id === td.targetId && e.alive);
  const tx = target ? target.x + target.w * 0.5 : td.targetX + p.w * 0.5;
  const ty = target ? target.y + target.h * 0.5 : td.targetY + p.h * 0.5;

  // Move smoothly to execution position in first 25%, holding the equipped weapon!
  const moveT = Math.min(1, progress / 0.25);
  p.x = td.startX + (td.targetX - td.startX) * moveT;
  p.y = td.startY + (td.targetY - td.startY) * moveT;
  p.state = 'idle';
  p.weapons.attackAnimTimer = 0.12;

  if (td.weaponType === 'handgun') {
    // 9MM HEADSHOT: Aim handgun at head level and fire point-blank headshot!
    if (progress >= 0.35 && td.stage < 1) {
      td.stage = 1;
      const muzzleX = p.x + p.w * 0.5 + p.facing * 48;
      const muzzleY = p.y + 16;
      world.bullets.push({
        owner: 'player',
        x: tx,
        y: muzzleY,
        prevX: muzzleX,
        prevY: muzzleY,
        vx: p.facing * 1200,
        vy: 0,
        damage: 0,
        life: 0.08,
        color: '#7ae2ff',
      });
      spawnSparks(world, muzzleX, muzzleY, '#ffd166', 8, 200);
      spawnBloodBurst(world, tx, ty - 24, p.facing, 28, target ? target.y + target.h : ty + 42);
      if (target) target.hitFlashTimer = 0.18;
      events.push('pistol_fire');
    }
  } else if (td.weaponType === 'rifle') {
    // AR 10-ROUND CHEST BURST: Rapidly fire 10 chest rounds across progress 0.25..0.95
    if (progress >= 0.25) {
      const targetBurst = Math.min(10, Math.floor(((progress - 0.25) / 0.7) * 10) + 1);
      while (td.stage < targetBurst) {
        td.stage += 1;
        const muzzleX = p.x + p.w * 0.5 + p.facing * 50;
        const muzzleY = p.y + 22;
        const chestY = ty - 6 + (Math.random() - 0.5) * 14;
        world.bullets.push({
          owner: 'player',
          x: tx,
          y: chestY,
          prevX: muzzleX,
          prevY: muzzleY,
          vx: p.facing * 1400,
          vy: 0,
          damage: 0,
          life: 0.06,
          color: '#ffd166',
        });
        spawnSparks(world, muzzleX, muzzleY, '#ffd166', 4, 150);
        spawnBloodBurst(world, tx, chestY, p.facing, 6, target ? target.y + target.h : ty + 42);
        if (target) target.hitFlashTimer = 0.08;
        if (td.stage % 2 === 1) events.push('rifle_fire');
      }
    }
  } else {
    // KATANA IAIDO SEVER: First cut drops enemy to knees, second crimson cut finishes!
    if (progress >= 0.3 && td.stage < 1) {
      td.stage = 1;
      world.slashes.push({ x: tx, y: ty + 6, facing: p.facing, combo: 0, life: 0.22, maxLife: 0.22, radius: 72 });
      spawnBloodBurst(world, tx, ty + 4, p.facing, 20, target ? target.y + target.h : ty + 42);
      if (target) {
        target.aiState = 'kneeling';
        target.hitFlashTimer = 0.14;
      }
      events.push('katana_swing');
    }
    if (progress >= 0.68 && td.stage < 2) {
      td.stage = 2;
      world.slashes.push({ x: tx, y: ty - 16, facing: -p.facing, combo: 1, life: 0.26, maxLife: 0.26, radius: 86 });
      spawnBloodBurst(world, tx, ty - 20, p.facing, 28, target ? target.y + target.h : ty + 42);
      events.push('katana_swing');
    }
  }

  p.vx = 0;
  p.vy = 0;

  if (td.timer === 0) {
    td.active = false;
    world.slowMoTimer = 0;
    world.timeScale = 1;

    if (target) {
      damageEnemy(world, target, target.hp + 999, p.facing, 320, events);
      world.takedowns += 1;
      p.honor += 15;
      p.hp = Math.min(p.maxHp, p.hp + 14);
      world.hitStopTimer = 0.08;
      events.push('takedown_finish');
    }
  }
  return true;
}

/**
 * Advances combat, weapons, bullets, enemy AI, and pickups for `rawDt` seconds.
 */
export function stepCombat(world, input, rawDt, unscaledDt = rawDt) {
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
  const events = [];
  if (dt <= 0) return events;

  const p = world.player;
  const ws = p.weapons;

  if (stepTakedown(world, unscaledDt, events)) {
    // Decay visual slashes & sparks during slow-mo takedown
    for (let i = world.slashes.length - 1; i >= 0; i--) {
      world.slashes[i].life -= unscaledDt;
      if (world.slashes[i].life <= 0) world.slashes.splice(i, 1);
    }
    for (let i = world.sparks.length - 1; i >= 0; i--) {
      const s = world.sparks[i];
      s.x += s.vx * unscaledDt;
      s.y += s.vy * unscaledDt;
      if (s.gravity) s.vy += s.gravity * unscaledDt;
      s.life -= unscaledDt;
      if (s.life <= 0) world.sparks.splice(i, 1);
    }
    return events;
  }

  // Contextual takedown trigger
  if (input.takedownPressed) {
    const target = findTakedownTarget(p, world.enemies);
    if (target && startTakedown(world, target, events)) {
      return events;
    }
  }

  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  if (ws.drawTimer > 0) ws.drawTimer = Math.max(0, ws.drawTimer - dt);
  if (ws.attackCooldown > 0) ws.attackCooldown = Math.max(0, ws.attackCooldown - dt);
  if (ws.attackAnimTimer > 0) ws.attackAnimTimer = Math.max(0, ws.attackAnimTimer - dt);
  if (ws.comboResetTimer > 0) {
    ws.comboResetTimer = Math.max(0, ws.comboResetTimer - dt);
    if (ws.comboResetTimer === 0) ws.comboIndex = 0;
  }

  // Weapon switching (explicit slot or cycle)
  if (input.selectWeapon && switchWeapon(ws, input.selectWeapon)) {
    events.push('weapon_switch');
  } else if (input.swapWeaponPressed) {
    cycleWeapon(ws);
    events.push('weapon_switch');
  }

  // Manual reload
  if (input.reloadPressed && startReload(ws)) {
    events.push('reload_start');
  }

  // Reload timer
  if (ws.reloadTimer > 0) {
    ws.reloadTimer = Math.max(0, ws.reloadTimer - dt);
    if (ws.reloadTimer === 0) {
      finishReload(ws);
      events.push('reload_complete');
    }
  }

  // Attack / Fire
  const spec = WEAPONS[ws.equipped];
  const wantsFire = spec.auto ? Boolean(input.attackHeld) : Boolean(input.attackPressed);
  if (wantsFire && ws.drawTimer <= 0 && ws.attackCooldown <= 0 && ws.reloadTimer <= 0) {
    if (spec.kind === 'melee') {
      executeKatanaSwing(world, events);
    } else {
      executeGunShot(world, ws.equipped, events);
    }
  }

  stepBullets(world, dt, events);
  stepHazards(world, dt, events);
  stepEnemies(world, dt, events);
  stepCompanions(world, dt, events);
  stepPickups(world, events);
  stepCheckpoints(world, events);

  // Decay visual slashes & sparks
  for (let i = world.slashes.length - 1; i >= 0; i--) {
    world.slashes[i].life -= dt;
    if (world.slashes[i].life <= 0) world.slashes.splice(i, 1);
  }
  for (let i = world.sparks.length - 1; i >= 0; i--) {
    const s = world.sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.gravity) {
      s.vy += s.gravity * dt;
    } else {
      s.vx *= 0.9;
      s.vy *= 0.9;
    }
    s.life -= dt;
    if (s.life <= 0) world.sparks.splice(i, 1);
  }

  return events;
}
