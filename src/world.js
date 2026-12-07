/**
 * Pure world and player state builders for RYON.
 */

import {
  PLAYER_WIDTH,
  PLAYER_STAND_HEIGHT,
  PLAYER_MAX_HP,
  resolveConfig,
} from './constants.js';
import { createWeaponState } from './weapons.js';
import { createEnemy, createPickup } from './enemies.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    w: PLAYER_WIDTH,
    h: PLAYER_STAND_HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1, // 1 = right, -1 = left
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    invulnTimer: 0,
    hitFlashTimer: 0,
    onGround: false,
    wallDir: 0,
    wallCoyoteTimer: 0,
    lastWallDir: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    airJumpsLeft: 1,
    airDashReady: true,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,
    isSliding: false,
    isCrouched: false,
    wallJumpLockTimer: 0,
    state: 'idle',
    animTime: 0,
    squashX: 1,
    squashY: 1,
    afterimages: [],
    weapons: createWeaponState(),
    honor: 0,
    upgrades: {
      hpLevel: 0,
      katanaLevel: 0,
      ammoLevel: 0,
    },
    grapple: {
      active: false,
      anchor: null,
      ropeLen: 0,
      cooldown: 0,
    },
    takedown: {
      active: false,
      timer: 0,
      duration: 0.42,
      targetId: null,
      style: 'katana',
      startX: 0,
      startY: 0,
      targetX: 0,
      targetY: 0,
    },
  };
}

function buildChapterProps(worldWidth, theme) {
  const props = [];
  const groundY = theme === 'coxs' ? 880 : 1020;
  for (let x = 220; x < worldWidth - 360; x += 430) {
    if (theme === 'bolivia') {
      props.push({ kind: 'tree', x, y: x > 2900 ? 960 : 1020, w: 220, h: 270 });
      if (x % 860 === 220) {
        props.push({ kind: 'crate', x: x + 180, y: x > 2900 ? 960 : 1020, w: 84, h: 84 });
      }
    } else if (theme === 'tokyo' || theme === 'dhaka') {
      props.push({ kind: x % 860 === 220 ? 'car' : 'crate', x, y: groundY, w: x % 860 === 220 ? 220 : 86, h: x % 860 === 220 ? 82 : 86 });
    } else if (theme === 'coxs') {
      props.push({ kind: x % 860 === 220 ? 'tree' : 'crate', x, y: x < 1100 ? 1020 : x < 3000 ? 940 : 880, w: x % 860 === 220 ? 190 : 84, h: x % 860 === 220 ? 230 : 84 });
    } else if (theme === 'newyork') {
      props.push({ kind: 'crate', x, y: 1020, w: 88, h: 88 });
    }
  }
  if (theme === 'coxs' || theme === 'bolivia') {
    props.push({ kind: 'heli', x: worldWidth - 340, y: theme === 'coxs' ? 880 : 960, w: 320, h: 120 });
  }
  return props;
}

export function createWorldState(rawConfig, chapterMeta = null) {
  const config = resolveConfig(rawConfig);
  const world = {
    chapterId: chapterMeta?.id || 'tokyo',
    theme: chapterMeta?.theme || 'tokyo',
    bossName: chapterMeta?.bossName || 'KAGEYAMA — YAKUZA GANG LEADER',
    config,
    player: createPlayer(config.world.spawn),
    platforms: config.world.platforms.map((p) => ({ ...p })),
    enemies: config.world.enemies.map(createEnemy),
    pickups: config.world.pickups.map(createPickup),
    grapplePoints: config.world.grapplePoints.map((g) => ({ ...g })),
    checkpoints: config.world.checkpoints.map((cp) => ({ ...cp, activated: false })),
    activeSpawn: { ...config.world.spawn },
    bullets: [],
    slashes: [],
    sparks: [],
    hazards: [],
    props: buildChapterProps(config.world.width, chapterMeta?.theme || 'tokyo'),
    bloodDecals: [],
    bounds: {
      width: config.world.width,
      height: config.world.height,
    },
    dust: [],
    hitStopTimer: 0,
    timeScale: 1,
    slowMoTimer: 0,
    kills: 0,
    takedowns: 0,
    intelCollected: 0,
    bossActive: false,
    bossDefeated: false,
    startTimeSec: 0,
    elapsedSec: 0,
  };
  // In Bolivia commando flashback, equip Assault Rifle by default with extra ammo
  // and deploy Ryon's 2 surviving commando squadmates!
  world.companions = [];
  if (world.chapterId === 'bolivia') {
    world.player.weapons.equipped = 'rifle';
    world.player.weapons.previous = 'rifle';
    world.player.weapons.ammo.rifle.reserve = 112;
    world.companions = [
      {
        id: 'ally_1',
        name: 'TARIQ',
        x: config.world.spawn.x - 56,
        y: config.world.spawn.y,
        w: 36,
        h: 84,
        vx: 0,
        vy: 0,
        facing: 1,
        offsetX: -66,
        fireCooldown: 0.4,
        onGround: false,
      },
      {
        id: 'ally_2',
        name: 'RAFIQ',
        x: config.world.spawn.x - 105,
        y: config.world.spawn.y,
        w: 36,
        h: 84,
        vx: 0,
        vy: 0,
        facing: 1,
        offsetX: -124,
        fireCooldown: 0.7,
        onGround: false,
      },
    ];
  }
  return world;
}
