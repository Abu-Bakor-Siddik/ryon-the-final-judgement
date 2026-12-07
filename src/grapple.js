/**
 * Pure grappling hook target detection and pendulum swing physics for RYON.
 */

import { MAX_DT, PLAYER_STAND_HEIGHT } from './constants.js';
import { rectsOverlap } from './physics.js';

export const GRAPPLE_MAX_RANGE = 430;
const MIN_ROPE_LEN = 90;
const SWING_PUMP_ACCEL = 980;
const REEL_SPEED = 140;

export function findBestGrappleAnchor(player, grapplePoints, maxRange = GRAPPLE_MAX_RANGE) {
  if (!grapplePoints || grapplePoints.length === 0) return null;
  const px = player.x + player.w * 0.5;
  const py = player.y + player.h * 0.35;

  let best = null;
  let bestScore = Infinity;

  for (let i = 0; i < grapplePoints.length; i++) {
    const g = grapplePoints[i];
    const dx = g.x - px;
    const dy = g.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRange || dist < 40) continue;
    // Prefer anchors above player and in facing direction
    if (dy > 90) continue;
    const facingPenalty = Math.sign(dx) === player.facing ? 0 : 95;
    const score = dist + facingPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = g;
    }
  }
  return best;
}

/**
 * Steps grappling hook attachment, pendulum swing constraint, and momentum release.
 * Returns { handled: boolean, events: string[] }.
 */
export function stepGrapple(player, input, platforms, grapplePoints, bounds, physics, rawDt) {
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
  const events = [];
  const gState = player.grapple;

  if (gState.cooldown > 0) {
    gState.cooldown = Math.max(0, gState.cooldown - dt);
  }

  // Toggle or launch grapple
  if (!gState.active) {
    if (input.grapplePressed && gState.cooldown <= 0) {
      const anchor = findBestGrappleAnchor(player, grapplePoints);
      if (anchor) {
        const px = player.x + player.w * 0.5;
        const py = player.y + player.h * 0.35;
        const dist = Math.hypot(anchor.x - px, anchor.y - py);
        gState.active = true;
        gState.anchor = anchor;
        gState.ropeLen = Math.max(MIN_ROPE_LEN, Math.min(GRAPPLE_MAX_RANGE, dist * 0.92));
        player.onGround = false;
        player.isSliding = false;
        player.isCrouched = false;
        player.h = PLAYER_STAND_HEIGHT;
        player.dashTimer = 0;
        player.airJumpsLeft = 1;
        player.airDashReady = true;
        events.push('grapple_attach');
      }
    }
    if (!gState.active) {
      return { handled: false, events };
    }
  }

  // Release grapple on jump or re-press grapple
  if (input.jumpPressed || (input.grapplePressed && !events.includes('grapple_attach'))) {
    gState.active = false;
    gState.anchor = null;
    gState.cooldown = 0.16;
    if (input.jumpPressed) {
      player.vy = Math.min(player.vy - 240, -physics.jumpVelocity * 0.88);
      player.vx *= 1.12;
      events.push('jump');
    } else {
      events.push('grapple_release');
    }
    return { handled: false, events };
  }

  // Active pendulum swing physics
  const anchor = gState.anchor;
  const moveX = Math.max(-1, Math.min(1, input.moveX || 0));
  if (Math.abs(moveX) > 0.1) {
    player.facing = moveX > 0 ? 1 : -1;
  }

  // Gravity + tangential pump
  player.vy = Math.min(physics.maxFallSpeed, player.vy + physics.gravity * dt);
  player.vx += moveX * SWING_PUMP_ACCEL * dt;

  // Gentle reel-in if rope is very long
  if (gState.ropeLen > 170) {
    gState.ropeLen = Math.max(170, gState.ropeLen - REEL_SPEED * dt);
  }

  // Integrate candidate position
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Rope constraint (taut circle around anchor)
  const cx = player.x + player.w * 0.5;
  const cy = player.y + player.h * 0.35;
  const rx = cx - anchor.x;
  const ry = cy - anchor.y;
  const dist = Math.hypot(rx, ry);

  if (dist > gState.ropeLen && dist > 0.001) {
    const nx = rx / dist;
    const ny = ry / dist;
    const clampedCx = anchor.x + nx * gState.ropeLen;
    const clampedCy = anchor.y + ny * gState.ropeLen;
    player.x = clampedCx - player.w * 0.5;
    player.y = clampedCy - player.h * 0.35;

    // Remove outward radial velocity component so tangential swing speed is preserved
    const radialVel = player.vx * nx + player.vy * ny;
    if (radialVel > 0) {
      player.vx -= radialVel * nx;
      player.vy -= radialVel * ny;
    }
  }

  // Clamp within world bounds and resolve solid platform collisions cleanly
  player.x = Math.max(0, Math.min(bounds.width - player.w, player.x));
  player.y = Math.max(0, Math.min(bounds.height - player.h, player.y));
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind !== 'solid') continue;
    if (rectsOverlap(player, p)) {
      // Push out along smallest axis
      const overlapLeft = player.x + player.w - p.x;
      const overlapRight = p.x + p.w - player.x;
      const overlapTop = player.y + player.h - p.y;
      const overlapBottom = p.y + p.h - player.y;
      const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
      if (minOverlap === overlapTop) {
        player.y = p.y - player.h;
        player.vy = Math.min(0, player.vy);
      } else if (minOverlap === overlapBottom) {
        player.y = p.y + p.h;
        player.vy = Math.max(0, player.vy);
      } else if (minOverlap === overlapLeft) {
        player.x = p.x - player.w;
        player.vx = Math.min(0, player.vx);
      } else {
        player.x = p.x + p.w;
        player.vx = Math.max(0, player.vx);
      }
    }
  }

  player.animTime += dt;
  player.state = 'jump';
  player.squashX += (1 - player.squashX) * Math.min(1, dt * 12);
  player.squashY += (1 - player.squashY) * Math.min(1, dt * 12);

  return { handled: true, events };
}
