/**
 * RYON: The Final Judgment — Main Entry Point
 *
 * Step 5 (Tokyo Metroidvania Zone, Boss & Story Polish):
 * - Title Screen (Continue / New Game), Skippable 3-beat Prologue, Pause/Upgrades
 *   drawer, and Victory Epilogue + Global Leaderboard + Share Sheet.
 * - Interconnected 3400px Tokyo district with secret Intel dossiers, Checkpoint
 *   shrine with persistent save state, and multi-phase Yakuza Gang Leader Boss.
 */

import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAX_DT } from './src/constants.js';
import { ensureStandaloneRuntime } from './src/standalone_lib.js';
import { CHAPTERS } from './src/levels.js';
import { createWorldState } from './src/world.js';
import { stepPlayer } from './src/physics.js';
import { stepGrapple } from './src/grapple.js';
import { stepCombat, applyUpgrade } from './src/combat.js';
import { createCamera, updateCamera, snapCamera, triggerCameraShake } from './src/camera.js';
import { createInputManager } from './src/input.js';
import {
  renderFrame,
  spawnDust,
  updateDust,
  createRainDrops,
  updateRain,
  createThunderState,
  updateThunder,
} from './src/renderer.js';
import {
  CHAPTER_LIST,
  PROLOGUE_BEATS,
  END_CREDITS_DURATION,
  UI_BUTTONS,
  hitTestRect,
  drawTitleScreen,
  drawChaptersScreen,
  drawProfileScreen,
  drawCreditsScreen,
  drawScrollingEndCredits,
  drawPrologueScreen,
  drawPauseModal,
  drawVictoryScreen,
} from './src/ui.js';
import { CUTSCENES, renderCutscene } from './src/cutscenes.js';
import { createEditor } from './src/editor.js';
import { createAssetCache } from './src/assets.js';
import { createAudioManager } from './src/audio.js';

let activeCleanup = null;

function ensureCanvas() {
  let canvas = document.getElementById('game-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'game-canvas';
    document.body.appendChild(canvas);
  }
  canvas.width = VIEWPORT_WIDTH;
  canvas.height = VIEWPORT_HEIGHT;
  return canvas;
}

function registerParameters(world, audio) {
  if (typeof lib === 'undefined' || typeof lib.showGameParameters !== 'function') return;

  lib.showGameParameters({
    name: 'Movement & Audio',
    params: {
      'Run Speed': {
        key: 'physics.runSpeed',
        type: 'slider',
        min: 260,
        max: 640,
        step: 10,
        onChange(value) {
          world.config.physics.runSpeed = value;
        },
      },
      'Jump Force': {
        key: 'physics.jumpVelocity',
        type: 'slider',
        min: 560,
        max: 960,
        step: 10,
        onChange(value) {
          world.config.physics.jumpVelocity = value;
        },
      },
      Gravity: {
        key: 'physics.gravity',
        type: 'slider',
        min: 1200,
        max: 2800,
        step: 50,
        onChange(value) {
          world.config.physics.gravity = value;
        },
      },
      'Dash Speed': {
        key: 'physics.dashSpeed',
        type: 'slider',
        min: 480,
        max: 960,
        step: 10,
        onChange(value) {
          world.config.physics.dashSpeed = value;
        },
      },
      'Mute Audio': {
        key: 'audio.muted',
        type: 'checkbox',
        onChange(value) {
          audio.setMuted(Boolean(value));
        },
      },
    },
  });
}

function saveProgress(world, unlockedChapterIndex = 0, profile = { name: 'RYON' }) {
  if (typeof lib === 'undefined' || typeof lib.saveUserGameState !== 'function') return;
  const p = world.player;
  lib
    .saveUserGameState({
      chapterId: world.chapterId,
      unlockedChapterIndex,
      profile,
      spawn: world.activeSpawn,
      hp: p.hp,
      maxHp: p.maxHp,
      honor: p.honor,
      upgrades: p.upgrades,
      ammo: p.weapons.ammo,
      kills: world.kills,
      takedowns: world.takedowns,
      intelCollected: world.intelCollected,
    })
    .catch(() => {});
}

function applySavedState(world, saved) {
  if (!saved || typeof saved !== 'object') return;
  const p = world.player;
  if (saved.spawn && Number.isFinite(saved.spawn.x) && Number.isFinite(saved.spawn.y)) {
    world.activeSpawn = { x: saved.spawn.x, y: saved.spawn.y };
    p.x = saved.spawn.x;
    p.y = saved.spawn.y;
  }
  if (Number.isFinite(saved.maxHp)) p.maxHp = saved.maxHp;
  if (Number.isFinite(saved.hp)) p.hp = Math.min(p.maxHp, Math.max(25, saved.hp));
  if (Number.isFinite(saved.honor)) p.honor = saved.honor;
  if (saved.upgrades) p.upgrades = { ...p.upgrades, ...saved.upgrades };
  if (saved.ammo) p.weapons.ammo = saved.ammo;
  if (Number.isFinite(saved.kills)) world.kills = saved.kills;
  if (Number.isFinite(saved.takedowns)) world.takedowns = saved.takedowns;
  if (Number.isFinite(saved.intelCollected)) world.intelCollected = saved.intelCollected;
}

function computeRunScore(world) {
  const timeBonus = Math.max(0, Math.round(600 - world.elapsedSec * 2));
  return (
    1000 +
    world.kills * 120 +
    world.takedowns * 180 +
    world.intelCollected * 350 +
    Math.round(world.player.hp * 4) +
    timeBonus
  );
}

function run(mode) {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  const canvas = ensureCanvas();
  const ctx = canvas.getContext('2d');
  let world = createWorldState(window.gameConfig);
  const camera = createCamera(
    world.player.x + world.player.w * 0.5,
    world.player.y + world.player.h * 0.5,
    world.bounds
  );
  const assets = createAssetCache();
  const audio = createAudioManager();
  const rainDrops = createRainDrops();
  const thunder = createThunderState();

  registerParameters(world, audio);

  const isEdit = mode === 'edit';
  const input = isEdit ? null : createInputManager(canvas);
  const editor = isEdit ? createEditor(canvas, world, camera) : null;

  let selectedChapterId = 'tokyo';
  let unlockedChapterIndex = 0; // Chapter 1 (Tokyo) unlocked by default; 2..5 locked until cleared!
  const profile = { name: 'ABU BAKOR' };
  const CALLSIGNS = ['ABU BAKOR', 'RYON', 'GHOST-01', 'VIPER'];
  let screenState = isEdit ? 'playing' : 'title'; // title | chapters | profile | credits | end_credits | cutscene | prologue | playing | paused | victory
  let activeCutsceneId = 'tokyo_intro';
  let cutsceneTimer = 0;
  let endCreditsTimer = 0;
  let firedCutsceneCues = new Set();
  let savedStateCache = null;
  let prologueBeat = 0;
  let prologueTimer = 0;
  let runScore = 0;
  let leaderboardEntries = [];

  if (!isEdit && typeof lib !== 'undefined' && typeof lib.getUserGameState === 'function') {
    lib
      .getUserGameState()
      .then((res) => {
        if (res && res.state) {
          savedStateCache = res.state;
          if (savedStateCache.chapterId && CHAPTERS[savedStateCache.chapterId]) {
            selectedChapterId = savedStateCache.chapterId;
          }
          if (Number.isFinite(savedStateCache.unlockedChapterIndex)) {
            unlockedChapterIndex = Math.max(0, Math.min(4, savedStateCache.unlockedChapterIndex));
          }
          if (savedStateCache.profile && typeof savedStateCache.profile.name === 'string') {
            profile.name = savedStateCache.profile.name;
          }
        }
      })
      .catch(() => {});
  }

  const resetWorld = (saved = null, chapterId = selectedChapterId) => {
    const ch = CHAPTERS[chapterId] || CHAPTERS.tokyo;
    selectedChapterId = ch.id;
    const rawCfg =
      ch.id === 'tokyo'
        ? window.gameConfig
        : {
            physics: window.gameConfig?.physics,
            world: ch.world,
          };
    world = createWorldState(rawCfg, ch);
    if (saved) applySavedState(world, saved);
    snapCamera(
      camera,
      world.player.x + world.player.w * 0.5,
      world.player.y + world.player.h * 0.5,
      world.bounds
    );
    audio.setBgm(ch.bgm);
  };

  const startCutscene = (id) => {
    if (!CUTSCENES[id]) {
      screenState = 'playing';
      return;
    }
    activeCutsceneId = id;
    cutsceneTimer = 0;
    firedCutsceneCues = new Set();
    screenState = 'cutscene';
  };

  const finishCutscene = () => {
    const cs = CUTSCENES[activeCutsceneId];
    if (!cs) {
      screenState = 'playing';
      return;
    }
    if (cs.nextChapter) {
      resetWorld(null, cs.nextChapter);
      if (cs.nextCutscene) {
        startCutscene(cs.nextCutscene);
      } else {
        screenState = cs.nextScreen || 'playing';
      }
    } else {
      screenState = cs.nextScreen || 'playing';
    }
  };

  const triggerVictory = () => {
    runScore = computeRunScore(world);
    const ch = CHAPTERS[world.chapterId] || CHAPTERS.tokyo;
    const chIdx = CHAPTER_LIST.findIndex((c) => c.id === ch.id);
    if (chIdx >= 0 && chIdx + 1 > unlockedChapterIndex) {
      unlockedChapterIndex = Math.min(CHAPTER_LIST.length - 1, chIdx + 1);
      saveProgress(world, unlockedChapterIndex, profile);
    }
    audio.setBgm(ch.bgm);
    if (typeof lib !== 'undefined' && typeof lib.addPlayerScoreToLeaderboard === 'function') {
      lib
        .addPlayerScoreToLeaderboard(runScore, 5)
        .then((res) => {
          if (res && Array.isArray(res.entries)) leaderboardEntries = res.entries;
        })
        .catch(() => {});
    }
    if (ch.id === 'tokyo') {
      startCutscene('tokyo_outro');
    } else if (ch.id === 'bolivia') {
      startCutscene('bolivia_outro');
    } else if (ch.id === 'dhaka') {
      startCutscene('dhaka_outro');
    } else if (ch.id === 'coxs') {
      startCutscene('coxs_outro');
    } else {
      endCreditsTimer = 0;
      screenState = 'end_credits';
    }
  };

  const handleEvents = (events) => {
    const p = world.player;
    const footX = p.x + p.w * 0.5;
    const footY = p.y + p.h;

    for (let i = 0; i < events.length; i++) {
      const evt = events[i];
      if (evt === 'jump') {
        spawnDust(world, footX, footY, 5, 80, 40);
        audio.playSfx('sfx_jump', 0.9);
        lib.haptics.play('tap');
      } else if (evt === 'double_jump') {
        spawnDust(world, footX, footY, 6, 110, 30);
        audio.playSfx('sfx_jump', 0.78);
        lib.haptics.play('tap');
      } else if (evt === 'wall_jump') {
        spawnDust(world, p.x + (p.facing < 0 ? p.w : 0), p.y + p.h * 0.5, 6, 95, 70);
        audio.playSfx('sfx_jump', 0.95);
        lib.haptics.play({ intensity: 0.7, sharpness: 0.85 });
      } else if (evt === 'slide') {
        spawnDust(world, footX - p.facing * 12, footY, 6, 110, 25);
        audio.playSfx('sfx_dash', 0.9);
        lib.haptics.play({ intensity: 0.55, sharpness: 0.9 });
      } else if (evt === 'dash') {
        spawnDust(world, footX, p.y + p.h * 0.5, 6, 120, 40);
        audio.playSfx('sfx_dash', 1.0);
        lib.haptics.play({ intensity: 0.65, sharpness: 0.95 });
      } else if (evt === 'hard_land') {
        spawnDust(world, footX, footY, 9, 130, 50);
        triggerCameraShake(camera, 4.5, 0.12);
        audio.playSfx('sfx_land', 1.0);
        lib.haptics.play('thud');
      } else if (evt === 'land') {
        spawnDust(world, footX, footY, 4, 70, 25);
        audio.playSfx('sfx_land', 0.55);
        lib.haptics.play({ intensity: 0.3, sharpness: 0.35 });
      } else if (evt === 'katana_swing') {
        audio.playSfx('sfx_katana', 0.95);
        lib.haptics.play({ intensity: 0.45, sharpness: 0.85 });
      } else if (evt === 'pistol_fire') {
        audio.playSfx('sfx_pistol', 0.95);
        triggerCameraShake(camera, 2.5, 0.06);
        lib.haptics.play({ intensity: 0.6, sharpness: 0.9 });
      } else if (evt === 'rifle_fire') {
        audio.playSfx('sfx_rifle', 0.85);
        triggerCameraShake(camera, 2.2, 0.05);
        lib.haptics.play({ intensity: 0.5, sharpness: 0.9 });
      } else if (evt === 'reload_start' || evt === 'weapon_switch') {
        audio.playSfx('sfx_reload', 0.8);
        lib.haptics.play('tick');
      } else if (evt === 'enemy_hit' || evt === 'parry') {
        audio.playSfx('sfx_hit', 1.0);
        triggerCameraShake(camera, 5.0, 0.09);
        lib.haptics.play('thud');
      } else if (evt === 'enemy_kill') {
        audio.playSfx('sfx_hit', 1.0);
        triggerCameraShake(camera, 7.0, 0.14);
        lib.haptics.play({ intensity: 1.0, sharpness: 0.4 });
      } else if (evt === 'player_hit') {
        audio.playSfx('sfx_hit', 0.9);
        triggerCameraShake(camera, 6.5, 0.14);
        lib.haptics.play('warning');
      } else if (evt === 'enemy_gun_fire') {
        audio.playSfx('sfx_pistol', 0.6);
      } else if (evt === 'pickup_ammo' || evt === 'pickup_intel') {
        audio.playSfx('sfx_reload', 0.9);
        lib.haptics.play('success');
      } else if (evt === 'checkpoint') {
        audio.playSfx('sfx_reload', 1.0);
        lib.haptics.play('success');
        saveProgress(world, unlockedChapterIndex, profile);
      } else if (evt === 'grapple_attach') {
        audio.playSfx('sfx_grapple', 0.95);
        lib.haptics.play({ intensity: 0.75, sharpness: 0.9 });
      } else if (evt === 'takedown_start') {
        audio.playSfx('sfx_takedown', 1.0);
        triggerCameraShake(camera, 4.0, 0.16);
        lib.haptics.play({ intensity: 0.85, sharpness: 0.5 });
      } else if (evt === 'takedown_finish') {
        audio.playSfx('sfx_hit', 1.0);
        triggerCameraShake(camera, 10.0, 0.22);
        lib.haptics.play('thud');
      } else if (evt === 'boss_engaged') {
        const ch = CHAPTERS[world.chapterId] || CHAPTERS.tokyo;
        audio.setBgm(ch.bossBgm);
        triggerCameraShake(camera, 6.0, 0.2);
      } else if (evt === 'boss_defeated') {
        lib.haptics.play('success');
        triggerVictory();
      }
    }
  };

  const toCanvasCoords = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (VIEWPORT_WIDTH / Math.max(1, rect.width)),
      y: (e.clientY - rect.top) * (VIEWPORT_HEIGHT / Math.max(1, rect.height)),
    };
  };

  const onUiPointerDown = (e) => {
    audio.unlock();
    const pt = toCanvasCoords(e);

    if (screenState === 'title') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.titleProfile)) {
        screenState = 'profile';
        lib.haptics.play('tap');
        return;
      }
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.titleCredits)) {
        screenState = 'credits';
        lib.haptics.play('tap');
        return;
      }
      if (savedStateCache) {
        if (hitTestRect(pt.x, pt.y, UI_BUTTONS.titleContinue)) {
          resetWorld(savedStateCache, savedStateCache.chapterId || 'tokyo');
          screenState = 'playing';
          lib.haptics.play('tap');
          return;
        }
        if (hitTestRect(pt.x, pt.y, UI_BUTTONS.titleNew)) {
          if (typeof lib !== 'undefined' && typeof lib.deleteUserGameState === 'function') {
            lib.deleteUserGameState().catch(() => {});
          }
          savedStateCache = null;
          unlockedChapterIndex = 0;
          screenState = 'chapters';
          lib.haptics.play('tap');
        }
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.titlePlay)) {
        screenState = 'chapters';
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'chapters') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.chapBack)) {
        screenState = 'title';
        lib.haptics.play('tap');
        return;
      }
      for (let i = 0; i < CHAPTER_LIST.length; i++) {
        if (hitTestRect(pt.x, pt.y, UI_BUTTONS[`chapSlot${i}`])) {
          if (i <= unlockedChapterIndex) {
            const chId = CHAPTER_LIST[i].id;
            resetWorld(null, chId);
            const introId = `${chId}_intro`;
            if (CUTSCENES[introId]) {
              startCutscene(introId);
            } else {
              prologueBeat = 0;
              prologueTimer = 0;
              screenState = 'prologue';
            }
            lib.haptics.play('tap');
          } else {
            lib.haptics.play('error');
          }
          return;
        }
      }
      return;
    }

    if (screenState === 'profile') {
      const s = audio.getSettings();
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profName)) {
        const nextIdx = (CALLSIGNS.indexOf(profile.name) + 1) % CALLSIGNS.length;
        profile.name = CALLSIGNS[nextIdx];
        saveProgress(world, unlockedChapterIndex, profile);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profMute)) {
        audio.setMuted(!s.muted);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profBgmMinus)) {
        audio.setBgmVolume(s.bgmVolume - 0.1);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profBgmPlus)) {
        audio.setBgmVolume(s.bgmVolume + 0.1);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profSfxMinus)) {
        audio.setSfxVolume(s.sfxVolume - 0.1);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profSfxPlus)) {
        audio.setSfxVolume(s.sfxVolume + 0.1);
        lib.haptics.play('tick');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.profBack)) {
        screenState = 'title';
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'credits') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.creditsBack)) {
        screenState = 'title';
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'end_credits') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.prologueSkip)) {
        screenState = 'victory';
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'cutscene') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.prologueSkip)) {
        finishCutscene();
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'prologue') {
      const ch = CHAPTERS[selectedChapterId] || CHAPTERS.tokyo;
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.prologueSkip)) {
        screenState = 'playing';
        lib.haptics.play('tap');
        return;
      }
      prologueBeat += 1;
      prologueTimer = 0;
      if (prologueBeat >= ch.prologueBeats.length) {
        screenState = 'playing';
      }
      return;
    }

    if (screenState === 'playing') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.pauseBtn)) {
        screenState = 'paused';
        lib.haptics.play('tick');
      }
      return;
    }

    if (screenState === 'paused') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.upgHp) && applyUpgrade(world, 'hp')) {
        saveProgress(world, unlockedChapterIndex, profile);
        lib.haptics.play('success');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.upgKatana) && applyUpgrade(world, 'katana')) {
        saveProgress(world, unlockedChapterIndex, profile);
        lib.haptics.play('success');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.upgAmmo) && applyUpgrade(world, 'ammo')) {
        saveProgress(world, unlockedChapterIndex, profile);
        lib.haptics.play('success');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.pauseResume)) {
        screenState = 'playing';
        lib.haptics.play('tap');
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.pauseRestart)) {
        resetWorld(null);
        screenState = 'playing';
        lib.haptics.play('tap');
      }
      return;
    }

    if (screenState === 'victory') {
      if (hitTestRect(pt.x, pt.y, UI_BUTTONS.victoryShare)) {
        lib.share?.({
          image: canvas,
          title: 'RYON: The Final Judgment',
          description: `Cleared Tokyo with ${runScore} pts & ${world.takedowns} executions!`,
        });
      } else if (hitTestRect(pt.x, pt.y, UI_BUTTONS.victoryReplay)) {
        const ch = CHAPTERS[world.chapterId] || CHAPTERS.tokyo;
        if (ch.id === 'tokyo') {
          resetWorld(null, 'bolivia');
          prologueBeat = 0;
          prologueTimer = 0;
          screenState = 'prologue';
        } else if (ch.id === 'bolivia') {
          resetWorld(null, 'dhaka');
          prologueBeat = 0;
          prologueTimer = 0;
          screenState = 'prologue';
        } else if (ch.id === 'dhaka') {
          resetWorld(null, 'coxs');
          prologueBeat = 0;
          prologueTimer = 0;
          screenState = 'prologue';
        } else if (ch.id === 'coxs') {
          resetWorld(null, 'newyork');
          prologueBeat = 0;
          prologueTimer = 0;
          screenState = 'prologue';
        } else {
          resetWorld(null, ch.id);
          screenState = 'playing';
        }
        lib.haptics.play('tap');
      }
    }
  };

  const onKeyUnlock = (e) => {
    audio.unlock();
    if (screenState === 'playing' && e.code === 'Escape') {
      screenState = 'paused';
    } else if (screenState === 'paused' && e.code === 'Escape') {
      screenState = 'playing';
    }
  };

  if (!isEdit) {
    canvas.addEventListener('pointerdown', onUiPointerDown);
    window.addEventListener('keydown', onKeyUnlock, { passive: true });
  }

  let rafId = 0;
  let lastTime = performance.now();
  let totalTime = 0;
  let stopped = false;

  const frame = (now) => {
    if (stopped) return;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    totalTime += dt;

    updateRain(rainDrops, dt);
    if (screenState === 'title' || world.theme === 'tokyo' || world.theme === 'dhaka') {
      if (updateThunder(thunder, dt) && screenState === 'playing') {
        audio.playSfx('sfx_land', 0.45);
      }
    }

    if (isEdit) {
      renderFrame(ctx, world, camera, {
        showControls: false,
        editorOverlay: editor.drawOverlay,
        assets,
        rainDrops,
        thunder,
        timeSec: totalTime,
      });
    } else if (screenState === 'title') {
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        thunder,
        timeSec: totalTime,
      });
      const savedChLabel = savedStateCache?.chapterId
        ? (CHAPTERS[savedStateCache.chapterId]?.title || '')
        : '';
      drawTitleScreen(ctx, Boolean(savedStateCache), savedChLabel);
    } else if (screenState === 'chapters') {
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        thunder,
        timeSec: totalTime,
      });
      drawChaptersScreen(ctx, unlockedChapterIndex);
    } else if (screenState === 'profile') {
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        thunder,
        timeSec: totalTime,
      });
      drawProfileScreen(ctx, profile, audio.getSettings());
    } else if (screenState === 'credits') {
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      drawCreditsScreen(ctx);
    } else if (screenState === 'end_credits') {
      endCreditsTimer += dt;
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      drawScrollingEndCredits(ctx, endCreditsTimer);
      if (endCreditsTimer >= END_CREDITS_DURATION) {
        screenState = 'victory';
      }
    } else if (screenState === 'cutscene') {
      const cs = CUTSCENES[activeCutsceneId];
      cutsceneTimer += dt;
      if (cs && Array.isArray(cs.cues)) {
        for (let i = 0; i < cs.cues.length; i++) {
          const cue = cs.cues[i];
          if (cutsceneTimer >= cue.at && !firedCutsceneCues.has(i)) {
            firedCutsceneCues.add(i);
            audio.playSfx(cue.sfx, 0.95);
          }
        }
      }
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      renderCutscene(ctx, activeCutsceneId, cutsceneTimer);
      if (!cs || cutsceneTimer >= cs.duration) {
        finishCutscene();
      }
    } else if (screenState === 'prologue') {
      const ch = CHAPTERS[selectedChapterId] || CHAPTERS.tokyo;
      prologueTimer += dt;
      if (prologueTimer >= 2.6) {
        prologueBeat += 1;
        prologueTimer = 0;
        if (prologueBeat >= ch.prologueBeats.length) {
          screenState = 'playing';
        }
      }
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      if (screenState === 'prologue') {
        drawPrologueScreen(ctx, prologueBeat, prologueTimer, ch.prologueBeats);
      }
    } else if (screenState === 'paused') {
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      drawPauseModal(ctx, world);
    } else if (screenState === 'victory') {
      const ch = CHAPTERS[world.chapterId] || CHAPTERS.tokyo;
      renderFrame(ctx, world, camera, {
        showControls: false,
        assets,
        rainDrops,
        timeSec: totalTime,
      });
      drawVictoryScreen(ctx, world, runScore, leaderboardEntries, ch);
    } else {
      world.elapsedSec += dt;
      const snapshot = input.poll();

      const scaledDt = dt * (world.timeScale || 1);
      const windForce = world.theme === 'bolivia' ? Math.sin(totalTime * 0.75) * 280 : 0;
      if (world.hitStopTimer > 0) {
        world.hitStopTimer = Math.max(0, world.hitStopTimer - dt);
        updateCamera(camera, world.player, world.bounds, dt);
      } else {
        let moveEvents = [];
        if (!world.player.takedown.active) {
          const grappleRes = stepGrapple(
            world.player,
            snapshot,
            world.platforms,
            world.grapplePoints,
            world.bounds,
            world.config.physics,
            scaledDt
          );
          moveEvents = grappleRes.events;
          if (!grappleRes.handled) {
            moveEvents = moveEvents.concat(
              stepPlayer(
                world.player,
                snapshot,
                world.platforms,
                world.bounds,
                world.config.physics,
                scaledDt,
                windForce
              )
            );
          }
        }
        const combatEvents = stepCombat(world, snapshot, scaledDt, dt);
        const allEvents = moveEvents.concat(combatEvents);
        if (allEvents.length > 0) {
          handleEvents(allEvents);
        }
        updateDust(world, scaledDt);
        updateCamera(camera, world.player, world.bounds, dt);
      }

      renderFrame(ctx, world, camera, {
        showControls: true,
        activeButtons: snapshot.activeButtons,
        assets,
        rainDrops,
        thunder,
        timeSec: totalTime,
        windForce,
      });
    }

    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);

  activeCleanup = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    canvas.removeEventListener('pointerdown', onUiPointerDown);
    window.removeEventListener('keydown', onKeyUnlock);
    if (input) input.destroy();
    if (editor) editor.destroy();
    audio.destroy();
  };
}

// The platform boots the game by calling window.run(mode); publishing bundles
// game.js into an IIFE, so run must be assigned to window explicitly.
window.run = run;

// Auto-boot cleanly when hosted standalone outside Astrocade (itch.io, GitHub Pages, Netlify)
if (typeof window !== 'undefined' && !window.lib) {
  window.addEventListener('DOMContentLoaded', () => {
    if (!window.lib) {
      ensureStandaloneRuntime().then(() => {
        if (!activeCleanup) run('play');
      });
    }
  });
}
