/**
 * Layered UI screens for RYON: Title, Skippable Prologue, Pause/Upgrades, and Victory/Leaderboard.
 * Designed for 720×1280 portrait touch play with crisp visual hierarchy and minimal text.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './constants.js';
import { UPGRADE_COST } from './combat.js';

export const PROLOGUE_BEATS = [
  'TOKYO — 02:14 AM.\nTHE RAIN REMEMBERS EVERYTHING.',
  'MAHI TAKEN IN THE DARK.\nOLD STEEL. OLD DEBTS.',
  'THE HUNT BEGINS.',
];

export const CHAPTER_LIST = [
  { id: 'tokyo', label: 'CH. 1  TOKYO', sub: 'THE BEGINNING OF REVENGE' },
  { id: 'bolivia', label: 'CH. 2  BOLIVIA', sub: 'THE GHOST OF THE PAST' },
  { id: 'dhaka', label: 'CH. 3  DHAKA', sub: "BADSHA BHAI'S TERRITORY" },
  { id: 'coxs', label: "CH. 4  COX'S BAZAR", sub: 'THE ESCAPE' },
  { id: 'newyork', label: 'CH. 5  NEW YORK', sub: 'THE FINAL JUDGMENT' },
];

export const UI_BUTTONS = {
  titleContinue: { x: 440, y: 360, w: 400, h: 88 },
  titleNew: { x: 440, y: 464, w: 400, h: 88 },
  titlePlay: { x: 440, y: 390, w: 400, h: 96 },
  titleProfile: { x: 440, y: 572, w: 192, h: 84 },
  titleCredits: { x: 648, y: 572, w: 192, h: 84 },
  chapSlot0: { x: 180, y: 180, w: 440, h: 88 },
  chapSlot1: { x: 660, y: 180, w: 440, h: 88 },
  chapSlot2: { x: 180, y: 290, w: 440, h: 88 },
  chapSlot3: { x: 660, y: 290, w: 440, h: 88 },
  chapSlot4: { x: 420, y: 400, w: 440, h: 88 },
  chapBack: { x: 490, y: 530, w: 300, h: 84 },
  profName: { x: 390, y: 180, w: 500, h: 80 },
  profMute: { x: 390, y: 276, w: 500, h: 80 },
  profBgmMinus: { x: 390, y: 374, w: 110, h: 80 },
  profBgmPlus: { x: 780, y: 374, w: 110, h: 80 },
  profSfxMinus: { x: 390, y: 470, w: 110, h: 80 },
  profSfxPlus: { x: 780, y: 470, w: 110, h: 80 },
  profBack: { x: 490, y: 578, w: 300, h: 84 },
  creditsBack: { x: 490, y: 590, w: 300, h: 84 },
  prologueSkip: { x: 1060, y: 590, w: 164, h: 84 },
  pauseBtn: { x: 266, y: 18, w: 56, h: 48 },
  upgHp: { x: 390, y: 210, w: 500, h: 82 },
  upgKatana: { x: 390, y: 306, w: 500, h: 82 },
  upgAmmo: { x: 390, y: 402, w: 500, h: 82 },
  pauseResume: { x: 390, y: 520, w: 238, h: 84 },
  pauseRestart: { x: 652, y: 520, w: 238, h: 84 },
  victoryShare: { x: 390, y: 590, w: 238, h: 84 },
  victoryReplay: { x: 652, y: 590, w: 238, h: 84 },
};

export function hitTestRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function drawButton(ctx, r, label, sublabel = null, primary = false, disabled = false) {
  ctx.save();
  ctx.fillStyle = disabled
    ? 'rgba(24, 28, 38, 0.7)'
    : primary
      ? 'rgba(209, 59, 79, 0.92)'
      : 'rgba(18, 23, 34, 0.88)';
  ctx.fillRect(r.x, r.y, r.w, r.h);

  ctx.strokeStyle = disabled
    ? 'rgba(255, 255, 255, 0.14)'
    : primary
      ? '#ffffff'
      : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = primary ? 2.5 : 1.8;
  ctx.strokeRect(r.x, r.y, r.w, r.h);

  ctx.fillStyle = disabled ? 'rgba(255, 255, 255, 0.38)' : '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w * 0.5, r.y + (sublabel ? r.h * 0.38 : r.h * 0.5));

  if (sublabel) {
    ctx.fillStyle = disabled ? 'rgba(255, 209, 102, 0.35)' : '#ffd166';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(sublabel, r.x + r.w * 0.5, r.y + r.h * 0.7);
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, hasSavedRun, savedChapterLabel = '') {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 9, 15, 0.5)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  // Crimson slash accent
  ctx.strokeStyle = '#e03e52';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(360, 265);
  ctx.lineTo(920, 235);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 104px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RYON', VIEWPORT_WIDTH * 0.5, 185);

  ctx.fillStyle = '#d6dfee';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('THE FINAL JUDGMENT', VIEWPORT_WIDTH * 0.5, 295);

  if (hasSavedRun) {
    drawButton(
      ctx,
      UI_BUTTONS.titleContinue,
      'CONTINUE',
      savedChapterLabel ? `CURRENT: ${savedChapterLabel}` : 'RESUME',
      true
    );
    drawButton(ctx, UI_BUTTONS.titleNew, 'NEW GAME');
  } else {
    drawButton(ctx, UI_BUTTONS.titlePlay, 'NEW GAME', null, true);
  }
  drawButton(ctx, UI_BUTTONS.titleProfile, 'PROFILE', null, false);
  drawButton(ctx, UI_BUTTONS.titleCredits, 'CREDITS', null, false);
  ctx.restore();
}

export function drawChaptersScreen(ctx, unlockedIndex = 0) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.88)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  ctx.fillStyle = '#e03e52';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MISSION SELECT', VIEWPORT_WIDTH * 0.5, 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px sans-serif';
  ctx.fillText('CHAPTERS', VIEWPORT_WIDTH * 0.5, 125);

  for (let i = 0; i < CHAPTER_LIST.length; i++) {
    const ch = CHAPTER_LIST[i];
    const btn = UI_BUTTONS[`chapSlot${i}`];
    const unlocked = i <= unlockedIndex;
    drawButton(
      ctx,
      btn,
      unlocked ? ch.label : `🔒  ${ch.label}`,
      unlocked ? ch.sub : 'LOCKED — COMPLETE PREVIOUS CHAPTER',
      i === 0 || unlocked,
      !unlocked
    );
  }

  drawButton(ctx, UI_BUTTONS.chapBack, 'BACK', null, false);
  ctx.restore();
}

export function drawProfileScreen(ctx, profile, audioSettings) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.9)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  ctx.fillStyle = '#5ce1ff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPERATIVE SETTINGS', VIEWPORT_WIDTH * 0.5, 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px sans-serif';
  ctx.fillText('PROFILE', VIEWPORT_WIDTH * 0.5, 126);

  drawButton(ctx, UI_BUTTONS.profName, `NAME: ${profile.name}`, 'TAP TO EDIT CALLSIGN', false);
  drawButton(
    ctx,
    UI_BUTTONS.profMute,
    audioSettings.muted ? 'SOUND: MUTED' : 'SOUND: ON',
    'TAP TO TOGGLE AUDIO',
    !audioSettings.muted
  );

  // Music volume row
  drawButton(ctx, UI_BUTTONS.profBgmMinus, '−', null, false);
  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`MUSIC  ${Math.round(audioSettings.bgmVolume * 100)}%`, VIEWPORT_WIDTH * 0.5, 414);
  drawButton(ctx, UI_BUTTONS.profBgmPlus, '+', null, false);

  // SFX volume row
  drawButton(ctx, UI_BUTTONS.profSfxMinus, '−', null, false);
  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`SFX  ${Math.round(audioSettings.sfxVolume * 100)}%`, VIEWPORT_WIDTH * 0.5, 510);
  drawButton(ctx, UI_BUTTONS.profSfxPlus, '+', null, false);

  drawButton(ctx, UI_BUTTONS.profBack, 'BACK', null, true);
  ctx.restore();
}

export function drawCreditsScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.92)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  ctx.fillStyle = '#e03e52';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('END CREDITS', VIEWPORT_WIDTH * 0.5, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px sans-serif';
  ctx.fillText('RYON', VIEWPORT_WIDTH * 0.5, 122);
  ctx.fillStyle = '#9fb0cc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('THE FINAL JUDGMENT', VIEWPORT_WIDTH * 0.5, 160);

  ctx.fillStyle = 'rgba(18, 23, 34, 0.9)';
  ctx.fillRect(320, 196, 640, 360);
  ctx.strokeStyle = 'rgba(224, 62, 82, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(320, 196, 640, 360);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('CREATED & DIRECTED BY', VIEWPORT_WIDTH * 0.5, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.fillText('ABU BAKOR SIDDIK', VIEWPORT_WIDTH * 0.5, 294);

  ctx.fillStyle = '#5ce1ff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('STORY & WORLD DESIGN', VIEWPORT_WIDTH * 0.5, 366);
  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('TOKYO • BOLIVIA • DHAKA • COX\'S BAZAR • NYC', VIEWPORT_WIDTH * 0.5, 402);

  ctx.fillStyle = '#9fb0cc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('BUILT WITH ASTROCADE', VIEWPORT_WIDTH * 0.5, 476);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('THANK YOU FOR PLAYING', VIEWPORT_WIDTH * 0.5, 514);

  drawButton(ctx, UI_BUTTONS.creditsBack, 'BACK', null, true);
  ctx.restore();
}

export const END_CREDITS_DURATION = 11.5;

export function drawScrollingEndCredits(ctx, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 13, 0.94)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  const progress = Math.min(1, t / END_CREDITS_DURATION);
  const startY = VIEWPORT_HEIGHT + 80;
  const endY = -620;
  const baseY = startY + (endY - startY) * progress;

  const items = [
    { text: 'RYON: THE FINAL JUDGMENT', color: '#ffffff', font: '900 40px sans-serif', gap: 58 },
    { text: 'THE CONSPIRACY ENDS HERE', color: '#e03e52', font: 'bold 18px sans-serif', gap: 110 },
    { text: 'CREATED & DIRECTED BY', color: '#ffd166', font: 'bold 18px sans-serif', gap: 40 },
    { text: 'ABU BAKOR SIDDIK', color: '#ffffff', font: '900 38px sans-serif', gap: 110 },
    { text: 'CHAPTERS', color: '#5ce1ff', font: 'bold 18px sans-serif', gap: 42 },
    { text: 'I. TOKYO', color: '#eef2f7', font: 'bold 24px sans-serif', gap: 38 },
    { text: 'II. BOLIVIA', color: '#eef2f7', font: 'bold 24px sans-serif', gap: 38 },
    { text: 'III. DHAKA', color: '#eef2f7', font: 'bold 24px sans-serif', gap: 38 },
    { text: "IV. COX'S BAZAR", color: '#eef2f7', font: 'bold 24px sans-serif', gap: 38 },
    { text: 'V. NEW YORK', color: '#eef2f7', font: 'bold 24px sans-serif', gap: 110 },
    { text: 'BUILT WITH ASTROCADE', color: '#9fb0cc', font: 'bold 20px sans-serif', gap: 52 },
    { text: 'THANK YOU FOR PLAYING', color: '#ffd166', font: '900 28px sans-serif', gap: 60 },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let curY = baseY;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (curY > -60 && curY < VIEWPORT_HEIGHT + 60) {
      ctx.fillStyle = it.color;
      ctx.font = it.font;
      ctx.fillText(it.text, VIEWPORT_WIDTH * 0.5, curY);
    }
    curY += it.gap;
  }

  drawButton(ctx, UI_BUTTONS.prologueSkip, 'SKIP', null, false);
  ctx.restore();
}

export function drawPrologueScreen(ctx, beatIndex, beatTimer, beats = PROLOGUE_BEATS) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 13, 0.88)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  const alpha = Math.min(1, beatTimer * 2.2);
  ctx.globalAlpha = alpha;
  const text = beats[Math.min(beatIndex, beats.length - 1)];
  const lines = text.split('\n');

  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = VIEWPORT_HEIGHT * 0.44 - (lines.length - 1) * 24;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], VIEWPORT_WIDTH * 0.5, startY + i * 48);
  }

  ctx.globalAlpha = 1;
  drawButton(ctx, UI_BUTTONS.prologueSkip, 'SKIP', null, false);
  ctx.restore();
}

export function drawPauseModal(ctx, world) {
  const p = world.player;
  const canAfford = p.honor >= UPGRADE_COST;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.84)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEWPORT_WIDTH * 0.5, 80);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`HONOR: ${p.honor}`, VIEWPORT_WIDTH * 0.5, 130);

  ctx.fillStyle = '#9fb0cc';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(
    `KILLS ${world.kills}   •   EXECUTIONS ${world.takedowns}   •   INTEL ${world.intelCollected}/2`,
    VIEWPORT_WIDTH * 0.5,
    170
  );

  drawButton(
    ctx,
    UI_BUTTONS.upgHp,
    `+25 MAX HP (LV ${p.upgrades.hpLevel})`,
    `COST ${UPGRADE_COST} HONOR`,
    false,
    !canAfford
  );
  drawButton(
    ctx,
    UI_BUTTONS.upgKatana,
    `+10 KATANA DMG (LV ${p.upgrades.katanaLevel})`,
    `COST ${UPGRADE_COST} HONOR`,
    false,
    !canAfford
  );
  drawButton(
    ctx,
    UI_BUTTONS.upgAmmo,
    `AMMO RESUPPLY (LV ${p.upgrades.ammoLevel})`,
    `COST ${UPGRADE_COST} HONOR`,
    false,
    !canAfford
  );

  drawButton(ctx, UI_BUTTONS.pauseResume, 'RESUME', null, true);
  drawButton(ctx, UI_BUTTONS.pauseRestart, 'RESTART', null, false);
  ctx.restore();
}

export function drawVictoryScreen(ctx, world, runScore, leaderboard, chapterMeta = null) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.9)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  ctx.fillStyle = '#e03e52';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(chapterMeta?.victoryTitle || 'TOKYO CLEARED', VIEWPORT_WIDTH * 0.5, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('JUDGMENT DELIVERED', VIEWPORT_WIDTH * 0.5, 112);

  // Story dossier reveal card (left column)
  ctx.fillStyle = 'rgba(20, 26, 38, 0.92)';
  ctx.fillRect(100, 175, 520, 170);
  ctx.strokeStyle = 'rgba(92, 225, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(100, 175, 520, 170);

  ctx.fillStyle = '#5ce1ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(chapterMeta?.dossierTitle || 'CID DOSSIER RECOVERED', 360, 212);
  ctx.fillStyle = '#eef2f7';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(chapterMeta?.dossierLine1 || 'LEAD: SOLAIMAN — DHAKA, BANGLADESH', 360, 254);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(chapterMeta?.dossierLine2 || 'NEXT TARGET: BADSHA BHAI', 360, 294);

  if (chapterMeta?.id === 'newyork') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('CREATED BY ABU BAKOR SIDDIK', 360, 326);
  }

  // Score summary (left bottom)
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px monospace';
  ctx.fillText(`SCORE ${runScore}`, 360, 420);
  ctx.fillStyle = '#9fb0cc';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(
    `KILLS ${world.kills}   •   EXECUTIONS ${world.takedowns}   •   INTEL ${world.intelCollected}/2`,
    360,
    466
  );

  // Leaderboard top 5 (right column)
  ctx.fillStyle = 'rgba(14, 18, 28, 0.9)';
  ctx.fillRect(670, 175, 510, 340);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(670, 175, 510, 340);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('TOP OPERATIVES', 925, 215);

  const entries = Array.isArray(leaderboard) ? leaderboard.slice(0, 5) : [];
  if (entries.length === 0) {
    ctx.fillStyle = '#9fb0cc';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('RANKED #1', 925, 340);
  } else {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const ry = 266 + i * 48;
      ctx.fillStyle = i === 0 ? '#ffd166' : '#eef2f7';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${e.username || 'RYON'}`, 705, ry);
      ctx.textAlign = 'right';
      ctx.fillText(`${e.score}`, 1145, ry);
    }
    ctx.textAlign = 'center';
  }

  drawButton(ctx, UI_BUTTONS.victoryShare, 'SHARE', null, false);
  const nextLabel =
    chapterMeta?.id === 'tokyo'
      ? 'NEXT: BOLIVIA'
      : chapterMeta?.id === 'bolivia'
        ? 'NEXT: DHAKA'
        : chapterMeta?.id === 'dhaka'
          ? "NEXT: COX'S"
          : chapterMeta?.id === 'coxs'
            ? 'NEXT: NEW YORK'
            : 'PLAY AGAIN';
  drawButton(ctx, UI_BUTTONS.victoryReplay, nextLabel, null, true);
  ctx.restore();
}
