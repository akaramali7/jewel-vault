/**
 * High-DPI procedural canvas artwork for the Jewel Village Journey:
 * - 4 distinct realm backdrops (Forest Village, Frost Town, Desert Oasis, Sky Kingdom)
 * - 20 unique interactive landmarks across 4 restoration stages (0..3)
 * - World Map backdrop + 4 colorful village medallions + 4 mysterious locked silhouettes
 * - 4 Kingdom Crowns, Daily Gift Chest, Lulu the Forest Fox (3 expressions), & Streak Flame
 */

function makeCanvasTexture(scene, key, width, height, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  drawFn(ctx, width, height);
  tex.refresh();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawGroundShadow(ctx, cx, cy, rx, ry, color = 'rgba(26, 48, 18, 0.28)') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawScaffolding(ctx, x, y, w, h, color = '#9a6230') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w, y - h);
  ctx.moveTo(x - 6, y - h * 0.52);
  ctx.lineTo(x + w + 6, y - h * 0.52);
  ctx.stroke();
  ctx.restore();
}

/* =========================================================
 * 1. FOREST VILLAGE BACKDROP & BUILDINGS
 * ======================================================= */

function drawTreeCluster(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#6c3e1b';
  roundRectPath(ctx, -6, 6, 12, 26, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(22, 62, 22, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  [
    { bx: -14, by: -2, r: 20, c: '#338c38' },
    { bx: 14, by: -1, r: 19, c: '#2e8034' },
    { bx: 0, by: -14, r: 24, c: '#4ab848' },
    { bx: -5, by: -20, r: 13, c: '#76d85a' },
  ].forEach((b) => {
    ctx.beginPath();
    ctx.arc(b.bx, b.by, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.c;
    ctx.fill();
  });
  ctx.restore();
}

function drawForestBackdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.42);
  sky.addColorStop(0, '#59b5f2');
  sky.addColorStop(0.6, '#9bddfa');
  sky.addColorStop(1, '#dcf4c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  [
    { x: 130, y: 128, s: 1.0 },
    { x: 560, y: 112, s: 0.9 },
    { x: 380, y: 168, s: 0.72 },
  ].forEach((cl) => {
    ctx.save();
    ctx.translate(cl.x, cl.y);
    ctx.scale(cl.s, cl.s);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    [
      [-34, 4, 24],
      [-6, -8, 32],
      [28, 2, 24],
      [0, 12, 26],
    ].forEach(([cx, cy, r]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  });

  ctx.fillStyle = '#6db86a';
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(170, 175, 360, 225);
  ctx.quadraticCurveTo(540, 175, w, 245);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const meadow = ctx.createLinearGradient(0, 220, 0, h);
  meadow.addColorStop(0, '#7ccf55');
  meadow.addColorStop(0.45, '#5db444');
  meadow.addColorStop(1, '#3d8b35');
  ctx.fillStyle = meadow;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.quadraticCurveTo(210, 220, 380, 255);
  ctx.quadraticCurveTo(570, 285, w, 265);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#9c7849';
  ctx.lineWidth = 68;
  ctx.beginPath();
  ctx.moveTo(360, 256);
  ctx.quadraticCurveTo(230, 320, 194, 380);
  ctx.quadraticCurveTo(175, 490, 226, 610);
  ctx.quadraticCurveTo(375, 675, 526, 560);
  ctx.quadraticCurveTo(585, 450, 524, 340);
  ctx.quadraticCurveTo(455, 275, 360, 256);
  ctx.stroke();

  ctx.strokeStyle = '#f2d9a2';
  ctx.lineWidth = 54;
  ctx.stroke();

  ctx.fillStyle = '#c49d62';
  ctx.beginPath();
  ctx.ellipse(364, 535, 232, 138, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5dfb0';
  ctx.beginPath();
  ctx.ellipse(364, 531, 220, 128, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(182, 138, 82, 0.28)';
  for (let i = 0; i < 34; i += 1) {
    const angle = (i * Math.PI * 2) / 34;
    const radX = 110 + (i % 3) * 44;
    const radY = 58 + (i % 3) * 26;
    ctx.beginPath();
    ctx.ellipse(364 + Math.cos(angle) * radX, 531 + Math.sin(angle) * radY, 14, 8, angle * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  [
    [66, 300, 1.05],
    [654, 286, 1.0],
    [54, 480, 0.92],
    [668, 494, 0.96],
    [74, 670, 1.12],
    [648, 676, 1.08],
    [296, 188, 0.72],
    [432, 192, 0.74],
  ].forEach(([tx, ty, ts]) => drawTreeCluster(ctx, tx, ty, ts));

  [
    [118, 410],
    [325, 385],
    [432, 415],
    [618, 610],
    [122, 622],
    [420, 682],
    [260, 260],
  ].forEach(([dx, dy]) => {
    ctx.fillStyle = '#ffffff';
    for (let p = 0; p < 5; p += 1) {
      const a = (p * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(dx + Math.cos(a) * 4.5, dy + Math.sin(a) * 4.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawFountain(ctx, stage) {
  const cx = 110;
  const cy = 148;
  drawGroundShadow(ctx, cx, cy + 8, 78, 28);
  ctx.fillStyle = stage === 0 ? '#8c9492' : '#d8dde3';
  ctx.strokeStyle = '#4e555b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 68, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    ctx.fillStyle = '#5c7154';
  } else {
    const wg = ctx.createRadialGradient(cx, cy - 2, 4, cx, cy - 2, 54);
    wg.addColorStop(0, '#93f0ff');
    wg.addColorStop(1, '#2f9ad6');
    ctx.fillStyle = wg;
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, 56, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  if (stage === 0) {
    ctx.fillStyle = '#7e8682';
    roundRectPath(ctx, cx - 18, cy - 30, 36, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4c943e';
    [
      [cx - 34, cy + 4, 11],
      [cx + 26, cy - 4, 12],
      [cx - 10, cy - 28, 10],
    ].forEach(([vx, vy, r]) => {
      ctx.beginPath();
      ctx.arc(vx, vy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    return;
  }

  ctx.fillStyle = '#eceff2';
  roundRectPath(ctx, cx - 16, cy - 44, 32, 40, 8);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3, 34, 10, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (stage >= 2) {
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#4e555b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 48, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#8ef2ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 52);
    ctx.quadraticCurveTo(cx - 36, cy - 64, cx - 42, cy - 6);
    ctx.moveTo(cx + 10, cy - 52);
    ctx.quadraticCurveTo(cx + 36, cy - 64, cx + 42, cy - 6);
    ctx.stroke();
  }

  if (stage >= 3) {
    ctx.fillStyle = '#f5be35';
    roundRectPath(ctx, cx - 8, cy - 72, 16, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#2ef28a';
    ctx.strokeStyle = '#0c5c30';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 110);
    ctx.lineTo(cx + 16, cy - 88);
    ctx.lineTo(cx, cy - 68);
    ctx.lineTo(cx - 16, cy - 88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx - 1, cy - 103);
    ctx.lineTo(cx + 6, cy - 88);
    ctx.lineTo(cx - 1, cy - 84);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBakery(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24);
  if (stage === 0) {
    ctx.fillStyle = '#9a8c7a';
    ctx.strokeStyle = '#4d3a28';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 54, cy - 46, 108, 52, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 44, cy - 20, 88, 50);
    ctx.fillStyle = '#4a943b';
    ctx.beginPath();
    ctx.arc(cx - 38, cy - 4, 14, 0, Math.PI * 2);
    ctx.arc(cx + 42, cy - 8, 12, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#f8e5c3';
  ctx.strokeStyle = '#573114';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 56, cy - 68, 112, 74, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8b4e24';
  roundRectPath(ctx, cx - 18, cy - 38, 36, 44, 16);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    ctx.fillStyle = '#b4543c';
    roundRectPath(ctx, cx + 22, cy - 118, 22, 46, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    [
      [cx + 33, cy - 130, 8],
      [cx + 39, cy - 144, 10],
      [cx + 31, cy - 158, 7],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.fillStyle = stage === 1 ? '#b8683a' : '#d65e33';
  ctx.beginPath();
  ctx.moveTo(cx - 70, cy - 62);
  ctx.lineTo(cx, cy - 114);
  ctx.lineTo(cx + 70, cy - 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = stage >= 2 ? '#ffe16e' : '#a7c6d9';
  roundRectPath(ctx, cx - 44, cy - 46, 20, 22, 5);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, cx + 24, cy - 46, 20, 22, 5);
  ctx.fill();
  ctx.stroke();

  if (stage >= 3) {
    ctx.fillStyle = '#f25749';
    roundRectPath(ctx, cx - 46, cy - 58, 92, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6dc';
    for (let i = -32; i <= 26; i += 20) ctx.fillRect(cx + i, cy - 56, 9, 12);
    ctx.fillStyle = '#f8be32';
    ctx.beginPath();
    ctx.arc(cx, cy - 82, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawGreenhouse(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24);
  ctx.fillStyle = stage === 0 ? '#7d837d' : '#a5adb5';
  ctx.strokeStyle = '#3f464d';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 58, cy - 26, 116, 32, 8);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 42, cy - 26, 84, 52);
    ctx.fillStyle = '#4e963d';
    ctx.beginPath();
    ctx.arc(cx, cy - 28, 18, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const glassGrad = ctx.createLinearGradient(cx, cy - 110, cx, cy - 24);
  glassGrad.addColorStop(0, stage >= 2 ? 'rgba(186, 248, 255, 0.9)' : 'rgba(205, 232, 244, 0.78)');
  glassGrad.addColorStop(1, 'rgba(128, 212, 238, 0.78)');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.arc(cx, cy - 54, 54, Math.PI, 0);
  ctx.lineTo(cx + 54, cy - 26);
  ctx.lineTo(cx - 54, cy - 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stage >= 2 ? '#d99e30' : '#6f7780';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 108);
  ctx.lineTo(cx, cy - 26);
  ctx.moveTo(cx - 26, cy - 100);
  ctx.quadraticCurveTo(cx - 28, cy - 60, cx - 28, cy - 26);
  ctx.moveTo(cx + 26, cy - 100);
  ctx.quadraticCurveTo(cx + 28, cy - 60, cx + 28, cy - 26);
  ctx.stroke();

  if (stage >= 2) {
    [
      [cx - 30, cy - 38, '#5be86b'],
      [cx + 28, cy - 38, '#ff75b8'],
      [cx, cy - 42, '#ffd94d'],
    ].forEach(([fx, fy, fc]) => {
      ctx.fillStyle = '#2d8a3e';
      ctx.beginPath();
      ctx.arc(fx, fy + 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fc;
      ctx.beginPath();
      ctx.arc(fx, fy, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  if (stage >= 3) {
    ctx.fillStyle = '#4beeff';
    ctx.strokeStyle = '#d99e30';
    ctx.beginPath();
    ctx.arc(cx, cy - 116, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawClocktower(ctx, stage) {
  const cx = 110;
  const cy = 160;
  drawGroundShadow(ctx, cx, cy + 8, 62, 20);
  if (stage === 0) {
    ctx.fillStyle = '#7e7d78';
    ctx.strokeStyle = '#3f3d38';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 36, cy - 52, 72, 58, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 30, cy - 52, 60, 62);
    return;
  }

  ctx.fillStyle = '#e7cfa5';
  ctx.strokeStyle = '#573114';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 34, cy - 112, 68, 118, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7a441e';
  roundRectPath(ctx, cx - 13, cy - 34, 26, 40, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = stage >= 2 ? '#2e6896' : '#85583a';
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy - 108);
  ctx.lineTo(cx, cy - 156);
  ctx.lineTo(cx + 46, cy - 108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    ctx.fillStyle = '#f8c338';
    ctx.beginPath();
    ctx.arc(cx, cy - 76, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9e8';
    ctx.beginPath();
    ctx.arc(cx, cy - 76, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a260a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx, cy - 88);
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx + 9, cy - 72);
    ctx.stroke();
  }

  if (stage >= 3) {
    ctx.fillStyle = '#ffd94a';
    ctx.strokeStyle = '#704108';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy - 160, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawObservatory(ctx, stage) {
  const cx = 110;
  const cy = 158;
  drawGroundShadow(ctx, cx, cy + 8, 86, 26);
  ctx.fillStyle = stage === 0 ? '#8c8a85' : '#e6dfd1';
  ctx.strokeStyle = '#4f3a25';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 68, cy - 22, 136, 28, 10);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    ctx.fillStyle = '#99968f';
    roundRectPath(ctx, cx - 50, cy - 58, 18, 38, 4);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, cx + 32, cy - 48, 18, 28, 4);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 32, cy - 22, 64, 56);
    return;
  }

  ctx.fillStyle = '#f5eedf';
  roundRectPath(ctx, cx - 54, cy - 76, 108, 56, 8);
  ctx.fill();
  ctx.stroke();

  [-44, -20, 20, 44].forEach((px) => {
    ctx.fillStyle = '#fff9ec';
    roundRectPath(ctx, cx + px - 6, cy - 74, 12, 52, 3);
    ctx.fill();
    ctx.stroke();
  });

  if (stage >= 2) {
    ctx.fillStyle = '#6f2dbd';
    roundRectPath(ctx, cx - 14, cy - 60, 28, 38, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffcf48';
    ctx.beginPath();
    ctx.arc(cx, cy - 40, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (stage >= 3) {
    const dome = ctx.createLinearGradient(cx - 50, cy - 138, cx + 50, cy - 74);
    dome.addColorStop(0, '#ff80b5');
    dome.addColorStop(0.5, '#9d4edd');
    dome.addColorStop(1, '#4cc9f0');
    ctx.fillStyle = dome;
    ctx.strokeStyle = '#754108';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 76, 54, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd644';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 152);
    ctx.lineTo(cx + 10, cy - 128);
    ctx.lineTo(cx - 10, cy - 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/* =========================================================
 * 2. FROST TOWN BACKDROP & BUILDINGS
 * ======================================================= */

function drawSnowPine(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#4a311e';
  roundRectPath(ctx, -5, 10, 10, 24, 3);
  ctx.fill();
  [
    [0, -4, 24, '#1b605c'],
    [0, -22, 20, '#227a72'],
    [0, -38, 15, '#2d968a'],
  ].forEach(([tx, ty, w, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx + w, ty + 14);
    ctx.lineTo(tx - w, ty + 14);
    ctx.closePath();
    ctx.fill();
    // Snow cap on branches
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx + w * 0.56, ty - 1);
    ctx.lineTo(tx + w * 0.2, ty + 3);
    ctx.lineTo(tx - w * 0.18, ty - 1);
    ctx.lineTo(tx - w * 0.56, ty + 2);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

function drawFrostBackdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  sky.addColorStop(0, '#10294a');
  sky.addColorStop(0.55, '#1d567c');
  sky.addColorStop(1, '#79cce0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Shimmering Aurora Borealis ribbons
  const aurora = ctx.createLinearGradient(40, 60, w - 40, 210);
  aurora.addColorStop(0, 'rgba(72, 255, 198, 0)');
  aurora.addColorStop(0.3, 'rgba(72, 255, 198, 0.36)');
  aurora.addColorStop(0.65, 'rgba(130, 224, 255, 0.42)');
  aurora.addColorStop(1, 'rgba(178, 128, 255, 0)');
  ctx.fillStyle = aurora;
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.bezierCurveTo(180, 48, 360, 175, w, 72);
  ctx.lineTo(w, 155);
  ctx.bezierCurveTo(420, 232, 220, 118, 0, 192);
  ctx.closePath();
  ctx.fill();

  // Twinkling winter stars
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  [
    [82, 76], [190, 52], [310, 92], [445, 48], [588, 86], [648, 134], [128, 148],
  ].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Jagged alpine peaks
  ctx.fillStyle = '#487ea3';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(130, 160);
  ctx.lineTo(270, 240);
  ctx.lineTo(405, 144);
  ctx.lineTo(548, 235);
  ctx.lineTo(665, 172);
  ctx.lineTo(w, 240);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Snow caps
  ctx.fillStyle = '#eefaff';
  [
    [130, 160, 52],
    [405, 144, 62],
    [665, 172, 46],
  ].forEach(([px, py, pw]) => {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + pw, py + 44);
    ctx.lineTo(px + 14, py + 32);
    ctx.lineTo(px - 10, py + 42);
    ctx.lineTo(px - pw, py + 46);
    ctx.closePath();
    ctx.fill();
  });

  // Rolling snowy town valley
  const snow = ctx.createLinearGradient(0, 230, 0, h);
  snow.addColorStop(0, '#eefaff');
  snow.addColorStop(0.55, '#d1eefc');
  snow.addColorStop(1, '#a9d7f0');
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(0, 286);
  ctx.quadraticCurveTo(220, 234, 380, 260);
  ctx.quadraticCurveTo(560, 288, w, 266);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Frozen slate-ice cobblestone path & central frozen pond plaza
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6f9dbd';
  ctx.lineWidth = 64;
  ctx.beginPath();
  ctx.moveTo(360, 256);
  ctx.quadraticCurveTo(230, 320, 194, 380);
  ctx.quadraticCurveTo(175, 490, 224, 608);
  ctx.quadraticCurveTo(375, 675, 524, 560);
  ctx.quadraticCurveTo(585, 450, 522, 340);
  ctx.quadraticCurveTo(455, 275, 360, 256);
  ctx.stroke();

  ctx.strokeStyle = '#a9d3ec';
  ctx.lineWidth = 50;
  ctx.stroke();

  // Skating ice pond plaza
  ctx.fillStyle = '#73b3d9';
  ctx.beginPath();
  ctx.ellipse(364, 534, 224, 132, 0, 0, Math.PI * 2);
  ctx.fill();
  const iceGrad = ctx.createRadialGradient(364, 520, 20, 364, 530, 210);
  iceGrad.addColorStop(0, '#dcf8ff');
  iceGrad.addColorStop(1, '#9be0f7');
  ctx.fillStyle = iceGrad;
  ctx.beginPath();
  ctx.ellipse(364, 530, 212, 122, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  [
    [62, 314, 1.0],
    [658, 294, 0.96],
    [54, 496, 0.9],
    [668, 502, 0.94],
    [76, 682, 1.08],
    [648, 684, 1.05],
    [292, 196, 0.68],
    [432, 198, 0.7],
  ].forEach(([tx, ty, ts]) => drawSnowPine(ctx, tx, ty, ts));
}

function drawFrostHearth(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24, 'rgba(38, 78, 110, 0.25)');
  if (stage === 0) {
    ctx.fillStyle = '#8b9eb0';
    ctx.strokeStyle = '#33485c';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 50, cy - 38, 100, 44, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 42, cy - 30, 84, 50, '#7c5330');
    return;
  }

  // Timber cabin base
  ctx.fillStyle = '#8f552b';
  ctx.strokeStyle = '#381e0c';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 54, cy - 62, 108, 68, 8);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Stone chimney + warm hearth smoke
    ctx.fillStyle = '#738596';
    roundRectPath(ctx, cx + 26, cy - 120, 22, 54, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    [
      [cx + 37, cy - 134, 8],
      [cx + 42, cy - 148, 10],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Steep alpine roof with snow layer
  ctx.fillStyle = '#31628c';
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy - 56);
  ctx.lineTo(cx, cy - 118);
  ctx.lineTo(cx + 72, cy - 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2fbff';
  ctx.beginPath();
  ctx.moveTo(cx - 68, cy - 56);
  ctx.lineTo(cx, cy - 118);
  ctx.lineTo(cx + 68, cy - 56);
  ctx.lineTo(cx + 50, cy - 56);
  ctx.lineTo(cx, cy - 98);
  ctx.lineTo(cx - 50, cy - 56);
  ctx.closePath();
  ctx.fill();

  // Warm fireplace glow window & door
  ctx.fillStyle = '#5e3214';
  roundRectPath(ctx, cx - 16, cy - 36, 32, 42, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stage >= 2 ? '#ffbe4d' : '#a8d1e8';
  roundRectPath(ctx, cx - 44, cy - 42, 20, 20, 5);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, cx + 24, cy - 42, 20, 20, 5);
  ctx.fill();
  ctx.stroke();

  if (stage >= 3) {
    // Pine wreath & amber lanterns
    ctx.fillStyle = '#1f9952';
    ctx.beginPath();
    ctx.arc(cx, cy - 72, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4b5c';
    ctx.beginPath();
    ctx.arc(cx, cy - 72, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFrostForge(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24, 'rgba(38, 78, 110, 0.25)');
  if (stage === 0) {
    ctx.fillStyle = '#738291';
    ctx.strokeStyle = '#323f4d';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 50, cy - 44, 100, 50, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 40, cy - 40, 80, 48, '#7a5434');
    return;
  }

  ctx.fillStyle = '#6c7c8e';
  ctx.strokeStyle = '#2b3947';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 56, cy - 66, 112, 72, 10);
  ctx.fill();
  ctx.stroke();

  // Blue-fire furnace mouth
  ctx.fillStyle = stage >= 2 ? '#45f0ff' : '#2f4558';
  roundRectPath(ctx, cx - 22, cy - 38, 44, 42, 18);
  ctx.fill();
  ctx.stroke();

  // Snowy slate roof
  ctx.fillStyle = '#3f5a75';
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy - 62);
  ctx.lineTo(cx, cy - 106);
  ctx.lineTo(cx + 66, cy - 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Sapphire anvil in front
    ctx.fillStyle = '#4ad7ff';
    ctx.strokeStyle = '#154d73';
    roundRectPath(ctx, cx + 26, cy - 14, 28, 16, 4);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    // Ice crystal vent spire
    ctx.fillStyle = '#8ef5ff';
    ctx.strokeStyle = '#196494';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 144);
    ctx.lineTo(cx + 16, cy - 106);
    ctx.lineTo(cx - 16, cy - 106);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawFrostMarket(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24, 'rgba(38, 78, 110, 0.25)');
  if (stage === 0) {
    drawScaffolding(ctx, cx - 48, cy, 96, 62, '#875b34');
    return;
  }

  ctx.fillStyle = '#996030';
  ctx.strokeStyle = '#45260e';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 58, cy - 42, 116, 48, 8);
  ctx.fill();
  ctx.stroke();

  // Posts
  ctx.fillRect(cx - 50, cy - 86, 8, 46);
  ctx.fillRect(cx + 42, cy - 86, 8, 46);

  // Market awning
  ctx.fillStyle = stage >= 2 ? '#2382c9' : '#7b8c9c';
  ctx.beginPath();
  ctx.moveTo(cx - 68, cy - 78);
  ctx.lineTo(cx - 48, cy - 110);
  ctx.lineTo(cx + 48, cy - 110);
  ctx.lineTo(cx + 68, cy - 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    ctx.fillStyle = '#fff5d6';
    for (let i = -38; i <= 24; i += 24) {
      ctx.fillRect(cx + i, cy - 104, 10, 24);
    }
  }

  if (stage >= 3) {
    // Festive hanging aurora bulbs
    [-42, -14, 14, 42].forEach((lx, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#ffe46b' : '#73f5ff';
      ctx.beginPath();
      ctx.arc(cx + lx, cy - 70, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
}

function drawFrostSpire(ctx, stage) {
  const cx = 110;
  const cy = 160;
  drawGroundShadow(ctx, cx, cy + 8, 62, 20, 'rgba(38, 78, 110, 0.25)');
  if (stage === 0) {
    ctx.fillStyle = '#8b9eb0';
    ctx.strokeStyle = '#33485c';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 34, cy - 50, 68, 56, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 28, cy - 50, 56, 60, '#7c5432');
    return;
  }

  ctx.fillStyle = '#e8f5fc';
  ctx.strokeStyle = '#2d4e6b';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 32, cy - 110, 64, 116, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2374b5';
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 106);
  ctx.lineTo(cx, cy - 158);
  ctx.lineTo(cx + 42, cy - 106);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Ice-blue rose window
    ctx.fillStyle = '#6ceeff';
    ctx.beginPath();
    ctx.arc(cx, cy - 74, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    ctx.fillStyle = '#aaf8ff';
    ctx.beginPath();
    ctx.arc(cx, cy - 162, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawFrostPalace(ctx, stage) {
  const cx = 110;
  const cy = 158;
  drawGroundShadow(ctx, cx, cy + 8, 86, 26, 'rgba(38, 78, 110, 0.28)');
  ctx.fillStyle = stage === 0 ? '#8a9fb3' : '#cceeff';
  ctx.strokeStyle = '#29577a';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 68, cy - 22, 136, 28, 10);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 36, cy - 22, 72, 64, '#7d5634');
    return;
  }

  const iceWall = ctx.createLinearGradient(cx, cy - 90, cx, cy - 20);
  iceWall.addColorStop(0, '#eefaff');
  iceWall.addColorStop(1, '#8bdcf7');
  ctx.fillStyle = iceWall;
  roundRectPath(ctx, cx - 54, cy - 82, 108, 62, 10);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Twin sapphire turrets
    [-56, 40].forEach((tx) => {
      roundRectPath(ctx, cx + tx, cy - 110, 18, 88, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2694e0';
      ctx.beginPath();
      ctx.moveTo(cx + tx - 4, cy - 108);
      ctx.lineTo(cx + tx + 9, cy - 134);
      ctx.lineTo(cx + tx + 22, cy - 108);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = iceWall;
    });
  }

  if (stage >= 3) {
    // Grand central aurora crystal spire
    ctx.fillStyle = '#5ef2ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 156);
    ctx.lineTo(cx + 30, cy - 82);
    ctx.lineTo(cx - 30, cy - 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe96b';
    ctx.beginPath();
    ctx.arc(cx, cy - 160, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/* =========================================================
 * 3. DESERT OASIS BACKDROP & BUILDINGS
 * ======================================================= */

function drawPalmTree(ctx, x, y, s = 1, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  ctx.strokeStyle = '#7d4d24';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(10, -4, 4, -26);
  ctx.stroke();

  const fronds = [-2.4, -1.6, -0.7, 0.2, 0.8];
  ctx.fillStyle = '#2fa144';
  fronds.forEach((ang) => {
    ctx.save();
    ctx.translate(4, -26);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(18, 0, 20, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawDesertBackdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.44);
  sky.addColorStop(0, '#ff8e53');
  sky.addColorStop(0.55, '#ffc46b');
  sky.addColorStop(1, '#fff0b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm desert sun
  ctx.fillStyle = 'rgba(255, 245, 190, 0.85)';
  ctx.beginPath();
  ctx.arc(540, 128, 44, 0, Math.PI * 2);
  ctx.fill();

  // Far amber sand dunes
  ctx.fillStyle = '#e89d4c';
  ctx.beginPath();
  ctx.moveTo(0, 255);
  ctx.quadraticCurveTo(190, 185, 390, 240);
  ctx.quadraticCurveTo(560, 190, w, 245);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Foreground warm golden dunes
  const sand = ctx.createLinearGradient(0, 240, 0, h);
  sand.addColorStop(0, '#f5bf67');
  sand.addColorStop(0.55, '#e8a84a');
  sand.addColorStop(1, '#cf8834');
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(0, 286);
  ctx.quadraticCurveTo(220, 232, 390, 266);
  ctx.quadraticCurveTo(580, 290, w, 260);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Sandstone caravan road & turquoise oasis lagoon
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#a86728';
  ctx.lineWidth = 66;
  ctx.beginPath();
  ctx.moveTo(360, 256);
  ctx.quadraticCurveTo(230, 320, 194, 380);
  ctx.quadraticCurveTo(175, 490, 224, 608);
  ctx.quadraticCurveTo(375, 675, 524, 560);
  ctx.quadraticCurveTo(585, 450, 522, 340);
  ctx.quadraticCurveTo(455, 275, 360, 256);
  ctx.stroke();

  ctx.strokeStyle = '#fae0b0';
  ctx.lineWidth = 52;
  ctx.stroke();

  // Shimmering turquoise oasis pool
  ctx.fillStyle = '#3da370';
  ctx.beginPath();
  ctx.ellipse(364, 535, 232, 136, 0, 0, Math.PI * 2);
  ctx.fill();
  const lagoon = ctx.createRadialGradient(364, 528, 18, 364, 530, 200);
  lagoon.addColorStop(0, '#72fff2');
  lagoon.addColorStop(1, '#19a3b8');
  ctx.fillStyle = lagoon;
  ctx.beginPath();
  ctx.ellipse(364, 531, 204, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  [
    [66, 314, 1.0, 1],
    [652, 298, 0.96, -1],
    [54, 490, 0.9, 1],
    [664, 502, 0.94, -1],
    [76, 680, 1.08, 1],
    [646, 682, 1.05, -1],
  ].forEach(([tx, ty, ts, fl]) => drawPalmTree(ctx, tx, ty, ts, fl));
}

function drawOasisWell(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24, 'rgba(92, 54, 16, 0.28)');
  ctx.fillStyle = stage === 0 ? '#a89373' : '#f2d39b';
  ctx.strokeStyle = '#5c3b16';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 66, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = stage === 0 ? '#9c865b' : '#3be6df';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3, 52, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 36, cy - 10, 72, 48, '#7a4f23');
    return;
  }

  // Sandstone pillars
  [-40, 28].forEach((px) => {
    ctx.fillStyle = '#f5dfb2';
    roundRectPath(ctx, cx + px, cy - 68, 12, 62, 4);
    ctx.fill();
    ctx.stroke();
  });

  if (stage >= 2) {
    // Lapis mosaic arch
    ctx.fillStyle = '#2075b8';
    roundRectPath(ctx, cx - 44, cy - 78, 88, 16, 6);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    // Copper onion dome & emerald finial
    ctx.fillStyle = '#38c7aa';
    ctx.beginPath();
    ctx.arc(cx, cy - 78, 38, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath();
    ctx.arc(cx, cy - 122, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawOasisBazaar(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 24, 'rgba(92, 54, 16, 0.28)');
  if (stage === 0) {
    ctx.fillStyle = '#bfa278';
    ctx.strokeStyle = '#5c3b16';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 54, cy - 42, 108, 48, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 44, cy - 38, 88, 46, '#7a4f23');
    return;
  }

  ctx.fillStyle = '#f7d8a3';
  ctx.strokeStyle = '#5e3712';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 58, cy - 74, 116, 80, 12);
  ctx.fill();
  ctx.stroke();

  // Arched alcove
  ctx.fillStyle = '#5e2c14';
  roundRectPath(ctx, cx - 22, cy - 48, 44, 54, 20);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Crimson-gold silk canopy
    ctx.fillStyle = '#db3b3b';
    ctx.beginPath();
    ctx.moveTo(cx - 68, cy - 68);
    ctx.lineTo(cx - 48, cy - 102);
    ctx.lineTo(cx + 48, cy - 102);
    ctx.lineTo(cx + 68, cy - 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffcf48';
    for (let i = -34; i <= 26; i += 24) ctx.fillRect(cx + i, cy - 98, 10, 26);
  }

  if (stage >= 3) {
    // Hanging glowing filigree lanterns
    [-42, 42].forEach((lx) => {
      ctx.fillStyle = '#ffe566';
      ctx.beginPath();
      ctx.arc(cx + lx, cy - 52, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
}

function drawOasisGarden(ctx, stage) {
  const cx = 110;
  const cy = 154;
  drawGroundShadow(ctx, cx, cy + 8, 78, 24, 'rgba(92, 54, 16, 0.28)');
  ctx.fillStyle = stage === 0 ? '#a89270' : '#ebd09b';
  ctx.strokeStyle = '#5e3b14';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 60, cy - 30, 120, 36, 8);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 42, cy - 30, 84, 48, '#7a4f23');
    return;
  }

  roundRectPath(ctx, cx - 44, cy - 62, 88, 34, 8);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    drawPalmTree(ctx, cx - 30, cy - 64, 0.72, -1);
    drawPalmTree(ctx, cx + 30, cy - 64, 0.78, 1);
  }

  if (stage >= 3) {
    // Turquoise cascading fountain tier
    ctx.fillStyle = '#4bf0e6';
    roundRectPath(ctx, cx - 14, cy - 58, 28, 56, 6);
    ctx.fill();
  }
}

function drawOasisSundial(ctx, stage) {
  const cx = 110;
  const cy = 160;
  drawGroundShadow(ctx, cx, cy + 8, 60, 20, 'rgba(92, 54, 16, 0.28)');
  if (stage === 0) {
    ctx.fillStyle = '#a89270';
    ctx.strokeStyle = '#5e3b14';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 32, cy - 50, 64, 56, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 26, cy - 50, 52, 56, '#7a4f23');
    return;
  }

  ctx.fillStyle = '#f2cc85';
  ctx.strokeStyle = '#5e3b14';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 30, cy - 106, 60, 112, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2075b8';
  roundRectPath(ctx, cx - 38, cy - 114, 76, 16, 6);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    ctx.fillStyle = '#3de6d9';
    ctx.beginPath();
    ctx.arc(cx, cy - 72, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    // Brass astrolabe rings & amber sun gem
    ctx.strokeStyle = '#ffd03d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy - 140, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff8c24';
    ctx.beginPath();
    ctx.arc(cx, cy - 140, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOasisPyramid(ctx, stage) {
  const cx = 110;
  const cy = 158;
  drawGroundShadow(ctx, cx, cy + 8, 88, 26, 'rgba(92, 54, 16, 0.28)');
  ctx.fillStyle = stage === 0 ? '#a89270' : '#f2c979';
  ctx.strokeStyle = '#5e3b14';
  ctx.lineWidth = 3.5;

  if (stage === 0) {
    roundRectPath(ctx, cx - 68, cy - 26, 136, 32, 6);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 40, cy - 26, 80, 56, '#7a4f23');
    return;
  }

  // Stepped limestone pyramid
  [
    [136, 28, cy - 26],
    [104, 28, cy - 54],
    [72, 28, cy - 82],
  ].forEach(([pw, ph, py]) => {
    roundRectPath(ctx, cx - pw / 2, py, pw, ph, 4);
    ctx.fill();
    ctx.stroke();
  });

  if (stage >= 2) {
    // Lapis sanctuary portal
    ctx.fillStyle = '#1f64a8';
    roundRectPath(ctx, cx - 18, cy - 42, 36, 44, 8);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    // Glowing golden sunstone apex
    ctx.fillStyle = '#ffcf33';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 142);
    ctx.lineTo(cx + 26, cy - 82);
    ctx.lineTo(cx - 26, cy - 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff3864';
    ctx.beginPath();
    ctx.arc(cx, cy - 108, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* =========================================================
 * 4. SKY KINGDOM BACKDROP & BUILDINGS
 * ======================================================= */

function drawCloudIsland(ctx, cx, cy, rx, ry) {
  ctx.save();
  // Emerald grass floating shelf
  ctx.fillStyle = '#7b593c';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.72, cy + 4);
  ctx.quadraticCurveTo(cx, cy + ry * 2.1, cx + rx * 0.72, cy + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6fd16b';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  [
    [-rx * 0.7, ry * 0.45, ry * 0.6],
    [rx * 0.7, ry * 0.45, ry * 0.6],
    [0, ry * 0.75, ry * 0.7],
  ].forEach(([ox, oy, r]) => {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawSkyBackdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#44338a');
  sky.addColorStop(0.32, '#7d68d6');
  sky.addColorStop(0.68, '#ff9ec4');
  sky.addColorStop(1, '#ffdfab');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft sea of clouds at bottom and upper sky
  ctx.fillStyle = 'rgba(255, 250, 255, 0.72)';
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.arc(50 + i * 95, 760 + (i % 2) * 26, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rainbow sky bridge arcing behind the floating islands
  const rainbowColors = ['#ff5978', '#ffa938', '#ffe84d', '#54e37c', '#4dc3ff', '#a86bff'];
  rainbowColors.forEach((col, idx) => {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(360, 460, 220 - idx * 8, 175 - idx * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // Individual floating cloud islands for each landmark + central sanctuary terrace
  drawCloudIsland(ctx, 360, 276, 134, 42);
  drawCloudIsland(ctx, 196, 404, 118, 38);
  drawCloudIsland(ctx, 522, 364, 118, 38);
  drawCloudIsland(ctx, 218, 632, 126, 42);
  drawCloudIsland(ctx, 524, 586, 126, 42);
  drawCloudIsland(ctx, 364, 524, 148, 52);
}

function drawSkyDock(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 76, 22, 'rgba(62, 42, 102, 0.25)');
  ctx.fillStyle = stage === 0 ? '#9c8c7a' : '#e6c28a';
  ctx.strokeStyle = '#4e3218';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 64, cy - 22, 128, 26, 8);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 40, cy - 22, 80, 56, '#7a5230');
    return;
  }

  // Mooring post
  roundRectPath(ctx, cx - 50, cy - 72, 12, 54, 4);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Colorful rainbow sky balloon
    const bGrad = ctx.createLinearGradient(cx - 20, cy - 150, cx + 44, cy - 82);
    bGrad.addColorStop(0, '#ff6392');
    bGrad.addColorStop(0.5, '#ffe066');
    bGrad.addColorStop(1, '#4dc3ff');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(cx + 14, cy - 116, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Basket
    ctx.fillStyle = '#9e622b';
    roundRectPath(ctx, cx + 2, cy - 72, 24, 18, 4);
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    ctx.fillStyle = '#ffe66b';
    ctx.beginPath();
    ctx.arc(cx - 44, cy - 80, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSkyWindmill(ctx, stage) {
  const cx = 110;
  const cy = 156;
  drawGroundShadow(ctx, cx, cy + 8, 66, 20, 'rgba(62, 42, 102, 0.25)');
  if (stage === 0) {
    ctx.fillStyle = '#9ea6b5';
    ctx.strokeStyle = '#3d4554';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 34, cy - 46, 68, 52, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 28, cy - 46, 56, 52, '#7c5432');
    return;
  }

  ctx.fillStyle = '#fff5f0';
  ctx.strokeStyle = '#573678';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 32, cy - 100, 64, 106, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8b5cf6';
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 96);
  ctx.lineTo(cx, cy - 138);
  ctx.lineTo(cx + 42, cy - 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Golden-trimmed windmill sails
    ctx.save();
    ctx.translate(cx, cy - 72);
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff9d6';
      ctx.strokeStyle = '#b57b1b';
      roundRectPath(ctx, -6, -46, 12, 38, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd147';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (stage >= 3) {
    ctx.fillStyle = '#4beeff';
    ctx.beginPath();
    ctx.arc(cx, cy - 144, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSkyAviary(ctx, stage) {
  const cx = 110;
  const cy = 152;
  drawGroundShadow(ctx, cx, cy + 8, 72, 22, 'rgba(62, 42, 102, 0.25)');
  ctx.fillStyle = stage === 0 ? '#a8a2b0' : '#f7f2ff';
  ctx.strokeStyle = '#533575';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 54, cy - 26, 108, 32, 8);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 40, cy - 26, 80, 54, '#7a5230');
    return;
  }

  // Golden dome cage
  ctx.fillStyle = 'rgba(255, 240, 214, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy - 54, 48, Math.PI, 0);
  ctx.lineTo(cx + 48, cy - 26);
  ctx.lineTo(cx - 48, cy - 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stage >= 2 ? '#e3a62b' : '#7b6c8c';
  ctx.stroke();

  if (stage >= 2) {
    // Perched rainbow songbirds
    [
      [cx - 20, cy - 52, '#ff6392'],
      [cx + 18, cy - 46, '#4dc3ff'],
    ].forEach(([bx, by, bc]) => {
      ctx.fillStyle = bc;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  if (stage >= 3) {
    ctx.fillStyle = '#ffe566';
    ctx.beginPath();
    ctx.arc(cx, cy - 110, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSkyLighthouse(ctx, stage) {
  const cx = 110;
  const cy = 160;
  drawGroundShadow(ctx, cx, cy + 8, 60, 20, 'rgba(62, 42, 102, 0.25)');
  if (stage === 0) {
    ctx.fillStyle = '#9aa0b0';
    ctx.strokeStyle = '#3d4554';
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, cx - 32, cy - 50, 64, 56, 8);
    ctx.fill();
    ctx.stroke();
    drawScaffolding(ctx, cx - 26, cy - 50, 52, 56, '#7a5230');
    return;
  }

  ctx.fillStyle = '#fff8f5';
  ctx.strokeStyle = '#4e2f73';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 28, cy - 114, 56, 120, 10);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Rainbow spiral stripes
    ctx.fillStyle = '#ff70a6';
    ctx.fillRect(cx - 26, cy - 86, 52, 14);
    ctx.fillStyle = '#4dc3ff';
    ctx.fillRect(cx - 26, cy - 54, 52, 14);
  }

  // Lantern chamber
  ctx.fillStyle = stage >= 3 ? '#fff380' : '#a9d8f5';
  roundRectPath(ctx, cx - 22, cy - 138, 44, 24, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd147';
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy - 136);
  ctx.lineTo(cx, cy - 160);
  ctx.lineTo(cx + 30, cy - 136);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawSkyCitadel(ctx, stage) {
  const cx = 110;
  const cy = 158;
  drawGroundShadow(ctx, cx, cy + 8, 86, 26, 'rgba(62, 42, 102, 0.28)');
  ctx.fillStyle = stage === 0 ? '#a8a2b5' : '#fff8ff';
  ctx.strokeStyle = '#4e2d75';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 68, cy - 22, 136, 28, 10);
  ctx.fill();
  ctx.stroke();

  if (stage === 0) {
    drawScaffolding(ctx, cx - 36, cy - 22, 72, 64, '#7a5230');
    return;
  }

  // Winged marble hall
  roundRectPath(ctx, cx - 54, cy - 80, 108, 60, 10);
  ctx.fill();
  ctx.stroke();

  if (stage >= 2) {
    // Rainbow dome & amethyst spires
    const dome = ctx.createLinearGradient(cx - 40, cy - 126, cx + 40, cy - 80);
    dome.addColorStop(0, '#ff80c0');
    dome.addColorStop(0.5, '#a855f7');
    dome.addColorStop(1, '#38bdf8');
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(cx, cy - 80, 44, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (stage >= 3) {
    // Hovering Celestial Crown
    ctx.fillStyle = '#ffda47';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 134);
    ctx.lineTo(cx - 16, cy - 154);
    ctx.lineTo(cx, cy - 142);
    ctx.lineTo(cx + 16, cy - 154);
    ctx.lineTo(cx + 22, cy - 134);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/* =========================================================
 * 5. WORLD MAP BACKDROP, MEDALLIONS, SILHOUETTES, CROWNS & GIFT CHEST
 * ======================================================= */

function drawWorldMapBackdrop(ctx, w, h) {
  // Multi-biome vertical gradient climbing from Meadow -> Frost -> Desert -> Sky
  const bg = ctx.createLinearGradient(0, h, 0, 0);
  bg.addColorStop(0.0, '#4ea844');
  bg.addColorStop(0.28, '#72c962');
  bg.addColorStop(0.48, '#a6dcf2');
  bg.addColorStop(0.7, '#f5ba69');
  bg.addColorStop(0.88, '#9378e6');
  bg.addColorStop(1.0, '#48348c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft atmospheric clouds framing Sky Kingdom zone
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  [
    [130, 260, 72],
    [600, 320, 82],
    [350, 210, 64],
  ].forEach(([cx, cy, r]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft rolling horizon bands separating biomes organically
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(540, 780, 280, 120, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 210, 120, 0.18)';
  ctx.beginPath();
  ctx.ellipse(190, 560, 270, 110, 0, 0, Math.PI * 2);
  ctx.fill();

  // Winding golden dotted Starlight Journey Path connecting all 4 villages
  const pts = [
    [210, 970],
    [506, 764],
    [214, 554],
    [496, 344],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(58, 30, 8, 0.32)';
  ctx.lineWidth = 18;
  ctx.setLineDash([18, 20]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.quadraticCurveTo(380, 900, pts[1][0], pts[1][1]);
  ctx.quadraticCurveTo(370, 645, pts[2][0], pts[2][1]);
  ctx.quadraticCurveTo(350, 440, pts[3][0], pts[3][1]);
  ctx.stroke();

  ctx.strokeStyle = '#ffe588';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();
}

function drawMedallionSilhouetteShape(ctx, id, w, h) {
  const cx = w / 2;
  const cy = h * 0.68;
  // Floating island base
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 92, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'forest') {
    // Cozy bakery gable + tall clocktower + trees
    roundRectPath(ctx, cx - 64, cy - 36, 44, 42, 6);
    ctx.fill();
    roundRectPath(ctx, cx - 16, cy - 72, 34, 78, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 70);
    ctx.lineTo(cx + 1, cy - 102);
    ctx.lineTo(cx + 24, cy - 70);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 46, cy - 26, 24, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'frost') {
    // Jagged ice citadel spires + snow lodge
    roundRectPath(ctx, cx - 66, cy - 40, 46, 46, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 38);
    ctx.lineTo(cx - 43, cy - 68);
    ctx.lineTo(cx - 14, cy - 38);
    ctx.closePath();
    ctx.fill();
    // Central ice spire
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 6);
    ctx.lineTo(cx, cy - 104);
    ctx.lineTo(cx + 22, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy + 4);
    ctx.lineTo(cx + 44, cy - 76);
    ctx.lineTo(cx + 66, cy + 4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'desert') {
    // Stepped pyramid + palm + dome
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy + 6);
    ctx.lineTo(cx - 4, cy - 92);
    ctx.lineTo(cx + 48, cy + 6);
    ctx.closePath();
    ctx.fill();
    // Palm trunk & canopy
    roundRectPath(ctx, cx - 72, cy - 46, 10, 52, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 66, cy - 48, 22, 0, Math.PI * 2);
    ctx.fill();
    // Onion dome minaret
    roundRectPath(ctx, cx + 44, cy - 58, 24, 62, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 56, cy - 62, 14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sky Kingdom: floating airship + central spire + palace wings
    roundRectPath(ctx, cx - 44, cy - 52, 88, 56, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - 52, 34, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Airship balloon left
    ctx.beginPath();
    ctx.arc(cx - 58, cy - 66, 22, 0, Math.PI * 2);
    ctx.fill();
    // Beacon right
    roundRectPath(ctx, cx + 44, cy - 78, 20, 82, 6);
    ctx.fill();
  }
}

function drawWorldVillageMedallion(ctx, id, w, h, isSilhouette) {
  const cx = w / 2;
  const cy = h * 0.68;

  if (isSilhouette) {
    // Grounded soft mist shadow beneath the island
    ctx.save();
    const baseMist = ctx.createRadialGradient(cx, cy + 16, 12, cx, cy + 14, 108);
    baseMist.addColorStop(0, 'rgba(186, 212, 238, 0.34)');
    baseMist.addColorStop(0.55, 'rgba(116, 146, 182, 0.18)');
    baseMist.addColorStop(1, 'rgba(60, 84, 118, 0)');
    ctx.fillStyle = baseMist;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 108, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft misty blue-grey silhouette with subtle vertical fade
    ctx.save();
    ctx.shadowColor = 'rgba(205, 230, 255, 0.5)';
    ctx.shadowBlur = 16;
    const silGrad = ctx.createLinearGradient(cx, cy - 102, cx, cy + 36);
    silGrad.addColorStop(0, 'rgba(104, 130, 162, 0.78)');
    silGrad.addColorStop(0.58, 'rgba(64, 86, 116, 0.88)');
    silGrad.addColorStop(1, 'rgba(38, 52, 74, 0.94)');
    ctx.fillStyle = silGrad;
    drawMedallionSilhouetteShape(ctx, id, w, h);
    ctx.restore();

    // Draped foreground mist bands softening the lower silhouette
    ctx.save();
    const mistPuffs = [
      { x: cx - 54, y: cy + 6, rx: 56, ry: 20, a: 0.42 },
      { x: cx + 48, y: cy + 2, rx: 58, ry: 21, a: 0.38 },
      { x: cx - 6, y: cy + 18, rx: 72, ry: 22, a: 0.46 },
      { x: cx + 10, y: cy - 12, rx: 46, ry: 14, a: 0.22 },
    ];
    mistPuffs.forEach((p) => {
      const mg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.rx);
      mg.addColorStop(0, `rgba(225, 238, 252, ${p.a})`);
      mg.addColorStop(0.6, `rgba(182, 206, 232, ${p.a * 0.48})`);
      mg.addColorStop(1, 'rgba(160, 188, 220, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = 'rgba(218, 234, 252, 0.44)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, 90, 25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Vivid colored miniature island with soft contact shadow
  ctx.save();
  const sh = ctx.createRadialGradient(cx, cy + 28, 12, cx, cy + 28, 96);
  sh.addColorStop(0, 'rgba(20, 14, 6, 0.44)');
  sh.addColorStop(1, 'rgba(20, 14, 6, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 28, 96, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const islandColors = {
    forest: ['#54bd4c', '#82552b'],
    frost: ['#dff7ff', '#4b82a8'],
    desert: ['#f5c26b', '#b8762c'],
    sky: ['#78d86b', '#8d6eb8'],
  }[id] || ['#54bd4c', '#82552b'];

  ctx.fillStyle = islandColors[1];
  ctx.beginPath();
  ctx.moveTo(cx - 76, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 52, cx + 76, cy + 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = islandColors[0];
  ctx.strokeStyle = '#3a220e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, 92, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (id === 'forest') {
    drawBakery(ctx, 3);
    ctx.save();
    ctx.translate(cx - 18, cy - 84);
    ctx.scale(0.55, 0.55);
    drawClocktower(ctx, 3);
    ctx.restore();
  } else if (id === 'frost') {
    ctx.save();
    ctx.translate(cx - 48, cy - 92);
    ctx.scale(0.68, 0.68);
    drawFrostPalace(ctx, 3);
    ctx.restore();
  } else if (id === 'desert') {
    ctx.save();
    ctx.translate(cx - 46, cy - 92);
    ctx.scale(0.68, 0.68);
    drawOasisPyramid(ctx, 3);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(cx - 48, cy - 92);
    ctx.scale(0.68, 0.68);
    drawSkyCitadel(ctx, 3);
    ctx.restore();
  }
}

function drawCrownBadge(ctx, gemHex) {
  const cx = 44;
  const cy = 48;
  ctx.save();
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#6b3b06';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy + 16);
  ctx.lineTo(cx - 32, cy - 14);
  ctx.lineTo(cx - 14, cy + 2);
  ctx.lineTo(cx, cy - 24);
  ctx.lineTo(cx + 14, cy + 2);
  ctx.lineTo(cx + 32, cy - 14);
  ctx.lineTo(cx + 28, cy + 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Base rim
  ctx.fillStyle = '#f2a922';
  roundRectPath(ctx, cx - 28, cy + 12, 56, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Center jewel
  ctx.fillStyle = gemHex;
  ctx.beginPath();
  ctx.arc(cx, cy + 1, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGiftChest(ctx) {
  const cx = 38;
  const cy = 42;
  ctx.save();
  ctx.fillStyle = '#d97a26';
  ctx.strokeStyle = '#4a2104';
  ctx.lineWidth = 3;
  roundRectPath(ctx, cx - 24, cy - 10, 48, 32, 7);
  ctx.fill();
  ctx.stroke();

  // Lid
  ctx.fillStyle = '#f7a538';
  roundRectPath(ctx, cx - 26, cy - 24, 52, 18, 8);
  ctx.fill();
  ctx.stroke();

  // Festive crimson ribbon + gold clasp
  ctx.fillStyle = '#e0314b';
  ctx.fillRect(cx - 5, cy - 24, 10, 46);
  ctx.fillStyle = '#ffe566';
  roundRectPath(ctx, cx - 7, cy - 10, 14, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/* =========================================================
 * 6. LULU THE GUIDE & STREAK FLAME
 * ======================================================= */

function drawLulu(ctx, expression = 'happy') {
  const cx = 100;
  const cy = 124;

  ctx.fillStyle = 'rgba(20, 44, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 74, 44, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = '#eb7c2b';
  ctx.strokeStyle = '#572808';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx + 18, cy + 44);
  ctx.quadraticCurveTo(cx + 76, cy + 38, cx + 68, cy - 6);
  ctx.quadraticCurveTo(cx + 46, cy + 8, cx + 22, cy + 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3db';
  ctx.beginPath();
  ctx.arc(cx + 62, cy + 4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#eb7c2b';
  ctx.strokeStyle = '#572808';
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx - 26, cy + 12, 52, 56, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff2d6';
  roundRectPath(ctx, cx - 15, cy + 24, 30, 40, 14);
  ctx.fill();

  ctx.fillStyle = '#1f9e52';
  roundRectPath(ctx, cx - 30, cy + 6, 60, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy + 22);
  ctx.lineTo(cx - 34, cy + 50);
  ctx.lineTo(cx - 16, cy + 46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.arc(cx, cy + 16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5c3114';
  if (expression === 'excited') {
    ctx.beginPath();
    ctx.arc(cx - 32, cy + 12, 9, 0, Math.PI * 2);
    ctx.arc(cx + 32, cy + 12, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx - 22, cy + 54, 9, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy + 54, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(cx + dir * 28, cy - 38);
    ctx.rotate(dir * (expression === 'curious' ? 0.25 : 0.14));
    ctx.fillStyle = '#eb7c2b';
    ctx.strokeStyle = '#572808';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.lineTo(0, -34);
    ctx.lineTo(16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffdcb8';
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(0, -20);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  ctx.fillStyle = '#f28735';
  ctx.strokeStyle = '#572808';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 16, 40, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff3db';
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy - 12);
  ctx.quadraticCurveTo(cx - 18, cy - 22, cx, cy - 8);
  ctx.quadraticCurveTo(cx + 18, cy - 22, cx + 38, cy - 12);
  ctx.quadraticCurveTo(cx + 32, cy + 16, cx, cy + 18);
  ctx.quadraticCurveTo(cx - 32, cy + 16, cx - 38, cy - 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 118, 138, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - 24, cy - 2, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 24, cy - 2, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (expression === 'excited') {
    ctx.strokeStyle = '#3b1e08';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    [-16, 16].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(cx + ex, cy - 16, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
  } else {
    [-16, 16].forEach((ex) => {
      ctx.fillStyle = '#2d1808';
      ctx.beginPath();
      ctx.arc(cx + ex, cy - 17, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + ex - 2, cy - 19, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.fillStyle = '#3b1e08';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 5, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3b1e08';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (expression === 'curious') {
    ctx.arc(cx + 2, cy + 3, 4.5, 0, Math.PI * 1.2);
  } else {
    ctx.arc(cx - 4, cy + 1, 5, 0.1, Math.PI - 0.2);
    ctx.moveTo(cx, cy + 1);
    ctx.arc(cx + 4, cy + 1, 5, 0.2, Math.PI - 0.1);
  }
  ctx.stroke();

  ctx.fillStyle = '#32f088';
  ctx.strokeStyle = '#0c5c30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 44);
  ctx.lineTo(cx - 17, cy - 36);
  ctx.lineTo(cx - 24, cy - 28);
  ctx.lineTo(cx - 31, cy - 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawStreakFlame(ctx) {
  ctx.save();
  ctx.translate(32, 34);
  ctx.fillStyle = '#ff6a1a';
  ctx.strokeStyle = '#702004';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(22, -6, 16, 14);
  ctx.quadraticCurveTo(10, 24, 0, 24);
  ctx.quadraticCurveTo(-10, 24, -16, 14);
  ctx.quadraticCurveTo(-22, -6, 0, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(11, 2, 7, 14);
  ctx.quadraticCurveTo(0, 20, -7, 14);
  ctx.quadraticCurveTo(-11, 2, 0, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* =========================================================
 * PUBLIC TEXTURE LOADERS
 * ======================================================= */

const VILLAGE_DRAWERS = {
  forest: {
    bgKey: 'village_bg_forest',
    bgFn: drawForestBackdrop,
    buildings: {
      fountain: drawFountain,
      bakery: drawBakery,
      greenhouse: drawGreenhouse,
      clocktower: drawClocktower,
      observatory: drawObservatory,
    },
  },
  frost: {
    bgKey: 'village_bg_frost',
    bgFn: drawFrostBackdrop,
    buildings: {
      frost_hearth: drawFrostHearth,
      frost_forge: drawFrostForge,
      frost_market: drawFrostMarket,
      frost_spire: drawFrostSpire,
      frost_palace: drawFrostPalace,
    },
  },
  desert: {
    bgKey: 'village_bg_desert',
    bgFn: drawDesertBackdrop,
    buildings: {
      oasis_well: drawOasisWell,
      oasis_bazaar: drawOasisBazaar,
      oasis_garden: drawOasisGarden,
      oasis_sundial: drawOasisSundial,
      oasis_pyramid: drawOasisPyramid,
    },
  },
  sky: {
    bgKey: 'village_bg_sky',
    bgFn: drawSkyBackdrop,
    buildings: {
      sky_dock: drawSkyDock,
      sky_windmill: drawSkyWindmill,
      sky_aviary: drawSkyAviary,
      sky_lighthouse: drawSkyLighthouse,
      sky_citadel: drawSkyCitadel,
    },
  },
};

export function ensureSharedVillageAssets(scene) {
  makeCanvasTexture(scene, 'icon_flame', 64, 64, drawStreakFlame);
  makeCanvasTexture(scene, 'icon_gift_chest', 76, 80, drawGiftChest);

  ['happy', 'excited', 'curious'].forEach((expr) => {
    makeCanvasTexture(scene, `lulu_${expr}`, 200, 220, (ctx) => drawLulu(ctx, expr));
  });

  const crownGems = {
    forest: '#2ef28a',
    frost: '#5ce1ff',
    desert: '#ff4b5c',
    sky: '#d966ff',
  };
  Object.entries(crownGems).forEach(([vid, gemHex]) => {
    makeCanvasTexture(scene, `village_crown_${vid}`, 88, 88, (ctx) => drawCrownBadge(ctx, gemHex));
  });
}

export function ensureWorldMapTextures(scene) {
  ensureSharedVillageAssets(scene);
  makeCanvasTexture(scene, 'village_world_bg', 720, 1280, drawWorldMapBackdrop);

  ['forest', 'frost', 'desert', 'sky'].forEach((vid) => {
    makeCanvasTexture(scene, `village_medallion_${vid}`, 240, 180, (ctx, w, h) =>
      drawWorldVillageMedallion(ctx, vid, w, h, false)
    );
    makeCanvasTexture(scene, `village_silhouette_${vid}`, 240, 180, (ctx, w, h) =>
      drawWorldVillageMedallion(ctx, vid, w, h, true)
    );
  });
}

export function ensureVillageTextures(scene, villageId = 'forest') {
  ensureSharedVillageAssets(scene);

  const pack = VILLAGE_DRAWERS[villageId] || VILLAGE_DRAWERS.forest;
  makeCanvasTexture(scene, pack.bgKey, 720, 1280, pack.bgFn);

  // Preserve legacy alias for forest fountain preview on HomeScene
  if (villageId === 'forest') {
    makeCanvasTexture(scene, 'village_backdrop', 720, 1280, drawForestBackdrop);
  }

  Object.entries(pack.buildings).forEach(([id, fn]) => {
    for (let stage = 0; stage <= 3; stage += 1) {
      makeCanvasTexture(scene, `village_${id}_${stage}`, 220, 190, (ctx) => fn(ctx, stage));
    }
  });
}
