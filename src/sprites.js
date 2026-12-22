// HD Pixel-Art rendering helpers (540x810 logical canvas) & 4 altitude biomes

export const CONTAINER_PALETTES = [
  { main: '#e63946', light: '#ff7582', dark: '#9e1b24', stripe: '#ffd166', code: 'CR' },
  { main: '#2563eb', light: '#60a5fa', dark: '#1e3a8a', stripe: '#f8fafc', code: 'OC' },
  { main: '#16a34a', light: '#4ade80', dark: '#14532d', stripe: '#fef08a', code: 'GD' },
  { main: '#f59e0b', light: '#fcd34d', dark: '#b45309', stripe: '#1e293b', code: 'HB' },
  { main: '#0d9488', light: '#2dd4bf', dark: '#115e59', stripe: '#fef9c3', code: 'MK' },
  { main: '#9333ea', light: '#c084fc', dark: '#581c87', stripe: '#fde047', code: 'EX' },
];

export const GOLD_PALETTE = {
  main: '#eab308',
  light: '#fef08a',
  dark: '#854d0e',
  stripe: '#ffffff',
  code: 'VIP',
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
  if (floor < 10) return { index: 0, name: '夕阳海港', rank: '港口见习' };
  if (floor < 20) return { index: 1, name: '暖云天际', rank: '黄金吊手' };
  if (floor < 30) return { index: 2, name: '暮色平流层', rank: '云端建筑师' };
  return { index: 3, name: '像素外太空', rank: '星际码货王' };
}

export function drawBackground(ctx, W, H, cameraY, time, floor) {
  const t = Math.min(1, Math.max(0, floor / 32));
  let topColor, bottomColor;
  if (t < 0.33) {
    const k = t / 0.33;
    topColor = lerpColor('#1b2a4a', '#38bdf8', k);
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

  // Twinkling HD pixel stars (fade in above floor 12)
  if (floor >= 12) {
    const starAlpha = Math.min(1, (floor - 12) / 10);
    ctx.save();
    for (let i = 0; i < 64; i++) {
      const sx = (i * 97 + 23) % W;
      const sy = ((i * 151 + Math.floor(cameraY * 0.14)) % H + H) % H;
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.4 + i));
      ctx.fillStyle = `rgba(255, 255, 240, ${(starAlpha * twinkle).toFixed(2)})`;
      if (i % 9 === 0) {
        // 4-point pixel sparkle star
        ctx.fillRect(Math.floor(sx), Math.floor(sy) - 2, 2, 6);
        ctx.fillRect(Math.floor(sx) - 2, Math.floor(sy), 6, 2);
      } else {
        const size = i % 4 === 0 ? 3 : 2;
        ctx.fillRect(Math.floor(sx), Math.floor(sy), size, size);
      }
    }
    ctx.restore();
  }

  // Twilight Stratosphere: Crescent Moon & Layered Aurora (floor 18–31)
  if (floor >= 18 && floor < 32) {
    const moonX = 88;
    const moonY = 136;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.94)';
    ctx.fillRect(moonX, moonY, 30, 30);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(moonX + 4, moonY + 18, 6, 6);
    ctx.fillStyle = topColor;
    ctx.fillRect(moonX + 10, moonY - 4, 24, 24);

    // Layered pixel aurora ribbons
    const auroraAlpha = 0.16 + 0.08 * Math.sin(time * 1.4);
    ctx.fillStyle = `rgba(52, 211, 153, ${auroraAlpha.toFixed(2)})`;
    for (let ax = 0; ax < W; ax += 14) {
      const ay = 205 + Math.round(Math.sin(time * 1.2 + ax * 0.03) * 12);
      ctx.fillRect(ax, ay, 12, 22);
    }
    ctx.fillStyle = `rgba(56, 189, 248, ${(auroraAlpha * 0.7).toFixed(2)})`;
    for (let ax = 6; ax < W; ax += 14) {
      const ay = 222 + Math.round(Math.cos(time * 1.0 + ax * 0.03) * 10);
      ctx.fillRect(ax, ay, 10, 14);
    }
  }

  // Outer space ringed planet, shooting star & UFO (floor 26+)
  if (floor >= 26) {
    const px = 425;
    const py = 148;
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(px - 22, py - 22, 44, 44);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(px - 16, py - 16, 32, 32);
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(px - 10, py + 4, 14, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px - 38, py - 3, 76, 6);

    // Shooting star
    const shootCycle = time % 4.2;
    if (shootCycle < 0.7) {
      const p = shootCycle / 0.7;
      const sx = Math.floor(480 - p * 270);
      const sy = Math.floor(90 + p * 140);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx, sy, 6, 3);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.fillRect(sx + 6, sy - 3, 14, 3);
    }

    // Pixel UFO cruising slowly
    const ufoX = Math.floor(((time * 32) % (W + 90)) - 45);
    const ufoY = 232 + Math.round(Math.sin(time * 3) * 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ufoX - 10, ufoY - 9, 20, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ufoX - 20, ufoY - 1, 40, 8);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(ufoX - 14, ufoY + 2, 4, 3);
    ctx.fillRect(ufoX - 2, ufoY + 2, 4, 3);
    ctx.fillRect(ufoX + 10, ufoY + 2, 4, 3);
  }

  // Multi-tone HD pixel clouds (parallax, visible up to floor 26)
  if (floor < 28) {
    const cloudAlpha = floor < 18 ? 0.88 : Math.max(0, 1 - (floor - 18) / 10);
    for (let i = 0; i < 6; i++) {
      const cx = Math.floor(((i * 125 + time * (8 + (i % 3) * 4)) % (W + 120)) - 60);
      const cy = Math.floor(((i * 155 + 105 + cameraY * 0.24) % (H + 90)) - 45);
      // Shadow underside
      ctx.fillStyle = `rgba(203, 213, 225, ${(cloudAlpha * 0.7).toFixed(2)})`;
      ctx.fillRect(cx + 4, cy + 12, 54, 6);
      // Main cloud body
      ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha.toFixed(2)})`;
      ctx.fillRect(cx, cy, 58, 14);
      ctx.fillRect(cx + 10, cy - 10, 34, 10);
      ctx.fillRect(cx + 20, cy - 16, 16, 6);
    }
  }

  // Cloud Deck: cute HD pixel hot air balloon (floor 8–22)
  if (floor >= 8 && floor <= 22) {
    const bx = Math.floor(((time * 18 + 180) % (W + 80)) - 40);
    const by = 265 + Math.round(Math.sin(time * 1.8) * 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx - 12, by - 22, 24, 20);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(bx - 5, by - 22, 10, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx - 8, by - 2, 16, 4);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(bx - 5, by + 6, 10, 7);
  }

  // Harbor sunset sun, distant port skyline, seagulls & lighthouse
  const seaLevelScreenY = 728 + cameraY;
  if (seaLevelScreenY < H + 120) {
    // Sunset sun with glow halo
    const sunY = Math.min(H - 170, 435 + cameraY * 0.35);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.fillRect(386, Math.floor(sunY) - 8, 72, 72);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.fillRect(394, Math.floor(sunY), 56, 56);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.95)';
    ctx.fillRect(400, Math.floor(sunY) + 6, 44, 44);

    // Distant harbor crane silhouette on right
    const silY = Math.floor(seaLevelScreenY - 44);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.fillRect(430, silY + 14, 90, 30);
    ctx.fillRect(460, silY - 22, 6, 36);
    ctx.fillRect(442, silY - 22, 46, 5);

    // Pixel seagulls
    ctx.fillStyle = '#f8fafc';
    for (let g = 0; g < 3; g++) {
      const gx = Math.floor(((time * (26 + g * 8) + g * 160) % (W + 60)) - 30);
      const gy = Math.floor(255 + g * 36 + Math.sin(time * 4 + g) * 5 + cameraY * 0.3);
      const flap = Math.sin(time * 8 + g) > 0 ? -3 : 2;
      ctx.fillRect(gx - 6, gy + flap, 5, 3);
      ctx.fillRect(gx - 1, gy, 4, 3);
      ctx.fillRect(gx + 3, gy + flap, 5, 3);
    }

    // Detailed pier & lighthouse on left
    const lhX = 42;
    const lhY = Math.floor(seaLevelScreenY - 88);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, Math.floor(seaLevelScreenY - 14), 104, 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, Math.floor(seaLevelScreenY - 14), 104, 4);

    // Lighthouse tower
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lhX - 2, lhY - 2, 26, 76);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(lhX, lhY, 22, 74);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(lhX, lhY + 18, 22, 14);
    ctx.fillRect(lhX, lhY + 46, 22, 14);
    // Lantern room & roof
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(lhX - 4, lhY - 14, 30, 14);
    ctx.fillRect(lhX + 2, lhY - 20, 18, 6);
    // Rotating light beam
    if (Math.sin(time * 2.8) > -0.2) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lhX + 4, lhY - 10, 14, 8);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
      ctx.beginPath();
      ctx.moveTo(lhX + 18, lhY - 8);
      ctx.lineTo(lhX + 130, lhY - 34);
      ctx.lineTo(lhX + 130, lhY + 14);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawOcean(ctx, W, H, cameraY, time) {
  const waterY = Math.floor(728 + cameraY);
  if (waterY >= H) return;

  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, waterY, W, H - waterY);

  // Sunset shimmer reflection on ocean
  ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
  for (let r = 0; r < 4; r++) {
    const rw = 52 - r * 10;
    const rx = 422 - rw / 2 + Math.round(Math.sin(time * 3 + r) * 4);
    ctx.fillRect(Math.round(rx), waterY + 8 + r * 12, rw, 4);
  }

  // Animated pixel wave crests
  ctx.fillStyle = '#38bdf8';
  for (let x = 0; x < W; x += 22) {
    const wy = waterY + Math.round(Math.sin(time * 3 + x * 0.09) * 3);
    ctx.fillRect(x, wy, 14, 4);
  }
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, waterY + 16, W, H - waterY - 16);
}

export function drawShipBase(ctx, baseX, baseY, baseW, time) {
  const x = Math.round(baseX);
  const y = Math.round(baseY + Math.sin(time * 2.5) * 2);
  const w = Math.round(baseW);

  // Smokestack & animated pixel smoke puffs on left stern
  const stackX = x - 26;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(stackX - 2, y - 34, 18, 36);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(stackX, y - 32, 14, 34);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(stackX, y - 32, 14, 8);

  for (let s = 0; s < 3; s++) {
    const age = (time * 0.9 + s * 0.33) % 1;
    const sx = stackX + 4 - Math.round(age * 18);
    const sy = y - 38 - Math.round(age * 28);
    const sz = 6 + Math.round(age * 8);
    ctx.fillStyle = `rgba(241, 245, 249, ${(0.65 * (1 - age)).toFixed(2)})`;
    ctx.fillRect(sx, sy, sz, sz);
  }

  // Deck platform & hazard trim
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - 10, y - 2, w + 20, 12);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x - 8, y, w + 16, 6);
  ctx.fillStyle = '#1e293b';
  for (let hx = x - 4; hx < x + w + 4; hx += 18) {
    ctx.fillRect(hx, y, 8, 6);
  }

  // Ship hull
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - 18, y + 8, w + 36, 30);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(x - 16, y + 10, w + 32, 26);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(x - 12, y + 10, w + 24, 16);
  // White hull stripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x - 14, y + 14, w + 28, 3);

  // Glowing portholes
  const count = Math.max(3, Math.floor(w / 42));
  for (let i = 0; i < count; i++) {
    const px = x + 16 + i * Math.floor((w - 32) / Math.max(1, count - 1));
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 1, y + 20, 10, 10);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px + 1, y + 22, 6, 6);
  }
}

export function drawDropGuide(ctx, boxX, boxW, boxBottomY, targetY, prevX, prevW, isPerfectZone, time) {
  if (targetY <= boxBottomY) return;
  ctx.save();

  const lineColor = isPerfectZone
    ? `rgba(253, 224, 71, ${(0.55 + 0.3 * Math.sin(time * 12)).toFixed(2)})`
    : 'rgba(148, 163, 184, 0.24)';

  ctx.fillStyle = lineColor;
  for (let y = Math.round(boxBottomY) + 6; y < Math.round(targetY); y += 14) {
    ctx.fillRect(Math.round(boxX), y, 2, 7);
    ctx.fillRect(Math.round(boxX + boxW - 2), y, 2, 7);
  }

  const overlapL = Math.max(boxX, prevX);
  const overlapR = Math.min(boxX + boxW, prevX + prevW);
  if (overlapR > overlapL) {
    ctx.fillStyle = isPerfectZone ? 'rgba(253, 224, 71, 0.72)' : 'rgba(56, 189, 248, 0.38)';
    ctx.fillRect(Math.round(overlapL), Math.round(targetY) - 3, Math.round(overlapR - overlapL), 4);
  }

  ctx.restore();
}

export function drawShockwave(ctx, x, y, w, h, progress, color = '#fde047') {
  ctx.save();
  const expand = Math.round(progress * 26);
  const alpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 3;
  ctx.strokeRect(
    Math.round(x - expand),
    Math.round(y - expand * 0.35),
    Math.round(w + expand * 2),
    Math.round(h + expand * 0.7)
  );
  ctx.restore();
}

export function drawContainer(ctx, x, y, w, h, styleIndex, isGold = false, squash = 1, tilt = 0, time = 0, floorNum = 0) {
  const pal = isGold ? GOLD_PALETTE : CONTAINER_PALETTES[styleIndex % CONTAINER_PALETTES.length];
  const drawH = Math.max(14, Math.round(h * squash));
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

  // Crisp 2px dark pixel outline
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(drawX, drawY, drawW, drawH);

  // Main body
  ctx.fillStyle = pal.main;
  ctx.fillRect(drawX + 2, drawY + 2, drawW - 4, drawH - 4);

  // Top bevel highlight & bottom shadow
  ctx.fillStyle = pal.light;
  ctx.fillRect(drawX + 2, drawY + 2, drawW - 4, 4);
  ctx.fillStyle = pal.dark;
  ctx.fillRect(drawX + 2, drawY + drawH - 6, drawW - 4, 4);

  // Corrugated steel ribs with subtle highlight edge
  for (let rx = drawX + 12; rx < drawX + drawW - 10; rx += 14) {
    ctx.fillStyle = pal.dark;
    ctx.fillRect(rx, drawY + 8, 3, drawH - 16);
    ctx.fillStyle = pal.light;
    ctx.fillRect(rx + 3, drawY + 8, 1, drawH - 16);
  }

  // Center stencil band
  ctx.fillStyle = pal.stripe;
  ctx.fillRect(drawX + 8, drawY + Math.floor(drawH / 2) - 2, Math.max(6, drawW - 16), 4);

  // Cargo code badge if wide enough
  if (drawW >= 64 && floorNum > 0) {
    const label = isGold ? `VIP-${floorNum}` : `${pal.code}-${String(floorNum).padStart(2, '0')}`;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(drawX + 10, drawY + 7, 46, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.font = "bold 9px 'Courier New', monospace";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, drawX + 13, drawY + 13);
  }

  // Gold VIP shimmer sweep
  if (isGold) {
    const shimmerX = drawX + 4 + Math.floor((time * 130) % Math.max(16, drawW - 10));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(shimmerX, drawY + 3, 6, drawH - 6);
  }

  // Metallic corner twist-locks
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(drawX + 3, drawY + 3, 4, 4);
  ctx.fillRect(drawX + drawW - 7, drawY + 3, 4, 4);
  ctx.fillRect(drawX + 3, drawY + drawH - 7, 4, 4);
  ctx.fillRect(drawX + drawW - 7, drawY + drawH - 7, 4, 4);

  ctx.restore();
}

export function drawCrane(ctx, W, trolleyX, cableTopY, hookY, boxW, hasBox, tilt = 0) {
  const tx = Math.round(trolleyX);
  const topY = Math.round(cableTopY);
  const hy = Math.round(hookY);

  // Overhead truss gantry boom
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, topY - 22, W, 22);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, topY - 19, W, 16);
  ctx.fillStyle = '#1e293b';
  for (let sx = 0; sx < W; sx += 32) {
    ctx.fillRect(sx, topY - 19, 14, 16);
  }
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, topY - 19, W, 2);

  // Wheeled trolley carriage
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(tx - 24, topY - 23, 48, 26);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(tx - 21, topY - 20, 42, 20);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(tx - 15, topY - 15, 9, 9);
  ctx.fillRect(tx + 6, topY - 15, 9, 9);
  ctx.fillStyle = '#334155';
  ctx.fillRect(tx - 12, topY - 12, 3, 3);
  ctx.fillRect(tx + 9, topY - 12, 3, 3);

  // Dual steel cables with pendulum sway
  const cableEndX = tx + Math.round(tilt * 44);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx - 5, topY + 3);
  ctx.lineTo(cableEndX - 8, hy - 4);
  ctx.moveTo(tx + 5, topY + 3);
  ctx.lineTo(cableEndX + 8, hy - 4);
  ctx.stroke();

  // Mechanical spreader / claws
  const spreadW = hasBox ? Math.min(boxW - 14, 68) : 34;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cableEndX - Math.floor(spreadW / 2) - 2, hy - 7, spreadW + 4, 9);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cableEndX - Math.floor(spreadW / 2), hy - 5, spreadW, 5);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(cableEndX - Math.floor(spreadW / 2), hy, 6, 9);
  ctx.fillRect(cableEndX + Math.floor(spreadW / 2) - 6, hy, 6, 9);
}

export function drawPixelText(ctx, text, x, y, opts = {}) {
  const {
    size = 18,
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
