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

const W = 540;
const H = 810;
const BOX_H = 38;
const INIT_W = 192;
const CHILL_MIN_W = 112;
const CHALLENGE_MIN_W = 36;
const BASE_Y = 690;
const CRANE_TOP_Y = 86;
const HOOK_Y = 152;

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
    if (hitRect(pos.x, pos.y, 68, 240, W - 136, 70)) {
      state.selectedModeIdx = 0;
    } else if (hitRect(pos.x, pos.y, 68, 326, W - 136, 70)) {
      state.selectedModeIdx = 1;
    }
  }
});

canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const pos = getCanvasPos(e);

  if (state.screen === 'TITLE') {
    if (hitRect(pos.x, pos.y, 68, 240, W - 136, 70)) {
      state.selectedModeIdx = 0;
      sound.playMenuSelect();
      startGame('CHILL');
      return;
    }
    if (hitRect(pos.x, pos.y, 68, 326, W - 136, 70)) {
      state.selectedModeIdx = 1;
      sound.playMenuSelect();
      startGame('CHALLENGE');
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  if (state.screen === 'PAUSED') {
    if (hitRect(pos.x, pos.y, 90, H / 2 + 12, W - 180, 50)) {
      state.screen = 'PLAYING';
      sound.playMenuSelect();
      syncHeaderButtons();
      return;
    }
    if (hitRect(pos.x, pos.y, 90, H / 2 + 74, W - 180, 50)) {
      state.screen = 'TITLE';
      sound.stopBgm();
      syncHeaderButtons();
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  if (state.screen === 'GAMEOVER') {
    if (hitRect(pos.x, pos.y, 84, 466, W - 168, 48)) {
      sound.playMenuSelect();
      startGame(state.mode);
      return;
    }
    if (hitRect(pos.x, pos.y, 84, 524, W - 168, 42)) {
      state.screen = 'TITLE';
      syncHeaderButtons();
      return;
    }
    keyJustPressed.confirm = true;
    return;
  }

  keyJustPressed.drop = true;
});

function loadBest(mode) {
  try {
    const raw = localStorage.getItem(`pixel_crane_hd_best_${mode}`);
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
    localStorage.setItem(`pixel_crane_hd_best_${mode}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

// Game State
const state = {
  screen: 'TITLE', // 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'
  mode: 'CHILL', // 'CHILL' | 'CHALLENGE'
  selectedModeIdx: 0, // 0 = CHILL, 1 = CHALLENGE
  time: 0,
  score: 0,
  floor: 0,
  combo: 0,
  hearts: 5,
  maxHearts: 5,
  cameraY: 0,
  targetCameraY: 0,
  lastBiomeIdx: 0,
  bannerText: '',
  bannerSub: '',
  bannerTimer: 0,
  shakeTimer: 0,
  shakeIntensity: 0,
  towerSwayPhase: 0,
  towerSwayAmp: 0,
  stack: [],
  activeBox: null,
  fallingPieces: [],
  particles: [],
  shockwaves: [],
  floatingTexts: [],
  craneDir: 1,
  craneSpeed: 165,
};

function getTowerSwayOffset(stackIndex) {
  if (stackIndex <= 0) return 0;
  // Smooth progressive sway: anchored at ship base, gently stronger higher up
  const heightFactor = Math.min(1.35, stackIndex / 12);
  return Math.sin(state.towerSwayPhase) * state.towerSwayAmp * heightFactor;
}

function triggerShake(intensity = 4, duration = 0.14) {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTimer = Math.max(state.shakeTimer, duration);
}

function showBanner(title, sub = '', duration = 2.5) {
  state.bannerText = title;
  state.bannerSub = sub;
  state.bannerTimer = duration;
}

function spawnNextBox() {
  const top = state.stack[state.stack.length - 1];
  const nextFloor = state.floor + 1;
  const isGold = nextFloor % 10 === 0;
  const styleIndex = nextFloor % CONTAINER_PALETTES.length;
  const startLeft = nextFloor % 2 === 1;

  state.craneDir = startLeft ? 1 : -1;
  const baseSpd = state.mode === 'CHILL' ? 155 : 178;
  const ramp = state.mode === 'CHILL' ? 3.2 : 4.4;
  state.craneSpeed = Math.min(state.mode === 'CHILL' ? 305 : 345, baseSpd + state.floor * ramp);

  state.activeBox = {
    x: startLeft ? 42 : W - 42 - top.w,
    y: HOOK_Y + 6,
    w: top.w,
    h: BOX_H,
    styleIndex,
    isGold,
    floorNum: nextFloor,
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
  state.maxHearts = mode === 'CHILL' ? 5 : 3;
  state.hearts = state.maxHearts;
  state.cameraY = 0;
  state.targetCameraY = 0;
  state.lastBiomeIdx = 0;
  state.bannerText = '';
  state.bannerSub = '';
  state.bannerTimer = 0;
  state.shakeTimer = 0;
  state.shakeIntensity = 0;
  state.towerSwayPhase = 0;
  state.towerSwayAmp = 0;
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
      floorNum: 0,
      squash: 1,
      isBase: true,
    },
  ];

  spawnNextBox();
  sound.startBgm();
  syncHeaderButtons();
}

function addParticles(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 60 + Math.random() * 150;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      size: 3 + Math.floor(Math.random() * 4),
      color,
      life: 0.5 + Math.random() * 0.3,
    });
  }
}

function addConfetti(x, y) {
  const colors = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#fb923c'];
  for (let i = 0; i < 28; i++) {
    const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
    const speed = 100 + Math.random() * 220;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 4 + Math.floor(Math.random() * 3),
      color: colors[i % colors.length],
      life: 0.8 + Math.random() * 0.45,
    });
  }
}

function addFloatingText(text, x, y, color = '#fde047') {
  state.floatingTexts.push({
    text,
    x: Math.max(90, Math.min(W - 90, x)),
    y,
    color,
    life: 1.05,
  });
}

function handleLanding() {
  const box = state.activeBox;
  const topIdx = state.stack.length - 1;
  const prev = state.stack[topIdx];
  const worldBoxY = box.y - state.cameraY;
  const targetY = prev.y - BOX_H;

  if (worldBoxY < targetY) return;

  // Account for top container's live sway position
  const prevSway = getTowerSwayOffset(topIdx);
  const prevLiveX = prev.x + prevSway;

  const delta = box.x - prevLiveX;
  const absDelta = Math.abs(delta);
  const tolerance = state.mode === 'CHILL' ? 13 : 9;

  const overlapLeft = Math.max(box.x, prevLiveX);
  const overlapRight = Math.min(box.x + box.w, prevLiveX + prev.w);
  const overlapW = overlapRight - overlapLeft;

  if (overlapW <= 4) {
    // Missed completely -> lose 1 heart in both modes
    state.combo = 0;
    sound.playSplash();
    gamepad.rumble('miss');
    triggerShake(6, 0.18);
    state.fallingPieces.push({
      x: box.x,
      y: worldBoxY,
      w: box.w,
      h: BOX_H,
      vx: delta > 0 ? 35 : -35,
      vy: 220,
      styleIndex: box.styleIndex,
      isGold: box.isGold,
      floorNum: box.floorNum,
    });

    state.hearts -= 1;
    addFloatingText('落水! -1❤', box.x + box.w / 2, targetY - 18, '#f87171');
    if (state.hearts <= 0) {
      state.screen = 'GAMEOVER';
      saveBest(state.mode, state.score, state.floor);
      sound.stopBgm();
      syncHeaderButtons();
      return;
    }

    spawnNextBox();
    return;
  }

  let placedLiveX = overlapLeft;
  let placedW = overlapW;
  let isPerfect = false;

  if (absDelta <= tolerance) {
    isPerfect = true;
    placedLiveX = prevLiveX;
    placedW = prev.w;
    state.combo += 1;

    // Perfect landing stabilizes tower sway!
    state.towerSwayAmp = Math.max(0, state.towerSwayAmp * 0.65 - 1.2);

    const widenThreshold = state.mode === 'CHILL' ? 2 : 3;
    if (state.combo % widenThreshold === 0 && placedW < INIT_W) {
      const grow = 12;
      placedW = Math.min(INIT_W, placedW + grow);
      placedLiveX = Math.max(24, Math.min(W - 24 - placedW, placedLiveX - grow / 2));
      addFloatingText('箱体加宽!', placedLiveX + placedW / 2, targetY - 42, '#4ade80');
      sound.playMilestone();
    } else {
      sound.playPerfect(state.combo);
    }

    gamepad.rumble('perfect');
    triggerShake(3.5, 0.12);
    addParticles(placedLiveX + placedW / 2, targetY + BOX_H / 2, '#fde047', 22);
    state.shockwaves.push({
      x: placedLiveX,
      y: targetY,
      w: placedW,
      h: BOX_H,
      life: 0.38,
      maxLife: 0.38,
      color: '#fde047',
    });
    addFloatingText(
      `PERFECT! x${state.combo}`,
      placedLiveX + placedW / 2,
      targetY - 18,
      '#fde047'
    );
  } else {
    state.combo = 0;
    sound.playLand();
    gamepad.rumble('land');
    triggerShake(2.2, 0.09);

    // Off-center landing adds gentle tower sway
    const maxSway = state.mode === 'CHILL' ? 11 : 18;
    const swayGain = Math.min(3.2, (absDelta / prev.w) * (state.mode === 'CHILL' ? 5.5 : 8.5));
    state.towerSwayAmp = Math.min(maxSway, state.towerSwayAmp + swayGain);

    if (state.mode === 'CHILL') {
      if (overlapW < CHILL_MIN_W) {
        const center = overlapLeft + overlapW / 2;
        placedW = CHILL_MIN_W;
        placedLiveX = Math.max(24, Math.min(W - 24 - placedW, center - placedW / 2));
      }
    } else {
      sound.playSlice();
      const sliceW = box.w - overlapW;
      const sliceX = delta > 0 ? overlapRight : box.x;
      if (sliceW > 3) {
        state.fallingPieces.push({
          x: sliceX,
          y: worldBoxY,
          w: sliceW,
          h: BOX_H,
          vx: delta > 0 ? 75 : -75,
          vy: 55,
          styleIndex: box.styleIndex,
          isGold: box.isGold,
          floorNum: box.floorNum,
        });
      }
      if (placedW < CHALLENGE_MIN_W) {
        placedW = CHALLENGE_MIN_W;
      }
    }
    addParticles(placedLiveX + placedW / 2, targetY + BOX_H, '#e2e8f0', 10);
  }

  state.floor += 1;
  const mult = state.mode === 'CHALLENGE' ? 1.5 : 1;
  const basePts = box.isGold ? 200 : 100;
  const comboBonus = isPerfect ? state.combo * 30 : 0;
  state.score += Math.round((basePts + comboBonus) * mult);

  // Store un-swayed base X so tower sway animates smoothly around it
  const newFloorSway = getTowerSwayOffset(topIdx + 1);
  let storedX = placedLiveX - newFloorSway;

  // Stage / Milestone Rewards every 5F and 10F!
  const biome = getBiomeInfo(state.floor);
  if (state.floor % 10 === 0) {
    state.score += Math.round(1000 * mult);
    const healed = state.hearts < state.maxHearts;
    state.hearts = Math.min(state.maxHearts, state.hearts + 1);
    placedW = INIT_W;
    storedX = Math.max(24, Math.min(W - 24 - placedW, storedX));
    state.towerSwayAmp *= 0.35;
    addConfetti(placedLiveX + placedW / 2, targetY);
    sound.playMilestone();
    gamepad.rumble('milestone');
    const healText = healed ? ' · 恢复1❤' : ' · 满血奖励';
    showBanner(`${state.floor}F 里程碑 · ${biome.name}!`, `+1000分 · 满宽修复${healText}`, 2.8);
    state.lastBiomeIdx = biome.index;
  } else if (state.floor % 5 === 0) {
    state.score += Math.round(500 * mult);
    placedW = Math.min(INIT_W, placedW + 18);
    state.towerSwayAmp *= 0.5;
    addConfetti(placedLiveX + placedW / 2, targetY);
    sound.playMilestone();
    gamepad.rumble('milestone');
    showBanner(`${state.floor}F 阶段奖励!`, '+500分 · 箱体加宽 · 塔身稳固', 2.2);
  }

  state.stack.push({
    x: storedX,
    y: targetY,
    w: placedW,
    h: BOX_H,
    styleIndex: box.styleIndex,
    isGold: box.isGold,
    floorNum: state.floor,
    squash: 0.78,
    isBase: false,
  });

  const desiredTopScreenY = 550;
  state.targetCameraY = Math.max(0, desiredTopScreenY - targetY);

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
      startGame(state.selectedModeIdx === 0 ? 'CHILL' : 'CHALLENGE');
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

  // Gentle baseline sway once tower reaches 3+ floors
  const naturalMinSway = state.floor >= 3 ? Math.min(6, (state.floor - 2) * 0.45) : 0;
  if (state.towerSwayAmp < naturalMinSway) {
    state.towerSwayAmp += (naturalMinSway - state.towerSwayAmp) * dt * 1.5;
  }
  state.towerSwayPhase += dt * (1.7 + Math.min(0.8, state.floor * 0.02));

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

      const minX = 22;
      const maxX = W - 22 - box.w;
      const span = Math.max(1, maxX - minX);
      const normPos = (box.x - minX) / span;
      const edgeEase = 0.52 + 0.48 * Math.sin(normPos * Math.PI);

      const vx = state.craneDir * state.craneSpeed * edgeEase + nudge * 95;
      box.x += vx * dt;
      // More expressive pendulum tilt while hanging
      const targetTilt = Math.max(-0.11, Math.min(0.11, -vx * 0.00038 + Math.sin(state.time * 4.2) * 0.02));
      box.tilt += (targetTilt - box.tilt) * Math.min(1, dt * 10);

      if (box.x <= minX) {
        box.x = minX;
        state.craneDir = 1;
      } else if (box.x >= maxX) {
        box.x = maxX;
        state.craneDir = -1;
      }

      if (dropPressed && box.spawnTimer <= 0) {
        box.dropping = true;
        box.vy = 420;
        box.tilt = 0;
        sound.playDrop();
      }
    } else {
      box.vy += 2450 * dt;
      box.y += box.vy * dt;
      handleLanding();
    }
  }

  for (let i = state.fallingPieces.length - 1; i >= 0; i--) {
    const p = state.fallingPieces[i];
    p.vy += 1300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y + state.cameraY > H + 80) {
      state.fallingPieces.splice(i, 1);
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.vy += 380 * dt;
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
    ft.y -= 42 * dt;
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
    drawContainer(ctx, (W - INIT_W) / 2, BASE_Y - BOX_H, INIT_W, BOX_H, 1, false, 1, 0, state.time, 1);
    drawContainer(ctx, (W - INIT_W) / 2 + 6, BASE_Y - BOX_H * 2, INIT_W - 12, BOX_H, 3, true, 1, 0, state.time, 10);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(42, 108, W - 84, 396);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 108, W - 84, 396);

    drawPixelText(ctx, '像素海港吊机叠叠乐', W / 2, 162, { size: 30, color: '#fde047' });
    drawPixelText(ctx, 'PIXEL CRANE · HD EDITION', W / 2, 198, { size: 14, color: '#94a3b8' });

    const modes = [
      { title: '1. 休闲模式 (CHILL · 推荐)', desc: '5颗心容错 · 每5层/10层阶段奖励 · 轻松上太空' },
      { title: '2. 挑战模式 (CHALLENGE)', desc: '3颗心 · 错位切割 · 晃动更强 · 1.5倍高分' },
    ];
    modes.forEach((m, idx) => {
      const y = 275 + idx * 86;
      const selected = state.selectedModeIdx === idx;
      ctx.fillStyle = selected ? '#1e3a8a' : '#0f172a';
      ctx.fillRect(68, y - 35, W - 136, 70);
      ctx.strokeStyle = selected ? '#38bdf8' : '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(68, y - 35, W - 136, 70);
      drawPixelText(ctx, (selected ? '▶ ' : '  ') + m.title, W / 2, y - 9, {
        size: 18,
        color: selected ? '#fde047' : '#e2e8f0',
      });
      drawPixelText(ctx, m.desc, W / 2, y + 17, { size: 13, color: '#94a3b8', bold: false });
    });

    const best = loadBest(state.selectedModeIdx === 0 ? 'CHILL' : 'CHALLENGE');
    drawPixelText(ctx, `最高纪录: ${best.floor}层  ${best.score}分`, W / 2, 442, {
      size: 17,
      color: '#4ade80',
    });
    drawPixelText(ctx, '按 手柄 A / 空格 / 点击 开始码货', W / 2, 478, {
      size: 16,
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
    if (sy > H + 60 || sy + b.h < -60) continue;
    const swayX = getTowerSwayOffset(i);
    drawContainer(ctx, b.x + swayX, sy, b.w, b.h, b.styleIndex, b.isGold, b.squash, 0, state.time, b.floorNum);
  }

  for (const p of state.fallingPieces) {
    drawContainer(ctx, p.x, p.y + camY, p.w, p.h, p.styleIndex, p.isGold, 1, 0, state.time, p.floorNum);
  }

  // Crane, Drop Guide & Active Box
  const box = state.activeBox;
  if (box) {
    const topIdx = state.stack.length - 1;
    const prev = state.stack[topIdx];
    const spawnOffset = box.spawnTimer > 0 ? -(box.spawnTimer / 0.18) * 26 : 0;
    const arcLift = !box.dropping ? -Math.abs(box.tilt) * 28 : 0;
    const drawY = box.y + spawnOffset + arcLift;

    if (!box.dropping && prev) {
      const prevLiveX = prev.x + getTowerSwayOffset(topIdx);
      const tolerance = state.mode === 'CHILL' ? 13 : 9;
      const isPerfectZone = Math.abs(box.x - prevLiveX) <= tolerance;
      drawDropGuide(
        ctx,
        box.x,
        box.w,
        drawY + box.h,
        prev.y + camY,
        prevLiveX,
        prev.w,
        isPerfectZone,
        state.time
      );
    }

    const hookX = box.x + box.w / 2;
    drawCrane(ctx, W, hookX, CRANE_TOP_Y, HOOK_Y + spawnOffset + arcLift, box.w, !box.dropping, box.tilt);
    drawContainer(ctx, box.x, drawY, box.w, box.h, box.styleIndex, box.isGold, 1, box.tilt, state.time, box.floorNum);
  }

  for (const sw of state.shockwaves) {
    const progress = 1 - sw.life / sw.maxLife;
    drawShockwave(ctx, sw.x, sw.y + camY, sw.w, sw.h, progress, sw.color);
  }

  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y + camY), pt.size, pt.size);
  }

  for (const ft of state.floatingTexts) {
    drawPixelText(ctx, ft.text, ft.x, ft.y + camY, { size: 19, color: ft.color });
  }

  // HD HUD Bar
  const biome = getBiomeInfo(state.floor);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(0, 0, W, 62);
  drawPixelText(ctx, `${state.floor}F`, 18, 22, { size: 22, color: '#38bdf8', align: 'left' });
  drawPixelText(ctx, `${biome.name} · ${biome.rank}`, 18, 46, {
    size: 13,
    color: '#94a3b8',
    align: 'left',
    bold: false,
  });

  drawPixelText(ctx, `SCORE ${state.score}`, W / 2, 22, { size: 21, color: '#fde047' });
  if (state.combo >= 2) {
    drawPixelText(ctx, `COMBO x${state.combo} 🔥`, W / 2, 46, { size: 14, color: '#fb923c' });
  } else {
    const nextMilestone = Math.ceil((state.floor + 1) / 5) * 5;
    drawPixelText(ctx, `距下次奖励: ${nextMilestone - state.floor}层`, W / 2, 46, {
      size: 12,
      color: '#64748b',
      bold: false,
    });
  }

  const heartsStr =
    '❤'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts));
  drawPixelText(ctx, heartsStr, W - 18, 22, { size: 18, color: '#f87171', align: 'right' });
  drawPixelText(ctx, state.mode === 'CHILL' ? '休闲' : '挑战 1.5x', W - 18, 46, {
    size: 12,
    color: state.mode === 'CHILL' ? '#4ade80' : '#fbbf24',
    align: 'right',
  });

  // Milestone Reward Banner
  if (state.bannerTimer > 0) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(54, 188, W - 108, 66);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.strokeRect(54, 188, W - 108, 66);
    drawPixelText(ctx, state.bannerText, W / 2, 210, { size: 20, color: '#fde047' });
    if (state.bannerSub) {
      drawPixelText(ctx, state.bannerSub, W / 2, 236, { size: 13, color: '#4ade80', bold: false });
    }
  }

  // Pause overlay
  if (state.screen === 'PAUSED') {
    ctx.fillStyle = 'rgba(9, 14, 26, 0.84)';
    ctx.fillRect(0, 0, W, H);
    drawPixelText(ctx, '已暂停 PAUSED', W / 2, H / 2 - 42, { size: 32, color: '#fde047' });

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(90, H / 2 + 12, W - 180, 50);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(90, H / 2 + 12, W - 180, 50);
    drawPixelText(ctx, '继续游戏 (A / 空格)', W / 2, H / 2 + 37, { size: 18, color: '#f8fafc' });

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(90, H / 2 + 74, W - 180, 50);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(90, H / 2 + 74, W - 180, 50);
    drawPixelText(ctx, '返回主菜单 (B / R)', W / 2, H / 2 + 99, { size: 18, color: '#cbd5e1' });
  }

  // Game Over overlay
  if (state.screen === 'GAMEOVER') {
    const best = loadBest(state.mode);
    const rank = getBiomeInfo(state.floor).rank;
    ctx.fillStyle = 'rgba(9, 14, 26, 0.88)';
    ctx.fillRect(54, 200, W - 108, 390);
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 4;
    ctx.strokeRect(54, 200, W - 108, 390);

    drawPixelText(ctx, '本局结束 GAME OVER', W / 2, 250, { size: 28, color: '#f87171' });
    drawPixelText(ctx, `获得称号: ${rank}`, W / 2, 294, { size: 18, color: '#38bdf8' });
    drawPixelText(ctx, `本次高度: ${state.floor} 层`, W / 2, 338, { size: 20, color: '#f8fafc' });
    drawPixelText(ctx, `本次得分: ${state.score}`, W / 2, 374, { size: 20, color: '#fde047' });
    drawPixelText(ctx, `最高纪录: ${best.floor}层 / ${best.score}分`, W / 2, 420, {
      size: 16,
      color: '#4ade80',
    });

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(84, 466, W - 168, 48);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(84, 466, W - 168, 48);
    drawPixelText(ctx, '再来一局 (A / 空格)', W / 2, 490, { size: 18, color: '#f8fafc' });

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(84, 524, W - 168, 42);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(84, 524, W - 168, 42);
    drawPixelText(ctx, '返回主菜单 (B / Start)', W / 2, 545, { size: 15, color: '#cbd5e1' });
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
    swayAmp: Number(state.towerSwayAmp.toFixed(2)),
    muted: sound.muted,
  };

  requestAnimationFrame(loop);
}

syncHeaderButtons();
requestAnimationFrame(loop);
