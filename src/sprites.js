// Procedural pixel-art rendering helpers & 4 altitude biomes

export const CONTAINER_PALETTES = [
  { main: '#e63946', light: '#ff6b78', dark: '#9e1b24', stripe: '#ffd166' }, // Harbor Red
  { main: '#2563eb', light: '#60a5fa', dark: '#1e3a8a', stripe: '#f8fafc' }, // Ocean Blue
  { main: '#16a34a', light: '#4ade80', dark: '#14532d', stripe: '#fef08a' }, // Cargo Green
  { main: '#f59e0b', light: '#fcd34d', dark: '#b45309', stripe: '#1e293b' }, // Amber
  { main: '#0d9488', light: '#2dd4bf', dark: '#115e59', stripe: '#fef9c3' }, // Teal
  { main: '#9333ea', light: '#c084fc', dark: '#581c87', stripe: '#fde047' }, // Violet
];

export const GOLD_PALETTE = {
  main: '#eab308',
  light: '#fef08a',
  dark: '#854d0e',
  stripe: '#ffffff',
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(c1, c2, t) {
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r},${g},${bl})`;
}

export function getBiomeInfo(floor) {
  if (floor < 10) return { index: 0, name: '夕阳海港' };
  if (floor < 20) return { index: 1, name: '暖云天际' };
  if (floor < 30) return { index: 2, name: '暮色平流层' };
  return { index: 3, name: '像素外太空' };
}

export function drawBackground(ctx, W, H, cameraY, time, floor) {
  const t = Math.min(1, Math.max(0, floor / 32));
  let topColor, bottomColor;
  if (t < 0.33) {
    const k = t / 0.33;
    topColor = lerpColor('#1d2d50', '#38bdf8', k);
    bottomColor = lerpColor('#f97316', '#fed7aa', k);
  } else if (t < 0.66) {
    const k = (t - 0.33) / 0.33;
    topColor = lerpColor('#38bdf8', '#1e1b4b', k);
    bottomColor = lerpColor('#fed7aa', '#6d28d9', k);
  } else {
    const k = (t - 0.66) / 0.34;
    topColor = lerpColor('#1e1b4b', '#050814', k);
    bottomColor = lerpColor('#6d28d9', '#0f172a', k);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Twinkling pixel stars (fade in above floor 12)
  if (floor >= 12) {
    const starAlpha = Math.min(1, (floor - 12) / 10);
    ctx.save();
    for (let i = 0; i < 44; i++) {
      const sx = (i * 73 + 19) % W;
      const sy = ((i * 137 + Math.floor(cameraY * 0.15)) % H + H) % H;
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.2 + i));
      ctx.fillStyle = `rgba(255, 255, 240, ${(starAlpha * twinkle).toFixed(2)})`;
      const size = i % 7 === 0 ? 3 : 2;
      ctx.fillRect(Math.floor(sx), Math.floor(sy), size, size);
    }
    ctx.restore();
  }

  // Twilight Stratosphere: Crescent Moon & Aurora (floor 18–31)
  if (floor >= 18 && floor < 32) {
    const moonX = 62;
    const moonY = 92;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.fillRect(moonX, moonY, 20, 20);
    ctx.fillStyle = topColor;
    ctx.fillRect(moonX + 6, moonY - 2, 16, 16);

    // Subtle pixel aurora band
    const auroraAlpha = 0.16 + 0.08 * Math.sin(time * 1.4);
    ctx.fillStyle = `rgba(52, 211, 153, ${auroraAlpha.toFixed(2)})`;
    for (let ax = 0; ax < W; ax += 12) {
      const ay = 135 + Math.round(Math.sin(time * 1.2 + ax * 0.04) * 8);
      ctx.fillRect(ax, ay, 10, 14);
    }
  }

  // Outer space ringed planet, shooting star & cute UFO (floor 26+)
  if (floor >= 26) {
    const px = 285;
    const py = 95;
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(px - 14, py - 14, 28, 28);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(px - 10, py - 10, 20, 20);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px - 24, py - 2, 48, 4);

    // Shooting star
    const shootCycle = time % 4.5;
    if (shootCycle < 0.7) {
      const p = shootCycle / 0.7;
      const sx = Math.floor(320 - p * 180);
      const sy = Math.floor(60 + p * 95);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx, sy, 4, 2);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.fillRect(sx + 4, sy - 2, 8, 2);
    }

    // Tiny pixel UFO cruising slowly
    const ufoX = Math.floor(((time * 22) % (W + 60)) - 30);
    const ufoY = 155 + Math.round(Math.sin(time * 3) * 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ufoX - 6, ufoY - 6, 12, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ufoX - 12, ufoY - 1, 24, 5);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(ufoX - 8, ufoY + 1, 3, 2);
    ctx.fillRect(ufoX - 1, ufoY + 1, 3, 2);
    ctx.fillRect(ufoX + 6, ufoY + 1, 3, 2);
  }

  // Pixel clouds (parallax, visible up to floor 26)
  if (floor < 28) {
    const cloudAlpha = floor < 18 ? 0.85 : Math.max(0, 1 - (floor - 18) / 10);
    ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha.toFixed(2)})`;
    for (let i = 0; i < 5; i++) {
      const cx = Math.floor(((i * 95 + time * (6 + (i % 3) * 3)) % (W + 80)) - 40);
      const cy = Math.floor(((i * 110 + 70 + cameraY * 0.25) % (H + 60)) - 30);
      ctx.fillRect(cx, cy, 36, 10);
      ctx.fillRect(cx + 6, cy - 6, 22, 6);
    }
  }

  // Cloud Deck: cute pixel hot air balloon (floor 8–22)
  if (floor >= 8 && floor <= 22) {
    const bx = Math.floor(((time * 12 + 120) % (W + 50)) - 25);
    const by = 180 + Math.round(Math.sin(time * 1.8) * 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx - 7, by - 14, 14, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(bx - 3, by - 14, 6, 12);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(bx - 3, by + 2, 6, 4);
  }

  // Harbor sunset sun, seagulls & distant lighthouse (when near sea level)
  const seaLevelScreenY = 485 + cameraY;
  if (seaLevelScreenY < H + 80) {
    const sunY = Math.min(H - 120, 290 + cameraY * 0.35);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.fillRect(265, Math.floor(sunY), 38, 38);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
    ctx.fillRect(269, Math.floor(sunY) + 4, 30, 30);

    // Pixel seagulls
    ctx.fillStyle = '#f8fafc';
    for (let g = 0; g < 3; g++) {
      const gx = Math.floor(((time * (18 + g * 5) + g * 110) % (W + 40)) - 20);
      const gy = Math.floor(175 + g * 24 + Math.sin(time * 4 + g) * 3 + cameraY * 0.3);
      const flap = Math.sin(time * 8 + g) > 0 ? -2 : 1;
      ctx.fillRect(gx - 4, gy + flap, 3, 2);
      ctx.fillRect(gx - 1, gy, 3, 2);
      ctx.fillRect(gx + 2, gy + flap, 3, 2);
    }

    // Distant pier & lighthouse on left
    const lhX = 28;
    const lhY = Math.floor(seaLevelScreenY - 56);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, Math.floor(seaLevelScreenY - 10), 68, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(lhX, lhY, 14, 46);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(lhX, lhY + 12, 14, 10);
    ctx.fillRect(lhX, lhY + 32, 14, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(lhX - 2, lhY - 8, 18, 8);
    if (Math.sin(time * 3) > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lhX + 2, lhY - 6, 10, 5);
    }
  }
}

export function drawOcean(ctx, W, H, cameraY, time) {
  const waterY = Math.floor(485 + cameraY);
  if (waterY >= H) return;

  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, waterY, W, H - waterY);

  ctx.fillStyle = '#38bdf8';
  for (let x = 0; x < W; x += 16) {
    const wy = waterY + Math.round(Math.sin(time * 3 + x * 0.12) * 2);
    ctx.fillRect(x, wy, 10, 3);
  }
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, waterY + 10, W, H - waterY - 10);
}

export function drawShipBase(ctx, baseX, baseY, baseW, time) {
  const x = Math.round(baseX);
  const y = Math.round(baseY + Math.sin(time * 2.5) * 1.5);
  const w = Math.round(baseW);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 6, y, w + 12, 6);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x - 4, y + 1, w + 8, 3);

  ctx.fillStyle = '#991b1b';
  ctx.fillRect(x - 10, y + 6, w + 20, 18);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(x - 6, y + 6, w + 12, 12);

  ctx.fillStyle = '#fde047';
  const count = Math.max(2, Math.floor(w / 32));
  for (let i = 0; i < count; i++) {
    const px = x + 12 + i * Math.floor((w - 24) / Math.max(1, count - 1));
    ctx.fillRect(px, y + 11, 5, 5);
  }
}

export function drawDropGuide(ctx, boxX, boxW, boxBottomY, targetY, prevX, prevW, isPerfectZone, time) {
  if (targetY <= boxBottomY) return;
  ctx.save();

  const lineColor = isPerfectZone
    ? `rgba(253, 224, 71, ${(0.45 + 0.25 * Math.sin(time * 12)).toFixed(2)})`
    : 'rgba(148, 163, 184, 0.22)';

  ctx.fillStyle = lineColor;
  for (let y = Math.round(boxBottomY) + 4; y < Math.round(targetY); y += 10) {
    ctx.fillRect(Math.round(boxX), y, 1, 5);
    ctx.fillRect(Math.round(boxX + boxW - 1), y, 1, 5);
  }

  // Landing shadow strip on top of previous container
  const overlapL = Math.max(boxX, prevX);
  const overlapR = Math.min(boxX + boxW, prevX + prevW);
  if (overlapR > overlapL) {
    ctx.fillStyle = isPerfectZone ? 'rgba(253, 224, 71, 0.65)' : 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(Math.round(overlapL), Math.round(targetY) - 2, Math.round(overlapR - overlapL), 3);
  }

  ctx.restore();
}

export function drawShockwave(ctx, x, y, w, progress, color = '#fde047') {
  ctx.save();
  const expand = Math.round(progress * 18);
  const alpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  ctx.strokeRect(
    Math.round(x - expand),
    Math.round(y - expand * 0.35),
    Math.round(w + expand * 2),
    Math.round(26 + expand * 0.7)
  );
  ctx.restore();
}

export function drawContainer(ctx, x, y, w, h, styleIndex, isGold = false, squash = 1, tilt = 0, time = 0) {
  const pal = isGold ? GOLD_PALETTE : CONTAINER_PALETTES[styleIndex % CONTAINER_PALETTES.length];
  const drawH = Math.max(10, Math.round(h * squash));
  const drawY = Math.round(y + (h - drawH));
  const drawX = Math.round(x);
  const drawW = Math.round(w);

  ctx.save();
  if (tilt !== 0) {
    const cx = drawX + drawW / 2;
    const cy = drawY;
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.translate(-cx, -cy);
  }

  // Dark pixel outline
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(drawX, drawY, drawW, drawH);

  // Main body
  ctx.fillStyle = pal.main;
  ctx.fillRect(drawX + 2, drawY + 2, drawW - 4, drawH - 4);

  // Top highlight & bottom shadow
  ctx.fillStyle = pal.light;
  ctx.fillRect(drawX + 2, drawY + 2, drawW - 4, 3);
  ctx.fillStyle = pal.dark;
  ctx.fillRect(drawX + 2, drawY + drawH - 5, drawW - 4, 3);

  // Corrugated vertical ribs
  ctx.fillStyle = pal.dark;
  for (let rx = drawX + 8; rx < drawX + drawW - 6; rx += 10) {
    ctx.fillRect(rx, drawY + 6, 2, drawH - 12);
  }

  // Center stencil stripe
  ctx.fillStyle = pal.stripe;
  ctx.fillRect(drawX + 6, drawY + Math.floor(drawH / 2) - 1, Math.max(4, drawW - 12), 3);

  // Gold shimmer sweep
  if (isGold) {
    const shimmerX = drawX + 4 + Math.floor(((time * 90) % Math.max(12, drawW - 8)));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(shimmerX, drawY + 3, 4, drawH - 6);
  }

  // Corner locks
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(drawX + 2, drawY + 2, 3, 3);
  ctx.fillRect(drawX + drawW - 5, drawY + 2, 3, 3);
  ctx.fillRect(drawX + 2, drawY + drawH - 5, 3, 3);
  ctx.fillRect(drawX + drawW - 5, drawY + drawH - 5, 3, 3);

  ctx.restore();
}

export function drawCrane(ctx, W, trolleyX, cableTopY, hookY, boxW, hasBox, tilt = 0) {
  const tx = Math.round(trolleyX);
  const topY = Math.round(cableTopY);
  const hy = Math.round(hookY);

  // Overhead crane boom
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, topY - 14, W, 14);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, topY - 12, W, 10);
  ctx.fillStyle = '#1e293b';
  for (let sx = 0; sx < W; sx += 24) {
    ctx.fillRect(sx, topY - 12, 10, 10);
  }

  // Trolley carriage
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(tx - 16, topY - 15, 32, 18);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(tx - 14, topY - 13, 28, 14);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(tx - 10, topY - 10, 6, 6);
  ctx.fillRect(tx + 4, topY - 10, 6, 6);

  // Steel cable with subtle sway
  const cableEndX = tx + Math.round(tilt * 28);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, topY + 3);
  ctx.lineTo(cableEndX, hy - 2);
  ctx.stroke();

  // Spreader / claw
  const spreadW = hasBox ? Math.min(boxW - 8, 44) : 24;
  ctx.fillStyle = '#334155';
  ctx.fillRect(cableEndX - Math.floor(spreadW / 2), hy - 4, spreadW, 5);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(cableEndX - Math.floor(spreadW / 2), hy, 4, 6);
  ctx.fillRect(cableEndX + Math.floor(spreadW / 2) - 4, hy, 4, 6);
}

export function drawPixelText(ctx, text, x, y, opts = {}) {
  const {
    size = 14,
    color = '#f8fafc',
    align = 'center',
    shadow = '#0f172a',
    bold = true,
  } = opts;
  ctx.save();
  ctx.font = `${bold ? 'bold ' : ''}${size}px 'Courier New', monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillText(text, Math.round(x) + 2, Math.round(y) + 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), Math.round(y));
  ctx.restore();
}
