import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createWorldState } from '../src/world.js';
import { CHAPTERS } from '../src/levels.js';
import { stepCombat, applyUpgrade } from '../src/combat.js';

const rawConfig = JSON.parse(fs.readFileSync(new URL('../game_config.json', import.meta.url), 'utf8'));

// 1. Checkpoint activation updates activeSpawn and heals Ryon
{
  const world = createWorldState(rawConfig);
  const cp = world.checkpoints[0];
  world.player.hp = 60;
  world.player.x = cp.x;
  world.player.y = cp.y;

  const ev = stepCombat(world, {}, 1 / 60);
  assert.ok(ev.includes('checkpoint'));
  assert.equal(cp.activated, true);
  assert.equal(world.activeSpawn.x, cp.x);
  assert.equal(world.player.hp, 85);
}

// 2. Secret Intel pickup + Upgrade purchase
{
  const world = createWorldState(rawConfig);
  const intel = world.pickups.find((p) => p.kind === 'intel');
  assert.ok(intel, 'Should have secret intel pickup');
  world.player.x = intel.x;
  world.player.y = intel.y;

  const ev = stepCombat(world, {}, 1 / 60);
  assert.ok(ev.includes('pickup_intel'));
  assert.equal(world.intelCollected, 1);
  assert.ok(world.player.honor >= 45);

  const ok = applyUpgrade(world, 'katana');
  assert.equal(ok, true);
  assert.equal(world.player.upgrades.katanaLevel, 1);
}

// 3. Boss engagement & defeat triggers boss_defeated
{
  const world = createWorldState(rawConfig);
  const boss = world.enemies.find((e) => e.type === 'boss');
  assert.ok(boss, 'Boss should exist in Tokyo Penthouse');
  world.player.x = boss.x - 60;
  world.player.y = boss.y;
  world.player.facing = 1;

  const ev1 = stepCombat(world, {}, 1 / 60);
  assert.ok(ev1.includes('boss_engaged'));
  assert.equal(world.bossActive, true);

  boss.hp = 20;
  const ev2 = stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  assert.ok(ev2.includes('takedown_start'));

  let defeated = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('boss_defeated')) {
      defeated = true;
      break;
    }
  }
  assert.equal(defeated, true, 'Executing boss should emit boss_defeated');
  assert.equal(world.bossDefeated, true);
}

// 4. Chapter 2 (Bolivia) initializes with Assault Rifle, soldiers, and Operation Commander boss
{
  const world = createWorldState({ physics: rawConfig.physics, world: CHAPTERS.bolivia.world }, CHAPTERS.bolivia);
  assert.equal(world.chapterId, 'bolivia');
  assert.equal(world.player.weapons.equipped, 'rifle');
  assert.equal(world.companions.length, 2, 'Bolivia should deploy 2 surviving commando companions');
  const commander = world.enemies.find((e) => e.type === 'commander');
  assert.ok(commander, 'Operation Commander boss should exist in Bolivia');
  commander.hp = 20;
  world.player.x = commander.x - 50;
  world.player.y = commander.y;
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  let defeated = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('boss_defeated')) {
      defeated = true;
      break;
    }
  }
  assert.equal(defeated, true, 'Defeating Operation Commander should emit boss_defeated');
}

// 5. Chapter 3 (Dhaka) initializes with Badsha Bhai boss & Solaiman mini-boss
{
  const world = createWorldState({ physics: rawConfig.physics, world: CHAPTERS.dhaka.world }, CHAPTERS.dhaka);
  assert.equal(world.chapterId, 'dhaka');
  const badsha = world.enemies.find((e) => e.type === 'badsha');
  assert.ok(badsha, 'Badsha Bhai boss should exist in Dhaka');
  badsha.hp = 20;
  world.player.x = badsha.x - 50;
  world.player.y = badsha.y;
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  let defeated = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('boss_defeated')) {
      defeated = true;
      break;
    }
  }
  assert.equal(defeated, true, 'Defeating Badsha Bhai should emit boss_defeated');
}

// 6. Chapter 4 (Cox's Bazar) initializes with CID operatives and Charles boss
{
  const world = createWorldState({ physics: rawConfig.physics, world: CHAPTERS.coxs.world }, CHAPTERS.coxs);
  assert.equal(world.chapterId, 'coxs');
  const charles = world.enemies.find((e) => e.type === 'charles');
  assert.ok(charles, 'Charles boss should exist in Coxs Bazar');
  charles.hp = 20;
  world.player.x = charles.x - 50;
  world.player.y = charles.y;
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  let defeated = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('boss_defeated')) {
      defeated = true;
      break;
    }
  }
  assert.equal(defeated, true, 'Defeating Charles should emit boss_defeated');
}

// 7. Chapter 5 (New York) initializes with CID HQ and Charles Final Judgment boss
{
  const world = createWorldState({ physics: rawConfig.physics, world: CHAPTERS.newyork.world }, CHAPTERS.newyork);
  assert.equal(world.chapterId, 'newyork');
  const charlesFinal = world.enemies.find((e) => e.type === 'charles_final');
  assert.ok(charlesFinal, 'Charles Final Judgment boss should exist in New York');
  charlesFinal.hp = 20;
  world.player.x = charlesFinal.x - 50;
  world.player.y = charlesFinal.y;
  stepCombat(world, { takedownPressed: true }, 1 / 60, 1 / 60);
  let defeated = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepCombat(world, {}, (1 / 60) * world.timeScale, 1 / 60);
    if (ev.includes('boss_defeated')) {
      defeated = true;
      break;
    }
  }
  assert.equal(defeated, true, 'Defeating Charles Final should emit boss_defeated');
}

console.log('All RYON Step 5 boss, checkpoint & upgrade tests passed!');
