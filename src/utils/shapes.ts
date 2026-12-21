import { Point } from '../types/game';

export interface CharacterRenderOptions {
  x: number;
  y: number;
  angle: number;
  size: number;
  skin: string;
  color: string;
  lightColor: string;
  darkColor: string;
  isBoosting?: boolean;
  isLeader?: boolean;
  isMasterBot?: boolean;
  invulnerableUntil?: number;
  depth?: number;
  liftY?: number;
  nowMs?: number;
}

const makeCircle = (rx: number, ry: number = rx, count: number = 16): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [Math.cos(a) * rx, Math.sin(a) * ry] as [number, number];
  });

const makePolygon = (sides: number, radius: number, rotOffset: number = 0): [number, number][] =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + rotOffset;
    return [Math.cos(a) * radius, Math.sin(a) * radius] as [number, number];
  });

const makeStar = (points: number, outerR: number, innerR: number, rotOffset: number = 0): [number, number][] =>
  Array.from({ length: points * 2 }, (_, i) => {
    const a = (i / (points * 2)) * Math.PI * 2 + rotOffset;
    const r = i % 2 === 0 ? outerR : innerR;
    return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
  });

// Precomputed unit-scale clockwise local vertex templates (scaled by half-size)
const UNIT_SHAPES: Record<string, [number, number][]> = {
  // ---- SHAPES (12) ----
  classic: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ],
  circle: makeCircle(1.06, 1.06, 16),
  triangle: [
    [1.32, 0],
    [-0.95, 1.08],
    [-0.55, 0],
    [-0.95, -1.08]
  ],
  diamond: [
    [1.28, 0],
    [0, 1.0],
    [-1.28, 0],
    [0, -1.0]
  ],
  hexagon: makePolygon(6, 1.12),
  star_shape: makeStar(5, 1.26, 0.56),
  crescent: [
    [1.05, 0],
    [0.82, 0.72],
    [0.15, 1.08],
    [-0.65, 1.04],
    [-1.08, 0.62],
    [-0.45, 0.52],
    [-0.18, 0],
    [-0.45, -0.52],
    [-1.08, -0.62],
    [-0.65, -1.04],
    [0.15, -1.08],
    [0.82, -0.72]
  ],
  heart_shape: [
    [1.05, 0],
    [0.45, 0.68],
    [-0.15, 1.04],
    [-0.78, 0.96],
    [-1.02, 0.45],
    [-0.72, 0],
    [-1.02, -0.45],
    [-0.78, -0.96],
    [-0.15, -1.04],
    [0.45, -0.68]
  ],
  lightning: [
    [1.35, -0.1],
    [0.2, 0.92],
    [0.28, 0.22],
    [-1.28, 0.42],
    [-0.22, -0.92],
    [-0.28, -0.22]
  ],
  crystal: makePolygon(8, 1.15, Math.PI / 8),
  pyramid: [
    [1.28, 0],
    [-0.85, 1.14],
    [-1.05, 0],
    [-0.85, -1.14]
  ],
  meteor: [
    [1.18, 0],
    [0.95, 0.68],
    [0.25, 0.92],
    [-0.52, 0.78],
    [-1.34, 0.98],
    [-1.02, 0.28],
    [-1.36, 0],
    [-1.02, -0.28],
    [-1.34, -0.98],
    [-0.52, -0.78],
    [0.25, -0.92],
    [0.95, -0.68]
  ],

  // ---- ANIMALS (12) ----
  cat: [
    [1.06, -0.48],
    [1.22, 0],
    [1.06, 0.48],
    [0.45, 0.96],
    [-0.25, 1.24],
    [-0.75, 0.85],
    [-1.04, 0.35],
    [-1.04, -0.35],
    [-0.75, -0.85],
    [-0.25, -1.24],
    [0.45, -0.96]
  ],
  rabbit: [
    [1.12, 0],
    [0.88, 0.68],
    [0.2, 0.9],
    [-0.5, 0.72],
    [-1.42, 0.64],
    [-1.36, 0.24],
    [-0.86, 0.14],
    [-0.86, -0.14],
    [-1.36, -0.24],
    [-1.42, -0.64],
    [-0.5, -0.72],
    [0.2, -0.9],
    [0.88, -0.68]
  ],
  frog: [
    [1.02, 0],
    [0.96, 0.62],
    [0.52, 1.12],
    [-0.2, 1.04],
    [-0.95, 0.76],
    [-1.06, 0],
    [-0.95, -0.76],
    [-0.2, -1.04],
    [0.52, -1.12],
    [0.96, -0.62]
  ],
  bee: [
    [1.18, 0],
    [0.86, 0.66],
    [0.25, 1.16],
    [-0.35, 1.18],
    [-0.86, 0.68],
    [-1.34, 0],
    [-0.86, -0.68],
    [-0.35, -1.18],
    [0.25, -1.16],
    [0.86, -0.66]
  ],
  fox: [
    [1.36, 0],
    [0.45, 0.88],
    [-0.25, 1.24],
    [-0.86, 0.84],
    [-1.12, 0],
    [-0.86, -0.84],
    [-0.25, -1.24],
    [0.45, -0.88]
  ],
  panda: makeCircle(1.08, 1.06, 14),
  wolf: [
    [1.34, 0],
    [0.62, 0.72],
    [-0.1, 1.22],
    [-0.78, 0.94],
    [-1.16, 0.36],
    [-1.16, -0.36],
    [-0.78, -0.94],
    [-0.1, -1.22],
    [0.62, -0.72]
  ],
  octopus: makeStar(8, 1.2, 0.74),
  falcon: [
    [1.36, 0],
    [0.68, 0.44],
    [-0.08, 1.32],
    [-0.62, 1.14],
    [-0.58, 0.44],
    [-1.18, 0.28],
    [-1.18, -0.28],
    [-0.58, -0.44],
    [-0.62, -1.14],
    [-0.08, -1.32],
    [0.68, -0.44]
  ],
  lion: makeStar(10, 1.22, 0.88),
  shark: [
    [1.4, 0],
    [0.62, 0.68],
    [-0.1, 1.16],
    [-0.45, 0.56],
    [-1.24, 0.82],
    [-0.95, 0],
    [-1.24, -0.82],
    [-0.45, -0.56],
    [-0.1, -1.16],
    [0.62, -0.68]
  ],
  dragon: [
    [1.38, 0],
    [0.72, 0.58],
    [0.12, 1.28],
    [-0.55, 1.18],
    [-0.96, 0.62],
    [-1.28, 0],
    [-0.96, -0.62],
    [-0.55, -1.18],
    [0.12, -1.28],
    [0.72, -0.58]
  ],

  // ---- FOOD (12) ----
  apple: makeCircle(1.04, 1.08, 14),
  donut: makeCircle(1.1, 1.1, 16),
  cookie: makeCircle(1.08, 1.08, 12),
  strawberry: [
    [1.24, 0],
    [0.68, 0.76],
    [-0.25, 1.0],
    [-0.96, 0.82],
    [-1.12, 0],
    [-0.96, -0.82],
    [-0.25, -1.0],
    [0.68, -0.76]
  ],
  watermelon: [
    [1.06, 0],
    [0.92, 0.66],
    [0.52, 1.08],
    [-0.12, 1.18],
    [-0.78, 1.06],
    [-0.94, 0],
    [-0.78, -1.06],
    [-0.12, -1.18],
    [0.52, -1.08],
    [0.92, -0.66]
  ],
  icecream: [
    [1.36, 0],
    [0.35, 0.72],
    [-0.36, 0.96],
    [-0.94, 0.78],
    [-1.18, 0],
    [-0.94, -0.78],
    [-0.36, -0.96],
    [0.35, -0.72]
  ],
  pizza: [
    [1.34, 0],
    [-0.94, 1.04],
    [-1.08, 0.52],
    [-1.12, 0],
    [-1.08, -0.52],
    [-0.94, -1.04]
  ],
  taco: [
    [0.92, -0.95],
    [1.14, 0],
    [0.92, 0.95],
    [0.25, 1.18],
    [-0.45, 0.98],
    [-0.84, 0],
    [-0.45, -0.98],
    [0.25, -1.18]
  ],
  fries: [
    [1.14, -0.72],
    [1.18, 0.72],
    [0.2, 0.86],
    [-1.04, 0.72],
    [-1.04, -0.72],
    [0.2, -0.86]
  ],
  cupcake: makeCircle(1.06, 1.04, 12),
  sushi: makeCircle(1.06, 0.92, 14),
  burger: makeCircle(1.12, 1.08, 16),

  // ---- HEROES & VEHICLES (12) ----
  car: [
    [1.26, -0.58],
    [1.38, 0],
    [1.26, 0.58],
    [0.55, 0.78],
    [-1.16, 0.78],
    [-1.28, 0.52],
    [-1.28, -0.52],
    [-1.16, -0.78],
    [0.55, -0.78]
  ],
  rocket: [
    [1.42, 0],
    [0.52, 0.56],
    [-0.45, 0.56],
    [-1.12, 1.06],
    [-0.92, 0.4],
    [-1.18, 0],
    [-0.92, -0.4],
    [-1.12, -1.06],
    [-0.45, -0.56],
    [0.52, -0.56]
  ],
  ninja: makeStar(4, 1.28, 0.45, 0.12),
  visor: [
    [0.65, -1.02],
    [1.04, -0.62],
    [1.04, 0.62],
    [0.65, 1.02],
    [-0.65, 1.02],
    [-1.04, 0.62],
    [-1.04, -0.62],
    [-0.65, -1.02]
  ],
  ghost: [
    [1.12, 0],
    [0.98, 0.56],
    [0.52, 0.96],
    [-0.2, 1.0],
    [-1.08, 0.96],
    [-0.86, 0.48],
    [-1.12, 0],
    [-0.86, -0.48],
    [-1.08, -0.96],
    [-0.2, -1.0],
    [0.52, -0.96],
    [0.98, -0.56]
  ],
  crown: makePolygon(8, 1.12, Math.PI / 8),
  soccer: makeCircle(1.08, 1.08, 16),
  knight: [
    [1.26, 0],
    [0.72, 0.88],
    [-0.25, 1.06],
    [-1.05, 0.84],
    [-1.05, -0.84],
    [-0.25, -1.06],
    [0.72, -0.88]
  ],
  butterfly: [
    [0.92, 0.25],
    [0.84, 1.12],
    [0.18, 1.24],
    [-0.24, 0.68],
    [-0.88, 1.06],
    [-1.02, 0.35],
    [-0.78, 0],
    [-1.02, -0.35],
    [-0.88, -1.06],
    [-0.24, -0.68],
    [0.18, -1.24],
    [0.84, -1.12],
    [0.92, -0.25]
  ],
  ufo: makeCircle(1.16, 1.16, 16),
  sun: makeStar(10, 1.28, 0.82),
  phoenix: [
    [1.38, 0],
    [0.64, 0.52],
    [0.05, 1.32],
    [-0.64, 1.12],
    [-0.68, 0.44],
    [-1.24, 0],
    [-0.68, -0.44],
    [-0.64, -1.12],
    [0.05, -1.32],
    [0.64, -0.52]
  ]
};

function getTemplate(skin: string): [number, number][] {
  if (skin === 'star') return UNIT_SHAPES.star_shape;
  return UNIT_SHAPES[skin] || UNIT_SHAPES.classic;
}

// Reusable point scratch buffer to keep 60 FPS canvas loop allocation-free (supports up to 36 vertices)
const scratchPts: Point[] = Array.from({ length: 36 }, () => ({ x: 0, y: 0 }));

function drawEyes(ctx: CanvasRenderingContext2D, half: number, xOffset: number = 0.4, spread: number = 0.32, eyeR: number = 0.19): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(half * xOffset, -half * spread, half * eyeR, 0, Math.PI * 2);
  ctx.arc(half * xOffset, half * spread, half * eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(half * (xOffset + 0.08), -half * spread, half * (eyeR * 0.55), 0, Math.PI * 2);
  ctx.arc(half * (xOffset + 0.08), half * spread, half * (eyeR * 0.55), 0, Math.PI * 2);
  ctx.fill();
}

export function draw3DCharacterShape(ctx: CanvasRenderingContext2D, opts: CharacterRenderOptions): void {
  const {
    x,
    y,
    angle,
    size,
    skin,
    color,
    lightColor,
    darkColor,
    isBoosting = false,
    isLeader = false,
    isMasterBot = false,
    invulnerableUntil,
    depth = 9,
    liftY = -4,
    nowMs = Date.now()
  } = opts;

  const half = size / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const template = getTemplate(skin);
  const n = Math.min(template.length, scratchPts.length);

  for (let i = 0; i < n; i++) {
    const lx = template[i][0] * half;
    const ly = template[i][1] * half;
    scratchPts[i].x = lx * cos - ly * sin;
    scratchPts[i].y = lx * sin + ly * cos + liftY;
  }

  ctx.save();
  ctx.translate(x, y);

  // 1. Soft Ground Drop Shadow
  ctx.fillStyle = isBoosting ? 'rgba(0, 0, 0, 0.38)' : 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.moveTo(scratchPts[0].x + 2, scratchPts[0].y + depth + 4);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(scratchPts[i].x + 2, scratchPts[i].y + depth + 4);
  }
  ctx.closePath();
  ctx.fill();

  // 2. Visible 3D Extruded Side Walls
  for (let i = 0; i < n; i++) {
    const a = scratchPts[i];
    const b = scratchPts[(i + 1) % n];
    const ex = b.x - a.x;
    if (ex < -0.01) {
      const ey = b.y - a.y;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + depth);
      ctx.lineTo(a.x, a.y + depth);
      ctx.closePath();

      ctx.fillStyle = darkColor;
      ctx.fill();

      ctx.fillStyle = ey < 0 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.24)';
      ctx.fill();

      if (n <= 10) {
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }

  // 3. Top Face Polygon
  ctx.beginPath();
  ctx.moveTo(scratchPts[0].x, scratchPts[0].y);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(scratchPts[i].x, scratchPts[i].y);
  }
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();

  // Upper-left lit facet
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = lightColor;
  ctx.beginPath();
  ctx.moveTo(scratchPts[0].x, scratchPts[0].y);
  ctx.lineTo(scratchPts[Math.min(1, n - 1)].x, scratchPts[Math.min(1, n - 1)].y);
  ctx.lineTo(scratchPts[n - 1].x, scratchPts[n - 1].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = darkColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(scratchPts[0].x, scratchPts[0].y);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(scratchPts[i].x, scratchPts[i].y);
  }
  ctx.closePath();
  ctx.stroke();

  // 4. Local-space details & character accents on top face
  ctx.save();
  ctx.translate(0, liftY);
  ctx.rotate(angle);

  if (skin === 'car') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(-half * 0.95, -half * 0.16, size * 0.98, half * 0.32);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(half * 0.15, -half * 0.48, half * 0.52, half * 0.96, 2);
    ctx.fill();
    ctx.fillStyle = darkColor;
    ctx.fillRect(-half * 1.12, -half * 0.65, half * 0.24, half * 1.3);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(half * 1.08, -half * 0.46, half * 0.16, half * 0.22);
    ctx.fillRect(half * 1.08, half * 0.24, half * 0.16, half * 0.22);
  } else if (skin === 'rocket' || skin === 'meteor') {
    const flamePulse = 0.8 + ((Math.sin(nowMs * 0.03) + 1) * 0.2);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-half * 1.05, -half * 0.26);
    ctx.lineTo(-half * (1.55 * flamePulse), 0);
    ctx.lineTo(-half * 1.05, half * 0.26);
    ctx.closePath();
    ctx.fill();
    if (skin === 'rocket') {
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(half * 0.28, 0, half * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(half * 0.25, 0, half * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin === 'visor') {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(half * 0.22, -half * 0.66, half * 0.52, half * 1.32, 2.5);
    ctx.fill();
    ctx.stroke();
  } else if (skin === 'ghost') {
    drawEyes(ctx, half, 0.42, 0.3, 0.22);
  } else if (skin === 'ninja') {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (skin === 'diamond' || skin === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(half * 0.64, 0);
    ctx.lineTo(0, half * 0.5);
    ctx.lineTo(-half * 0.64, 0);
    ctx.lineTo(0, -half * 0.5);
    ctx.closePath();
    ctx.stroke();
  } else if (skin === 'cat' || skin === 'fox' || skin === 'wolf' || skin === 'rabbit') {
    // Inner ears + nose + eyes
    ctx.fillStyle = skin === 'wolf' ? '#CBD5E1' : '#FDA4AF';
    ctx.beginPath();
    ctx.arc(-half * 0.35, -half * 0.72, half * 0.18, 0, Math.PI * 2);
    ctx.arc(-half * 0.35, half * 0.72, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
    drawEyes(ctx, half, 0.34, 0.32, 0.18);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(half * 0.86, 0, half * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'panda') {
    // Black panda eye patches & ears
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-half * 0.58, -half * 0.78, half * 0.24, 0, Math.PI * 2);
    ctx.arc(-half * 0.58, half * 0.78, half * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(half * 0.28, -half * 0.32, half * 0.2, 0, Math.PI * 2);
    ctx.arc(half * 0.28, half * 0.32, half * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(half * 0.32, -half * 0.32, half * 0.08, 0, Math.PI * 2);
    ctx.arc(half * 0.32, half * 0.32, half * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'frog' || skin === 'octopus') {
    drawEyes(ctx, half, 0.36, 0.42, 0.24);
  } else if (skin === 'bee') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-half * 0.12, -half * 0.65, half * 0.22, half * 1.3);
    ctx.fillRect(-half * 0.55, -half * 0.54, half * 0.2, half * 1.08);
    drawEyes(ctx, half, 0.45, 0.28, 0.16);
  } else if (skin === 'lion') {
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.66, 0, Math.PI * 2);
    ctx.fill();
    drawEyes(ctx, half, 0.28, 0.26, 0.16);
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.arc(half * 0.56, 0, half * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'falcon' || skin === 'phoenix') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(half * 1.15, 0);
    ctx.lineTo(half * 0.55, -half * 0.24);
    ctx.lineTo(half * 0.55, half * 0.24);
    ctx.closePath();
    ctx.fill();
    drawEyes(ctx, half, 0.38, 0.28, 0.16);
  } else if (skin === 'shark' || skin === 'dragon') {
    drawEyes(ctx, half, 0.44, 0.3, 0.16);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(half * 0.95, -half * 0.22);
    ctx.lineTo(half * 0.72, 0);
    ctx.lineTo(half * 0.95, half * 0.22);
    ctx.closePath();
    ctx.fill();
  } else if (skin === 'donut') {
    // Frosting + inner hole + sprinkles
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(half * 0.42, -half * 0.1, half * 0.2, half * 0.12);
    ctx.fillRect(-half * 0.5, half * 0.25, half * 0.2, half * 0.12);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-half * 0.2, -half * 0.55, half * 0.2, half * 0.12);
  } else if (skin === 'pizza') {
    // Golden cheese + crust + pepperoni
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(half * 1.12, 0);
    ctx.lineTo(-half * 0.7, half * 0.8);
    ctx.lineTo(-half * 0.7, -half * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(half * 0.25, 0, half * 0.18, 0, Math.PI * 2);
    ctx.arc(-half * 0.32, -half * 0.32, half * 0.18, 0, Math.PI * 2);
    ctx.arc(-half * 0.32, half * 0.32, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'burger') {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.9, -0.7, 0.7);
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(half * 0.32, -half * 0.25, half * 0.08, 0, Math.PI * 2);
    ctx.arc(half * 0.32, half * 0.25, half * 0.08, 0, Math.PI * 2);
    ctx.arc(-half * 0.2, 0, half * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'cookie') {
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(half * 0.38, -half * 0.25, half * 0.15, 0, Math.PI * 2);
    ctx.arc(half * 0.22, half * 0.38, half * 0.14, 0, Math.PI * 2);
    ctx.arc(-half * 0.36, -half * 0.28, half * 0.16, 0, Math.PI * 2);
    ctx.arc(-half * 0.28, half * 0.26, half * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'watermelon') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(half * 0.32, -half * 0.22, half * 0.08, 0, Math.PI * 2);
    ctx.arc(half * 0.32, half * 0.22, half * 0.08, 0, Math.PI * 2);
    ctx.arc(-half * 0.2, 0, half * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'apple' || skin === 'strawberry') {
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(-half * 0.66, 0, half * 0.24, half * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(half * 0.32, -half * 0.3, half * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'sushi') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.76, half * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.36, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'cupcake' || skin === 'icecream') {
    ctx.fillStyle = '#FCE7F3';
    ctx.beginPath();
    ctx.arc(-half * 0.1, 0, half * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(half * 0.48, 0, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'fries') {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(half * 0.15, -half * 0.56, half * 0.62, half * 0.22);
    ctx.fillRect(half * 0.15, -half * 0.12, half * 0.72, half * 0.22);
    ctx.fillRect(half * 0.15, half * 0.32, half * 0.62, half * 0.22);
  } else if (skin === 'taco') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(half * 0.28, -half * 0.6, half * 0.22, half * 1.2);
  } else if (skin === 'soccer') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.3, 0, Math.PI * 2);
    ctx.arc(half * 0.68, 0, half * 0.18, 0, Math.PI * 2);
    ctx.arc(-half * 0.54, -half * 0.42, half * 0.18, 0, Math.PI * 2);
    ctx.arc(-half * 0.54, half * 0.42, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'ufo') {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(half * 0.82, 0, half * 0.11, 0, Math.PI * 2);
    ctx.arc(0, half * 0.82, half * 0.11, 0, Math.PI * 2);
    ctx.arc(0, -half * 0.82, half * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'sun') {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.56, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'knight') {
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(half * 0.72, 0);
    ctx.lineTo(-half * 0.64, 0);
    ctx.moveTo(0, -half * 0.68);
    ctx.lineTo(0, half * 0.68);
    ctx.stroke();
  } else if (skin === 'heart_shape') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(half * 0.25, -half * 0.22, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'circle') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.arc(-half * 0.18, -half * 0.18, half * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(half * 0.82, 0);
    ctx.lineTo(half * 0.35, -half * 0.32);
    ctx.lineTo(half * 0.48, 0);
    ctx.lineTo(half * 0.35, half * 0.32);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(half * 0.82, 0);
    ctx.lineTo(half * 0.32, -half * 0.34);
    ctx.lineTo(half * 0.45, 0);
    ctx.lineTo(half * 0.32, half * 0.34);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Upright Crown above character if King/Queen skin, Master bot, or #1 Leader
  if (isMasterBot || skin === 'crown' || skin === 'dragon' || skin === 'phoenix' || isLeader) {
    ctx.font = `${Math.round(size * 0.62)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', 0, -half + liftY - 7);
  }

  // Invulnerability Shield bubble
  if (invulnerableUntil && nowMs < invulnerableUntil) {
    const pulse = (Math.sin(nowMs / 80) + 1) / 2;
    ctx.beginPath();
    ctx.arc(0, liftY + 2, half + 9 + pulse * 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();
}
