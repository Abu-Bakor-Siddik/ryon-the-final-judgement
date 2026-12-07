import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createWorldState } from '../src/world.js';
import { stepCombat } from '../src/combat.js';

const rawConfig = JSON.parse(fs.readFileSync(new URL('../game_config.json', import.meta.url), 'utf8'));

function stepC(world, count, inputFn, dt = 1 / 60) {
  const all = [];
  for (let i = 0; i < count; i++) {
    const input = typeof inputFn === 'function' ? inputFn(i) : inputFn;
    all.push(...stepCombat(world, input, dt));
  }
  return all;
}

// 1. Weapon switching triggers draw timer and cycles Katana -> Handgun -> Rifle
{
  const world = createWorldState(rawConfig);
  assert.equal(world.player.weapons.equipped, 'katana');

  const ev1 = stepC(world, 1, { swapWeaponPressed: true });
  assert.ok(ev1.includes('weapon_switch'));
  assert.equal(world.player.weapons.equipped, 'handgun');
  assert.ok(world.player.weapons.drawTimer > 0);

  stepC(world, 15, {});
  assert.equal(world.player.weapons.drawTimer, 0);

  stepC(world, 1, { swapWeaponPressed: true });
  assert.equal(world.player.weapons.equipped, 'rifle');
}

// 2. Katana melee slash damages Yakuza enemy and parries incoming enemy bullet
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0];
  world.player.x = enemy.x - 42;
  world.player.y = enemy.y;
  world.player.facing = 1;

  // Incoming enemy bullet right in front of Ryon
  world.bullets.push({
    owner: 'enemy',
    x: world.player.x + world.player.w + 20,
    y: world.player.y + 30,
    prevX: world.player.x + world.player.w + 24,
    prevY: world.player.y + 30,
    vx: -500,
    vy: 0,
    damage: 15,
    life: 1,
    color: '#ff4d67',
  });

  const startHp = enemy.hp;
  const ev = stepC(world, 1, { attackPressed: true });
  assert.ok(ev.includes('katana_swing'), 'Should swing katana');
  assert.ok(ev.includes('parry'), 'Should parry incoming bullet');
  assert.ok(ev.includes('enemy_hit'), 'Should hit adjacent Yakuza');
  assert.ok(enemy.hp < startHp, 'Enemy HP should decrease');
  assert.ok(world.hitStopTimer > 0, 'Hit-stop should engage on impact');
}

// 3. Handgun fires projectile, consumes magazine, reloads from reserve
{
  const world = createWorldState(rawConfig);
  stepC(world, 1, { selectWeapon: 'handgun' });
  stepC(world, 15, {}); // Finish draw

  const startMag = world.player.weapons.ammo.handgun.mag;
  const ev = stepC(world, 1, { attackPressed: true });
  assert.ok(ev.includes('pistol_fire'));
  assert.equal(world.player.weapons.ammo.handgun.mag, startMag - 1);
  assert.equal(world.bullets.length, 1);

  // Manual reload
  stepC(world, 1, { reloadPressed: true });
  assert.ok(world.player.weapons.reloadTimer > 0);
  stepC(world, 60, {});
  assert.equal(world.player.weapons.ammo.handgun.mag, 12);
  assert.equal(world.player.weapons.ammo.handgun.reserve, 35);
}

// 3. Enemies cannot detect or hit Ryon through a solid wall (hasLineOfSight)
{
  const world = createWorldState(rawConfig);
  const enemy = world.enemies[0]; // yak_1 at x=790, y=936
  // Place Ryon on the left side of chimney_right (x=1300..1348) and enemy on the right side
  enemy.x = 1365;
  enemy.y = 936;
  enemy.patrolMin = 1355;
  enemy.patrolMax = 1500;
  world.player.x = 1255;
  world.player.y = 936;

  stepC(world, 45, {});
  assert.equal(enemy.aiState, 'patrol', 'Enemy separated by solid wall must not spot or attack Ryon');
  assert.equal(world.player.hp, 100, 'Player behind solid wall must take zero damage');
}

// 4. Ammo crate pickup replenishes handgun and rifle reserves
{
  const world = createWorldState(rawConfig);
  world.player.weapons.ammo.handgun.reserve = 10;
  world.player.weapons.ammo.rifle.reserve = 10;
  const pk = world.pickups[0];
  world.player.x = pk.x;
  world.player.y = pk.y - 20;

  const ev = stepC(world, 1, {});
  assert.ok(ev.includes('pickup_ammo'));
  assert.equal(pk.collected, true);
  assert.ok(world.player.weapons.ammo.handgun.reserve > 10);
  assert.ok(world.player.weapons.ammo.rifle.reserve > 10);
}

console.log('All RYON Step 3 combat & weapon tests passed!');
