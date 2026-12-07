/**
 * Text & Voiceover Story Cards for RYON: The Final Judgment.
 * Clean neo-noir typography over dimmed chapter atmosphere with Web Speech voiceover
 * and instant SKIP / tap-to-continue.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './constants.js';
import { UI_BUTTONS } from './ui.js';

export const CUTSCENES = {
  tokyo_intro: {
    id: 'tokyo_intro',
    title: 'PROLOGUE — TOKYO',
    lines: [
      'Yakuza broke into our home that night.',
      'They took Mahi. Left me in the dark.',
      'Old steel unlocked. The hunt begins.',
    ],
    cues: [
      { at: 0.15, sfx: 'sfx_pistol' },
      { at: 0.75, sfx: 'sfx_hit' },
      { at: 1.35, sfx: 'sfx_katana' },
    ],
    duration: 6.5,
    nextScreen: 'playing',
  },
  tokyo_outro: {
    id: 'tokyo_outro',
    title: 'TOKYO CLEARED',
    lines: [
      'Kageyama: "Solaiman... Dhaka, Bangladesh..."',
      '"He knows who ordered Mahi\'s death."',
      'On the flight to Dhaka, a memory returns.',
    ],
    cues: [
      { at: 0.15, sfx: 'sfx_takedown' },
      { at: 1.3, sfx: 'sfx_dash' },
    ],
    duration: 7.0,
    nextChapter: 'bolivia',
    nextCutscene: 'bolivia_intro',
  },
  bolivia_intro: {
    id: 'bolivia_intro',
    title: 'FLASHBACK — BOLIVIA',
    lines: [
      'Six years ago. Three choppers. Ten commandos.',
      'Heavy enemy crossfire tore the squad apart.',
      'Only Ryon, Tariq, and Rafiq survived.',
    ],
    cues: [
      { at: 0.2, sfx: 'sfx_rifle' },
      { at: 0.8, sfx: 'sfx_rifle' },
      { at: 1.4, sfx: 'sfx_reload' },
    ],
    duration: 7.0,
    nextScreen: 'playing',
  },
  bolivia_outro: {
    id: 'bolivia_outro',
    title: 'FLASHBACK CLEARED',
    lines: [
      'The extraction chopper pulled us out alive.',
      'The memory fades as the plane lands.',
      'Dhaka awaits.',
    ],
    cues: [{ at: 0.25, sfx: 'sfx_grapple' }],
    duration: 5.8,
    nextChapter: 'dhaka',
    nextCutscene: 'dhaka_intro',
  },
  dhaka_intro: {
    id: 'dhaka_intro',
    title: 'CHAPTER 3 — DHAKA',
    lines: [
      'Ryon shows the photo in Dhaka\'s streets.',
      '"He\'s asking about Solaiman—stop him!"',
      'Fight through Badsha Bhai\'s territory.',
    ],
    cues: [
      { at: 0.6, sfx: 'sfx_reload' },
      { at: 1.3, sfx: 'sfx_katana' },
    ],
    duration: 6.5,
    nextScreen: 'playing',
  },
  dhaka_outro: {
    id: 'dhaka_outro',
    title: 'DHAKA CLEARED',
    lines: [
      'Badsha Bhai: "Charles... CID official..."',
      '"He\'s at Cox\'s Bazar Hotel right now."',
      '"Hurry before his chopper takes off!"',
    ],
    cues: [{ at: 0.15, sfx: 'sfx_takedown' }],
    duration: 6.4,
    nextChapter: 'coxs',
    nextScreen: 'playing',
  },
  coxs_outro: {
    id: 'coxs_outro',
    title: "COX'S BAZAR CLEARED",
    lines: [
      'Charles escapes by helicopter into the sunset.',
      'His trail leads straight to CID Headquarters.',
      'Final destination: New York City.',
    ],
    cues: [
      { at: 0.2, sfx: 'sfx_pistol' },
      { at: 1.2, sfx: 'sfx_dash' },
    ],
    duration: 6.2,
    nextChapter: 'newyork',
    nextCutscene: 'newyork_intro',
  },
  newyork_intro: {
    id: 'newyork_intro',
    title: 'CHAPTER 5 — NEW YORK',
    lines: [
      'CID Headquarters. Every floor locked down.',
      'The truth about Mahi waits at the top.',
      'Deliver the final judgment.',
    ],
    cues: [
      { at: 0.2, sfx: 'sfx_takedown' },
      { at: 1.2, sfx: 'sfx_reload' },
    ],
    duration: 6.2,
    nextScreen: 'playing',
  },
};

export function renderCutscene(ctx, id, t) {
  const cs = CUTSCENES[id];
  if (!cs) return;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 14, 0.92)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  const alpha = Math.min(1, t * 2.2);
  ctx.globalAlpha = alpha;

  // Chapter header
  ctx.fillStyle = '#e03e52';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cs.title, VIEWPORT_WIDTH * 0.5, 200);

  // Subtle divider line
  ctx.strokeStyle = 'rgba(224, 62, 82, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(460, 236);
  ctx.lineTo(820, 236);
  ctx.stroke();

  // Story text lines
  for (let i = 0; i < cs.lines.length; i++) {
    const lineAlpha = Math.max(0, Math.min(1, (t - i * 0.55) * 1.8));
    ctx.globalAlpha = alpha * lineAlpha;
    ctx.fillStyle = i === cs.lines.length - 1 ? '#ffd166' : '#eef2f7';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(cs.lines[i], VIEWPORT_WIDTH * 0.5, 310 + i * 56);
  }

  ctx.globalAlpha = 1;
  const r = UI_BUTTONS.prologueSkip;
  ctx.fillStyle = 'rgba(18, 23, 34, 0.9)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SKIP', r.x + r.w * 0.5, r.y + r.h * 0.5);
  ctx.restore();
}
