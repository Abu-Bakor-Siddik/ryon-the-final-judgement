/**
 * Pure 2D cinematic camera follow with smooth damping, directional lookahead,
 * and portrait-friendly vertical framing (leaves clean bottom thumb zone).
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAX_DT } from './constants.js';

const LOOKAHEAD_X = 160;
const VERTICAL_ANCHOR_RATIO = 0.56; // Frame Ryon cleanly in 1280x720 landscape
const FOLLOW_SMOOTH_X = 7.5;
const FOLLOW_SMOOTH_Y = 6.5;

export function createCamera(targetX, targetY, bounds) {
  const cam = {
    x: 0,
    y: 0,
    lookAhead: LOOKAHEAD_X,
    shakeTime: 0,
    shakeIntensity: 0,
  };
  snapCamera(cam, targetX, targetY, bounds);
  return cam;
}

export function clampCamera(x, y, bounds) {
  const maxX = Math.max(0, bounds.width - VIEWPORT_WIDTH);
  const maxY = Math.max(0, bounds.height - VIEWPORT_HEIGHT);
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y)),
  };
}

export function snapCamera(camera, targetX, targetY, bounds) {
  const desiredX = targetX - VIEWPORT_WIDTH * 0.5;
  const desiredY = targetY - VIEWPORT_HEIGHT * VERTICAL_ANCHOR_RATIO;
  const clamped = clampCamera(desiredX, desiredY, bounds);
  camera.x = clamped.x;
  camera.y = clamped.y;
}

export function triggerCameraShake(camera, intensity, duration) {
  camera.shakeIntensity = Math.max(camera.shakeIntensity, intensity);
  camera.shakeTime = Math.max(camera.shakeTime, duration);
}

export function updateCamera(camera, player, bounds, rawDt) {
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
  const targetLook = player.facing * LOOKAHEAD_X;
  camera.lookAhead += (targetLook - camera.lookAhead) * Math.min(1, dt * 4.5);

  const focusX = player.x + player.w * 0.5 + camera.lookAhead;
  const focusY = player.y + player.h * 0.5;

  const desiredX = focusX - VIEWPORT_WIDTH * 0.5;
  const desiredY = focusY - VIEWPORT_HEIGHT * VERTICAL_ANCHOR_RATIO;
  const clamped = clampCamera(desiredX, desiredY, bounds);

  camera.x += (clamped.x - camera.x) * Math.min(1, dt * FOLLOW_SMOOTH_X);
  camera.y += (clamped.y - camera.y) * Math.min(1, dt * FOLLOW_SMOOTH_Y);

  if (camera.shakeTime > 0) {
    camera.shakeTime = Math.max(0, camera.shakeTime - dt);
    if (camera.shakeTime === 0) camera.shakeIntensity = 0;
  }
}
