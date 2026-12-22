import { SoundEngine } from './audio.js';
import { GamepadManager } from './gamepad.js';
import {
  CONTAINER_PALETTES,
  drawBackground,
  drawContainer,
  drawCrane,
  drawDropGuide,
  drawOcean,
  drawPixelText,
  drawShipBase,
  drawShockwave,
  getBiomeInfo,
} from './sprites.js';

const W = 360;
const H = 540;
const BOX_H = 26;
const INIT_W = 132;
const ZEN_MIN_W = 72;
const ARCADE_MIN_W = 24;
const BASE_Y = 460;
const CRANE_TOP_Y = 58;
const HOOK_Y = 104;

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');

const sound = new SoundEngine();
const gamepad = new GamepadManager(document.getElementById('gamepad-status'));

// Keyboard state
const keys = { left: false, right: false };
const keyJustPressed = {
  drop: false,
  confirm: false,
  cancel: false,
  pause: false,
  mute: false,
  restart: false,
  up: false,
  down: false,
};

function syncHeaderButtons() {
  if (btnMute) {
    btnMute.textContent = sound.muted ? '🔇' : '🔊';
    btnMute.classList.toggle('active', sound.muted);
  }
  if (btnPause) {
    const isPaused = state.screen === 'PAUSED';
    btnPause.textContent = isPaused ? '▶' : '⏸';
    btnPause.classList.toggle('active', isPaused);
  }
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    sound.toggleMute();
    syncHeaderButtons();
    canvas.focus();
  });
}

if (btnPause) {
  btnPause.addEventListener('click', () => {
    if (state.screen === 'PLAYING') {
      state.screen = 'PAUSED';
    } else if (state.screen === 'PAUSED') {
      state.screen = 'PLAYING';
    }
    syncHeaderButtons();
    canvas.focus();
  });
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) return;

  if (e.code === 'Space' || e.code === 'Enter') {
    keyJustPressed.drop = true;
    keyJustPressed.confirm = true;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    keyJustPressed.pause = true;
    keyJustPressed.cancel = true;
  }
  if (e.code === 'KeyM') keyJustPressed.mute = true;
  if (e.code === 'KeyR') keyJustPressed.restart = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keyJustPressed.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keyJustPressed.down = true;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

// Convert pointer event to logical 360x540 coordinates
function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

function hitRect(px, py, rx, ry, rw, rh) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

canvas.addEventListener('pointermove', (e) => {
  const pos = getCanvasPos(e);
  if (state.screen === 'TITLE') {
    if (hitRect(pos.x, pos.y, 46, 158, W - 92, 46)) {
      state.selectedModeIdx = 0;
    } else if (hitRect(pos.x, pos.y, 46, 216, W - 92, 46)) {
      state.selectedModeIdx = 1;
    }
  }
});

canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const pos = getCanvasPos(e);

  if (state.screen === 'TITLE') {
    if (hitRect(pos.x, pos.y, 46, 158, W - 92, 46)) {
      state.selectedModeIdx = 0;
      sound.playMenuSelect();
      startGame('ZEN');
      return;
    }
    if (hitRect(pos.x, pos.y, 46, 216, W - 92, 46)) {
      state.selectedModeIdx = 1;
      sound.playMenuSelect();
      startGame('ARCADE');
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  if (state.screen === 'PAUSED') {
    if (hitRect(pos.x, pos.y, 60, H / 2 + 6, W - 120, 34)) {
      state.screen = 'PLAYING';
      sound.playMenuSelect();
      syncHeaderButtons();
      return;
    }
    if (hitRect(pos.x, pos.y, 60, H / 2 + 48, W - 120, 34)) {
      state.screen = 'TITLE';
      sound.stopBgm();
      syncHeaderButtons();
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  if (state.screen === 'GAMEOVER') {
    if (hitRect(pos.x, pos.y, 56, 296, W - 112, 32)) {
      sound.playMenuSelect();
      startGame(state.mode);
      return;
    }
    if (hitRect(pos.x, pos.y, 56, 334, W - 112, 28)) {
      state.screen = 'TITLE';
      syncHeaderButtons();
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  keyJustPressed.drop = true;
});

// Persistent high scores
function loadBest(mode) {
  try {
    const raw = localStorage.getItem(`pixel_crane_best_${mode}`);
    return raw ? JSON.parse(raw) : { score: 0, floor: 0 };
  } catch {
    return { score: 0, floor: 0 };
  }
}

function saveBest(mode, score, floor) {
  const prev = loadBest(mode);
  const next = {
    score: Math.max(prev.score, score),
    floor: Math.max(prev.floor, floor),
  };
  try {
    localStorage.setItem(`pixel_crane_best_${mode}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

// Game State
const state = {
  screen: 'TITLE', // 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'
  mode: 'ZEN', // 'ZEN' | 'ARCADE'
  selectedModeIdx: 0, // 0 = ZEN, 1 = ARCADE
  time: 0,
  score: 0,
  floor: 0,
  combo: 0,
  hearts: 3,
  cameraY: 0,
  targetCameraY: 0,
  lastBiomeIdx: 0,
  bannerText: '',
  bannerTimer: 0,
  shakeTimer: 0,
  shakeIntensity: 0,
  stack: [],
  activeBox: null,
  fallingPieces: [],
  particles: [],
  shockwaves: [],
  floatingTexts: [],
  craneDir: 1,
  craneSpeed: 115,
};

function triggerShake(intensity = 3, duration = 0.14) {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTimer = Math.max(state.shakeTimer, duration);
}

function spawnNextBox() {
  const top = state.stack[state.stack.length - 1];
  const nextFloor = state.floor + 1;
  const isGold = nextFloor % 10 === 0;
  const styleIndex = nextFloor % CONTAINER_PALETTES.length;
  const startLeft = nextFloor % 2 === 1;

  state.craneDir = startLeft ? 1 : -1;
  state.craneSpeed = Math.min(225, 108 + state.floor * 2.6);

  state.activeBox = {
    x: startLeft ? 28 : W - 28 - top.w,
    y: HOOK_Y + 4,
    w: top.w,
    h: BOX_H,
    styleIndex,
    isGold,
    dropping: false,
    vy: 0,
    tilt: 0,
    spawnTimer: 0.18,
  };
}

function startGame(mode) {
  state.mode = mode;
  state.screen = 'PLAYING';
  state.score = 0;
  state.floor = 0;
  state.combo = 0;
  state.hearts = 3;
  state.cameraY = 0;
  state.targetCameraY = 0;
  state.lastBiomeIdx = 0;
  state.bannerText = '';
  state.bannerTimer = 0;
  state.shakeTimer = 0;
  state.shakeIntensity = 0;
  state.fallingPieces = [];
  state.particles = [];
  state.shockwaves = [];
  state.floatingTexts = [];

  state.stack = [
    {
      x: (W - INIT_W) / 2,
      y: BASE_Y,
      w: INIT_W,
      h: BOX_H,
      styleIndex: 0,
      isGold: false,
      squash: 1,
      isBase: true,
    },
  ];

  spawnNextBox();
  sound.startBgm();
  syncHeaderButtons();
}

function addParticles(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 40 + Math.random() * 110;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      size: 2 + Math.floor(Math.random() * 3),
      color,
      life: 0.45 + Math.random() * 0.25,
    });
  }
}

function addFloatingText(text, x, y, color = '#fde047') {
  state.floatingTexts.push({
    text,
    x: Math.max(54, Math.min(W - 54, x)),
    y,
    color,
    life: 0.95,
  });
}

function handleLanding() {
  const box = state.activeBox;
  const prev = state.stack[state.stack.length - 1];
  const worldBoxY = box.y - state.cameraY;
  const targetY = prev.y - BOX_H;

  if (worldBoxY < targetY) return;

  const delta = box.x - prev.x;
  const absDelta = Math.abs(delta);
  const tolerance = state.mode === 'ZEN' ? 9 : 6;

  const overlapLeft = Math.max(box.x, prev.x);
  const overlapRight = Math.min(box.x + box.w, prev.x + prev.w);
  const overlapW = overlapRight - overlapLeft;

  if (overlapW <= 2) {
    state.combo = 0;
    sound.playSplash();
    gamepad.rumble('miss');
    triggerShake(4, 0.16);
    state.fallingPieces.push({
      x: box.x,
      y: worldBoxY,
      w: box.w,
      h: BOX_H,
      vx: delta > 0 ? 25 : -25,
      vy: 160,
      styleIndex: box.styleIndex,
      isGold: box.isGold,
    });

    if (state.mode === 'ARCADE') {
      state.hearts -= 1;
      addFloatingText('MISS! -1❤', box.x + box.w / 2, targetY - 12, '#f87171');
      if (state.hearts <= 0) {
        state.screen = 'GAMEOVER';
        saveBest(state.mode, state.score, state.floor);
        sound.stopBgm();
        syncHeaderButtons();
        return;
      }
    } else {
      addFloatingText('落水啦~ 再来!', W / 2, targetY - 12, '#7dd3fc');
    }

    spawnNextBox();
    return;
  }

  let placedX = overlapLeft;
  let placedW = overlapW;
  let isPerfect = false;

  if (absDelta <= tolerance) {
    isPerfect = true;
    placedX = prev.x;
    placedW = prev.w;
    state.combo += 1;

    const widenThreshold = state.mode === 'ZEN' ? 2 : 3;
    if (state.combo % widenThreshold === 0 && placedW < INIT_W) {
      const grow = 8;
      placedW = Math.min(INIT_W, placedW + grow);
      placedX = Math.max(16, Math.min(W - 16 - placedW, placedX - grow / 2));
      addFloatingText('箱体加宽!', placedX + placedW / 2, targetY - 30, '#4ade80');
      sound.playMilestone();
    } else {
      sound.playPerfect(state.combo);
    }

    gamepad.rumble('perfect');
    triggerShake(2.5, 0.12);
    addParticles(placedX + placedW / 2, targetY + BOX_H / 2, '#fde047', 18);
    state.shockwaves.push({
      x: placedX,
      y: targetY,
      w: placedW,
      life: 0.35,
      maxLife: 0.35,
      color: '#fde047',
    });
    addFloatingText(
      `PERFECT! x${state.combo}`,
      placedX + placedW / 2,
      targetY - 14,
      '#fde047'
    );
  } else {
    state.combo = 0;
    sound.playLand();
    gamepad.rumble('land');
    triggerShake(1.5, 0.08);

    if (state.mode === 'ZEN') {
      if (overlapW < ZEN_MIN_W) {
        const center = overlapLeft + overlapW / 2;
        placedW = ZEN_MIN_W;
        placedX = Math.max(16, Math.min(W - 16 - placedW, center - placedW / 2));
      }
    } else {
      sound.playSlice();
      const sliceW = box.w - overlapW;
      const sliceX = delta > 0 ? overlapRight : box.x;
      if (sliceW > 2) {
        state.fallingPieces.push({
          x: sliceX,
          y: worldBoxY,
          w: sliceW,
          h: BOX_H,
          vx: delta > 0 ? 55 : -55,
          vy: 40,
          styleIndex: box.styleIndex,
          isGold: box.isGold,
        });
      }
      if (placedW < ARCADE_MIN_W) {
        placedW = ARCADE_MIN_W;
      }
    }
    addParticles(placedX + placedW / 2, targetY + BOX_H, '#e2e8f0', 8);
  }

  state.floor += 1;
  const basePts = box.isGold ? 200 : 100;
  const comboBonus = isPerfect ? state.combo * 25 : 0;
  state.score += basePts + comboBonus;

  state.stack.push({
    x: placedX,
    y: targetY,
    w: placedW,
    h: BOX_H,
    styleIndex: box.styleIndex,
    isGold: box.isGold,
    squash: 0.8,
    isBase: false,
  });

  const desiredTopScreenY = 365;
  state.targetCameraY = Math.max(0, desiredTopScreenY - targetY);

  const biome = getBiomeInfo(state.floor);
  if (biome.index > state.lastBiomeIdx) {
    state.lastBiomeIdx = biome.index;
    state.bannerText = `进入 ${biome.name}!`;
    state.bannerTimer = 2.4;
    sound.playMilestone();
    gamepad.rumble('milestone');
  }

  saveBest(state.mode, state.score, state.floor);
  spawnNextBox();
}

function update(dt) {
  state.time += dt;
  gamepad.poll();

  const dropPressed = keyJustPressed.drop || gamepad.justPressed.drop;
  const confirmPressed = keyJustPressed.confirm || gamepad.justPressed.confirm;
  const cancelPressed = keyJustPressed.cancel || gamepad.justPressed.cancel;
  const pausePressed = keyJustPressed.pause || gamepad.justPressed.pause;
  const mutePressed = keyJustPressed.mute || gamepad.justPressed.mute;
  const restartPressed = keyJustPressed.restart || gamepad.justPressed.restart;
  const upPressed = keyJustPressed.up || gamepad.justPressed.up;
  const downPressed = keyJustPressed.down || gamepad.justPressed.down;

  for (const k of Object.keys(keyJustPressed)) {
    keyJustPressed[k] = false;
  }

  if (mutePressed) {
    sound.toggleMute();
    syncHeaderButtons();
  }

  if (state.screen === 'TITLE') {
    if (upPressed || downPressed) {
      state.selectedModeIdx = state.selectedModeIdx === 0 ? 1 : 0;
      sound.playMenuMove();
    }
    if (confirmPressed) {
      sound.playMenuSelect();
      startGame(state.selectedModeIdx === 0 ? 'ZEN' : 'ARCADE');
    }
    return;
  }

  if (state.screen === 'PAUSED') {
    if (pausePressed || confirmPressed) {
      state.screen = 'PLAYING';
      sound.playMenuSelect();
      syncHeaderButtons();
    } else if (restartPressed || cancelPressed) {
      state.screen = 'TITLE';
      sound.stopBgm();
      syncHeaderButtons();
    }
    return;
  }

  if (state.screen === 'GAMEOVER') {
    if (confirmPressed || restartPressed) {
      sound.playMenuSelect();
      startGame(state.mode);
    } else if (pausePressed || cancelPressed) {
      state.screen = 'TITLE';
      syncHeaderButtons();
    }
    return;
  }

  // PLAYING
  if (pausePressed) {
    state.screen = 'PAUSED';
    syncHeaderButtons();
    return;
  }
  if (restartPressed) {
    startGame(state.mode);
    return;
  }

  state.cameraY += (state.targetCameraY - state.cameraY) * Math.min(1, dt * 6.5);

  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.shakeTimer > 0) {
    state.shakeTimer -= dt;
    if (state.shakeTimer <= 0) state.shakeIntensity = 0;
  }

  for (const b of state.stack) {
    if (b.squash < 1) {
      b.squash = Math.min(1, b.squash + dt * 2.8);
    }
  }

  const box = state.activeBox;
  if (box) {
    if (!box.dropping) {
      if (box.spawnTimer > 0) {
        box.spawnTimer = Math.max(0, box.spawnTimer - dt);
      }

      let nudge = gamepad.moveX;
      if (keys.left) nudge -= 1;
      if (keys.right) nudge += 1;
      nudge = Math.max(-1, Math.min(1, nudge));

      // Sinusoidal edge slowdown for natural crane swing feel
      const minX = 14;
      const maxX = W - 14 - box.w;
      const span = Math.max(1, maxX - minX);
      const normPos = (box.x - minX) / span; // 0..1
      const edgeEase = 0.55 + 0.45 * Math.sin(normPos * Math.PI);

      const vx = state.craneDir * state.craneSpeed * edgeEase + nudge * 65;
      box.x += vx * dt;
      box.tilt = Math.max(-0.07, Math.min(0.07, -vx * 0.00028));

      if (box.x <= minX) {
        box.x = minX;
        state.craneDir = 1;
      } else if (box.x >= maxX) {
        box.x = maxX;
        state.craneDir = -1;
      }

      if (dropPressed && box.spawnTimer <= 0) {
        box.dropping = true;
        box.vy = 290;
        box.tilt = 0;
        sound.playDrop();
      }
    } else {
      box.vy += 1700 * dt;
      box.y += box.vy * dt;
      handleLanding();
    }
  }

  for (let i = state.fallingPieces.length - 1; i >= 0; i--) {
    const p = state.fallingPieces[i];
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y + state.cameraY > H + 60) {
      state.fallingPieces.splice(i, 1);
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.vy += 260 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      state.shockwaves.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) {
      state.floatingTexts.splice(i, 1);
    }
  }
}

function render() {
  ctx.save();
  if (state.shakeTimer > 0) {
    const sx = Math.round((Math.random() * 2 - 1) * state.shakeIntensity);
    const sy = Math.round((Math.random() * 2 - 1) * state.shakeIntensity);
    ctx.translate(sx, sy);
  }

  drawBackground(ctx, W, H, state.cameraY, state.time, state.floor);
  drawOcean(ctx, W, H, state.cameraY, state.time);

  if (state.screen === 'TITLE') {
    drawShipBase(ctx, (W - INIT_W) / 2, BASE_Y, INIT_W, state.time);
    drawContainer(ctx, (W - INIT_W) / 2, BASE_Y - BOX_H, INIT_W, BOX_H, 1, false, 1, 0, state.time);
    drawContainer(ctx, (W - INIT_W) / 2 + 4, BASE_Y - BOX_H * 2, INIT_W - 8, BOX_H, 3, true, 1, 0, state.time);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(28, 72, W - 56, 260);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 72, W - 56, 260);

    drawPixelText(ctx, '像素海港吊机叠叠乐', W / 2, 108, { size: 20, color: '#fde047' });
    drawPixelText(ctx, 'PIXEL CRANE: HARBOR STACKER', W / 2, 132, { size: 10, color: '#94a3b8' });

    const modes = [
      { title: '1. 禅意模式 (ZEN)', desc: '无生命限制 · 轻松解压码到外太空' },
      { title: '2. 街机模式 (ARCADE)', desc: '3颗心 · 错位切割 · 挑战最高分' },
    ];
    modes.forEach((m, idx) => {
      const y = 178 + idx * 58;
      const selected = state.selectedModeIdx === idx;
      ctx.fillStyle = selected ? '#1e3a8a' : '#0f172a';
      ctx.fillRect(46, y - 20, W - 92, 46);
      ctx.strokeStyle = selected ? '#38bdf8' : '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(46, y - 20, W - 92, 46);
      drawPixelText(ctx, (selected ? '▶ ' : '  ') + m.title, W / 2, y - 4, {
        size: 13,
        color: selected ? '#fde047' : '#e2e8f0',
      });
      drawPixelText(ctx, m.desc, W / 2, y + 14, { size: 10, color: '#94a3b8', bold: false });
    });

    const best = loadBest(state.selectedModeIdx === 0 ? 'ZEN' : 'ARCADE');
    drawPixelText(ctx, `最高纪录: ${best.floor}层  ${best.score}分`, W / 2, 292, {
      size: 12,
      color: '#4ade80',
    });
    drawPixelText(ctx, '按 手柄 A / 空格 / 点击 开始', W / 2, 316, {
      size: 12,
      color: '#f8fafc',
    });
    ctx.restore();
    return;
  }

  const camY = state.cameraY;
  const base = state.stack[0];
  if (base) {
    drawShipBase(ctx, base.x, base.y + camY, base.w, state.time);
  }

  for (let i = 1; i < state.stack.length; i++) {
    const b = state.stack[i];
    const sy = b.y + camY;
    if (sy > H + 40 || sy + b.h < -40) continue;
    drawContainer(ctx, b.x, sy, b.w, b.h, b.styleIndex, b.isGold, b.squash, 0, state.time);
  }

  for (const p of state.fallingPieces) {
    drawContainer(ctx, p.x, p.y + camY, p.w, p.h, p.styleIndex, p.isGold, 1, 0, state.time);
  }

  // Crane, Drop Guide & Active Box
  const box = state.activeBox;
  if (box) {
    const prev = state.stack[state.stack.length - 1];
    const spawnOffset = box.spawnTimer > 0 ? -(box.spawnTimer / 0.18) * 18 : 0;
    const drawY = box.y + spawnOffset;

    if (!box.dropping && prev) {
      const tolerance = state.mode === 'ZEN' ? 9 : 6;
      const isPerfectZone = Math.abs(box.x - prev.x) <= tolerance;
      drawDropGuide(
        ctx,
        box.x,
        box.w,
        drawY + box.h,
        prev.y + camY,
        prev.x,
        prev.w,
        isPerfectZone,
        state.time
      );
    }

    const hookX = box.x + box.w / 2;
    drawCrane(ctx, W, hookX, CRANE_TOP_Y, HOOK_Y + spawnOffset, box.w, !box.dropping, box.tilt);
    drawContainer(ctx, box.x, drawY, box.w, box.h, box.styleIndex, box.isGold, 1, box.tilt, state.time);
  }

  for (const sw of state.shockwaves) {
    const progress = 1 - sw.life / sw.maxLife;
    drawShockwave(ctx, sw.x, sw.y + camY, sw.w, progress, sw.color);
  }

  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y + camY), pt.size, pt.size);
  }

  for (const ft of state.floatingTexts) {
    drawPixelText(ctx, ft.text, ft.x, ft.y + camY, { size: 13, color: ft.color });
  }

  // HUD Bar
  const biome = getBiomeInfo(state.floor);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fillRect(0, 0, W, 42);
  drawPixelText(ctx, `${state.floor}F`, 12, 15, { size: 15, color: '#38bdf8', align: 'left' });
  drawPixelText(ctx, biome.name, 12, 32, { size: 10, color: '#94a3b8', align: 'left', bold: false });

  drawPixelText(ctx, `SCORE ${state.score}`, W / 2, 15, { size: 15, color: '#fde047' });
  if (state.combo >= 2) {
    drawPixelText(ctx, `COMBO x${state.combo} 🔥`, W / 2, 32, { size: 10, color: '#fb923c' });
  }

  if (state.mode === 'ARCADE') {
    const heartsStr = '❤'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts));
    drawPixelText(ctx, heartsStr, W - 12, 20, { size: 14, color: '#f87171', align: 'right' });
  } else {
    drawPixelText(ctx, 'ZEN', W - 12, 20, { size: 13, color: '#4ade80', align: 'right' });
  }

  if (state.bannerTimer > 0) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(50, 128, W - 100, 36);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 128, W - 100, 36);
    drawPixelText(ctx, state.bannerText, W / 2, 146, { size: 15, color: '#fde047' });
  }

  if (state.screen === 'PAUSED') {
    ctx.fillStyle = 'rgba(9, 14, 26, 0.82)';
    ctx.fillRect(0, 0, W, H);
    drawPixelText(ctx, '已暂停 PAUSED', W / 2, H / 2 - 28, { size: 22, color: '#fde047' });

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(60, H / 2 + 6, W - 120, 34);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(60, H / 2 + 6, W - 120, 34);
    drawPixelText(ctx, '继续游戏 (A / 空格)', W / 2, H / 2 + 23, { size: 12, color: '#f8fafc' });

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(60, H / 2 + 48, W - 120, 34);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(60, H / 2 + 48, W - 120, 34);
    drawPixelText(ctx, '返回主菜单 (B / R)', W / 2, H / 2 + 65, { size: 12, color: '#cbd5e1' });
  }

  if (state.screen === 'GAMEOVER') {
    const best = loadBest(state.mode);
    ctx.fillStyle = 'rgba(9, 14, 26, 0.86)';
    ctx.fillRect(36, 140, W - 72, 232);
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 140, W - 72, 232);

    drawPixelText(ctx, '游戏结束 GAME OVER', W / 2, 174, { size: 19, color: '#f87171' });
    drawPixelText(ctx, `本次高度: ${state.floor} 层`, W / 2, 210, { size: 14, color: '#38bdf8' });
    drawPixelText(ctx, `本次得分: ${state.score}`, W / 2, 234, { size: 14, color: '#fde047' });
    drawPixelText(ctx, `最高纪录: ${best.floor}层 / ${best.score}分`, W / 2, 266, {
      size: 12,
      color: '#4ade80',
    });

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(56, 296, W - 112, 32);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 296, W - 112, 32);
    drawPixelText(ctx, '再来一局 (A / 空格)', W / 2, 312, { size: 12, color: '#f8fafc' });

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(56, 334, W - 112, 28);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(56, 334, W - 112, 28);
    drawPixelText(ctx, '返回主菜单 (B / Start)', W / 2, 348, { size: 11, color: '#cbd5e1' });
  }

  ctx.restore();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);
  render();

  window.__GAME_DEBUG__ = {
    screen: state.screen,
    mode: state.mode,
    floor: state.floor,
    score: state.score,
    combo: state.combo,
    hearts: state.hearts,
    muted: sound.muted,
  };

  requestAnimationFrame(loop);
}

syncHeaderButtons();
requestAnimationFrame(loop);
