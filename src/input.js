/**
 * Unified multi-touch + keyboard input manager for RYON.
 * Bottom-half touch pads are ≥96×96px in 720×1280 space and support
 * simultaneous thumb steering + attack, jump, dash/slide, and weapon swap.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './constants.js';

export const TOUCH_CONTROLS = {
  left: { x: 96, y: 616, r: 50 },
  right: { x: 220, y: 616, r: 50 },
  grapple: { x: 896, y: 624, r: 48 },
  jump: { x: 1016, y: 624, r: 48 },
  attack: { x: 1168, y: 598, r: 56 },
  swap: { x: 1028, y: 504, r: 48 },
  dash: { x: 1168, y: 470, r: 48 },
};

// Top-right weapon selector HUD rects (also tappable to switch/reload)
export const HUD_WEAPON_BOXES = {
  katana: { x: 1022, y: 20, w: 74, h: 48 },
  handgun: { x: 1104, y: 20, w: 74, h: 48 },
  rifle: { x: 1186, y: 20, w: 74, h: 48 },
};

function pointInCircle(px, py, c, pad = 10) {
  const dx = px - c.x;
  const dy = py - c.y;
  const rad = c.r + pad;
  return dx * dx + dy * dy <= rad * rad;
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function hitTestButton(px, py) {
  if (pointInCircle(px, py, TOUCH_CONTROLS.attack)) return 'attack';
  if (pointInCircle(px, py, TOUCH_CONTROLS.jump)) return 'jump';
  if (pointInCircle(px, py, TOUCH_CONTROLS.grapple)) return 'grapple';
  if (pointInCircle(px, py, TOUCH_CONTROLS.dash)) return 'dash';
  if (pointInCircle(px, py, TOUCH_CONTROLS.swap)) return 'swap';
  if (pointInCircle(px, py, TOUCH_CONTROLS.left)) return 'left';
  if (pointInCircle(px, py, TOUCH_CONTROLS.right)) return 'right';
  if (px >= 24 && px <= 296 && py >= 540 && py <= 700) {
    return px < 158 ? 'left' : 'right';
  }
  return null;
}

export function createInputManager(canvas) {
  const keys = new Set();
  const activePointers = new Map();

  let jumpQueued = false;
  let jumpReleasedQueued = false;
  let dashQueued = false;
  let dropQueued = false;
  let attackQueued = false;
  let swapWeaponQueued = false;
  let reloadQueued = false;
  let grappleQueued = false;
  let takedownQueued = false;
  let selectWeaponQueued = null;
  let prevJumpHeld = false;

  const toCanvasCoords = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEWPORT_WIDTH / Math.max(1, rect.width);
    const scaleY = VIEWPORT_HEIGHT / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const isTouchControlActive = (name) => {
    for (const val of activePointers.values()) {
      if (val === name) return true;
    }
    return false;
  };

  const onKeyDown = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    const alreadyDown = keys.has(e.code);
    keys.add(e.code);

    if (!alreadyDown) {
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        jumpQueued = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyK') {
        dashQueued = true;
      }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        dropQueued = true;
      }
      if (e.code === 'KeyJ') {
        attackQueued = true;
      }
      if (e.code === 'KeyQ' || e.code === 'Tab') {
        swapWeaponQueued = true;
      }
      if (e.code === 'KeyE' || e.code === 'KeyF') {
        grappleQueued = true;
      }
      if (e.code === 'KeyH') {
        takedownQueued = true;
      }
      if (e.code === 'KeyR') {
        reloadQueued = true;
      }
      if (e.code === 'Digit1') selectWeaponQueued = 'katana';
      if (e.code === 'Digit2') selectWeaponQueued = 'handgun';
      if (e.code === 'Digit3') selectWeaponQueued = 'rifle';
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  const onBlur = () => {
    keys.clear();
    activePointers.clear();
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    const pt = toCanvasCoords(e);

    // Check top-right weapon HUD pills
    for (const [wId, box] of Object.entries(HUD_WEAPON_BOXES)) {
      if (pointInRect(pt.x, pt.y, box)) {
        selectWeaponQueued = wId;
        return;
      }
    }

    const hit = hitTestButton(pt.x, pt.y);
    if (!hit) {
      // Desktop mouse click on playfield fires/slashes
      if (e.pointerType === 'mouse' && e.button === 0) {
        activePointers.set(e.pointerId, 'attack');
        attackQueued = true;
      }
      return;
    }

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }

    const wasJump = isTouchControlActive('jump');
    const wasDash = isTouchControlActive('dash');
    const wasAttack = isTouchControlActive('attack');
    const wasSwap = isTouchControlActive('swap');
    const wasGrapple = isTouchControlActive('grapple');
    activePointers.set(e.pointerId, hit);

    if (hit === 'jump' && !wasJump) jumpQueued = true;
    if (hit === 'dash' && !wasDash) dashQueued = true;
    if (hit === 'attack' && !wasAttack) attackQueued = true;
    if (hit === 'swap' && !wasSwap) swapWeaponQueued = true;
    if (hit === 'grapple' && !wasGrapple) {
      grappleQueued = true;
      takedownQueued = true;
    }
  };

  const onPointerMove = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    if (prev === 'left' || prev === 'right') {
      const pt = toCanvasCoords(e);
      if (pt.x <= 320 && pt.y >= 500) {
        activePointers.set(e.pointerId, pt.x < 158 ? 'left' : 'right');
      }
    }
  };

  const onPointerUp = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  return {
    poll() {
      const leftHeld = keys.has('KeyA') || keys.has('ArrowLeft') || isTouchControlActive('left');
      const rightHeld = keys.has('KeyD') || keys.has('ArrowRight') || isTouchControlActive('right');
      const jumpHeld =
        keys.has('Space') ||
        keys.has('KeyW') ||
        keys.has('ArrowUp') ||
        isTouchControlActive('jump');
      const dashHeld =
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight') ||
        keys.has('ControlLeft') ||
        keys.has('ControlRight') ||
        keys.has('KeyK') ||
        isTouchControlActive('dash');
      const attackHeld = keys.has('KeyJ') || isTouchControlActive('attack');
      const swapHeld = keys.has('KeyQ') || keys.has('Tab') || isTouchControlActive('swap');
      const grappleHeld = keys.has('KeyE') || keys.has('KeyF') || isTouchControlActive('grapple');

      if (prevJumpHeld && !jumpHeld) {
        jumpReleasedQueued = true;
      }
      prevJumpHeld = jumpHeld;

      const snapshot = {
        moveX: (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0),
        jumpPressed: jumpQueued,
        jumpHeld,
        jumpReleased: jumpReleasedQueued,
        dashPressed: dashQueued,
        dropPressed: dropQueued || keys.has('KeyS') || keys.has('ArrowDown'),
        attackPressed: attackQueued,
        attackHeld,
        swapWeaponPressed: swapWeaponQueued,
        reloadPressed: reloadQueued,
        grapplePressed: grappleQueued,
        takedownPressed: takedownQueued,
        selectWeapon: selectWeaponQueued,
        activeButtons: {
          left: leftHeld,
          right: rightHeld,
          jump: jumpHeld,
          dash: dashHeld,
          attack: attackHeld,
          swap: swapHeld,
          grapple: grappleHeld,
        },
      };

      jumpQueued = false;
      jumpReleasedQueued = false;
      dashQueued = false;
      dropQueued = false;
      attackQueued = false;
      swapWeaponQueued = false;
      reloadQueued = false;
      grappleQueued = false;
      takedownQueued = false;
      selectWeaponQueued = null;

      return snapshot;
    },

    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
