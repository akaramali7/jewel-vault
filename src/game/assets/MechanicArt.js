import { ASSET_KEYS } from '../config/gameConfig.js';

/**
 * Generates crisp procedural textures for all progression mechanics:
 * thin frost, double ice, wooden chests, iron chests, golden crowns,
 * chain locks, stone boulders, wild moss, exit arrows, and map padlock.
 */
function reg(scene, key, w, h, fn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  fn(ctx, w, h);
  tex.refresh();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawChest(ctx, heavy, hp) {
  const x = 18;
  const y = 30;
  const w = 156;
  const h = 132;

  ctx.save();
  ctx.shadowColor = 'rgba(20, 8, 2, 0.52)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = heavy ? '#343942' : '#5e3214';
  ctx.fill();
  ctx.restore();

  // Body wood/steel gradient
  drawRoundedRect(ctx, x, y, w, h, 20);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (heavy) {
    g.addColorStop(0, '#6a7485');
    g.addColorStop(0.45, '#464d59');
    g.addColorStop(1, '#262b33');
  } else {
    g.addColorStop(0, '#c47b3b');
    g.addColorStop(0.45, '#8c4b1c');
    g.addColorStop(1, '#542a0c');
  }
  ctx.fillStyle = g;
  ctx.fill();

  // Horizontal lid seam
  const lidY = y + 54;
  ctx.fillStyle = heavy ? '#1d2129' : '#3a1b06';
  ctx.fillRect(x + 4, lidY - 4, w - 8, 9);

  // Subtle plank lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 26);
  ctx.lineTo(x + w - 6, y + 26);
  ctx.moveTo(x + 6, y + 92);
  ctx.lineTo(x + w - 6, y + 92);
  ctx.stroke();

  // Vertical brass/iron straps
  const strapColor = heavy ? '#d4dbea' : '#f2bd3d';
  const strapShade = heavy ? '#6e7787' : '#9c6600';
  [x + 22, x + w - 42].forEach((sx) => {
    const sg = ctx.createLinearGradient(sx, 0, sx + 20, 0);
    sg.addColorStop(0, strapShade);
    sg.addColorStop(0.45, strapColor);
    sg.addColorStop(1, strapShade);
    ctx.fillStyle = sg;
    ctx.fillRect(sx, y + 3, 20, h - 6);
    ctx.strokeStyle = 'rgba(20,10,4,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, y + 3, 20, h - 6);
  });

  // Glowing golden seam peeking through when almost open (hp === 1)
  if (hp === 1) {
    const glow = ctx.createLinearGradient(x, lidY - 12, x, lidY + 12);
    glow.addColorStop(0, 'rgba(255,240,120,0)');
    glow.addColorStop(0.5, 'rgba(255,232,96,0.96)');
    glow.addColorStop(1, 'rgba(255,240,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + 8, lidY - 12, w - 16, 24);
  }

  // Center lock clasp
  const lx = x + w / 2;
  const ly = lidY + 2;
  drawRoundedRect(ctx, lx - 18, ly - 18, 36, 40, 8);
  const lg = ctx.createLinearGradient(0, ly - 18, 0, ly + 22);
  lg.addColorStop(0, '#fff29c');
  lg.addColorStop(0.5, '#f0ad16');
  lg.addColorStop(1, '#9c6000');
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.strokeStyle = '#3d2200';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Keyhole
  ctx.fillStyle = '#331c05';
  ctx.beginPath();
  ctx.arc(lx, ly - 3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(lx - 3, ly, 6, 12);

  // Damage cracks based on missing HP
  const maxHp = heavy ? 3 : 2;
  const dmg = maxHp - hp;
  if (dmg >= 1) {
    ctx.strokeStyle = hp === 1 ? '#fff2a6' : 'rgba(20, 8, 4, 0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 56, y + 18);
    ctx.lineTo(x + 70, y + 40);
    ctx.lineTo(x + 62, y + 58);
    ctx.stroke();
  }
  if (dmg >= 2) {
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x + 116, y + 72);
    ctx.lineTo(x + 100, y + 96);
    ctx.lineTo(x + 118, y + 118);
    ctx.stroke();
  }

  // Glossy rim outline
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.strokeStyle = heavy ? '#14171c' : '#2e1404';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  drawRoundedRect(ctx, x + 14, y + 8, w - 28, 16, 8);
  ctx.fill();
}

export function generateMechanicTextures(scene) {
  // 1. Thin Ice (1 layer frost tile)
  reg(scene, ASSET_KEYS.ice1, 160, 160, (ctx) => {
    drawRoundedRect(ctx, 6, 6, 148, 148, 22);
    const g = ctx.createLinearGradient(0, 0, 160, 160);
    g.addColorStop(0, 'rgba(220, 250, 255, 0.68)');
    g.addColorStop(0.5, 'rgba(130, 222, 255, 0.42)');
    g.addColorStop(1, 'rgba(195, 245, 255, 0.64)');
    ctx.fillStyle = g;
    ctx.fill();

    // Diagonal frost cracks & sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 38);
    ctx.lineTo(66, 20);
    ctx.moveTo(96, 138);
    ctx.lineTo(136, 108);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.moveTo(16, 56);
    ctx.lineTo(56, 16);
    ctx.lineTo(94, 16);
    ctx.lineTo(16, 94);
    ctx.closePath();
    ctx.fill();
  });

  // 2. Thick Double Ice (2 layer crystalline frost)
  reg(scene, ASSET_KEYS.ice2, 160, 160, (ctx) => {
    drawRoundedRect(ctx, 4, 4, 152, 152, 22);
    const g = ctx.createLinearGradient(0, 0, 160, 160);
    g.addColorStop(0, 'rgba(205, 246, 255, 0.94)');
    g.addColorStop(0.45, 'rgba(92, 198, 250, 0.82)');
    g.addColorStop(1, 'rgba(42, 146, 232, 0.9)');
    ctx.fillStyle = g;
    ctx.fill();

    // Raised inner crystal plate
    drawRoundedRect(ctx, 20, 20, 120, 120, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.strokeStyle = '#1360a8';
    ctx.lineWidth = 5;
    drawRoundedRect(ctx, 4, 4, 152, 152, 22);
    ctx.stroke();

    // Bright icy cross sheen
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.moveTo(14, 62);
    ctx.lineTo(62, 14);
    ctx.lineTo(106, 14);
    ctx.lineTo(14, 106);
    ctx.closePath();
    ctx.fill();

    // Tiny icy corner sparkles
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(38, 38, 6, 0, Math.PI * 2);
    ctx.arc(122, 118, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 3. Wooden (user-provided artwork) & Heavy Iron Chests
  const drawWoodenChest = (ctx, hp) => {
    const tex = scene.textures.exists(ASSET_KEYS.woodenChest)
      ? scene.textures.get(ASSET_KEYS.woodenChest)
      : null;
    const src = tex && tex.getSourceImage ? tex.getSourceImage() : null;
    if (!src) {
      drawChest(ctx, false, hp);
      return;
    }

    // Soft grounded shadow matching the board's lighting
    ctx.save();
    ctx.shadowColor = 'rgba(20, 8, 2, 0.48)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(src, 4, 4, 184, 184);
    ctx.restore();

    // Clear feedback on damaged state (hp === 1): warm golden glow along lid seam + crack
    if (hp === 1) {
      ctx.save();
      const glowLeft = ctx.createLinearGradient(12, 76, 12, 102);
      glowLeft.addColorStop(0, 'rgba(255,244,140,0)');
      glowLeft.addColorStop(0.5, 'rgba(255,236,110,0.92)');
      glowLeft.addColorStop(1, 'rgba(255,244,140,0)');
      ctx.fillStyle = glowLeft;
      ctx.fillRect(10, 76, 62, 26);
      ctx.fillRect(120, 76, 62, 26);

      ctx.strokeStyle = '#fff5b8';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(255, 210, 60, 0.9)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(74, 40);
      ctx.lineTo(86, 56);
      ctx.lineTo(79, 72);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 18, 4, 0.72)';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(74, 40);
      ctx.lineTo(86, 56);
      ctx.lineTo(79, 72);
      ctx.stroke();
      ctx.restore();
    }
  };

  reg(scene, ASSET_KEYS.chest2, 192, 192, (ctx) => drawWoodenChest(ctx, 2));
  reg(scene, ASSET_KEYS.chest1, 192, 192, (ctx) => drawWoodenChest(ctx, 1));
  reg(scene, ASSET_KEYS.heavyChest3, 192, 192, (ctx) => drawChest(ctx, true, 3));
  reg(scene, ASSET_KEYS.heavyChest2, 192, 192, (ctx) => drawChest(ctx, true, 2));
  reg(scene, ASSET_KEYS.heavyChest1, 192, 192, (ctx) => drawChest(ctx, true, 1));

  // 4. Golden Royal Crown (drop item)
  reg(scene, ASSET_KEYS.crown, 192, 192, (ctx) => {
    ctx.save();
    ctx.shadowColor = 'rgba(38, 18, 2, 0.52)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.moveTo(26, 146);
    ctx.lineTo(18, 64);
    ctx.lineTo(62, 100);
    ctx.lineTo(96, 36);
    ctx.lineTo(130, 100);
    ctx.lineTo(174, 64);
    ctx.lineTo(166, 146);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 36, 0, 148);
    g.addColorStop(0, '#fff7a8');
    g.addColorStop(0.45, '#ffc619');
    g.addColorStop(1, '#c46f00');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#5c3100';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Base band
    drawRoundedRect(ctx, 26, 128, 140, 26, 10);
    ctx.fillStyle = '#e08e00';
    ctx.fill();
    ctx.strokeStyle = '#5c3100';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Point pearl orbs
    [
      [18, 60],
      [96, 34],
      [174, 60],
    ].forEach(([px, py]) => {
      ctx.fillStyle = '#fff5ad';
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3100';
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    // Tiny inset ruby & sapphire crown gems
    ctx.fillStyle = '#e61938';
    ctx.beginPath();
    ctx.arc(96, 118, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c0612';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#0d88ff';
    ctx.beginPath();
    ctx.arc(54, 128, 7.5, 0, Math.PI * 2);
    ctx.arc(138, 128, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Gloss sheen
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(76, 86, 14, 7, -0.45, 0, Math.PI * 2);
    ctx.fill();
  });

  // 5. Iron Chain Lock overlay
  reg(scene, ASSET_KEYS.lock, 160, 160, (ctx) => {
    const drawChain = (x1, y1, x2, y2) => {
      ctx.strokeStyle = '#242933';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#c4cfdf';
      ctx.lineWidth = 10;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawChain(12, 12, 148, 148);
    drawChain(148, 12, 12, 148);

    // Center lock plate
    ctx.fillStyle = '#3b4252';
    ctx.beginPath();
    ctx.arc(80, 80, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dce4f0';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f2bf3c';
    ctx.beginPath();
    ctx.arc(80, 80, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // 6. Carved Mossy Stone Boulder
  reg(scene, ASSET_KEYS.stone, 192, 192, (ctx) => {
    const pts = [
      [34, 24],
      [158, 22],
      [174, 62],
      [168, 152],
      [134, 174],
      [48, 170],
      [18, 134],
      [22, 54],
    ];
    ctx.save();
    ctx.shadowColor = 'rgba(18, 12, 6, 0.56)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 20, 0, 175);
    g.addColorStop(0, '#9aa1ad');
    g.addColorStop(0.5, '#6e7682');
    g.addColorStop(1, '#414752');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#252930';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner bevel planes
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(42, 34);
    ctx.lineTo(148, 34);
    ctx.lineTo(132, 64);
    ctx.lineTo(54, 62);
    ctx.closePath();
    ctx.fill();

    // Tiny green moss tuft on upper-left shoulder
    ctx.fillStyle = '#48b848';
    ctx.beginPath();
    ctx.arc(46, 38, 16, 0, Math.PI * 2);
    ctx.arc(68, 32, 13, 0, Math.PI * 2);
    ctx.arc(36, 52, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8ef06e';
    ctx.beginPath();
    ctx.arc(48, 32, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // 7. Wild Moss tile overlay
  reg(scene, ASSET_KEYS.moss, 160, 160, (ctx) => {
    drawRoundedRect(ctx, 6, 6, 148, 148, 22);
    const g = ctx.createLinearGradient(0, 0, 160, 160);
    g.addColorStop(0, 'rgba(66, 179, 54, 0.88)');
    g.addColorStop(0.55, 'rgba(38, 133, 38, 0.82)');
    g.addColorStop(1, 'rgba(22, 87, 28, 0.9)');
    ctx.fillStyle = g;
    ctx.fill();

    // Soft organic moss tufts & bright clover dots
    ctx.fillStyle = '#73e05c';
    [
      [34, 34, 18],
      [122, 38, 16],
      [42, 122, 18],
      [118, 118, 20],
      [82, 26, 14],
    ].forEach(([cx, cy, r]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#b4ff8a';
    [
      [36, 30, 6],
      [120, 34, 5],
      [116, 114, 6],
    ].forEach(([cx, cy, r]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    drawRoundedRect(ctx, 6, 6, 148, 148, 22);
    ctx.strokeStyle = '#184d1b';
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  // 8. Golden downward exit chevron (under crown drop columns)
  reg(scene, ASSET_KEYS.exitArrow, 64, 64, (ctx) => {
    ctx.fillStyle = '#ffe55c';
    ctx.strokeStyle = '#5c3100';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(12, 18);
    ctx.lineTo(52, 18);
    ctx.lineTo(32, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 9. Simple padlock icon for locked map level nodes
  reg(scene, ASSET_KEYS.padlock, 64, 64, (ctx) => {
    ctx.strokeStyle = '#52463a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(32, 26, 11, Math.PI, 0, false);
    ctx.stroke();

    drawRoundedRect(ctx, 16, 26, 32, 26, 6);
    ctx.fillStyle = '#695c4e';
    ctx.fill();
    ctx.strokeStyle = '#3b3229';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#302820';
    ctx.beginPath();
    ctx.arc(32, 37, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // 10. Color Bomb (Match 5+ Faceted Rainbow Crystal Sphere)
  reg(scene, ASSET_KEYS.bombColor, 256, 256, (ctx) => {
    const cx = 128;
    const cy = 128;
    const outerR = 96;
    const segs = 12;

    // Soft warm golden outer halo hugging the faceted sphere (transparent edge!)
    const aura = ctx.createRadialGradient(cx, cy, outerR * 0.72, cx, cy, outerR + 24);
    aura.addColorStop(0, 'rgba(255, 224, 130, 0.56)');
    aura.addColorStop(0.55, 'rgba(255, 210, 110, 0.2)');
    aura.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 24, 0, Math.PI * 2);
    ctx.fill();

    // 6 rainbow wedges aligned symmetrically around the dodecagonal crystal sphere
    // Order: Red (top-left), Orange (top), Yellow (top-right), Green (bottom-right), Blue (bottom), Purple (bottom-left)
    const palette = [
      { lit: '#ff8a9b', mid: '#ff2b55', deep: '#ba0c35' }, // 0: Red
      { lit: '#ffc966', mid: '#ff8a14', deep: '#c94c00' }, // 1: Orange
      { lit: '#fff794', mid: '#ffd824', deep: '#c98f00' }, // 2: Yellow
      { lit: '#96ffa6', mid: '#24d452', deep: '#0b7d30' }, // 3: Green
      { lit: '#8be8ff', mid: '#1794ff', deep: '#084bb3' }, // 4: Blue
      { lit: '#e8a3ff', mid: '#b536ff', deep: '#640ca8' }, // 5: Purple
    ];

    const polyRing = (r, angleOffset) => {
      const pts = [];
      for (let i = 0; i < segs; i += 1) {
        const a = -Math.PI * 0.833 + angleOffset + (i * Math.PI * 2) / segs;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      return pts;
    };

    const ringOuter = polyRing(outerR, 0);
    const ringMid = polyRing(outerR * 0.68, Math.PI / segs);
    const ringInner = polyRing(outerR * 0.37, 0);

    // Subtle dark contact drop shadow behind dodecagon
    ctx.save();
    ctx.shadowColor = 'rgba(20, 8, 34, 0.48)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ringOuter.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#291042';
    ctx.fill();
    ctx.restore();

    const fillTri = (a, b, c, color) => {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    // Clip cleanly to the crisp 12-sided geodesic sphere
    ctx.save();
    ctx.beginPath();
    ringOuter.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.clip();

    const centerPt = [cx, cy];

    for (let i = 0; i < segs; i += 1) {
      const next = (i + 1) % segs;
      const prev = (i - 1 + segs) % segs;
      const wedge = palette[Math.floor(i / 2)];
      const alt = i % 2 === 0;

      // Upper-left facing facets receive brighter illumination for true 3D crystal volume
      const isUpper = i <= 4 || i === 11;

      // 1. Center triangular star facets
      fillTri(centerPt, ringInner[i], ringInner[next], isUpper ? wedge.lit : wedge.mid);

      // 2. Inner-to-mid interlocking diamond-cut triangles
      fillTri(ringInner[i], ringInner[next], ringMid[i], alt ? wedge.mid : (isUpper ? wedge.lit : wedge.deep));
      fillTri(ringInner[i], ringMid[prev], ringMid[i], isUpper ? wedge.mid : wedge.deep);

      // 3. Mid-to-outer bevel crown facets
      fillTri(ringMid[i], ringOuter[i], ringOuter[next], alt ? (isUpper ? wedge.lit : wedge.mid) : wedge.mid);
      fillTri(ringMid[i], ringOuter[next], ringMid[next], isUpper ? wedge.mid : wedge.deep);
    }

    // Soft spherical dome glow across upper-left & subtle depth vignette along lower rim
    const sheen = ctx.createRadialGradient(cx - 26, cy - 30, 8, cx, cy, outerR * 1.1);
    sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    sheen.addColorStop(0.8, 'rgba(0,0,0,0)');
    sheen.addColorStop(1, 'rgba(18, 6, 36, 0.28)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);

    // Crisp pearlescent white facet ridge mesh lines (signature look of the reference orb!)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    for (let i = 0; i < segs; i += 1) {
      const next = (i + 1) % segs;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ringInner[i][0], ringInner[i][1]);
      ctx.lineTo(ringMid[i][0], ringMid[i][1]);
      ctx.lineTo(ringOuter[i][0], ringOuter[i][1]);
      ctx.moveTo(ringInner[i][0], ringInner[i][1]);
      ctx.lineTo(ringInner[next][0], ringInner[next][1]);
      ctx.moveTo(ringMid[i][0], ringMid[i][1]);
      ctx.lineTo(ringMid[next][0], ringMid[next][1]);
      ctx.moveTo(ringMid[i][0], ringMid[i][1]);
      ctx.lineTo(ringOuter[next][0], ringOuter[next][1]);
      ctx.stroke();
    }

    ctx.restore();

    // Crisp luminous facet outer edge outline
    ctx.beginPath();
    ringOuter.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Signature crisp 4-point diamond star glints on facet intersections
    const drawOrbSpark = (x, y, r) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#fff2aa';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? r : r * 0.22;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawOrbSpark(ringInner[3][0], ringInner[3][1], 18);
    drawOrbSpark(ringMid[6][0], ringMid[6][1], 14);
    drawOrbSpark(cx + 88, cy - 68, 12);
    drawOrbSpark(cx - 86, cy + 72, 10);
  });

  // 10b. Crisp faceted debris shard for area explosions & smash VFX
  reg(scene, ASSET_KEYS.shard, 40, 40, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(20, 3);
    ctx.lineTo(35, 18);
    ctx.lineTo(24, 37);
    ctx.lineTo(7, 25);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(20, 3);
    ctx.lineTo(35, 18);
    ctx.lineTo(20, 21);
    ctx.closePath();
    ctx.fill();
  });

  // 11. Light beam streak texture (white core, soft glow edges — tinted at runtime)
  reg(scene, ASSET_KEYS.beam, 256, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.24, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 64);
  });

  // 12. Booster Icon: Wooden-handled Mallet / Hammer
  reg(scene, ASSET_KEYS.boosterHammer, 96, 96, (ctx) => {
    ctx.save();
    ctx.translate(48, 48);
    ctx.rotate(-0.65);

    // Handle
    drawRoundedRect(ctx, -6, -4, 12, 48, 5);
    ctx.fillStyle = '#c47b3b';
    ctx.fill();
    ctx.strokeStyle = '#3b1e08';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Golden-steel hammer head
    drawRoundedRect(ctx, -26, -30, 52, 26, 7);
    const hg = ctx.createLinearGradient(0, -30, 0, -4);
    hg.addColorStop(0, '#fff2ad');
    hg.addColorStop(0.45, '#cfd9eb');
    hg.addColorStop(1, '#6f7c94');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = '#242933';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(-20, -26, 40, 6);
    ctx.restore();
  });

  // 13. Booster Icon: Twin Crossing Shuffle Arrows
  reg(scene, ASSET_KEYS.boosterShuffle, 96, 96, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawArrow = (pathFn, color) => {
      ctx.strokeStyle = '#2b190a';
      ctx.lineWidth = 14;
      pathFn();
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      pathFn();
      ctx.stroke();
    };

    drawArrow(() => {
      ctx.beginPath();
      ctx.moveTo(18, 62);
      ctx.bezierCurveTo(42, 62, 50, 34, 72, 34);
      ctx.moveTo(62, 23);
      ctx.lineTo(76, 34);
      ctx.lineTo(62, 45);
    }, '#6ce5ff');

    drawArrow(() => {
      ctx.beginPath();
      ctx.moveTo(18, 34);
      ctx.bezierCurveTo(42, 34, 50, 62, 72, 62);
      ctx.moveTo(62, 51);
      ctx.lineTo(76, 62);
      ctx.lineTo(62, 73);
    }, '#ffe45c');
  });

  // 14. Booster Icon: Free Swap (horizontal opposing arrows)
  reg(scene, ASSET_KEYS.boosterSwap, 96, 96, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawArrow = (pathFn, color) => {
      ctx.strokeStyle = '#2b190a';
      ctx.lineWidth = 14;
      pathFn();
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      pathFn();
      ctx.stroke();
    };

    drawArrow(() => {
      ctx.beginPath();
      ctx.moveTo(20, 34);
      ctx.lineTo(72, 34);
      ctx.moveTo(60, 22);
      ctx.lineTo(74, 34);
      ctx.lineTo(60, 46);
    }, '#7dff9c');

    drawArrow(() => {
      ctx.beginPath();
      ctx.moveTo(76, 62);
      ctx.lineTo(24, 62);
      ctx.moveTo(36, 50);
      ctx.lineTo(22, 62);
      ctx.lineTo(36, 74);
    }, '#ff9ebb');
  });

  // 14b. Booster Icon: Line Laser (cyan prism jewel with glowing dual beam arrows)
  reg(scene, ASSET_KEYS.boosterLineLaser, 96, 96, (ctx) => {
    ctx.save();
    ctx.translate(48, 48);

    // Outer beam glow
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
    glow.addColorStop(0, 'rgba(130, 240, 255, 0.85)');
    glow.addColorStop(0.6, 'rgba(30, 175, 255, 0.25)');
    glow.addColorStop(1, 'rgba(30, 175, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal double laser arrows
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawBeam = (dir) => {
      ctx.strokeStyle = '#1b2b4a';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(dir * 12, 0);
      ctx.lineTo(dir * 38, 0);
      ctx.moveTo(dir * 27, -11);
      ctx.lineTo(dir * 40, 0);
      ctx.lineTo(dir * 27, 11);
      ctx.stroke();

      ctx.strokeStyle = '#9cf5ff';
      ctx.lineWidth = 5.5;
      ctx.stroke();
    };
    drawBeam(-1);
    drawBeam(1);

    // Central faceted diamond crystal
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    const cg = ctx.createLinearGradient(-16, -22, 16, 22);
    cg.addColorStop(0, '#e3fbff');
    cg.addColorStop(0.42, '#2bc4ff');
    cg.addColorStop(1, '#0d53c2');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = '#142a4a';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner bright star gleam
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(4, -4);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // 14c. Booster Icon: Area Bomb (golden-banded jewel bomb with sparkling fuse)
  reg(scene, ASSET_KEYS.boosterBomb, 96, 96, (ctx) => {
    ctx.save();
    ctx.translate(48, 52);

    // Warm explosion glow behind
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 42);
    glow.addColorStop(0, 'rgba(255, 210, 100, 0.7)');
    glow.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();

    // Curved fuse
    ctx.strokeStyle = '#4a280e';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -24);
    ctx.quadraticCurveTo(10, -37, 22, -33);
    ctx.stroke();
    ctx.strokeStyle = '#d9b574';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Spark at fuse tip
    ctx.fillStyle = '#fff59c';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 11 : 4;
      if (i === 0) ctx.moveTo(22 + Math.cos(a) * r, -33 + Math.sin(a) * r);
      else ctx.lineTo(22 + Math.cos(a) * r, -33 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();

    // Collar cap
    drawRoundedRect(ctx, -10, -29, 20, 11, 4);
    ctx.fillStyle = '#f2c14e';
    ctx.fill();
    ctx.strokeStyle = '#3c1f08';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Glossy sphere body
    const bg = ctx.createRadialGradient(-9, -10, 4, 0, 0, 27);
    bg.addColorStop(0, '#ff8e53');
    bg.addColorStop(0.45, '#d62839');
    bg.addColorStop(1, '#580c24');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d0814';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Gold equatorial band
    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 2, 23, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-9, -10, 7, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 14d. Shop Icon: Royal Market Awning / Gold Coin Pouch
  reg(scene, ASSET_KEYS.iconShop, 96, 96, (ctx) => {
    ctx.save();
    ctx.translate(48, 48);

    // Base shop body
    drawRoundedRect(ctx, -30, -8, 60, 38, 7);
    const bodyG = ctx.createLinearGradient(0, -8, 0, 30);
    bodyG.addColorStop(0, '#f5deb3');
    bodyG.addColorStop(1, '#d1a366');
    ctx.fillStyle = bodyG;
    ctx.fill();
    ctx.strokeStyle = '#47250b';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Arched door / window
    drawRoundedRect(ctx, -10, 4, 20, 26, 6);
    ctx.fillStyle = '#6f3c16';
    ctx.fill();
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Ruby diamond sign above door
    ctx.fillStyle = '#ff4b72';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(6, 17);
    ctx.lineTo(0, 24);
    ctx.lineTo(-6, 17);
    ctx.closePath();
    ctx.fill();

    // Striped red & cream market awning
    const stripes = 5;
    const sw = 72 / stripes;
    for (let i = 0; i < stripes; i += 1) {
      const sx = -36 + i * sw;
      ctx.fillStyle = i % 2 === 0 ? '#d93838' : '#fff7e6';
      ctx.beginPath();
      ctx.moveTo(sx + (i === 0 ? 6 : 0), -26);
      ctx.lineTo(sx + sw - (i === stripes - 1 ? 6 : 0), -26);
      ctx.lineTo(sx + sw, -8);
      ctx.arc(sx + sw / 2, -8, sw / 2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#47250b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Gold top trim
    drawRoundedRect(ctx, -32, -31, 64, 9, 4);
    ctx.fillStyle = '#ffd55c';
    ctx.fill();
    ctx.strokeStyle = '#47250b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();
  });

  // 15. Lives Heart Icon (glossy ruby heart with dark crimson rim & specular highlight)
  reg(scene, ASSET_KEYS.heart, 96, 96, (ctx) => {
    const drawHeartPath = () => {
      ctx.beginPath();
      ctx.moveTo(48, 84);
      ctx.bezierCurveTo(45, 81, 10, 56, 10, 32);
      ctx.bezierCurveTo(10, 15, 24, 8, 36, 12);
      ctx.bezierCurveTo(42, 14, 46, 19, 48, 25);
      ctx.bezierCurveTo(50, 19, 54, 14, 60, 12);
      ctx.bezierCurveTo(72, 8, 86, 15, 86, 32);
      ctx.bezierCurveTo(86, 56, 51, 81, 48, 84);
      ctx.closePath();
    };

    ctx.save();
    ctx.shadowColor = 'rgba(40, 4, 10, 0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    drawHeartPath();
    ctx.fillStyle = '#8e0b22';
    ctx.fill();
    ctx.restore();

    drawHeartPath();
    const g = ctx.createRadialGradient(36, 28, 6, 48, 46, 46);
    g.addColorStop(0, '#ff809a');
    g.addColorStop(0.28, '#f52047');
    g.addColorStop(0.75, '#c40c2b');
    g.addColorStop(1, '#75041a');
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = '#520210';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner soft sheen
    ctx.save();
    ctx.translate(29, 28);
    ctx.rotate(-0.55);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 232, 240, 0.85)';
    ctx.beginPath();
    ctx.arc(23, 41, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
}
