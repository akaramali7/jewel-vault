import { ASSET_KEYS, JEWEL_TYPES } from '../config/gameConfig.js';
import { generateMechanicTextures } from './MechanicArt.js';

const TEX_SIZE = 256;
const HALF = TEX_SIZE / 2;

function hexToCss(hex, alpha = 1) {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Traces a regular polygon with smoothly rounded vertices for authentic glass-gem silhouettes.
 */
function traceRoundedPoly(ctx, pts, cornerRadius) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y) || 1;
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l2 = Math.hypot(v2x, v2y) || 1;

    const r = Math.min(cornerRadius, l1 * 0.32, l2 * 0.32);
    const sx = curr[0] + (v1x / l1) * r;
    const sy = curr[1] + (v1y / l1) * r;
    const ex = curr[0] + (v2x / l2) * r;
    const ey = curr[1] + (v2y / l2) * r;

    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(curr[0], curr[1], ex, ey);
  }
  ctx.closePath();
}

function getPolygonPoints(cx, cy, radius, sides, startAngleRad) {
  const pts = [];
  for (let i = 0; i < sides; i += 1) {
    const a = startAngleRad + (i * Math.PI * 2) / sides;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

function scalePts(pts, cx, cy, s) {
  return pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);
}

function drawStarGlint(ctx, x, y, outerR, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const innerR = outerR * 0.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

/* =========================================================
 * 1. RED CIRCLE — glossy ruby-magenta cabochon disc with deep circular recessed center
 *    Matches top-center gem in reference image.
 * ======================================================= */
function drawRedCircle(ctx, jewel) {
  const cx = HALF;
  const cy = HALF;
  const outerR = 104;
  const innerR = 54;

  // Grounded soft shadow
  ctx.save();
  ctx.shadowColor = 'rgba(42, 4, 14, 0.52)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = hexToCss(jewel.deepHex);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.clip();

  // Outer glossy torus gradient (bright hot crimson-pink with rich magenta top highlight)
  const ringGrad = ctx.createRadialGradient(cx - 8, cy - 18, innerR - 4, cx, cy, outerR + 6);
  ringGrad.addColorStop(0, '#a30620');
  ringGrad.addColorStop(0.28, '#e80e3e');
  ringGrad.addColorStop(0.62, '#ff2658');
  ringGrad.addColorStop(0.86, '#ff1240');
  ringGrad.addColorStop(1, '#c4062b');
  ctx.fillStyle = ringGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Bright pink luminous rim band on lower-right curve
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 130, 175, 0.65)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 14, 0.25, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();

  // Soft glossy upper-magenta crescent
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 165, 225, 0.72)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 12, -Math.PI * 0.72, -Math.PI * 0.08);
  ctx.stroke();
  ctx.restore();

  // Subtle internal ring ridge highlights (gives thick liquid-glass donut depth)
  ctx.strokeStyle = 'rgba(255, 80, 128, 0.42)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Dark recessed circular groove around inner window
  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#5c0211';
  ctx.fill();

  // Deep ruby-red recessed inner dome
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(cx, cy - innerR, cx, cy + innerR);
  innerGrad.addColorStop(0, '#c40a20');
  innerGrad.addColorStop(0.45, '#8c0512');
  innerGrad.addColorStop(1, '#57020a');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

  // Curved glass dome reflection inside upper half of the center well
  ctx.fillStyle = 'rgba(255, 92, 118, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy - 26, 56, 30, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Bright red inner rim reflection along bottom of center well
  ctx.strokeStyle = 'rgba(255, 88, 125, 0.65)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR - 3, 0.35, Math.PI - 0.35);
  ctx.stroke();

  ctx.restore();

  // Crisp glossy white arc highlight along TOP-RIGHT outer rim (exact reference signature!)
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 11, -1.25, -0.58);
  ctx.stroke();
  ctx.restore();

  // Crisp glossy white arc highlight along LOWER-LEFT outer bevel
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 24, 1.85, 2.38);
  ctx.stroke();
  ctx.restore();

  // Small crisp secondary top-left sheen
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 225, 240, 0.72)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 20, -2.55, -1.95);
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Thin crisp dark outline matching reference ink edge
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = hexToCss(jewel.rimHex, 0.92);
  ctx.lineWidth = 4.5;
  ctx.stroke();
}

/* =========================================================
 * 2. ORANGE-RED PENTAGON — flat top, pointing straight down
 *    Matches top-left gem in reference image.
 * ======================================================= */
function drawOrangePentagon(ctx, jewel) {
  const cx = HALF;
  const cy = HALF - 4;
  const outer = getPolygonPoints(cx, cy, 108, 5, Math.PI / 2); // Vertex 0 straight down!
  const inner = scalePts(outer, cx, cy, 0.56);

  ctx.save();
  ctx.shadowColor = 'rgba(42, 10, 2, 0.54)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 9;
  traceRoundedPoly(ctx, outer, 16);
  ctx.fillStyle = hexToCss(jewel.deepHex);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedPoly(ctx, outer, 16);
  ctx.clip();

  // Bright fiery red-orange outer base
  const baseGrad = ctx.createLinearGradient(cx - 80, cy - 88, cx + 80, cy + 98);
  baseGrad.addColorStop(0, '#ff3a0f');
  baseGrad.addColorStop(0.5, '#ff5c1a');
  baseGrad.addColorStop(1, '#ff3405');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // 5 crown bevel facets with sharp light contrast matching image
  const facetColors = [
    'rgba(255, 130, 50, 0.55)',  // bottom-left
    'rgba(255, 65, 18, 0.4)',    // left
    'rgba(255, 125, 65, 0.55)',  // top
    'rgba(255, 175, 105, 0.48)', // right (lit)
    'rgba(235, 42, 5, 0.45)',    // bottom-right
  ];
  for (let i = 0; i < 5; i += 1) {
    const next = (i + 1) % 5;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(outer[next][0], outer[next][1]);
    ctx.lineTo(inner[next][0], inner[next][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fillStyle = facetColors[i];
    ctx.fill();

    // Glowing corner bevel notch ridges connecting outer vertex -> inner vertex
    ctx.strokeStyle = 'rgba(255, 228, 175, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.stroke();

    // Crisp micro cut notch highlight near inner corners
    const mx = outer[i][0] * 0.42 + inner[i][0] * 0.58;
    const my = outer[i][1] * 0.42 + inner[i][1] * 0.58;
    ctx.fillStyle = 'rgba(255, 240, 210, 0.6)';
    ctx.beginPath();
    ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep translucent red-amber recessed pentagon center window
  ctx.save();
  traceRoundedPoly(ctx, inner, 9);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(cx, cy - 60, cx, cy + 62);
  innerGrad.addColorStop(0, '#5e0a00');
  innerGrad.addColorStop(0.55, '#9e1402');
  innerGrad.addColorStop(1, '#d92804');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Glossy curved interior band (signature glass depth in reference image)
  ctx.fillStyle = 'rgba(255, 110, 48, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 28, 66, 30, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Sharp dark groove around inner pentagon window
  traceRoundedPoly(ctx, inner, 9);
  ctx.strokeStyle = '#570a01';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Signature bold crisp white specular slash along TOP-RIGHT bevel!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx + 12, cy - 86);
  ctx.lineTo(cx + 58, cy - 84);
  ctx.lineTo(cx + 42, cy - 48);
  ctx.lineTo(cx + 2, cy - 52);
  ctx.closePath();
  ctx.fill();

  // Secondary thin white rim gleam along left edge
  ctx.strokeStyle = 'rgba(255, 240, 225, 0.85)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 88, cy - 10);
  ctx.lineTo(cx - 66, cy - 66);
  ctx.stroke();

  // Crisp bright orange glint at bottom tip
  drawStarGlint(ctx, cx, cy + 72, 16, 0.72);

  ctx.restore();

  traceRoundedPoly(ctx, outer, 16);
  ctx.strokeStyle = hexToCss(jewel.rimHex, 0.92);
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* =========================================================
 * 3. BLUE SQUARE — upright rounded-corner faceted sapphire square
 *    Matches top-right gem in reference image.
 * ======================================================= */
function drawBlueSquare(ctx, jewel) {
  const cx = HALF;
  const cy = HALF;
  const half = 88;
  const outer = [
    [cx - half, cy - half],
    [cx + half, cy - half],
    [cx + half, cy + half],
    [cx - half, cy + half],
  ];
  const inner = scalePts(outer, cx, cy, 0.56);

  ctx.save();
  ctx.shadowColor = 'rgba(3, 18, 48, 0.54)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 9;
  traceRoundedPoly(ctx, outer, 18);
  ctx.fillStyle = hexToCss(jewel.deepHex);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedPoly(ctx, outer, 18);
  ctx.clip();

  // Electric sapphire-azure outer bevel base
  const baseGrad = ctx.createLinearGradient(cx - 88, cy - 88, cx + 88, cy + 88);
  baseGrad.addColorStop(0, '#0a70f5');
  baseGrad.addColorStop(0.55, '#0a9cff');
  baseGrad.addColorStop(1, '#1be4ff');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // 4 distinct bevel crown facets matching photo light direction
  const facetFills = [
    'rgba(24, 148, 255, 0.65)',  // top
    'rgba(4, 98, 224, 0.52)',    // right
    'rgba(46, 238, 255, 0.85)',  // bottom (luminous cyan refraction!)
    'rgba(10, 118, 245, 0.58)',  // left
  ];
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(outer[next][0], outer[next][1]);
    ctx.lineTo(inner[next][0], inner[next][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fillStyle = facetFills[i];
    ctx.fill();

    // Bright cyan glowing diagonal corner bevel lines
    ctx.strokeStyle = i >= 2 ? 'rgba(180, 252, 255, 0.92)' : 'rgba(140, 226, 255, 0.78)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.stroke();
  }

  // Deep translucent cobalt recessed square center window
  ctx.save();
  traceRoundedPoly(ctx, inner, 9);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(cx - 48, cy - 48, cx + 48, cy + 52);
  innerGrad.addColorStop(0, '#021b63');
  innerGrad.addColorStop(0.55, '#073dab');
  innerGrad.addColorStop(1, '#1270ed');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Curved glossy blue refraction wave across bottom of center window
  ctx.fillStyle = 'rgba(72, 188, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy + 32, 62, 26, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  traceRoundedPoly(ctx, inner, 9);
  ctx.strokeStyle = '#032066';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Signature glossy white specular slash along top-left & top edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy - 82);
  ctx.lineTo(cx + 28, cy - 82);
  ctx.lineTo(cx + 14, cy - 60);
  ctx.lineTo(cx - 56, cy - 60);
  ctx.closePath();
  ctx.fill();

  // Bright cyan-white diagonal streak on left bottom corner
  ctx.strokeStyle = 'rgba(215, 252, 255, 0.9)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy + 72);
  ctx.lineTo(cx + 58, cy + 72);
  ctx.stroke();

  drawStarGlint(ctx, cx - 44, cy - 66, 17, 0.92);
  drawStarGlint(ctx, cx + 52, cy + 58, 13, 0.8);

  ctx.restore();

  traceRoundedPoly(ctx, outer, 18);
  ctx.strokeStyle = hexToCss(jewel.rimHex, 0.92);
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* =========================================================
 * 4. YELLOW HEXAGON — golden translucent faceted hexagon
 *    Matches bottom-left gem in reference image.
 * ======================================================= */
function drawYellowHexagon(ctx, jewel) {
  const cx = HALF;
  const cy = HALF;
  const outer = getPolygonPoints(cx, cy, 104, 6, 0); // Flat-top crisp hexagon!
  const inner = scalePts(outer, cx, cy, 0.59);

  ctx.save();
  ctx.shadowColor = 'rgba(42, 24, 2, 0.52)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 9;
  traceRoundedPoly(ctx, outer, 16);
  ctx.fillStyle = hexToCss(jewel.deepHex);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedPoly(ctx, outer, 16);
  ctx.clip();

  // Radiant golden-lemon outer body
  const baseGrad = ctx.createLinearGradient(cx - 88, cy - 88, cx + 88, cy + 92);
  baseGrad.addColorStop(0, '#ffd419');
  baseGrad.addColorStop(0.5, '#ffb700');
  baseGrad.addColorStop(1, '#fff024');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // 6 crown bevel facets
  const facetCols = [
    'rgba(255, 244, 64, 0.72)',   // bottom-right (bright glow)
    'rgba(255, 232, 42, 0.78)',   // bottom
    'rgba(245, 166, 0, 0.58)',    // bottom-left
    'rgba(255, 198, 12, 0.55)',   // top-left
    'rgba(255, 238, 118, 0.65)',  // top
    'rgba(248, 184, 0, 0.52)',    // top-right
  ];
  for (let i = 0; i < 6; i += 1) {
    const next = (i + 1) % 6;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(outer[next][0], outer[next][1]);
    ctx.lineTo(inner[next][0], inner[next][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fillStyle = facetCols[i];
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 252, 185, 0.78)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.stroke();
  }

  // Warm deep translucent amber-honey rounded center window
  ctx.save();
  traceRoundedPoly(ctx, inner, 24);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(cx, cy - 60, cx, cy + 62);
  innerGrad.addColorStop(0, '#4f2f00');
  innerGrad.addColorStop(0.5, '#8c5d00');
  innerGrad.addColorStop(1, '#e6b200');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Smooth liquid-glass reflection wave across lower half of center window
  ctx.fillStyle = 'rgba(255, 224, 72, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 28, 64, 28, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  traceRoundedPoly(ctx, inner, 24);
  ctx.strokeStyle = '#5c3800';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Signature crisp white specular slash along top edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 85);
  ctx.lineTo(cx + 42, cy - 85);
  ctx.lineTo(cx + 32, cy - 64);
  ctx.lineTo(cx - 18, cy - 64);
  ctx.closePath();
  ctx.fill();

  // Lower-right bright lemon rim streak
  ctx.strokeStyle = 'rgba(255, 255, 200, 0.85)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy + 80);
  ctx.lineTo(cx + 38, cy + 80);
  ctx.stroke();

  drawStarGlint(ctx, cx + 18, cy - 72, 16, 0.9);
  drawStarGlint(ctx, cx - 50, cy + 48, 12, 0.72);

  ctx.restore();

  traceRoundedPoly(ctx, outer, 16);
  ctx.strokeStyle = hexToCss(jewel.rimHex, 0.92);
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* =========================================================
 * 5. GREEN TRIANGLE — flat top, pointing straight down
 *    Matches bottom-right gem in reference image.
 * ======================================================= */
function drawGreenTriangle(ctx, jewel) {
  const cx = HALF;
  const cy = HALF - 10;
  // Wide equilateral triangle pointing straight down (flat top!)
  const outer = [
    [cx - 104, cy - 68],
    [cx + 104, cy - 68],
    [cx, cy + 114],
  ];
  const inner = [
    [cx - 50, cy - 38],
    [cx + 50, cy - 38],
    [cx, cy + 50],
  ];

  ctx.save();
  ctx.shadowColor = 'rgba(4, 30, 8, 0.56)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 9;
  traceRoundedPoly(ctx, outer, 15);
  ctx.fillStyle = hexToCss(jewel.deepHex);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedPoly(ctx, outer, 15);
  ctx.clip();

  // Luminous emerald-green bevel base with bright mint-cyan bottom refraction
  const baseGrad = ctx.createLinearGradient(cx, cy - 68, cx, cy + 114);
  baseGrad.addColorStop(0, '#0eb81a');
  baseGrad.addColorStop(0.55, '#0ca819');
  baseGrad.addColorStop(0.85, '#19eb6a');
  baseGrad.addColorStop(1, '#4cffc8');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // 3 distinct crown bevel facets
  const facets = [
    'rgba(22, 200, 38, 0.55)',   // top bar
    'rgba(4, 128, 18, 0.62)',    // right bar
    'rgba(52, 255, 164, 0.62)',  // left/bottom glowing mint bar
  ];
  for (let i = 0; i < 3; i += 1) {
    const next = (i + 1) % 3;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(outer[next][0], outer[next][1]);
    ctx.lineTo(inner[next][0], inner[next][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fillStyle = facets[i];
    ctx.fill();

    // Glowing ridge lines connecting corners -> inner corners
    ctx.strokeStyle = i === 2 ? 'rgba(175, 255, 232, 0.94)' : 'rgba(180, 255, 190, 0.78)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(outer[i][0], outer[i][1]);
    ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.stroke();
  }

  // Deep translucent forest-green recessed triangle center window
  ctx.save();
  traceRoundedPoly(ctx, inner, 9);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(cx, cy - 38, cx, cy + 50);
  innerGrad.addColorStop(0, '#012403');
  innerGrad.addColorStop(0.5, '#044a09');
  innerGrad.addColorStop(1, '#0d7a14');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Smooth dark-glass curved reflection across upper-right inside window
  ctx.fillStyle = 'rgba(110, 230, 128, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy - 12, 46, 22, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  traceRoundedPoly(ctx, inner, 9);
  ctx.strokeStyle = '#022e05';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Signature crisp white specular slash along top-left horizontal bar!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy - 64);
  ctx.lineTo(cx - 4, cy - 64);
  ctx.lineTo(cx - 16, cy - 44);
  ctx.lineTo(cx - 60, cy - 44);
  ctx.closePath();
  ctx.fill();

  // Subtle diagonal facet sparkle streaks near bottom tip (matches cyan-green crystal tip in image!)
  ctx.strokeStyle = 'rgba(195, 255, 238, 0.88)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy + 62);
  ctx.lineTo(cx + 2, cy + 96);
  ctx.moveTo(cx + 14, cy + 62);
  ctx.lineTo(cx - 2, cy + 94);
  ctx.stroke();

  drawStarGlint(ctx, cx, cy + 84, 18, 0.92);
  drawStarGlint(ctx, cx + 62, cy - 52, 13, 0.78);

  ctx.restore();

  traceRoundedPoly(ctx, outer, 15);
  ctx.strokeStyle = hexToCss(jewel.rimHex, 0.92);
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function shadeHex(hex, factor) {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Draws a jagged miniature electric streak inside a bomb texture (transparent background).
 */
function drawMiniElectricArc(ctx, x1, y1, x2, y2, glowColor, lineWidth = 2.6, jag = 7) {
  const steps = 4;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const buildPath = () => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < steps; i += 1) {
      const f = i / steps;
      const offset = (i % 2 === 0 ? 1 : -1) * jag * (0.65 + (i % 3) * 0.18);
      ctx.lineTo(x1 + dx * f + nx * offset, y1 + dy * f + ny * offset);
    }
    ctx.lineTo(x2, y2);
  };

  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = lineWidth * 1.9;
  buildPath();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = lineWidth * 0.8;
  buildPath();
  ctx.stroke();
  ctx.restore();
}

/**
 * 1. MATCH 4 — Elongated double-pointed faceted crystal with pinched waist,
 *    glowing longitudinal energy core, and branching electric streaks.
 *    Horizontal (_lh) clears row; vertical (_lv) clears column.
 */
function drawElongatedCrystalBomb(ctx, isHorizontal, jewel) {
  ctx.save();
  ctx.translate(HALF, HALF);
  if (!isHorizontal) ctx.rotate(Math.PI / 2);

  const light = hexToCss(jewel.lightHex);
  const base = hexToCss(jewel.colorHex);
  const mid = hexToCss(jewel.midHex);
  const deep = hexToCss(jewel.deepHex);
  const rim = hexToCss(jewel.rimHex);
  const fire = hexToCss(jewel.fireHex);
  const darkShade = shadeHex(jewel.deepHex, 0.72);
  const brightTint = shadeHex(jewel.lightHex, 1.12);

  // Subtle horizontal glowing energy rays shooting past both crystal points
  const rayGrad = ctx.createLinearGradient(-126, 0, 126, 0);
  rayGrad.addColorStop(0, hexToCss(jewel.lightHex, 0));
  rayGrad.addColorStop(0.12, hexToCss(jewel.fireHex, 0.65));
  rayGrad.addColorStop(0.5, 'rgba(255,255,255,0.92)');
  rayGrad.addColorStop(0.88, hexToCss(jewel.fireHex, 0.65));
  rayGrad.addColorStop(1, hexToCss(jewel.lightHex, 0));
  ctx.fillStyle = rayGrad;
  ctx.beginPath();
  ctx.moveTo(-126, 0);
  ctx.lineTo(-96, -15);
  ctx.lineTo(96, -15);
  ctx.lineTo(126, 0);
  ctx.lineTo(96, 15);
  ctx.lineTo(-96, 15);
  ctx.closePath();
  ctx.fill();

  // Soft outer electric glow halo behind tips
  [-110, 110].forEach((tx) => {
    const tipG = ctx.createRadialGradient(tx, 0, 2, tx, 0, 28);
    tipG.addColorStop(0, 'rgba(255,255,255,0.92)');
    tipG.addColorStop(0.45, hexToCss(jewel.lightHex, 0.52));
    tipG.addColorStop(1, hexToCss(jewel.lightHex, 0));
    ctx.fillStyle = tipG;
    ctx.beginPath();
    ctx.arc(tx, 0, 28, 0, Math.PI * 2);
    ctx.fill();
  });

  // Outer crystal silhouette (double-pointed prism with pinched mid-waist)
  const outer = [
    [-112, 0],
    [-64, -46],
    [-18, -37],
    [18, -37],
    [64, -46],
    [112, 0],
    [64, 46],
    [18, 37],
    [-18, 37],
    [-64, 46],
  ];

  // Grounded soft contact shadow (pure alpha)
  ctx.save();
  ctx.shadowColor = 'rgba(22, 8, 2, 0.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = isHorizontal ? 6 : 0;
  ctx.shadowOffsetX = isHorizontal ? 0 : 6;
  ctx.beginPath();
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.restore();

  // Inner crown vertices defining the crisp multi-facet geometry
  const innerL = [-68, 0];
  const innerR = [68, 0];
  const topL = [-50, -21];
  const topM0 = [-14, -15];
  const topM1 = [14, -15];
  const topR = [50, -21];
  const botL = [-50, 21];
  const botM0 = [-14, 15];
  const botM1 = [14, 15];
  const botR = [50, 21];

  const fillFacet = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Clip to crystal body for crisp internal color gradients
  ctx.save();
  ctx.beginPath();
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip();

  // Rich base vertical-to-horizontal prism body gradient
  const bodyG = ctx.createLinearGradient(-112, -46, 112, 46);
  bodyG.addColorStop(0, light);
  bodyG.addColorStop(0.28, base);
  bodyG.addColorStop(0.68, mid);
  bodyG.addColorStop(1, fire);
  ctx.fillStyle = bodyG;
  ctx.fillRect(-120, -60, 240, 120);

  // Outer bevel facets (upper lit, lower shaded)
  fillFacet([[-112, 0], [-64, -46], topL, innerL], brightTint);
  fillFacet([[-64, -46], [-18, -37], topM0, topL], light);
  fillFacet([[-18, -37], [18, -37], topM1, topM0], 'rgba(255,255,255,0.42)');
  fillFacet([[18, -37], [64, -46], topR, topM1], light);
  fillFacet([[64, -46], [112, 0], innerR, topR], fire);

  fillFacet([[-112, 0], innerL, botL, [-64, 46]], base);
  fillFacet([[-64, 46], botL, botM0, [-18, 37]], darkShade);
  fillFacet([[-18, 37], botM0, botM1, [18, 37]], deep);
  fillFacet([[18, 37], botM1, botR, [64, 46]], darkShade);
  fillFacet([[64, 46], botR, innerR, [112, 0]], mid);

  // Inner crown side facets framing the luminous table
  fillFacet([innerL, topL, topM0, botM0, botL], hexToCss(jewel.lightHex, 0.35));
  fillFacet([innerR, topR, topM1, botM1, botR], hexToCss(jewel.fireHex, 0.4));

  // Elongated central table facet
  const tableG = ctx.createLinearGradient(-68, 0, 68, 0);
  tableG.addColorStop(0, hexToCss(jewel.lightHex, 0.92));
  tableG.addColorStop(0.5, 'rgba(255,255,255,0.92)');
  tableG.addColorStop(1, hexToCss(jewel.fireHex, 0.9));
  fillFacet([innerL, topL, topM0, topM1, topR, innerR, botR, botM1, botM0, botL], tableG);

  // Intense white-hot glowing core beam running straight down the spine
  const coreG = ctx.createLinearGradient(0, -18, 0, 18);
  coreG.addColorStop(0, hexToCss(jewel.lightHex, 0));
  coreG.addColorStop(0.28, 'rgba(255,255,220,0.68)');
  coreG.addColorStop(0.5, '#ffffff');
  coreG.addColorStop(0.72, 'rgba(255,255,220,0.68)');
  coreG.addColorStop(1, hexToCss(jewel.lightHex, 0));
  ctx.fillStyle = coreG;
  ctx.fillRect(-114, -18, 228, 36);

  // Extra incandescent hot core ribbon
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 66, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glossy facet ridge lines
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  const ridges = [
    [[-112, 0], innerL],
    [[112, 0], innerR],
    [[-64, -46], topL],
    [[-18, -37], topM0],
    [[18, -37], topM1],
    [[64, -46], topR],
    [[-64, 46], botL],
    [[-18, 37], botM0],
    [[18, 37], botM1],
    [[64, 46], botR],
    [innerL, topL, topM0, topM1, topR, innerR],
    [innerL, botL, botM0, botM1, botR, innerR],
  ];
  ridges.forEach((poly) => {
    ctx.beginPath();
    poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  });

  // Bold white upper-left bevel gleam
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-64, -40);
  ctx.lineTo(-26, -34);
  ctx.lineTo(-32, -22);
  ctx.lineTo(-54, -26);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Crisp dark-tinted ink outline for razor readability on warm oak board
  ctx.beginPath();
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner bright rim trace
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Electric lightning streaks crackling from both crystal shoulders & tips
  drawMiniElectricArc(ctx, -74, -36, -120, -24, light, 2.2, 5.5);
  drawMiniElectricArc(ctx, -72, 34, -118, 22, fire, 2.0, 5.0);
  drawMiniElectricArc(ctx, 74, -36, 120, -24, fire, 2.2, 5.5);
  drawMiniElectricArc(ctx, 72, 34, 118, 22, light, 2.0, 5.0);

  // Sharp sparkle glints at the twin tips & center-left crest
  drawStarGlint(ctx, -110, 0, 14, 0.96);
  drawStarGlint(ctx, 110, 0, 14, 0.96);
  drawStarGlint(ctx, -28, -22, 12, 0.85);
  drawStarGlint(ctx, 42, 18, 9, 0.72);

  ctx.restore();
}

/**
 * 2. L OR T MATCH — Spiked faceted bomb with gold frame, glowing molten center core,
 *    radiating cracks, collar cap, twisted braided fuse, and sparking starburst flame.
 */
function drawSpikedAreaBomb(ctx, jewel) {
  ctx.save();
  ctx.translate(HALF, HALF + 10);

  const light = hexToCss(jewel.lightHex);
  const base = hexToCss(jewel.colorHex);
  const mid = hexToCss(jewel.midHex);
  const deep = hexToCss(jewel.deepHex);
  const rim = hexToCss(jewel.rimHex);
  const darkShade = shadeHex(jewel.deepHex, 0.7);
  const bodyR = 76;

  // Helper to paint one faceted gold-amber spike pointing outward along angle
  const drawSpike = (angle, len, halfW, isPrimary = true) => {
    ctx.save();
    ctx.rotate(angle);
    const tipY = -(bodyR + len);
    const baseY = -(bodyR - 8);

    // Outer dark ink shadow silhouette
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(halfW, baseY);
    ctx.lineTo(-halfW, baseY);
    ctx.closePath();
    ctx.strokeStyle = '#3d1904';
    ctx.lineWidth = isPrimary ? 5.5 : 4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Left lit gold-amber facet
    const gL = ctx.createLinearGradient(0, tipY, -halfW, baseY);
    gL.addColorStop(0, '#fff4a8');
    gL.addColorStop(0.45, '#ffc233');
    gL.addColorStop(1, '#e67312');
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(0, baseY);
    ctx.lineTo(-halfW, baseY);
    ctx.closePath();
    ctx.fillStyle = gL;
    ctx.fill();

    // Right deeper amber-bronze facet
    const gR = ctx.createLinearGradient(0, tipY, halfW, baseY);
    gR.addColorStop(0, '#ffd95e');
    gR.addColorStop(0.5, '#d96912');
    gR.addColorStop(1, '#8c3305');
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(halfW, baseY);
    ctx.lineTo(0, baseY);
    ctx.closePath();
    ctx.fillStyle = gR;
    ctx.fill();

    // Crisp center ridge highlight
    ctx.strokeStyle = 'rgba(255,252,215,0.85)';
    ctx.lineWidth = isPrimary ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 2);
    ctx.lineTo(0, baseY);
    ctx.stroke();

    // Gold base collar bracket on primary spikes
    if (isPrimary) {
      ctx.beginPath();
      ctx.moveTo(-halfW - 3, baseY - 1);
      ctx.lineTo(halfW + 3, baseY - 1);
      ctx.lineTo(halfW - 2, baseY - 13);
      ctx.lineTo(-halfW + 2, baseY - 13);
      ctx.closePath();
      ctx.fillStyle = '#e89b24';
      ctx.fill();
      ctx.strokeStyle = '#3d1904';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.restore();
  };

  // Grounded drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(24, 6, 2, 0.54)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 7;
  ctx.beginPath();
  ctx.arc(0, 0, bodyR, 0, Math.PI * 2);
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.restore();

  // Secondary smaller spikes between cardinal/diagonal spikes (skipping top cap!)
  const smallAngles = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];
  smallAngles.forEach((deg) => {
    drawSpike((deg * Math.PI) / 180, 22, 10, false);
  });

  // 7 primary bold golden faceted spikes around sides, diagonals, and bottom
  const primaryAngles = [45, 90, 135, 180, 225, 270, 315];
  primaryAngles.forEach((deg) => {
    drawSpike((deg * Math.PI) / 180, 38, 17, true);
  });

  // Faceted spherical jewel body clipped to 12-gon
  const segs = 12;
  const outerPts = getPolygonPoints(0, 0, bodyR, segs, -Math.PI / 2);
  const midPts = getPolygonPoints(0, 0, bodyR * 0.66, segs, -Math.PI / 2 + Math.PI / segs);
  const innerPts = getPolygonPoints(0, 0, bodyR * 0.36, segs, -Math.PI / 2);

  // Outer dark gold frame bevel
  ctx.beginPath();
  outerPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  const frameG = ctx.createLinearGradient(-bodyR, -bodyR, bodyR, bodyR);
  frameG.addColorStop(0, '#ffe37a');
  frameG.addColorStop(0.5, '#d98a1c');
  frameG.addColorStop(1, '#783405');
  ctx.fillStyle = frameG;
  ctx.fill();
  ctx.strokeStyle = '#3d1904';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Clip inner jewel facets
  const jewelPts = getPolygonPoints(0, 0, bodyR - 7, segs, -Math.PI / 2);
  ctx.save();
  ctx.beginPath();
  jewelPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip();

  const fillTri = (a, b, c, fill) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  for (let i = 0; i < segs; i += 1) {
    const n = (i + 1) % segs;
    const p = (i - 1 + segs) % segs;
    const isLit = i >= 8 || i <= 2;
    const colA = isLit ? (i % 2 === 0 ? light : base) : (i % 2 === 0 ? mid : deep);
    const colB = isLit ? base : (i % 2 === 0 ? darkShade : mid);
    fillTri(jewelPts[i], jewelPts[n], midPts[i], colA);
    fillTri(jewelPts[i], midPts[i], midPts[p], colB);
    fillTri(midPts[i], midPts[p], innerPts[i], i % 2 === 0 ? base : deep);
    fillTri(midPts[i], innerPts[i], innerPts[n], isLit ? light : mid);
  }

  // Facet ridge lines across the crystal shell
  ctx.strokeStyle = 'rgba(255,245,220,0.46)';
  ctx.lineWidth = 1.9;
  for (let i = 0; i < segs; i += 1) {
    const n = (i + 1) % segs;
    ctx.beginPath();
    ctx.moveTo(jewelPts[i][0], jewelPts[i][1]);
    ctx.lineTo(midPts[i][0], midPts[i][1]);
    ctx.lineTo(innerPts[i][0], innerPts[i][1]);
    ctx.moveTo(midPts[i][0], midPts[i][1]);
    ctx.lineTo(midPts[n][0], midPts[n][1]);
    ctx.stroke();
  }

  // Dramatic glowing fracture cracks radiating from center core!
  ctx.save();
  ctx.strokeStyle = '#ffdf6b';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -22);
  ctx.lineTo(24, -34);
  ctx.lineTo(20, -45);
  ctx.moveTo(16, 20);
  ctx.lineTo(26, 36);
  ctx.lineTo(38, 42);
  ctx.stroke();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Signature glossy white flash on upper-left jewel facet
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.moveTo(-42, -38);
  ctx.lineTo(-18, -50);
  ctx.lineTo(-12, -32);
  ctx.lineTo(-32, -22);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Incandescent glowing golden-orange molten center core
  const coreR = 26;
  ctx.beginPath();
  ctx.arc(0, 0, coreR + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#c97814';
  ctx.fill();
  ctx.strokeStyle = '#3d1904';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const molten = ctx.createRadialGradient(-2, -2, 2, 0, 0, coreR);
  molten.addColorStop(0, '#ffffff');
  molten.addColorStop(0.28, '#fff7a8');
  molten.addColorStop(0.58, '#ff981c');
  molten.addColorStop(0.88, '#e63900');
  molten.addColorStop(1, '#781400');
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fillStyle = molten;
  ctx.fill();

  // Gold bezel glint ring around core
  ctx.beginPath();
  ctx.arc(0, 0, coreR + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffe680';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Top-center faceted bomb cap collar holding the fuse
  ctx.save();
  ctx.translate(0, -bodyR - 4);
  const capG = ctx.createLinearGradient(-24, -14, 24, 10);
  capG.addColorStop(0, light);
  capG.addColorStop(0.45, base);
  capG.addColorStop(1, deep);
  ctx.beginPath();
  ctx.roundRect(-22, -10, 44, 22, 6);
  ctx.fillStyle = capG;
  ctx.fill();
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = '#3d1904';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-24, -12, 48, 26, 7);
  ctx.stroke();
  ctx.restore();

  // Twisted braided rope fuse arcing up-right from top cap
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1e06';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, -bodyR - 12);
  ctx.quadraticCurveTo(4, -bodyR - 36, 28, -bodyR - 38);
  ctx.stroke();
  ctx.strokeStyle = '#f2cb7e';
  ctx.lineWidth = 8.5;
  ctx.stroke();
  ctx.strokeStyle = '#996024';
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Fiery starburst spark exploding at fuse tip (aligned to live spark in GameScene!)
  const sx = 28;
  const sy = -bodyR - 38;
  ctx.save();
  const sHalo = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30);
  sHalo.addColorStop(0, '#ffffff');
  sHalo.addColorStop(0.35, 'rgba(255, 230, 80, 0.92)');
  sHalo.addColorStop(0.7, 'rgba(255, 110, 20, 0.5)');
  sHalo.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = sHalo;
  ctx.beginPath();
  ctx.arc(sx, sy, 30, 0, Math.PI * 2);
  ctx.fill();

  // Sharp jagged starburst flare
  ctx.translate(sx, sy);
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 22 : 9;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#ff981c';
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 13 : 5.5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#fff9bd';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function registerCanvasTexture(scene, key, width, height, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  drawFn(ctx, width, height);
  tex.refresh();
}

export function generateAllProceduralTextures(scene) {
  // 1. Exact 6 faceted gems cropped cleanly from the user's transparent PNG sheet + custom special variants
  const hasSheet = scene.textures.exists(ASSET_KEYS.gemsSheet);
  const sheetImg = hasSheet ? scene.textures.get(ASSET_KEYS.gemsSheet).getSourceImage() : null;

  for (const jewel of JEWEL_TYPES) {
    const drawBase = (ctx) => {
      if (sheetImg && jewel.crop) {
        const { x, y, w, h } = jewel.crop;
        const maxDraw = 244;
        const scale = Math.min(maxDraw / w, maxDraw / h);
        const dw = w * scale;
        const dh = h * scale;
        const dx = (TEX_SIZE - dw) / 2;
        const dy = (TEX_SIZE - dh) / 2;

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Subtle contact drop shadow beneath each real PNG gem so it pops off the warm oak board
        ctx.shadowColor = 'rgba(24, 10, 2, 0.42)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;
        ctx.drawImage(sheetImg, x, y, w, h, dx, dy, dw, dh);
        ctx.restore();
        return;
      }

      // Safe fallback only if the sheet failed to load
      switch (jewel.shape) {
        case 'circle':
          drawRedCircle(ctx, jewel);
          break;
        case 'square':
          drawBlueSquare(ctx, jewel);
          break;
        case 'hexagon':
          drawYellowHexagon(ctx, jewel);
          break;
        case 'diamond':
        case 'pentagon':
          drawOrangePentagon(ctx, jewel);
          break;
        case 'emerald':
        case 'triangle':
        default:
          drawGreenTriangle(ctx, jewel);
          break;
      }
    };

    registerCanvasTexture(scene, jewel.textureKey, TEX_SIZE, TEX_SIZE, drawBase);

    // Line H bomb: elongated faceted horizontal crystal with glowing core & electric streaks
    registerCanvasTexture(scene, `${jewel.textureKey}_lh`, TEX_SIZE, TEX_SIZE, (ctx) => {
      drawElongatedCrystalBomb(ctx, true, jewel);
    });

    // Line V bomb: elongated faceted vertical crystal with glowing core & electric streaks
    registerCanvasTexture(scene, `${jewel.textureKey}_lv`, TEX_SIZE, TEX_SIZE, (ctx) => {
      drawElongatedCrystalBomb(ctx, false, jewel);
    });

    // Area bomb: spiked faceted gem bomb with gold frame, molten core, cracks & sparking fuse
    registerCanvasTexture(scene, `${jewel.textureKey}_area`, TEX_SIZE, TEX_SIZE, (ctx) => {
      drawSpikedAreaBomb(ctx, jewel);
    });
  }

  // 2. Sparkle 4-point star particle
  registerCanvasTexture(scene, ASSET_KEYS.sparkle, 64, 64, (ctx) => {
    drawStarGlint(ctx, 32, 32, 28, 1);
  });

  // 3. Soft radial glow sprite
  registerCanvasTexture(scene, ASSET_KEYS.glow, 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.48)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });

  // 4. Expanding match ring
  registerCanvasTexture(scene, ASSET_KEYS.ring, 128, 128, (ctx) => {
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 8;
    ctx.stroke();
  });

  // 5. Floating sunlit meadow mote
  registerCanvasTexture(scene, ASSET_KEYS.mote, 24, 24, (ctx) => {
    const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
    g.addColorStop(0, 'rgba(255,252,220,0.95)');
    g.addColorStop(0.45, 'rgba(255,244,180,0.45)');
    g.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 24, 24);
  });

  // 6. Gold 5-point star icon for progress bar & win screen
  registerCanvasTexture(scene, ASSET_KEYS.star, 96, 96, (ctx) => {
    ctx.save();
    ctx.translate(48, 48);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 40 : 18;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -40, 0, 40);
    g.addColorStop(0, '#fff7b0');
    g.addColorStop(0.45, '#ffc928');
    g.addColorStop(1, '#d97a00');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#6e3b00';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  });

  // 7. All progression mechanic textures (ice, chests, crowns, locks, stone, moss, icons)
  generateMechanicTextures(scene);
}
