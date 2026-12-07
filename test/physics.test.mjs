import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createWorldState } from '../src/world.js';
import { stepPlayer } from '../src/physics.js';
import { createCamera, updateCamera } from '../src/camera.js';
import { PLAYER_STAND_HEIGHT, PLAYER_SLIDE_HEIGHT, VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../src/constants.js';

const rawConfig = JSON.parse(fs.readFileSync(new URL('../game_config.json', import.meta.url), 'utf8'));

function runFrames(world, count, inputFn, dt = 1 / 60) {
  const allEvents = [];
  for (let i = 0; i < count; i++) {
    const input = typeof inputFn === 'function' ? inputFn(i) : inputFn;
    const evts = stepPlayer(
      world.player,
      input,
      world.platforms,
      world.bounds,
      world.config.physics,
      dt
    );
    allEvents.push(...evts);
  }
  return allEvents;
}

// 1. Resting on ground cleanly
{
  const world = createWorldState(rawConfig);
  runFrames(world, 10, {});
  assert.equal(world.player.onGround, true, 'Player should settle on ground');
  assert.equal(world.player.y + world.player.h, 1020, 'Player feet should rest flush on ground y=1020');
  assert.equal(world.player.state, 'idle');
}

// 2. Running right accelerates smoothly and faces right
{
  const world = createWorldState(rawConfig);
  const startX = world.player.x;
  runFrames(world, 20, { moveX: 1 });
  assert.ok(world.player.x > startX + 80, 'Player should run right');
  assert.equal(world.player.facing, 1);
  assert.equal(world.player.state, 'run');
}

// 3. Jumping, variable jump height, double jump, and landing event
{
  const world = createWorldState(rawConfig);
  runFrames(world, 5, {});
  const jumpEvents = runFrames(world, 1, { jumpPressed: true, jumpHeld: true });
  assert.ok(jumpEvents.includes('jump'), 'Should emit jump event');
  assert.ok(world.player.vy < -500, 'Should have strong upward velocity');

  // Double jump mid-air
  runFrames(world, 12, { jumpHeld: true });
  const djEvents = runFrames(world, 1, { jumpPressed: true, jumpHeld: true });
  assert.ok(djEvents.includes('double_jump'), 'Should emit double_jump mid-air');
  assert.equal(world.player.airJumpsLeft, 0);

  // Land back on ground
  const landEvents = runFrames(world, 90, {});
  assert.equal(world.player.onGround, true, 'Should land back on ground');
  assert.ok(landEvents.includes('land') || landEvents.includes('hard_land'), 'Should emit landing event');
  assert.equal(world.player.airJumpsLeft, 1, 'Air jump should reset on ground');
}

// 4. Tactical slide shrinks height, passes under low beam_slide overhang, and stays crouched until clear
{
  const world = createWorldState(rawConfig);
  // Position right in front of beam_slide (x: 500..730, bottom at y=960 -> 60px gap above ground 1020)
  world.player.x = 455;
  world.player.y = 1020 - PLAYER_STAND_HEIGHT;
  runFrames(world, 2, {});

  // Standing walk into beam_slide should be blocked at x = 500 - w
  runFrames(world, 30, { moveX: 1 });
  assert.equal(world.player.x, 500 - world.player.w, 'Standing Ryon should be blocked by low overhang');

  // Sliding should shrink height to PLAYER_SLIDE_HEIGHT and pass cleanly underneath
  const slideEvents = runFrames(world, 1, { moveX: 1, dashPressed: true });
  assert.ok(slideEvents.includes('slide'), 'Should emit slide event on ground');
  assert.equal(world.player.h, PLAYER_SLIDE_HEIGHT, 'Slide should lower hitbox height');

  runFrames(world, 16, { moveX: 1 });
  assert.ok(world.player.x > 540, `Ryon should slide under beam_slide (x=${world.player.x})`);
  assert.equal(world.player.h, PLAYER_SLIDE_HEIGHT, 'Ryon must remain crouched while under beam');

  // Continue right until clear of beam_slide (x > 730) -> auto-stands
  runFrames(world, 60, { moveX: 1 });
  assert.ok(world.player.x > 730, 'Ryon should exit past beam_slide');
  assert.equal(world.player.h, PLAYER_STAND_HEIGHT, 'Ryon should auto-stand once clear of ceiling');
}

// 5. Wall slide and wall jump inside the chimney
{
  const world = createWorldState(rawConfig);
  // Place Ryon airborne pressing against chimney_right (x = 1300)
  world.player.x = 1300 - world.player.w - 4;
  world.player.y = 740;
  world.player.vy = 200;
  runFrames(world, 8, { moveX: 1 });
  assert.equal(world.player.wallDir, 1, 'Should detect right wall');
  assert.equal(world.player.state, 'wall_slide', 'Should enter wall_slide state');
  assert.ok(world.player.vy <= world.config.physics.wallSlideSpeed + 1, 'Fall speed should be capped during wall slide');

  const wjEvents = runFrames(world, 1, { moveX: 1, jumpPressed: true, jumpHeld: true });
  assert.ok(wjEvents.includes('wall_jump'), 'Should emit wall_jump event');
  assert.ok(world.player.vx < -300, 'Wall jump should launch Ryon away from right wall');
  assert.ok(world.player.vy < -500, 'Wall jump should launch Ryon upward');
  assert.equal(world.player.facing, -1, 'Facing should flip away from wall');
}

// 6. Camera smoothly tracks player and clamps within world bounds
{
  const world = createWorldState(rawConfig);
  const cam = createCamera(world.player.x, world.player.y, world.bounds);
  assert.ok(cam.x >= 0 && cam.x <= world.bounds.width - VIEWPORT_WIDTH, 'Camera x clamped');
  assert.ok(cam.y >= 0 && cam.y <= world.bounds.height - VIEWPORT_HEIGHT, 'Camera y clamped');

  const startCamX = cam.x;
  world.player.x = 1200;
  world.player.facing = 1;
  for (let i = 0; i < 60; i++) {
    updateCamera(cam, world.player, world.bounds, 1 / 60);
  }
  assert.ok(cam.x > startCamX + 400, 'Camera should track player moving right');
}

console.log('All RYON Step 1 physics & camera tests passed!');
