/**
 * Audio manager for RYON.
 * Handles dynamic BGM switching and pooled HTMLAudio SFX via lib.getAsset(),
 * unlocking playback cleanly on the player's first gesture.
 */

const SFX_IDS = [
  'sfx_jump',
  'sfx_dash',
  'sfx_land',
  'sfx_katana',
  'sfx_pistol',
  'sfx_rifle',
  'sfx_reload',
  'sfx_hit',
  'sfx_grapple',
  'sfx_takedown',
];

const BGM_IDS = ['bgm_tokyo', 'bgm_boss', 'bgm_bolivia', 'bgm_dhaka', 'bgm_coxs', 'bgm_newyork'];

export function createAudioManager() {
  const bgmTracks = {};
  let activeBgmId = 'bgm_tokyo';
  let unlocked = false;
  let muted = false;
  let bgmVolume = 0.42;
  let sfxVolume = 0.65;
  const sfxPools = {};

  function pickUrl(asset) {
    if (!asset) return null;
    return asset.url || asset.opus_url || null;
  }

  if (typeof lib !== 'undefined' && typeof lib.getAsset === 'function') {
    for (const id of BGM_IDS) {
      const asset = lib.getAsset(id);
      const url = pickUrl(asset);
      if (!url) continue;
      const track = new Audio(url);
      track.crossOrigin = 'anonymous';
      track.loop = true;
      track.volume = bgmVolume;
      track.preload = 'auto';
      bgmTracks[id] = track;
    }

    for (const id of SFX_IDS) {
      const asset = lib.getAsset(id);
      const url = pickUrl(asset);
      if (!url) continue;
      const pool = [];
      for (let i = 0; i < 3; i++) {
        const a = new Audio(url);
        a.crossOrigin = 'anonymous';
        a.preload = 'auto';
        a.volume = sfxVolume;
        pool.push(a);
      }
      sfxPools[id] = { pool, idx: 0 };
    }
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const track = bgmTracks[activeBgmId];
    if (track && !muted) {
      track.play().catch(() => {
        unlocked = false;
      });
    }
  }

  function setBgm(id) {
    if (!bgmTracks[id] || activeBgmId === id) return;
    const prev = bgmTracks[activeBgmId];
    if (prev) {
      prev.pause();
      prev.currentTime = 0;
    }
    activeBgmId = id;
    const next = bgmTracks[id];
    if (next && unlocked && !muted) {
      next.play().catch(() => {});
    }
  }

  function playSfx(id, volumeScale = 1) {
    if (muted) return;
    const entry = sfxPools[id];
    if (!entry) return;
    const voice = entry.pool[entry.idx];
    entry.idx = (entry.idx + 1) % entry.pool.length;
    try {
      voice.currentTime = 0;
      voice.volume = Math.max(0, Math.min(1, sfxVolume * volumeScale));
      voice.play().catch(() => {});
    } catch {
      // Ignore autoplay blocks
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    const track = bgmTracks[activeBgmId];
    if (track) {
      if (muted) {
        track.pause();
      } else if (unlocked) {
        track.play().catch(() => {});
      }
    }
  }

  function destroy() {
    for (const track of Object.values(bgmTracks)) {
      track.pause();
      track.src = '';
    }
    for (const key of Object.keys(sfxPools)) {
      for (const voice of sfxPools[key].pool) {
        voice.pause();
        voice.src = '';
      }
    }
  }

  function setBgmVolume(v) {
    bgmVolume = Math.max(0, Math.min(1, v));
    for (const track of Object.values(bgmTracks)) {
      track.volume = bgmVolume;
    }
  }

  function setSfxVolume(v) {
    sfxVolume = Math.max(0, Math.min(1, v));
  }

  function getSettings() {
    return { muted, bgmVolume, sfxVolume };
  }

  return {
    unlock,
    setBgm,
    playSfx,
    setMuted,
    setBgmVolume,
    setSfxVolume,
    getSettings,
    destroy,
  };
}
