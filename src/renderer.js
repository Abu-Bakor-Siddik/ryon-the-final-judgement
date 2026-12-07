/**
 * 2D Canvas renderer for RYON (Step 3: Tokyo Art + Gun-Fu Combat & Enemies).
 * Renders parallax Tokyo night skyline & rooftops, falling rain, wet concrete/steel
 * platforms, ammo pickups, Yakuza enemies, Ryon + active weapon attachment,
 * slash arcs, bullet tracers, sparks, minimal HUD, and touch controls.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './constants.js';
import { TOUCH_CONTROLS, HUD_WEAPON_BOXES } from './input.js';
import { WEAPONS } from './weapons.js';
import { findBestGrappleAnchor } from './grapple.js';
import { findTakedownTarget } from './combat.js';
import { UI_BUTTONS } from './ui.js';

const COLORS = {
  bg: '#0b0e16',
  solidFill: '#1e2432',
  solidTop: '#d13b4f',
  onewayFill: '#242c3d',
  onewayRail: '#e03e52',
  ryonSuit: '#222836',
  ryonShirt: '#eef2f7',
  ryonTie: '#d13b4f',
  ryonSkin: '#c79b78',
  ryonShades: '#090b10',
  dust: '#9fb0cc',
  afterimage: '#e03e52',
};

const RAIN_COUNT = 54;

export function createRainDrops() {
  const drops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    drops.push({
      x: Math.random() * VIEWPORT_WIDTH,
      y: Math.random() * VIEWPORT_HEIGHT,
      len: 14 + Math.random() * 18,
      speed: 760 + Math.random() * 340,
      alpha: 0.14 + Math.random() * 0.18,
    });
  }
  return drops;
}

export function updateRain(drops, dt) {
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    d.x -= d.speed * 0.16 * dt;
    d.y += d.speed * dt;
    if (d.y > VIEWPORT_HEIGHT + 20) {
      d.y = -20;
      d.x = Math.random() * (VIEWPORT_WIDTH + 140);
    }
    if (d.x < -30) {
      d.x += VIEWPORT_WIDTH + 60;
    }
  }
}

export function spawnDust(world, x, y, count, spreadX = 90, spreadY = 55) {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.15 + Math.random() * 0.7);
    const speed = 40 + Math.random() * spreadX;
    world.dust.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 6,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * (30 + Math.random() * spreadY),
      size: 4 + Math.random() * 5,
      life: 0.24 + Math.random() * 0.16,
      maxLife: 0.4,
    });
  }
}

export function updateDust(world, dt) {
  for (let i = world.dust.length - 1; i >= 0; i--) {
    const d = world.dust[i];
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.92;
    d.vy *= 0.92;
    d.life -= dt;
    if (d.life <= 0) world.dust.splice(i, 1);
  }
}

function drawTiledHoriz(ctx, img, drawX, drawY, drawW, drawH, totalSpan) {
  const start = ((drawX % drawW) + drawW) % drawW - drawW;
  for (let x = start; x < totalSpan; x += drawW) {
    ctx.drawImage(img, Math.round(x), Math.round(drawY), Math.ceil(drawW) + 1, Math.ceil(drawH));
  }
}

function drawBackground(ctx, camera, images, theme = 'tokyo') {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  if (theme === 'bolivia') {
    const jImg = images.bg_bolivia_jungle;
    if (jImg) {
      const scale = VIEWPORT_HEIGHT / jImg.height;
      const drawW = jImg.width * scale;
      const offset = -camera.x * 0.1;
      drawTiledHoriz(ctx, jImg, offset, 0, drawW, VIEWPORT_HEIGHT, VIEWPORT_WIDTH);
    }
  } else if (theme === 'dhaka') {
    // Upper Dhaka apartment skyline & monsoon storm clouds
    const skyImg = images.bg_dhaka_sky;
    if (skyImg) {
      const skyH = 740;
      const skyW = (skyImg.width / skyImg.height) * skyH;
      const skyOffset = -camera.x * 0.08;
      drawTiledHoriz(ctx, skyImg, skyOffset, -camera.y * 0.12, skyW, skyH, VIEWPORT_WIDTH);
    }
    const dImg = images.bg_dhaka_streets;
    if (dImg) {
      // Human-street scale (~520px tall) layered in front of the skyline
      const drawH = 520;
      const drawW = (dImg.width / dImg.height) * drawH;
      const offset = -camera.x * 0.18;
      const streetTop = Math.round(1020 - drawH - camera.y * 0.35);
      drawTiledHoriz(ctx, dImg, offset, streetTop, drawW, drawH, VIEWPORT_WIDTH);

      // Soft rain-mist blend band across the seam so sky & street merge seamlessly
      const seamGrad = ctx.createLinearGradient(0, streetTop - 55, 0, streetTop + 95);
      seamGrad.addColorStop(0, 'rgba(13, 18, 28, 0)');
      seamGrad.addColorStop(0.42, 'rgba(13, 18, 28, 0.88)');
      seamGrad.addColorStop(1, 'rgba(13, 18, 28, 0)');
      ctx.fillStyle = seamGrad;
      ctx.fillRect(0, streetTop - 55, VIEWPORT_WIDTH, 150);
    }
  } else if (theme === 'coxs') {
    const cImg = images.bg_coxs_bazar;
    if (cImg) {
      const scale = VIEWPORT_HEIGHT / cImg.height;
      const drawW = cImg.width * scale;
      const offset = -camera.x * 0.1;
      drawTiledHoriz(ctx, cImg, offset, 0, drawW, VIEWPORT_HEIGHT, VIEWPORT_WIDTH);
    }
  } else if (theme === 'newyork') {
    const nImg = images.bg_newyork;
    if (nImg) {
      const scale = VIEWPORT_HEIGHT / nImg.height;
      const drawW = nImg.width * scale;
      const offset = -camera.x * 0.1;
      drawTiledHoriz(ctx, nImg, offset, 0, drawW, VIEWPORT_HEIGHT, VIEWPORT_WIDTH);
    }
  } else {
    const skyImg = images.bg_tokyo_sky;
    if (skyImg) {
      const scale = VIEWPORT_HEIGHT / skyImg.height;
      const drawW = skyImg.width * scale;
      const skyOffset = -camera.x * 0.08;
      drawTiledHoriz(ctx, skyImg, skyOffset, 0, drawW, VIEWPORT_HEIGHT, VIEWPORT_WIDTH);
    }

    const midImg = images.bg_tokyo_mid;
    if (midImg) {
      const drawW = 1040;
      const drawH = (midImg.height / midImg.width) * drawW;
      const midY = 820 - camera.y * 0.28;
      const midOffset = -camera.x * 0.26;
      drawTiledHoriz(ctx, midImg, midOffset, midY - drawH * 0.55, drawW, drawH, VIEWPORT_WIDTH);
    }
  }

  const grad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
  grad.addColorStop(0, 'rgba(9, 12, 20, 0.28)');
  grad.addColorStop(0.65, 'rgba(9, 12, 20, 0.16)');
  grad.addColorStop(1, 'rgba(8, 10, 16, 0.74)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
}

function drawRain(ctx, rainDrops) {
  if (!rainDrops || rainDrops.length === 0) return;
  ctx.save();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < rainDrops.length; i++) {
    const d = rainDrops[i];
    ctx.strokeStyle = `rgba(175, 210, 245, ${d.alpha})`;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.16, d.y + d.len);
    ctx.stroke();
  }
  ctx.restore();
}

export function createThunderState() {
  return {
    cooldown: 2.2,
    flash: 0,
    boltX: 360,
    segments: [],
  };
}

export function updateThunder(thunder, dt) {
  if (!thunder) return false;
  if (thunder.flash > 0) {
    thunder.flash = Math.max(0, thunder.flash - dt * 2.8);
  }
  thunder.cooldown -= dt;
  if (thunder.cooldown <= 0) {
    thunder.cooldown = 3.5 + Math.random() * 4.5;
    thunder.flash = 0.72;
    thunder.boltX = 160 + Math.random() * (VIEWPORT_WIDTH - 320);
    const segs = [{ x: thunder.boltX, y: 0 }];
    let cx = thunder.boltX;
    let cy = 0;
    for (let i = 0; i < 6; i++) {
      cx += (Math.random() - 0.5) * 64;
      cy += 48 + Math.random() * 44;
      segs.push({ x: cx, y: cy });
    }
    thunder.segments = segs;
    return true; // struck!
  }
  return false;
}

function drawThunder(ctx, thunder) {
  if (!thunder || thunder.flash <= 0.01) return;
  ctx.save();
  if (thunder.segments.length > 1) {
    ctx.strokeStyle = `rgba(215, 238, 255, ${Math.min(1, thunder.flash * 1.4)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(thunder.segments[0].x, thunder.segments[0].y);
    for (let i = 1; i < thunder.segments.length; i++) {
      ctx.lineTo(thunder.segments[i].x, thunder.segments[i].y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(210, 230, 255, ${thunder.flash * 0.28})`;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  ctx.restore();
}

function drawWindStreaks(ctx, timeSec, windForce) {
  if (Math.abs(windForce) < 35) return;
  const dir = windForce >= 0 ? 1 : -1;
  const alpha = Math.min(0.45, Math.abs(windForce) / 480);
  ctx.save();
  ctx.strokeStyle = `rgba(215, 238, 225, ${alpha})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const sy = ((i * 83 + timeSec * 40) % (VIEWPORT_HEIGHT - 220)) + 40;
    const rawX = (i * 179 + timeSec * windForce * 3.8) % (VIEWPORT_WIDTH + 200);
    const sx = rawX < -100 ? rawX + VIEWPORT_WIDTH + 200 : rawX;
    const len = 55 + (i % 4) * 24;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dir * len, sy + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlatforms(ctx, platforms, images, theme = 'tokyo') {
  const isBolivia = theme === 'bolivia';
  const isDhaka = theme === 'dhaka';
  const isCoxs = theme === 'coxs';
  const isNewYork = theme === 'newyork';
  const tileImg = isBolivia
    ? (images.tile_jungle || images.tile_rooftop)
    : isDhaka
      ? (images.tile_dhaka || images.tile_rooftop)
      : isCoxs
        ? (images.tile_resort || images.tile_rooftop)
        : isNewYork
          ? (images.tile_newyork || images.tile_rooftop)
          : images.tile_rooftop;
  const srcY = tileImg ? Math.floor(tileImg.height * (isBolivia ? 0.34 : isDhaka ? 0.24 : isCoxs ? 0.3 : isNewYork ? 0.34 : 0.4)) : 0;
  const srcH = tileImg ? tileImg.height - srcY : 0;
  const railColor = isBolivia ? '#c4a948' : isDhaka ? '#f0a53a' : isCoxs ? '#ff8b4a' : isNewYork ? '#5ce1ff' : COLORS.onewayRail;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.kind === 'oneway') {
      if (tileImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(p.x, p.y, p.w, p.h);
        ctx.clip();
        const stripH = Math.max(p.h, 36);
        const stripW = (tileImg.width / srcH) * stripH;
        for (let sx = p.x; sx < p.x + p.w; sx += stripW) {
          ctx.drawImage(
            tileImg,
            0,
            srcY,
            tileImg.width,
            Math.min(srcH, 120),
            sx,
            p.y,
            stripW + 1,
            p.h
          );
        }
        ctx.restore();
        ctx.fillStyle = railColor;
        ctx.fillRect(p.x, p.y, p.w, 4);
      } else {
        ctx.fillStyle = COLORS.onewayFill;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = railColor;
        ctx.fillRect(p.x, p.y, p.w, 4);
      }
      continue;
    }

    if (tileImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y, p.w, p.h);
      ctx.clip();

      const tileH = Math.min(280, Math.max(120, p.h));
      const tileW = (tileImg.width / srcH) * tileH;
      for (let sy = p.y; sy < p.y + p.h; sy += tileH) {
        const isTopRow = sy === p.y;
        const sliceY = isTopRow ? srcY : srcY + Math.floor(srcH * 0.45);
        const sliceH = isTopRow ? srcH : Math.floor(srcH * 0.55);
        for (let sx = p.x; sx < p.x + p.w; sx += tileW) {
          ctx.drawImage(tileImg, 0, sliceY, tileImg.width, sliceH, sx, sy, tileW + 1, tileH + 1);
        }
      }
      ctx.restore();

      ctx.fillStyle = 'rgba(209, 59, 79, 0.72)';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = 'rgba(92, 198, 255, 0.16)';
      ctx.fillRect(p.x, p.y + 3, p.w, 2);
    } else {
      ctx.fillStyle = COLORS.solidFill;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = COLORS.solidTop;
      ctx.fillRect(p.x, p.y, p.w, 4);
    }
  }
}

function drawProps(ctx, props, images) {
  if (!props || props.length === 0) return;
  for (let i = 0; i < props.length; i++) {
    const pr = props[i];
    const imgKey =
      pr.kind === 'car' ? 'prop_car' :
      pr.kind === 'crate' ? 'prop_crate' :
      pr.kind === 'tree' ? 'prop_tree' :
      pr.kind === 'heli' ? 'prop_heli' :
      null;
    const img = imgKey ? images[imgKey] : null;
    if (!img) continue;
    ctx.save();
    ctx.globalAlpha = pr.kind === 'tree' ? 0.85 : 0.92;
    ctx.drawImage(img, pr.x, pr.y - pr.h + 4, pr.w, pr.h);
    ctx.restore();
  }
}

function drawHazards(ctx, hazards, timeSec) {
  if (!hazards || hazards.length === 0) return;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    ctx.save();
    if (h.kind === 'mortar') {
      const pulse = 0.5 + Math.sin(timeSec * 20) * 0.3;
      ctx.strokeStyle = `rgba(255, 190, 70, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y - 6, h.radius * (1 - h.timer / Math.max(0.1, h.maxTimer)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 77, 103, 0.28)';
      ctx.fillRect(h.x - h.radius, h.y - 16, h.radius * 2, 16);
    } else if (h.kind === 'firewave') {
      ctx.fillStyle = 'rgba(255, 95, 45, 0.88)';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(h.x + 8, h.y + 8, h.w - 16, h.h - 14);
    } else if (h.kind === 'laser') {
      const charge = 1 - h.timer / Math.max(0.1, h.maxTimer);
      ctx.fillStyle = charge > 0.8 ? 'rgba(92, 225, 255, 0.92)' : 'rgba(255, 64, 87, 0.35)';
      ctx.fillRect(h.x, h.y, h.w, charge > 0.8 ? h.h : 6);
    }
    ctx.restore();
  }
}

function drawPickups(ctx, pickups, images, timeSec) {
  const img = images.pickup_ammo;
  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    if (pk.collected) continue;
    const bob = Math.sin(timeSec * 4 + pk.bobOffset) * 3.5;

    ctx.save();
    ctx.translate(pk.x + pk.w * 0.5, pk.y + pk.h * 0.5 + bob);
    if (pk.kind === 'intel') {
      ctx.fillStyle = 'rgba(92, 225, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#152236';
      ctx.fillRect(-13, -15, 26, 30);
      ctx.strokeStyle = '#5ce1ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, -15, 26, 30);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillRect(-8, -8, 16, 4);
      ctx.fillRect(-8, 0, 12, 4);
    } else {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 2, 20, 0, Math.PI * 2);
      ctx.fill();

      if (img) {
        ctx.drawImage(img, -18, -16, 36, 32);
      } else {
        ctx.fillStyle = '#2d3548';
        ctx.fillRect(-15, -11, 30, 22);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-4, -11, 8, 22);
      }
    }
    ctx.restore();
  }
}

function drawCheckpoints(ctx, checkpoints, images, timeSec) {
  const img = images.checkpoint_shrine;
  for (let i = 0; i < (checkpoints || []).length; i++) {
    const cp = checkpoints[i];
    ctx.save();
    ctx.translate(cp.x + 20, cp.y + 96);
    if (cp.activated) {
      const pulse = 0.22 + Math.sin(timeSec * 6) * 0.08;
      ctx.fillStyle = `rgba(224, 62, 82, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, -48, 48, 0, Math.PI * 2);
      ctx.fill();
    }
    if (img) {
      ctx.drawImage(img, -42, -96, 84, 96);
    } else {
      ctx.fillStyle = cp.activated ? '#e03e52' : '#3a4459';
      ctx.fillRect(-16, -86, 32, 86);
    }
    ctx.restore();
  }
}

function drawEnemies(ctx, enemies, images, timeSec = 0) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;

    const isPatrol = e.aiState === 'patrol';
    const isMoving = Math.abs(e.vx) > 10;
    const walkFrame = Math.floor(timeSec * 6.5 + i) % 2;
    const spriteKey =
      e.type === 'boss' ? 'yakuza_boss' :
      e.type === 'commander' ? 'boss_commander' :
      e.type === 'badsha' ? 'boss_badsha' :
      e.type === 'charles' ? 'boss_charles' :
      e.type === 'charles_final' ? 'boss_charles_final' :
      e.type === 'gangster' ? 'dhaka_gangster' :
      e.type === 'bolivia_heavy' ? 'bolivia_heavy' :
      e.type === 'cid_heavy' ? 'cid_heavy' :
      e.type === 'cid'
        ? (isPatrol ? 'yakuza_patrol' : 'enemy_cid')
        : e.type === 'soldier'
        ? (isPatrol ? (walkFrame === 0 ? 'soldier_patrol' : 'soldier_patrol_2') : 'enemy_soldier')
        : e.type === 'gun'
          ? (isPatrol ? 'yakuza_patrol' : 'yakuza_gun')
          : e.type === 'heavy' ? 'yakuza_heavy'
          : (isMoving && walkFrame === 1 ? 'yakuza_patrol_2' : 'yakuza_sword');
    const sprite = images[spriteKey];

    // Gunman / Soldier / CID / Heavy Gunner laser sight telegraph during windup
    if ((e.type === 'gun' || e.type === 'soldier' || e.type === 'cid' || e.type === 'bolivia_heavy') && e.aiState === 'windup') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 64, 87, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      const muzzleX = e.x + e.w * 0.5 + e.facing * 26;
      const muzzleY = e.y + 30;
      ctx.moveTo(muzzleX, muzzleY);
      ctx.lineTo(muzzleX + e.facing * 420, muzzleY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    const cx = e.x + e.w * 0.5;
    const bottomY = e.y + e.h;
    const isKneeling = e.aiState === 'staggered' || e.aiState === 'kneeling';
    const walkPhase = timeSec * 10 + i * 1.7;
    const strideBob = isMoving ? Math.abs(Math.sin(walkPhase)) * 3.5 : 0;
    const strideTilt = isMoving ? Math.sin(walkPhase) * 0.05 + 0.04 : 0;
    const breath = !isMoving ? Math.sin(timeSec * 3.2 + i) * 0.018 : 0;

    // Ground contact shadow so enemies never look like floating cutouts
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 1, e.w * 0.55, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, bottomY - strideBob);
    const strideScaleX = isMoving && walkFrame === 1 ? 0.95 : 1;
    ctx.scale(
      e.facing * strideScaleX * (1 - breath * 0.4),
      (isKneeling ? 0.68 : e.aiState === 'windup' ? 0.94 : 1) + breath
    );
    if (isMoving) {
      ctx.rotate(strideTilt);
    } else if (isKneeling) {
      ctx.rotate(-0.12);
    } else if (e.aiState === 'windup') {
      ctx.rotate(-0.07);
    }

    if (e.hitFlashTimer > 0) {
      ctx.filter = 'brightness(2.2) saturate(0.2)';
    }

    if (sprite) {
      const targetH =
        e.type === 'boss' || e.type === 'commander' || e.type === 'badsha' || e.type === 'charles' || e.type === 'charles_final'
          ? 128
          : e.type === 'heavy' || e.type === 'bolivia_heavy' || e.type === 'cid_heavy'
            ? 114
            : 104;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const drawW = targetH * aspect;
      ctx.drawImage(sprite, -drawW * 0.5, -targetH + 4, drawW, targetH);
    } else {
      ctx.fillStyle = e.type === 'heavy' ? '#4a2030' : '#2a2f3d';
      ctx.fillRect(-e.w * 0.5, -e.h, e.w, e.h);
    }
    ctx.restore();

    // Melee windup glint
    if (e.type !== 'gun' && e.aiState === 'windup') {
      ctx.save();
      ctx.fillStyle = '#ff4d67';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 18, e.y + 24, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Overhead HP bar (only when damaged)
    if (e.hp < e.maxHp) {
      const barW = 44;
      const barH = 5;
      const bx = cx - barW * 0.5;
      const by = e.y - 18;
      ctx.fillStyle = 'rgba(10, 12, 18, 0.85)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = '#e03e52';
      ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), barH);
    }

    // Hurt enemy speech bubble when staggered/laying down
    if (e.aiState === 'staggered' && e.hurtLine) {
      ctx.save();
      ctx.font = 'bold 12px sans-serif';
      const tw = Math.min(210, Math.max(90, ctx.measureText(e.hurtLine).width + 18));
      const bx = cx - tw * 0.5;
      const by = e.y - 68;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.9)';
      ctx.fillRect(bx, by, tw, 24);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, tw, 24);
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e.hurtLine, cx, by + 12);
      ctx.restore();
    }
  }
}

function drawGrapplePointsAndRope(ctx, world, images, bestAnchor, timeSec) {
  const img = images.grapple_anchor;
  const pts = world.grapplePoints || [];

  for (let i = 0; i < pts.length; i++) {
    const g = pts[i];
    const isLocked = bestAnchor && bestAnchor.id === g.id;
    const isActive = world.player.grapple.active && world.player.grapple.anchor?.id === g.id;

    ctx.save();
    ctx.translate(g.x, g.y);

    if (isLocked || isActive) {
      const pulse = 1 + Math.sin(timeSec * 10) * 0.12;
      ctx.strokeStyle = isActive ? '#ff556b' : '#5ce1ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (img) {
      ctx.drawImage(img, -18, -32, 36, 46);
    } else {
      ctx.fillStyle = '#5ce1ff';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw taut grapple cable when swinging
  const gr = world.player.grapple;
  if (gr.active && gr.anchor) {
    const p = world.player;
    const handX = p.x + p.w * 0.5 + p.facing * 10;
    const handY = p.y + p.h * 0.32;
    ctx.save();
    ctx.strokeStyle = '#d9e6ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(gr.anchor.x, gr.anchor.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92, 225, 255, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(gr.anchor.x, gr.anchor.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTakedownPrompt(ctx, target, timeSec) {
  if (!target) return;
  const cx = target.x + target.w * 0.5;
  const py = target.y - 40 + Math.sin(timeSec * 12) * 3;
  ctx.save();
  ctx.fillStyle = 'rgba(209, 59, 79, 0.95)';
  ctx.fillRect(cx - 64, py - 15, 128, 28);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 64, py - 15, 128, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('[H] TAKEDOWN', cx, py - 1);
  ctx.restore();
}

function drawCompanions(ctx, companions, images, timeSec = 0) {
  if (!companions || companions.length === 0) return;
  for (let i = 0; i < companions.length; i++) {
    const a = companions[i];
    const isMoving = Math.abs(a.vx) > 12;
    const walkFrame = Math.floor(timeSec * 8 + i) % 2;
    const isAiming = (a.aimTimer || 0) > 0;
    const sprite = isAiming
      ? (images.ally_commando || images.soldier_patrol)
      : isMoving
        ? (walkFrame === 0 ? (images.soldier_patrol || images.ally_commando) : (images.soldier_patrol_2 || images.soldier_patrol))
        : (images.soldier_patrol || images.ally_commando);
    const cx = a.x + a.w * 0.5;
    const bottomY = a.y + a.h;
    const walkPhase = timeSec * 13 + i * 1.4;
    const bob = isMoving ? Math.abs(Math.sin(walkPhase)) * 7 : 0;
    const tilt = isMoving ? Math.sin(walkPhase) * 0.08 + 0.06 : 0;
    const breath = !isMoving ? Math.sin(timeSec * 3.5 + i) * 0.022 : 0;

    ctx.save();
    ctx.translate(cx, bottomY - bob);
    ctx.scale(a.facing * (1 - breath * 0.4), 1 + breath);
    if (isMoving) ctx.rotate(tilt);

    if (sprite) {
      const targetH = 104;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const drawW = targetH * aspect;
      ctx.drawImage(sprite, -drawW * 0.5, -targetH + 4, drawW, targetH);
    } else {
      ctx.fillStyle = '#364d36';
      ctx.fillRect(-16, -84, 32, 84);
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#68d3ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.name, cx, a.y - 12);
    ctx.restore();
  }
}

function pickRyonSprite(player, theme, images) {
  if (theme === 'bolivia') {
    return images.ryon_commando || images.ryon_idle;
  }
  const state = player.state;
  const weapon = player.weapons?.equipped || 'katana';
  const isAttacking = (player.weapons?.attackAnimTimer || 0) > 0;

  if (state === 'slide') return images.ryon_slide || images.ryon_idle;
  if (isAttacking || state === 'idle') {
    if (weapon === 'katana') return images.ryon_tokyo_katana || images.ryon_idle;
    if (weapon === 'rifle') return images.ryon_tokyo_rifle || images.ryon_tokyo_gun || images.ryon_idle;
    return images.ryon_tokyo_gun || images.ryon_idle;
  }
  if (state === 'run') {
    // 4-phase stride cycle: Contact L -> Passing -> Contact R -> Passing
    const phase = Math.floor(player.animTime * 12) % 4;
    if (phase === 0) return images.ryon_run || images.ryon_idle;
    if (phase === 2) return images.ryon_run_2 || images.ryon_run || images.ryon_idle;
    return images.ryon_air || images.ryon_run || images.ryon_idle;
  }
  if (state === 'jump' || state === 'fall' || state === 'wall_slide' || state === 'dash') {
    return images.ryon_air || images.ryon_run || images.ryon_idle;
  }
  return images.ryon_tokyo_katana || images.ryon_idle;
}

function drawRyon(ctx, player, images, alpha = 1, isAfterimage = false, timeSec = 0, theme = 'tokyo') {
  const sprite = pickRyonSprite(player, theme, images);
  ctx.save();
  ctx.globalAlpha = alpha;

  const cx = player.x + player.w * 0.5;
  const bottomY = player.y + player.h;
  const isIdle = player.state === 'idle' && !isAfterimage;
  const isRun = player.state === 'run' && !isAfterimage;
  const breath = isIdle ? Math.sin(timeSec * 3.2) * 0.018 : 0;
  const runBob = isRun ? Math.abs(Math.sin(player.animTime * 6 * Math.PI)) * 3.5 : 0;

  if (!isAfterimage && player.onGround) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 1, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(cx, bottomY - runBob);
  ctx.scale(player.facing * (player.squashX - breath * 0.5), player.squashY + breath);

  if (player.state === 'slide' && theme === 'bolivia') {
    ctx.scale(1.1, 0.65);
  } else if (player.state === 'dash') {
    ctx.rotate(0.18);
  } else if (isRun) {
    ctx.rotate(0.07);
  } else if (player.state === 'wall_slide') {
    ctx.rotate(-0.08);
  }

  if (isAfterimage) {
    ctx.filter = 'brightness(1.4) sepia(1) hue-rotate(-55deg) saturate(4)';
  } else if (player.hitFlashTimer > 0) {
    ctx.filter = 'brightness(2.2) saturate(0.2)';
  }

  if (sprite) {
    const targetH = player.state === 'slide' && theme !== 'bolivia' ? 68 : 104;
    const aspect = sprite.width / Math.max(1, sprite.height);
    const drawW = targetH * aspect;
    ctx.drawImage(sprite, -drawW * 0.5, -targetH + 4, drawW, targetH);
  } else {
    ctx.fillStyle = isAfterimage ? COLORS.afterimage : COLORS.ryonSuit;
    ctx.fillRect(-13, -player.h, 26, player.h);
  }

  ctx.restore();
}

function drawCombatEffects(ctx, world) {
  // Katana slash arcs
  for (let i = 0; i < world.slashes.length; i++) {
    const s = world.slashes[i];
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.facing, s.combo === 1 ? -1 : 1);
    ctx.strokeStyle = `rgba(235, 245, 255, ${alpha})`;
    ctx.lineWidth = 6 * alpha + 2;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, -1.05, 0.95);
    ctx.stroke();

    ctx.strokeStyle = `rgba(224, 62, 82, ${alpha * 0.85})`;
    ctx.lineWidth = 3 * alpha + 1;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius - 7, -0.95, 0.85);
    ctx.stroke();
    ctx.restore();
  }

  // Bullets & tracers
  for (let i = 0; i < world.bullets.length; i++) {
    const b = world.bullets[i];
    ctx.save();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.prevX, b.prevY);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Persistent crimson splatter pools on platforms
  const decals = world.bloodDecals || [];
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    ctx.save();
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = '#8c0d1e';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = '#c4162d';
    ctx.fillRect(d.x + 6, d.y, d.w * 0.55, 3);
    ctx.restore();
  }

  // Impact sparks & arcing blood droplets
  for (let i = 0; i < world.sparks.length; i++) {
    const sp = world.sparks[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
    ctx.fillStyle = sp.color;
    ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
    ctx.restore();
  }
}

function drawDust(ctx, dust) {
  ctx.fillStyle = COLORS.dust;
  for (let i = 0; i < dust.length; i++) {
    const d = dust[i];
    ctx.globalAlpha = Math.max(0, d.life / d.maxLife) * 0.65;
    ctx.fillRect(d.x - d.size * 0.5, d.y - d.size * 0.5, d.size, d.size);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, player) {
  // Top-left HP Bar
  ctx.save();
  ctx.fillStyle = 'rgba(10, 13, 22, 0.78)';
  ctx.fillRect(24, 28, 224, 22);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 28, 224, 22);

  const hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
  ctx.fillStyle = hpRatio > 0.35 ? '#e03e52' : '#ff6b35';
  ctx.fillRect(27, 31, 218 * hpRatio, 16);

  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 12px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`HP ${Math.ceil(player.hp)}`, 34, 39);

  // Top-right Weapon Selector Pills
  const ws = player.weapons;
  for (const [id, box] of Object.entries(HUD_WEAPON_BOXES)) {
    const active = ws.equipped === id;
    ctx.fillStyle = active ? 'rgba(209, 59, 79, 0.85)' : 'rgba(12, 16, 26, 0.76)';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(WEAPONS[id].label, box.x + box.w * 0.5, box.y + 16);

    ctx.font = 'bold 12px monospace';
    if (id === 'katana') {
      ctx.fillStyle = '#dce6f5';
      ctx.fillText('∞', box.x + box.w * 0.5, box.y + 34);
    } else {
      const slot = ws.ammo[id];
      ctx.fillStyle = slot.mag > 0 ? '#ffd166' : '#ff6b6b';
      ctx.fillText(`${slot.mag}/${slot.reserve}`, box.x + box.w * 0.5, box.y + 34);
    }
  }

  // Reload progress bar if active
  if (ws.reloadTimer > 0 && ws.reloadingWeapon) {
    const spec = WEAPONS[ws.reloadingWeapon];
    const prog = 1 - ws.reloadTimer / Math.max(0.01, spec.reloadTime);
    ctx.fillStyle = 'rgba(10, 13, 22, 0.85)';
    ctx.fillRect(1022, 76, 238, 8);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(1022, 76, 238 * prog, 8);
  }

  // Pause / Upgrades button
  const pb = UI_BUTTONS.pauseBtn;
  ctx.fillStyle = 'rgba(12, 16, 26, 0.78)';
  ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(pb.x + 19, pb.y + 13, 5, 22);
  ctx.fillRect(pb.x + 32, pb.y + 13, 5, 22);

  ctx.restore();
}

function drawBossBar(ctx, world) {
  if (!world.bossActive || world.bossDefeated) return;
  const boss = world.enemies.find((e) => (e.type === 'boss' || e.type === 'commander' || e.type === 'badsha' || e.type === 'charles' || e.type === 'charles_final') && e.alive);
  if (!boss) return;

  ctx.save();
  const barW = 540;
  const barX = (VIEWPORT_WIDTH - barW) * 0.5;
  const barY = 98;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.bossName || 'KAGEYAMA — YAKUZA GANG LEADER', VIEWPORT_WIDTH * 0.5, barY - 10);

  ctx.fillStyle = 'rgba(10, 13, 22, 0.85)';
  ctx.fillRect(barX, barY, barW, 18);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(barX, barY, barW, 18);

  const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
  ctx.fillStyle = ratio <= 0.5 ? '#ff3355' : '#e03e52';
  ctx.fillRect(barX + 2, barY + 2, (barW - 4) * ratio, 14);
  ctx.restore();
}

function drawTouchButton(ctx, ctrl, active, drawIcon, accent = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(ctrl.x, ctrl.y, ctrl.r, 0, Math.PI * 2);
  ctx.fillStyle = active
    ? (accent ? 'rgba(209, 59, 79, 0.52)' : 'rgba(255, 255, 255, 0.24)')
    : 'rgba(12, 15, 24, 0.74)';
  ctx.fill();

  ctx.lineWidth = active ? 3.5 : 2.5;
  ctx.strokeStyle = active
    ? (accent ? '#ff556b' : '#ffffff')
    : (accent ? 'rgba(209, 59, 79, 0.85)' : 'rgba(255, 255, 255, 0.34)');
  ctx.stroke();

  ctx.translate(ctrl.x, ctrl.y);
  drawIcon(ctx, active);
  ctx.restore();
}

function drawTouchControls(ctx, activeButtons, equippedWeapon, canTakedown, canGrapple) {
  const active = activeButtons || {};

  drawTouchButton(ctx, TOUCH_CONTROLS.left, Boolean(active.left), (c) => {
    c.fillStyle = '#eef2f7';
    c.beginPath();
    c.moveTo(-14, 0);
    c.lineTo(10, -16);
    c.lineTo(10, 16);
    c.closePath();
    c.fill();
  });

  drawTouchButton(ctx, TOUCH_CONTROLS.right, Boolean(active.right), (c) => {
    c.fillStyle = '#eef2f7';
    c.beginPath();
    c.moveTo(14, 0);
    c.lineTo(-10, -16);
    c.lineTo(-10, 16);
    c.closePath();
    c.fill();
  });

  // Contextual Grapple / Takedown button
  drawTouchButton(
    ctx,
    TOUCH_CONTROLS.grapple,
    Boolean(active.grapple),
    (c) => {
      if (canTakedown) {
        c.fillStyle = '#ffffff';
        c.font = 'bold 15px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('EXEC', 0, 1);
      } else {
        c.strokeStyle = canGrapple ? '#5ce1ff' : 'rgba(220, 230, 245, 0.5)';
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-12, 12);
        c.lineTo(10, -10);
        c.moveTo(2, -12);
        c.lineTo(12, -12);
        c.lineTo(12, -2);
        c.stroke();
      }
    },
    canTakedown
  );

  drawTouchButton(ctx, TOUCH_CONTROLS.jump, Boolean(active.jump), (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-14, 5);
    c.lineTo(0, -11);
    c.lineTo(14, 5);
    c.stroke();
  });

  drawTouchButton(ctx, TOUCH_CONTROLS.dash, Boolean(active.dash), (c) => {
    c.strokeStyle = '#eef2f7';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-12, -10);
    c.lineTo(-1, 0);
    c.lineTo(-12, 10);
    c.moveTo(2, -10);
    c.lineTo(13, 0);
    c.lineTo(2, 10);
    c.stroke();
  });

  drawTouchButton(ctx, TOUCH_CONTROLS.swap, Boolean(active.swap), (c) => {
    c.strokeStyle = '#ffd166';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, 0, 14, 0.3, Math.PI * 1.65);
    c.stroke();
    c.fillStyle = '#ffd166';
    c.beginPath();
    c.moveTo(15, -5);
    c.lineTo(7, -11);
    c.lineTo(16, -13);
    c.closePath();
    c.fill();
  });

  // Primary Attack / Shoot button (icon adapts to equipped weapon)
  drawTouchButton(ctx, TOUCH_CONTROLS.attack, Boolean(active.attack), (c) => {
    c.strokeStyle = '#ffffff';
    c.fillStyle = '#ffffff';
    if (equippedWeapon === 'katana') {
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-16, 16);
      c.lineTo(16, -16);
      c.moveTo(-11, 4);
      c.lineTo(-4, 11);
      c.stroke();
    } else {
      // Crosshair / Gun reticle
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(0, 0, 14, 0, Math.PI * 2);
      c.moveTo(-20, 0);
      c.lineTo(-9, 0);
      c.moveTo(9, 0);
      c.lineTo(20, 0);
      c.moveTo(0, -20);
      c.lineTo(0, -9);
      c.moveTo(0, 9);
      c.lineTo(0, 20);
      c.stroke();
    }
  }, true);
}

export function renderFrame(ctx, world, camera, options = {}) {
  const {
    showControls = true,
    activeButtons = null,
    editorOverlay = null,
    assets = { images: {} },
    rainDrops = null,
    thunder = null,
    timeSec = 0,
    windForce = 0,
  } = options;

  let shakeX = 0;
  let shakeY = 0;
  if (camera.shakeTime > 0 && camera.shakeIntensity > 0) {
    shakeX = (Math.random() - 0.5) * 2 * camera.shakeIntensity;
    shakeY = (Math.random() - 0.5) * 2 * camera.shakeIntensity;
  }

  drawBackground(ctx, camera, assets.images, world.theme);

  const p = world.player;
  const bestAnchor = findBestGrappleAnchor(p, world.grapplePoints);
  const takedownTarget = showControls ? findTakedownTarget(p, world.enemies) : null;

  ctx.save();
  ctx.translate(-Math.round(camera.x + shakeX), -Math.round(camera.y + shakeY));

  drawPlatforms(ctx, world.platforms, assets.images, world.theme);
  drawProps(ctx, world.props, assets.images);
  drawCheckpoints(ctx, world.checkpoints, assets.images, timeSec);
  drawGrapplePointsAndRope(ctx, world, assets.images, bestAnchor, timeSec);
  drawPickups(ctx, world.pickups, assets.images, timeSec);
  drawHazards(ctx, world.hazards, timeSec);
  drawEnemies(ctx, world.enemies, assets.images, timeSec);
  drawCompanions(ctx, world.companions, assets.images, timeSec);
  drawTakedownPrompt(ctx, takedownTarget, timeSec);
  drawDust(ctx, world.dust);

  for (let i = 0; i < p.afterimages.length; i++) {
    const img = p.afterimages[i];
    drawRyon(
      ctx,
      { ...p, x: img.x, y: img.y, w: img.w, h: img.h, facing: img.facing, state: img.state, animTime: 0, squashX: 1, squashY: 1, hitFlashTimer: 0 },
      assets.images,
      img.alpha,
      true,
      timeSec,
      world.theme
    );
  }

  const invulnBlink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 20) % 2 === 1 ? 0.55 : 1;
  drawRyon(ctx, p, assets.images, invulnBlink, false, timeSec, world.theme);
  drawCombatEffects(ctx, world);

  if (editorOverlay) {
    editorOverlay(ctx);
  }

  ctx.restore();

  if (world.theme !== 'newyork') {
    drawRain(ctx, rainDrops);
  }
  if (world.theme === 'tokyo' || world.theme === 'dhaka') {
    drawThunder(ctx, thunder);
  }
  if (world.theme === 'bolivia') {
    drawWindStreaks(ctx, timeSec, windForce);
  }

  // Cinematic slow-motion vignette & Takedown popup banner
  if (p.takedown && p.takedown.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 62, 82, 0.62)';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const tdLabel =
      p.takedown.weaponType === 'handgun'
        ? '9MM HEADSHOT'
        : p.takedown.weaponType === 'rifle'
          ? '10-ROUND CHEST BURST'
          : 'IAIDO EXECUTION';
    ctx.fillStyle = 'rgba(12, 16, 26, 0.88)';
    ctx.fillRect(VIEWPORT_WIDTH * 0.5 - 150, 148, 300, 42);
    ctx.strokeStyle = '#e03e52';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEWPORT_WIDTH * 0.5 - 150, 148, 300, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tdLabel, VIEWPORT_WIDTH * 0.5, 169);
    ctx.restore();
  }

  if (showControls) {
    drawHud(ctx, p);
    drawBossBar(ctx, world);
    drawTouchControls(ctx, activeButtons, p.weapons.equipped, Boolean(takedownTarget), Boolean(bestAnchor));
  }
}
