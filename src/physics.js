/**
 * Pure deterministic 2D kinematic platformer physics for RYON.
 * Supports responsive running, variable-height jump, coyote time, jump buffering,
 * double jump, wall sliding, wall jumping, ground tactical slide (under low ceilings),
 * and aerial dash.
 */

import {
  MAX_DT,
  PLAYER_STAND_HEIGHT,
  PLAYER_SLIDE_HEIGHT,
} from './constants.js';

const GROUND_ACCEL = 3500;
const GROUND_DECEL = 3200;
const AIR_ACCEL = 2200;
const AIR_DECEL = 900;
const WALL_COYOTE_TIME = 0.09;
const WALL_JUMP_LOCK = 0.12;
const JUMP_CUT_MULTIPLIER = 0.48;
const HARD_LAND_SPEED = 720;

export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Checks whether Ryon can stand up from crouch/slide without colliding with a solid ceiling.
 */
export function canStandUp(player, platforms) {
  const standHeight = PLAYER_STAND_HEIGHT;
  const heightDiff = standHeight - player.h;
  if (heightDiff <= 0) return true;
  const standBox = {
    x: player.x + 1,
    y: player.y - heightDiff,
    w: player.w - 2,
    h: standHeight,
  };
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind !== 'solid') continue;
    if (rectsOverlap(standBox, p)) return false;
  }
  return true;
}

function setPlayerHeight(player, nextHeight) {
  if (player.h === nextHeight) return;
  const bottom = player.y + player.h;
  player.h = nextHeight;
  player.y = bottom - nextHeight;
}

function moveTowards(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

/**
 * Advances Ryon by `rawDt` seconds using `input` and `platforms`.
 * Returns an array of gameplay event names ('jump', 'double_jump', 'wall_jump',
 * 'land', 'hard_land', 'slide', 'dash') for haptics and visual effects.
 */
export function stepPlayer(player, input, platforms, bounds, physics, rawDt, windForce = 0) {
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
  const events = [];
  if (dt <= 0) return events;

  const moveX = Math.max(-1, Math.min(1, input.moveX || 0));
  const jumpPressed = Boolean(input.jumpPressed);
  const jumpHeld = Boolean(input.jumpHeld);
  const jumpReleased = Boolean(input.jumpReleased);
  const dashPressed = Boolean(input.dashPressed);
  const dropPressed = Boolean(input.dropPressed);

  const wasOnGround = player.onGround;
  const prevVy = player.vy;

  // Timers
  player.animTime += dt;
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.wallJumpLockTimer > 0) player.wallJumpLockTimer = Math.max(0, player.wallJumpLockTimer - dt);
  if (player.coyoteTimer > 0) player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  if (player.wallCoyoteTimer > 0) player.wallCoyoteTimer = Math.max(0, player.wallCoyoteTimer - dt);

  if (jumpPressed) {
    player.jumpBufferTimer = physics.jumpBufferTime;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Update facing when not locked in dash/wall-jump
  if (player.dashTimer <= 0 && player.wallJumpLockTimer <= 0 && Math.abs(moveX) > 0.1) {
    player.facing = moveX > 0 ? 1 : -1;
  }

  // Trigger tactical slide (on ground) or air dash (in air)
  if (dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    const dir = Math.abs(moveX) > 0.1 ? (moveX > 0 ? 1 : -1) : player.facing;
    if (player.onGround) {
      player.dashDir = dir;
      player.facing = dir;
      player.dashTimer = physics.slideDuration;
      player.dashCooldown = physics.dashCooldown;
      player.isSliding = true;
      player.isCrouched = true;
      setPlayerHeight(player, PLAYER_SLIDE_HEIGHT);
      player.vx = dir * physics.dashSpeed;
      player.squashX = 1.24;
      player.squashY = 0.78;
      events.push('slide');
    } else if (player.airDashReady) {
      player.dashDir = dir;
      player.facing = dir;
      player.dashTimer = physics.dashDuration;
      player.dashCooldown = physics.dashCooldown;
      player.airDashReady = false;
      player.isSliding = false;
      player.vx = dir * physics.dashSpeed;
      player.vy = 0;
      player.squashX = 1.28;
      player.squashY = 0.76;
      events.push('dash');
    }
  }

  // Active slide or air-dash
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    if (player.isSliding) {
      // Tactical ground slide decelerates slightly at the tail end
      const slideFactor = 0.7 + 0.3 * (player.dashTimer / Math.max(0.01, physics.slideDuration));
      player.vx = player.dashDir * physics.dashSpeed * slideFactor;
    } else {
      // Crisp horizontal air-dash
      player.vx = player.dashDir * physics.dashSpeed;
      player.vy = 0;
    }
    if (player.dashTimer === 0) {
      player.isSliding = false;
      if (canStandUp(player, platforms)) {
        setPlayerHeight(player, PLAYER_STAND_HEIGHT);
        player.isCrouched = false;
      } else {
        // Stay crouched until clear of overhang
        player.isCrouched = true;
      }
    }
  } else {
    // Auto-stand once clear of low ceiling
    if (player.isCrouched && canStandUp(player, platforms)) {
      setPlayerHeight(player, PLAYER_STAND_HEIGHT);
      player.isCrouched = false;
    }

    // Standard horizontal acceleration + optional environmental wind (Bolivia)
    if (player.wallJumpLockTimer <= 0) {
      const speedCap = player.isCrouched ? physics.runSpeed * 0.58 : physics.runSpeed;
      const targetVx = moveX * speedCap;
      if (player.onGround) {
        const rate = Math.abs(targetVx) > 0.1 ? GROUND_ACCEL : GROUND_DECEL;
        player.vx = moveTowards(player.vx, targetVx, rate * dt);
        if (Math.abs(windForce) > 1) {
          player.vx += windForce * 0.45 * dt;
        }
      } else {
        const rate = Math.abs(targetVx) > 0.1 ? AIR_ACCEL : AIR_DECEL;
        player.vx = moveTowards(player.vx, targetVx, rate * dt);
        if (Math.abs(windForce) > 1) {
          player.vx += windForce * 1.15 * dt;
        }
      }
    }
  }

  // Jump resolution (buffered jump -> ground/coyote -> wall jump -> double jump)
  if (player.jumpBufferTimer > 0) {
    const canGroundJump = player.onGround || player.coyoteTimer > 0;
    const canWallJump = !canGroundJump && (player.wallDir !== 0 || player.wallCoyoteTimer > 0);

    if (canGroundJump && (!player.isCrouched || canStandUp(player, platforms))) {
      // Cancel slide into jump-out momentum!
      if (player.isSliding || player.isCrouched) {
        player.dashTimer = 0;
        player.isSliding = false;
        player.isCrouched = false;
        setPlayerHeight(player, PLAYER_STAND_HEIGHT);
      }
      player.vy = -physics.jumpVelocity;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.squashX = 0.78;
      player.squashY = 1.24;
      events.push('jump');
    } else if (canWallJump) {
      const wallSide = player.wallDir !== 0 ? player.wallDir : player.lastWallDir;
      player.dashTimer = 0;
      player.isSliding = false;
      player.vx = -wallSide * physics.wallJumpX;
      player.vy = -physics.wallJumpY;
      player.facing = -wallSide;
      player.wallDir = 0;
      player.wallCoyoteTimer = 0;
      player.wallJumpLockTimer = WALL_JUMP_LOCK;
      player.jumpBufferTimer = 0;
      player.airDashReady = true;
      player.squashX = 0.76;
      player.squashY = 1.26;
      events.push('wall_jump');
    } else if (player.airJumpsLeft > 0 && (!player.isCrouched || canStandUp(player, platforms))) {
      player.dashTimer = 0;
      player.isSliding = false;
      player.isCrouched = false;
      setPlayerHeight(player, PLAYER_STAND_HEIGHT);
      player.vy = -physics.doubleJumpVelocity;
      player.airJumpsLeft -= 1;
      player.jumpBufferTimer = 0;
      player.squashX = 0.82;
      player.squashY = 1.2;
      events.push('double_jump');
    }
  }

  // Variable jump height cut on release
  if (jumpReleased && player.vy < -180 && player.dashTimer <= 0) {
    player.vy *= JUMP_CUT_MULTIPLIER;
  }

  // Gravity (suppressed during air-dash; clamped during wall-slide)
  const isAirDashing = player.dashTimer > 0 && !player.isSliding;
  if (!isAirDashing) {
    player.vy = Math.min(physics.maxFallSpeed, player.vy + physics.gravity * dt);
  }

  // --- Horizontal movement & solid collision resolution ---
  player.x += player.vx * dt;
  player.wallDir = 0;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind !== 'solid') continue;
    if (!rectsOverlap(player, p)) continue;

    if (player.vx > 0) {
      player.x = p.x - player.w;
      player.vx = 0;
      player.wallDir = 1;
    } else if (player.vx < 0) {
      player.x = p.x + p.w;
      player.vx = 0;
      player.wallDir = -1;
    }
  }

  // Clamp to world horizontal bounds
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
    player.wallDir = -1;
  } else if (player.x + player.w > bounds.width) {
    player.x = bounds.width - player.w;
    player.vx = 0;
    player.wallDir = 1;
  }

  // --- Vertical movement & solid / one-way collision resolution ---
  const prevBottom = player.y + player.h;
  player.y += player.vy * dt;
  player.onGround = false;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!rectsOverlap(player, p)) continue;

    if (p.kind === 'oneway') {
      // Land on top only when falling through top surface and not pressing drop
      if (!dropPressed && player.vy >= 0 && prevBottom <= p.y + 8) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
      }
      continue;
    }

    // Solid platform vertical resolution
    if (player.vy >= 0) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy < 0) {
      player.y = p.y + p.h;
      player.vy = 0;
    }
  }

  // World floor safety clamp (never fall out of bounds in Step 1 prototype)
  if (player.y + player.h > bounds.height) {
    player.y = bounds.height - player.h;
    player.vy = 0;
    player.onGround = true;
  }

  // Detect wall proximity when airborne (1px probe so wall-slide sticks reliably)
  if (!player.onGround && player.wallDir === 0) {
    const rightProbe = { x: player.x + player.w, y: player.y + 8, w: 2, h: player.h - 16 };
    const leftProbe = { x: player.x - 2, y: player.y + 8, w: 2, h: player.h - 16 };
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.kind !== 'solid') continue;
      if (rectsOverlap(rightProbe, p)) {
        player.wallDir = 1;
        break;
      }
      if (rectsOverlap(leftProbe, p)) {
        player.wallDir = -1;
        break;
      }
    }
  }

  // Grounding reset & landing events
  if (player.onGround) {
    player.coyoteTimer = physics.coyoteTime;
    player.airJumpsLeft = 1;
    player.airDashReady = true;
    player.wallDir = 0;
    if (!wasOnGround && prevVy > 120) {
      if (prevVy >= HARD_LAND_SPEED) {
        player.squashX = 1.28;
        player.squashY = 0.74;
        events.push('hard_land');
      } else {
        player.squashX = 1.14;
        player.squashY = 0.86;
        events.push('land');
      }
    }
  } else if (player.wallDir !== 0 && !isAirDashing) {
    // Wall-slide friction when pressing into wall or falling along wall
    const pushingIntoWall =
      (player.wallDir === 1 && moveX > 0.1) ||
      (player.wallDir === -1 && moveX < -0.1);
    if (player.vy > 0 && (pushingIntoWall || player.vy > physics.wallSlideSpeed)) {
      player.vy = Math.min(player.vy, physics.wallSlideSpeed);
    }
    player.wallCoyoteTimer = WALL_COYOTE_TIME;
    player.lastWallDir = player.wallDir;
    player.airJumpsLeft = 1;
  }

  // Smooth squash-and-stretch recovery
  const recoverRate = Math.min(1, dt * 14);
  player.squashX += (1 - player.squashX) * recoverRate;
  player.squashY += (1 - player.squashY) * recoverRate;

  // Determine animation state
  if (player.dashTimer > 0) {
    player.state = player.isSliding ? 'slide' : 'dash';
  } else if (player.isCrouched) {
    player.state = 'slide';
  } else if (!player.onGround) {
    if (player.wallDir !== 0 && player.vy >= 0) {
      player.state = 'wall_slide';
    } else if (player.vy < 0) {
      player.state = 'jump';
    } else {
      player.state = 'fall';
    }
  } else if (Math.abs(player.vx) > 25) {
    player.state = 'run';
  } else {
    player.state = 'idle';
  }

  // Subtle afterimage trail during dash / slide / wall-jump burst
  if (player.dashTimer > 0 || player.wallJumpLockTimer > 0) {
    const last = player.afterimages[player.afterimages.length - 1];
    if (!last || Math.hypot(player.x - last.x, player.y - last.y) > 18) {
      player.afterimages.push({
        x: player.x,
        y: player.y,
        w: player.w,
        h: player.h,
        facing: player.facing,
        state: player.state,
        alpha: 0.42,
      });
      if (player.afterimages.length > 6) player.afterimages.shift();
    }
  }
  for (let i = player.afterimages.length - 1; i >= 0; i--) {
    player.afterimages[i].alpha -= dt * 2.1;
    if (player.afterimages[i].alpha <= 0) {
      player.afterimages.splice(i, 1);
    }
  }

  // Keep jumpHeld referenced cleanly for future grapple/hover extensions
  void jumpHeld;

  return events;
}
