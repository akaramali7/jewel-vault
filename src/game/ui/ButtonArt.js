import { FONTS } from '../config/gameConfig.js';
import { fitText } from '../i18n/index.js';

/**
 * Shared cartoon wooden, emerald, and gold button drawing helpers
 * matching the crisp beveled style of the reference header and map UI.
 */

export const BUTTON_PALETTES = {
  wood: {
    outline: 0x3e1e08,
    ledge: 0x623112,
    top: 0xc98241,
    bot: 0x8d4e1f,
    innerRim: 0xffe2b0,
    innerRimAlpha: 0.48,
    gloss: 0xffedd0,
    glossAlpha: 0.25,
    grain: 0x6b3812,
  },
  emerald: {
    outline: 0x3e1e08,
    ring: 0xf4c754,
    ledge: 0x135428,
    top: 0x37ae5d,
    bot: 0x1b6f37,
    innerRim: 0xbefad0,
    innerRimAlpha: 0.36,
    gloss: 0xffffff,
    glossAlpha: 0.26,
  },
  gold: {
    outline: 0x442108,
    ledge: 0xb86c0a,
    top: 0xffe775,
    bot: 0xeea31b,
    innerRim: 0xfff8d0,
    innerRimAlpha: 0.68,
    gloss: 0xffffff,
    glossAlpha: 0.42,
  },
  greenPlay: {
    outline: 0x1c4a1d,
    ledge: 0x0f5d29,
    top: 0x57e872,
    bot: 0x1ea341,
    innerRim: 0xd2ffda,
    innerRimAlpha: 0.48,
    gloss: 0xffffff,
    glossAlpha: 0.36,
  },
};

export function drawBevelButton(g, w, h, radius, palette = BUTTON_PALETTES.wood, opts = {}) {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw, hh);
  const shadowY = opts.shadowY ?? 4;
  const lip = opts.lip ?? 3.5;
  const strokeW = opts.strokeW ?? 3;

  // Drop shadow
  g.fillStyle(0x211004, 0.38);
  g.fillRoundedRect(-hw, -hh + shadowY, w, h + lip * 0.6, r);

  // Dark espresso outer outline (including bottom 3D thickness)
  g.fillStyle(palette.outline, 1);
  g.fillRoundedRect(-hw, -hh, w, h + lip, r);

  // Optional gold trim ring (e.g. emerald Daily button)
  if (palette.ring !== undefined) {
    g.fillStyle(palette.ring, 1);
    g.fillRoundedRect(-hw + strokeW, -hh + strokeW, w - strokeW * 2, h - strokeW * 2 + lip * 0.5, Math.max(4, r - strokeW));
    g.fillStyle(palette.outline, 0.9);
    g.fillRoundedRect(-hw + strokeW + 2, -hh + strokeW + 2, w - (strokeW + 2) * 2, h - (strokeW + 2) * 2 + lip * 0.3, Math.max(4, r - strokeW - 2));
  }

  const inset = palette.ring !== undefined ? strokeW + 3 : strokeW;
  const iw = w - inset * 2;
  const ih = h - inset * 2;
  const ir = Math.max(4, r - inset);

  // Bottom 3D bevel ledge
  g.fillStyle(palette.ledge, 1);
  g.fillRoundedRect(-hw + inset, -hh + inset + lip * 0.65, iw, ih, ir);

  // Main glossy gradient face
  g.fillGradientStyle(palette.top, palette.top, palette.bot, palette.bot, 1);
  g.fillRoundedRect(-hw + inset, -hh + inset, iw, ih, ir);

  // Optional subtle wood grain lines
  if (palette.grain !== undefined && w >= 72) {
    g.lineStyle(1.4, palette.grain, 0.2);
    g.lineBetween(-hw + inset + 12, hh * 0.24, hw - inset - 12, hh * 0.24);
    if (w >= 180) {
      g.lineBetween(-hw + inset + 24, -hh * 0.16, hw - inset - 40, -hh * 0.16);
    }
  }

  // Inner soft highlight rim
  g.lineStyle(1.8, palette.innerRim, palette.innerRimAlpha);
  g.strokeRoundedRect(-hw + inset + 1, -hh + inset + 1, iw - 2, ih - 2, Math.max(3, ir - 1));

  // Crisp top specular strip
  const glossPad = Math.max(6, ir * 0.55);
  const glossW = Math.max(12, iw - glossPad * 2);
  const glossH = Math.max(7, Math.round(ih * 0.28));
  g.fillStyle(palette.gloss, palette.glossAlpha);
  g.fillRoundedRect(-glossW / 2, -hh + inset + 3, glossW, glossH, Math.min(glossH / 2, ir));
}

export function drawNotchedPlaque(g, w, h, palette = BUTTON_PALETTES.wood) {
  const hw = w / 2;
  const hh = h / 2;
  const tip = 20;
  const ch = 12;

  const trace = (pad, oy) => {
    const x = hw + pad;
    const y = hh + pad;
    const t = tip + pad * 0.4;
    const c = ch + pad * 0.2;
    g.beginPath();
    g.moveTo(-x + t, -y + oy);
    g.lineTo(x - t, -y + oy);
    g.lineTo(x - t * 0.62, -y + c + oy);
    g.lineTo(x, oy);
    g.lineTo(x - t * 0.62, y - c + oy);
    g.lineTo(x - t, y + oy);
    g.lineTo(-x + t, y + oy);
    g.lineTo(-x + t * 0.62, y - c + oy);
    g.lineTo(-x, oy);
    g.lineTo(-x + t * 0.62, -y + c + oy);
    g.closePath();
  };

  // Ambient shadow
  g.fillStyle(0x211004, 0.36);
  trace(1, 7);
  g.fillPath();

  // Outer espresso border + 3D bottom lip
  g.fillStyle(palette.outline, 1);
  trace(0, 4);
  g.fillPath();
  trace(0, 0);
  g.fillPath();

  // Lower bevel ledge
  g.fillStyle(palette.ledge, 1);
  trace(-4, 2);
  g.fillPath();

  // Main warm oak face
  g.fillGradientStyle(palette.top, palette.top, palette.bot, palette.bot, 1);
  trace(-4.5, -1);
  g.fillPath();

  // Inner wood groove lines
  g.lineStyle(1.6, palette.grain, 0.26);
  g.lineBetween(-hw + 32, -9, hw - 32, -9);
  g.lineBetween(-hw + 24, 11, hw - 24, 11);

  // Inner cream bevel rim
  g.lineStyle(2, palette.innerRim, 0.48);
  trace(-5.5, -1);
  g.strokePath();

  // Gloss strip along upper face
  g.fillStyle(palette.gloss, 0.24);
  g.fillRoundedRect(-hw + 30, -hh + 8, w - 60, 12, 6);

  // Corner brass rivets
  [-hw + 24, hw - 24].forEach((rx) => {
    g.fillStyle(palette.outline, 0.9);
    g.fillCircle(rx, -1, 5.2);
    g.fillStyle(0xf2cb82, 1);
    g.fillCircle(rx - 0.5, -1.6, 3.2);
  });
}

export function drawBackArrowIcon(g) {
  g.fillStyle(0x3e1e08, 0.95);
  g.beginPath();
  g.moveTo(-16, 1.5);
  g.lineTo(-1, -12.5);
  g.lineTo(-1, -5.5);
  g.lineTo(15, -5.5);
  g.lineTo(15, 8.5);
  g.lineTo(-1, 8.5);
  g.lineTo(-1, 15.5);
  g.closePath();
  g.fillPath();

  g.fillStyle(0xfff9ea, 1);
  g.beginPath();
  g.moveTo(-15, -1);
  g.lineTo(-1, -13);
  g.lineTo(-1, -6);
  g.lineTo(14, -6);
  g.lineTo(14, 4);
  g.lineTo(-1, 4);
  g.lineTo(-1, 11);
  g.closePath();
  g.fillPath();
  g.lineStyle(2.4, 0x3e1e08, 0.95);
  g.strokePath();
}

export function drawNoteIcon(g, muted = false) {
  const col = muted ? 0xdbc5a8 : 0xfff9ea;
  const stroke = 0x3e1e08;
  g.fillStyle(stroke, 0.92);
  g.fillEllipse(-6, 9, 12, 9.5);
  g.fillEllipse(7, 6.5, 12, 9.5);
  g.fillRoundedRect(-2.5, -11, 5.5, 20, 2);
  g.fillRoundedRect(10.5, -13.5, 5.5, 20, 2);

  g.fillStyle(col, 1);
  g.fillEllipse(-6, 7.5, 9.5, 7);
  g.fillEllipse(7, 5, 9.5, 7);
  g.fillRoundedRect(-1.5, -10.5, 3.6, 18, 1.5);
  g.fillRoundedRect(11.5, -13, 3.6, 18, 1.5);
  g.lineStyle(5.8, stroke, 0.92);
  g.lineBetween(-1, -10, 14, -12.8);
  g.lineStyle(3.4, col, 1);
  g.lineBetween(-1, -10, 14, -12.8);

  if (muted) {
    g.lineStyle(5, 0x3e1e08, 0.9);
    g.lineBetween(-12, 11, 12, -10);
    g.lineStyle(3, 0xff6b6b, 1);
    g.lineBetween(-12, 11, 12, -10);
  }
}

export function drawSpeakerIcon(g, muted = false) {
  const stroke = 0x3e1e08;
  const col = muted ? 0xdbc5a8 : 0xfff9ea;

  // Outline body
  g.fillStyle(stroke, 0.94);
  g.fillRoundedRect(-13, -6.5, 9, 13, 2);
  g.fillTriangle(-7, -6.5, 3, -13.5, 3, 13.5);

  // Cream body
  g.fillStyle(col, 1);
  g.fillRoundedRect(-11.5, -5, 6.5, 10, 1.5);
  g.fillTriangle(-6, -5, 1.5, -11.5, 1.5, 11.5);

  if (muted) {
    g.lineStyle(5, stroke, 0.92);
    g.lineBetween(5.5, -5.5, 13.5, 5.5);
    g.lineBetween(13.5, -5.5, 5.5, 5.5);
    g.lineStyle(2.8, 0xff6b6b, 1);
    g.lineBetween(5.5, -5.5, 13.5, 5.5);
    g.lineBetween(13.5, -5.5, 5.5, 5.5);
  } else {
    g.lineStyle(4.2, stroke, 0.85);
    g.beginPath();
    g.arc(3.5, 0, 6.2, -0.78, 0.78);
    g.strokePath();
    g.beginPath();
    g.arc(3.5, 0, 10.8, -0.72, 0.72);
    g.strokePath();

    g.lineStyle(2.3, col, 1);
    g.beginPath();
    g.arc(3.5, 0, 6.2, -0.78, 0.78);
    g.strokePath();
    g.beginPath();
    g.arc(3.5, 0, 10.8, -0.72, 0.72);
    g.strokePath();
  }
}

export function drawGearIcon(g, holeColor = 0xa9652d) {
  const stroke = 0x3e1e08;
  g.fillStyle(stroke, 0.95);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    g.fillCircle(Math.cos(a) * 11, Math.sin(a) * 11, 4.4);
  }
  g.fillCircle(0, 0, 11.2);

  g.fillStyle(0xfff9ea, 1);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    g.fillCircle(Math.cos(a) * 10.8, Math.sin(a) * 10.8, 3);
  }
  g.fillCircle(0, 0, 9.4);

  g.fillStyle(stroke, 0.92);
  g.fillCircle(0, 0, 5.2);
  g.fillStyle(holeColor, 1);
  g.fillCircle(0, 0, 3.6);
}

export function drawCartIcon(g) {
  const stroke = 0x5c3008;
  g.lineStyle(4.2, stroke, 0.95);
  g.beginPath();
  g.moveTo(-13, -9);
  g.lineTo(-8.5, -9);
  g.lineTo(-5, 4);
  g.lineTo(10, 4);
  g.lineTo(13, -6);
  g.lineTo(-7.5, -6);
  g.strokePath();

  // Basket fill
  g.fillStyle(0xfff9ea, 1);
  g.beginPath();
  g.moveTo(-7, -5.5);
  g.lineTo(12, -5.5);
  g.lineTo(9.5, 3.5);
  g.lineTo(-4.5, 3.5);
  g.closePath();
  g.fillPath();

  // Crisp gold/brown inner lines
  g.lineStyle(1.8, stroke, 0.92);
  g.beginPath();
  g.moveTo(-7, -5.5);
  g.lineTo(12, -5.5);
  g.lineTo(9.5, 3.5);
  g.lineTo(-4.5, 3.5);
  g.closePath();
  g.strokePath();
  g.lineBetween(-1, -5, -0.5, 3);
  g.lineBetween(5, -5, 4.5, 3);

  // Handle + lower bar
  g.lineStyle(2.5, 0xfff9ea, 1);
  g.beginPath();
  g.moveTo(-12.5, -9);
  g.lineTo(-8.5, -9);
  g.lineTo(-5.5, 5);
  g.strokePath();

  // Wheels
  [-4, 8].forEach((wx) => {
    g.fillStyle(stroke, 1);
    g.fillCircle(wx, 8.8, 3.3);
    g.fillStyle(0xffe173, 1);
    g.fillCircle(wx, 8.8, 1.8);
  });
}

export function drawFlameIcon(g) {
  // Outer flame
  g.fillStyle(0x3e1e08, 0.92);
  g.beginPath();
  g.moveTo(0, -13);
  g.lineTo(7.5, -3);
  g.lineTo(10, 4.5);
  g.lineTo(6.5, 11.5);
  g.lineTo(0, 13.5);
  g.lineTo(-6.5, 11.5);
  g.lineTo(-10, 4.5);
  g.lineTo(-7, -2);
  g.closePath();
  g.fillPath();

  g.fillStyle(0xff6b1c, 1);
  g.beginPath();
  g.moveTo(0, -11.5);
  g.lineTo(6.2, -2);
  g.lineTo(8.5, 4.5);
  g.lineTo(5.5, 10.2);
  g.lineTo(0, 12);
  g.lineTo(-5.5, 10.2);
  g.lineTo(-8.5, 4.5);
  g.lineTo(-5.8, -1.5);
  g.closePath();
  g.fillPath();

  // Warm inner core
  g.fillStyle(0xffd745, 1);
  g.beginPath();
  g.moveTo(0, -3.5);
  g.lineTo(4.5, 4);
  g.lineTo(2.8, 9.5);
  g.lineTo(0, 10.5);
  g.lineTo(-2.8, 9.5);
  g.lineTo(-4.5, 4);
  g.closePath();
  g.fillPath();
}

export function drawCheckIcon(g) {
  g.lineStyle(6.2, 0x0f4722, 0.95);
  g.beginPath();
  g.moveTo(-8, 0.5);
  g.lineTo(-2.5, 6);
  g.lineTo(8.5, -6);
  g.strokePath();

  g.lineStyle(3.2, 0x6dff86, 1);
  g.beginPath();
  g.moveTo(-8, 0.5);
  g.lineTo(-2.5, 6);
  g.lineTo(8.5, -6);
  g.strokePath();
}

export function drawClockIcon(g) {
  g.fillStyle(0xb92c25, 1);
  g.fillCircle(0, 0, 7.2);
  g.fillStyle(0xfff9ee, 1);
  g.fillCircle(0, 0, 5.2);
  g.lineStyle(1.6, 0x3e1e08, 1);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -3.4);
  g.moveTo(0, 0);
  g.lineTo(2.8, 1.5);
  g.strokePath();
}

export function createStarMedallion(scene, x, y, radius = 24) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();

  // Outer shadow + brown border
  g.fillStyle(0x2d1407, 0.5);
  g.fillCircle(0, 2.5, radius + 1.5);
  g.fillStyle(0x452008, 1);
  g.fillCircle(0, 0, radius + 1.5);

  // Glossy golden coin body
  g.fillGradientStyle(0xffeb7a, 0xffeb7a, 0xd88812, 0xd88812, 1);
  g.fillCircle(0, 0, radius - 1.5);
  g.lineStyle(2, 0xfff8cf, 0.72);
  g.strokeCircle(0, 0, radius - 4);

  // Raised 5-point gold star
  const pts = [];
  const outer = radius * 0.62;
  const inner = radius * 0.29;
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? outer : inner;
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
  }
  g.fillStyle(0x8c4709, 0.9);
  g.fillPoints(pts.map((p) => ({ x: p.x, y: p.y + 1.2 })), true);
  g.fillStyle(0xffe75a, 1);
  g.fillPoints(pts, true);
  g.lineStyle(1.8, 0x8c4709, 0.9);
  g.strokePoints(pts, true);
  c.add(g);
  return c;
}

export function createNewBadge(scene, x, y, labelStr) {
  const c = scene.add.container(x, y);
  c.setAngle(12);
  const txt = scene.add
    .text(0, 0, labelStr, {
      fontFamily: FONTS.ui,
      fontSize: '12px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#6c100a',
      strokeThickness: 2.5,
    })
    .setOrigin(0.5);
  fitText(txt, 46, 9);

  const bw = Math.max(42, txt.width + 14);
  const bh = 20;
  const bg = scene.add.graphics();
  bg.fillStyle(0x3a0806, 0.48);
  bg.fillRoundedRect(-bw / 2, -bh / 2 + 2, bw, bh, 7);
  bg.fillStyle(0x6e120d, 1);
  bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 7);
  bg.fillGradientStyle(0xff5245, 0xff5245, 0xc92018, 0xc92018, 1);
  bg.fillRoundedRect(-bw / 2 + 1.5, -bh / 2 + 1.5, bw - 3, bh - 3, 6);
  bg.lineStyle(1.4, 0xffece8, 0.85);
  bg.strokeRoundedRect(-bw / 2 + 1.5, -bh / 2 + 1.5, bw - 3, bh - 3, 6);
  c.add([bg, txt]);
  return c;
}
