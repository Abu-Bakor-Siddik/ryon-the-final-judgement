/**
 * Interactive visual editor for RYON (`mode === 'edit'`).
 * Lets the creator select, move, and resize platforms or reposition Ryon's spawn,
 * and pan across the arena by dragging empty space. Writes every change back to window.gameConfig.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './constants.js';
import { clampCamera } from './camera.js';

const GRID_SNAP = 10;
const HANDLE_SIZE = 24;

function snap(val) {
  return Math.round(val / GRID_SNAP) * GRID_SNAP;
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function createEditor(canvas, world, camera, onConfigChange) {
  let selectedType = null; // 'platform' | 'spawn' | null
  let selectedIndex = -1;
  let dragMode = null; // 'move_plat' | 'resize_plat' | 'move_spawn' | 'pan'
  let dragStartWorld = { x: 0, y: 0 };
  let dragStartScreen = { x: 0, y: 0 };
  let initialRect = null;
  let initialCam = { x: 0, y: 0 };

  const toScreen = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (VIEWPORT_WIDTH / Math.max(1, rect.width)),
      y: (e.clientY - rect.top) * (VIEWPORT_HEIGHT / Math.max(1, rect.height)),
    };
  };

  const toWorld = (screenPt) => ({
    x: screenPt.x + camera.x,
    y: screenPt.y + camera.y,
  });

  const commitToConfig = () => {
    if (!window.gameConfig || typeof window.gameConfig !== 'object') {
      window.gameConfig = {};
    }
    const nextWorld = {
      width: world.bounds.width,
      height: world.bounds.height,
      spawn: { x: Math.round(world.player.x), y: Math.round(world.player.y) },
      platforms: world.platforms.map((p) => ({
        id: p.id,
        x: Math.round(p.x),
        y: Math.round(p.y),
        w: Math.round(p.w),
        h: Math.round(p.h),
        kind: p.kind,
      })),
      enemies: world.config.world.enemies.map((e) => ({ ...e })),
      pickups: world.config.world.pickups.map((pk) => ({ ...pk })),
      grapplePoints: world.config.world.grapplePoints.map((g) => ({ ...g })),
      checkpoints: world.config.world.checkpoints.map((cp) => ({ ...cp })),
    };
    window.gameConfig.world = nextWorld;
    if (onConfigChange) onConfigChange(nextWorld);
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    const screenPt = toScreen(e);
    const worldPt = toWorld(screenPt);

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }

    // Check resize handle on currently selected platform first
    if (selectedType === 'platform' && selectedIndex >= 0 && world.platforms[selectedIndex]) {
      const p = world.platforms[selectedIndex];
      const handleRect = {
        x: p.x + p.w - HANDLE_SIZE,
        y: p.y + p.h - HANDLE_SIZE,
        w: HANDLE_SIZE + 8,
        h: HANDLE_SIZE + 8,
      };
      if (pointInRect(worldPt.x, worldPt.y, handleRect)) {
        dragMode = 'resize_plat';
        dragStartWorld = worldPt;
        initialRect = { ...p };
        return;
      }
    }

    // Check Ryon spawn hit
    const spawnRect = {
      x: world.player.x - 10,
      y: world.player.y - 10,
      w: world.player.w + 20,
      h: world.player.h + 20,
    };
    if (pointInRect(worldPt.x, worldPt.y, spawnRect)) {
      selectedType = 'spawn';
      selectedIndex = -1;
      dragMode = 'move_spawn';
      dragStartWorld = worldPt;
      initialRect = { x: world.player.x, y: world.player.y };
      return;
    }

    // Check platforms (top-most first, excluding giant outer bounds last)
    for (let i = world.platforms.length - 1; i >= 0; i--) {
      const p = world.platforms[i];
      if (pointInRect(worldPt.x, worldPt.y, p)) {
        selectedType = 'platform';
        selectedIndex = i;
        dragMode = 'move_plat';
        dragStartWorld = worldPt;
        initialRect = { ...p };
        return;
      }
    }

    // Empty space -> pan camera
    selectedType = null;
    selectedIndex = -1;
    dragMode = 'pan';
    dragStartScreen = screenPt;
    initialCam = { x: camera.x, y: camera.y };
  };

  const onPointerMove = (e) => {
    if (!dragMode) return;
    const screenPt = toScreen(e);
    const worldPt = toWorld(screenPt);

    if (dragMode === 'pan') {
      const dx = screenPt.x - dragStartScreen.x;
      const dy = screenPt.y - dragStartScreen.y;
      const clamped = clampCamera(initialCam.x - dx, initialCam.y - dy, world.bounds);
      camera.x = clamped.x;
      camera.y = clamped.y;
      return;
    }

    if (dragMode === 'move_spawn') {
      const dx = worldPt.x - dragStartWorld.x;
      const dy = worldPt.y - dragStartWorld.y;
      world.player.x = Math.max(0, Math.min(world.bounds.width - world.player.w, snap(initialRect.x + dx)));
      world.player.y = Math.max(0, Math.min(world.bounds.height - world.player.h, snap(initialRect.y + dy)));
      return;
    }

    if (dragMode === 'move_plat' && selectedIndex >= 0) {
      const p = world.platforms[selectedIndex];
      const dx = worldPt.x - dragStartWorld.x;
      const dy = worldPt.y - dragStartWorld.y;
      p.x = Math.max(0, Math.min(world.bounds.width - p.w, snap(initialRect.x + dx)));
      p.y = Math.max(0, Math.min(world.bounds.height - p.h, snap(initialRect.y + dy)));
      return;
    }

    if (dragMode === 'resize_plat' && selectedIndex >= 0) {
      const p = world.platforms[selectedIndex];
      const dx = worldPt.x - dragStartWorld.x;
      const dy = worldPt.y - dragStartWorld.y;
      p.w = Math.max(40, snap(initialRect.w + dx));
      p.h = Math.max(20, snap(initialRect.h + dy));
    }
  };

  const onPointerUp = () => {
    if (dragMode && dragMode !== 'pan') {
      commitToConfig();
    }
    dragMode = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  return {
    drawOverlay(ctx) {
      // Subtle outline around all draggable platforms in edit mode
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < world.platforms.length; i++) {
        const p = world.platforms[i];
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
      }

      // Highlight selected platform + corner resize handle
      if (selectedType === 'platform' && selectedIndex >= 0 && world.platforms[selectedIndex]) {
        const p = world.platforms[selectedIndex];
        ctx.strokeStyle = '#ff556b';
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x, p.y, p.w, p.h);

        ctx.fillStyle = '#ff556b';
        ctx.fillRect(p.x + p.w - HANDLE_SIZE * 0.7, p.y + p.h - HANDLE_SIZE * 0.7, HANDLE_SIZE * 0.7, HANDLE_SIZE * 0.7);
      }

      // Highlight Ryon spawn box
      ctx.strokeStyle = selectedType === 'spawn' ? '#ff556b' : 'rgba(104, 211, 255, 0.75)';
      ctx.lineWidth = selectedType === 'spawn' ? 3 : 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(world.player.x - 4, world.player.y - 4, world.player.w + 8, world.player.h + 8);
      ctx.restore();
    },

    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
