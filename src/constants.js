/**
 * Shared immutable constants and default configuration for RYON.
 * Pure module — no DOM, window, or lib references.
 */

export const VIEWPORT_WIDTH = 1280;
export const VIEWPORT_HEIGHT = 720;
export const MAX_DT = 0.11;

export const PLAYER_WIDTH = 36;
export const PLAYER_STAND_HEIGHT = 84;
export const PLAYER_SLIDE_HEIGHT = 44;
export const PLAYER_MAX_HP = 100;

export const DEFAULT_PHYSICS = {
  runSpeed: 420,
  jumpVelocity: 760,
  doubleJumpVelocity: 660,
  gravity: 1950,
  maxFallSpeed: 1050,
  dashSpeed: 680,
  dashDuration: 0.22,
  slideDuration: 0.28,
  dashCooldown: 0.36,
  wallSlideSpeed: 180,
  wallJumpX: 470,
  wallJumpY: 740,
  coyoteTime: 0.1,
  jumpBufferTime: 0.11,
};

export const DEFAULT_WORLD = {
  width: 2400,
  height: 1400,
  spawn: { x: 160, y: 936 },
  platforms: [
    { id: 'ground', x: 0, y: 1020, w: 2400, h: 380, kind: 'solid' },
    { id: 'wall_left', x: 0, y: 0, w: 40, h: 1400, kind: 'solid' },
    { id: 'wall_right', x: 2360, y: 0, w: 40, h: 1400, kind: 'solid' },
  ],
};

/**
 * Merges incoming gameConfig safely with defaults so missing fields never break gameplay.
 */
export function resolveConfig(rawConfig) {
  const cfg = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const physics = {
    ...DEFAULT_PHYSICS,
    ...(cfg.physics && typeof cfg.physics === 'object' ? cfg.physics : {}),
  };
  const rawWorld = cfg.world && typeof cfg.world === 'object' ? cfg.world : {};
  const platforms = Array.isArray(rawWorld.platforms) && rawWorld.platforms.length > 0
    ? rawWorld.platforms.map((p, idx) => ({
        id: typeof p.id === 'string' ? p.id : `plat_${idx}`,
        x: Number.isFinite(p.x) ? p.x : 0,
        y: Number.isFinite(p.y) ? p.y : 0,
        w: Math.max(20, Number.isFinite(p.w) ? p.w : 100),
        h: Math.max(16, Number.isFinite(p.h) ? p.h : 24),
        kind: p.kind === 'oneway' ? 'oneway' : 'solid',
      }))
    : DEFAULT_WORLD.platforms.map((p) => ({ ...p }));

  const spawn = {
    x: Number.isFinite(rawWorld.spawn?.x) ? rawWorld.spawn.x : DEFAULT_WORLD.spawn.x,
    y: Number.isFinite(rawWorld.spawn?.y) ? rawWorld.spawn.y : DEFAULT_WORLD.spawn.y,
  };

  const enemies = Array.isArray(rawWorld.enemies)
    ? rawWorld.enemies.map((e, idx) => ({
        id: typeof e.id === 'string' ? e.id : `enemy_${idx}`,
        type:
          e.type === 'gun' ||
          e.type === 'heavy' ||
          e.type === 'boss' ||
          e.type === 'soldier' ||
          e.type === 'commander' ||
          e.type === 'badsha' ||
          e.type === 'cid' ||
          e.type === 'charles' ||
          e.type === 'charles_final' ||
          e.type === 'gangster' ||
          e.type === 'bolivia_heavy' ||
          e.type === 'cid_heavy'
            ? e.type
            : 'sword',
        x: Number.isFinite(e.x) ? e.x : 500,
        y: Number.isFinite(e.y) ? e.y : 936,
        patrolMin: Number.isFinite(e.patrolMin) ? e.patrolMin : 400,
        patrolMax: Number.isFinite(e.patrolMax) ? e.patrolMax : 700,
      }))
    : [];

  const pickups = Array.isArray(rawWorld.pickups)
    ? rawWorld.pickups.map((pk, idx) => ({
        id: typeof pk.id === 'string' ? pk.id : `pickup_${idx}`,
        kind: pk.kind === 'intel' ? 'intel' : 'ammo',
        x: Number.isFinite(pk.x) ? pk.x : 300,
        y: Number.isFinite(pk.y) ? pk.y : 980,
      }))
    : [];

  const checkpoints = Array.isArray(rawWorld.checkpoints)
    ? rawWorld.checkpoints.map((cp, idx) => ({
        id: typeof cp.id === 'string' ? cp.id : `cp_${idx}`,
        x: Number.isFinite(cp.x) ? cp.x : 2070,
        y: Number.isFinite(cp.y) ? cp.y : 924,
      }))
    : [];

  const grapplePoints = Array.isArray(rawWorld.grapplePoints)
    ? rawWorld.grapplePoints.map((g, idx) => ({
        id: typeof g.id === 'string' ? g.id : `grp_${idx}`,
        x: Number.isFinite(g.x) ? g.x : 500,
        y: Number.isFinite(g.y) ? g.y : 400,
      }))
    : [];

  return {
    physics,
    world: {
      width: Math.max(720, Number.isFinite(rawWorld.width) ? rawWorld.width : DEFAULT_WORLD.width),
      height: Math.max(720, Number.isFinite(rawWorld.height) ? rawWorld.height : DEFAULT_WORLD.height),
      spawn,
      platforms,
      enemies,
      pickups,
      grapplePoints,
      checkpoints,
    },
  };
}
