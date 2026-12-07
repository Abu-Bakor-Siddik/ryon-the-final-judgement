import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createWorldState } from '../src/world.js';
import { findBestGrappleAnchor, stepGrapple } from '../src/grapple.js';
import { findTakedownTarget, stepCombat } from '../src/combat.js';

const rawConfig = JSON.parse(fs.readFileSync(new URL('../game_config.json', import.meta.url), 'utf8'));

// 1. Grapple detection, pendulum swing, and jump release
{
  const world = createWorldState(rawConfig);
  const anchor = world.grapplePoints[0]; // { x: 470, y: 540 }
  world.player.x = anchor.x - 160;
  world.player.y = anchor.y + 180;
  world.player.facing = 1;

  const found = findBestGrappleAnchor(world.player, world.grapplePoints);
  assert.equal(found?.id, anchor.id, 'Should detect nearest overhead grapple anchor');

  const attachRes = stepGrapple(
    world.player,
    { grapplePressed: true },
    world.platforms,
    world.grapplePoints,
    world.bounds,
    world.config.physics,
    1 / 60
  );
  assert.equal(attachRes.handled, true, 'Grapple should take over player physics');
  assert.ok(attachRes.events.includes('grapple_attach'));
  assert.equal(world.player.grapple.active, true);

  // Swing right for 20 frames
  for (let i = 0; i < 20; i++) {
    stepGrapple(
      world.player,
      { moveX: 1 },
      world.platforms,
      world.grapplePoints,
      world.bounds,
      world.config.physics,
      1 / 60
    );
  }
  assert.ok(world.player.vx > 80, 'Swinging right should build horizontal momentum');

  // Jump release off grapple
  const relRes = stepGrapple(
    world.player,
    { jumpPressed: true },
    world.platforms,
    world.grapplePoints,
    world.bounds,
    world.config.physics,
    1 / 60
  );
  assert.equal(world.player.grapple.active, false);
  assert.ok(relRes.events.includes('jump'));
  assert.ok(world.player.vy < -400, 'Jump release should launch Ryon upward');
}

// 2. Contextual Takedown on low-HP enemy triggers slow-mo, executes target, and heals Ryon
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0];
  enemy.hp = 20; // Low HP threshold
  world.player.hp = 70;
  world.player.x = enemy.x - 60;
  world.player.y = enemy.y;
  world.player.facing = 1;

  const target = findTakedownTarget(world.player, world.enemies);
  assert.equal(target?.id, enemy.id, 'Low-HP nearby enemy should be valid takedown target');

  const startEv = stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  assert.ok(startEv.includes('takedown_start'));
  assert.equal(world.player.takedown.active, true);
  assert.equal(world.player.takedown.enemyType, enemy.type);
  assert.ok(world.timeScale < 0.5, 'Takedown should engage slow motion');

  let finished = false;
  for (let i = 0; i < 35; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('takedown_finish')) {
      finished = true;
      break;
    }
  }
  assert.equal(finished, true, 'Takedown should complete cleanly');
  assert.equal(enemy.alive, false, 'Target should be eliminated');
  assert.equal(world.timeScale, 1, 'Time scale should restore to 1.0');
  assert.ok(world.player.hp > 70, 'Adrenaline heal should restore HP');
  assert.equal(world.takedowns, 1);
}

// 3. Low-HP enemy enters 12s staggered state (cannot attack) and each weapon has its own takedown style
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0]; // maxHp = 75
  world.player.x = enemy.x - 42;
  world.player.y = enemy.y;
  world.player.facing = 1;

  // Hit enemy twice with Katana to drop into staggered threshold
  stepCombat(world, { attackPressed: true }, 1 / 60, 1 / 60);
  for (let i = 0; i < 20; i++) stepCombat(world, {}, 1 / 60, 1 / 60);
  stepCombat(world, { attackPressed: true }, 1 / 60, 1 / 60);

  assert.equal(enemy.aiState, 'staggered', 'Enemy at low HP should stagger for 12s');
  assert.ok(enemy.staggerTimer >= 11.5, 'Stagger timer should be ~12 seconds');
  const startHp = world.player.hp;
  for (let i = 0; i < 120; i++) stepCombat(world, {}, 1 / 60, 1 / 60);
  assert.equal(world.player.hp, startHp, 'Staggered enemy must not attack Ryon');

  // Switch to handgun and trigger takedown -> fires headshot with handgun
  stepCombat(world, { selectWeapon: 'handgun' }, 1 / 60, 1 / 60);
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  assert.equal(world.player.takedown.weaponType, 'handgun');
  let pistolShots = 0;
  for (let i = 0; i < 40; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('pistol_fire')) pistolShots += 1;
  }
  assert.ok(pistolShots >= 1, 'Handgun takedown should fire 9mm headshot');
  assert.equal(enemy.alive, false);
}

// 4. Assault Rifle takedown fires 10-round chest burst
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0];
  enemy.hp = 20;
  enemy.aiState = 'staggered';
  world.player.x = enemy.x - 60;
  world.player.y = enemy.y;
  stepCombat(world, { selectWeapon: 'rifle' }, 1 / 60, 1 / 60);
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  for (let i = 0; i < 45; i++) {
    stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
  }
  assert.equal(enemy.alive, false, 'AR 10-round burst takedown should eliminate staggered enemy');
}

// 5. Crouched under low block auto-repositions to free standing spot for takedown
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0];
  enemy.hp = 20;
  enemy.aiState = 'staggered';
  enemy.x = 760;
  enemy.y = 1020 - enemy.h;
  // Place Ryon crouched right under the right edge of beam_slide (x: 500..730, bottom at 960)
  world.player.x = 700;
  world.player.h = 44;
  world.player.y = 1020 - 44;
  world.player.isCrouched = true;
  world.player.facing = 1;

  const ev = stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  assert.ok(ev.includes('takedown_start'), 'Should execute by moving to free standing spot beside enemy');
  assert.equal(world.player.h, 84, 'Ryon should transition to standing height');
  assert.equal(world.player.isCrouched, false);
}

console.log('All RYON Step 4 grapple & takedown tests passed!');
