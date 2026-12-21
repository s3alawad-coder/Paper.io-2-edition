import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  GameEngine,
  HEAD_SIZE,
  ROAD_HALF_WIDTH,
  ROAD_MAX_CENTER,
  ROAD_MIN_CENTER,
  ROAD_PERIOD,
  TILE_GRID,
  TILE_WORLD_SIZE,
  WORLD_SIZE
} from '../game/GameEngine';
import { BedState, HeartPickup, MoneyPickup, Player, TeamId } from '../types/game';
import { draw3DCharacterShape } from '../utils/shapes';
import { getSkinDefinition, TEAMS } from '../utils/colors';

interface GameCanvasProps {
  engine: GameEngine;
  onPause: () => void;
}

const ROAD_SPACING = 360;
const ROAD_CURB_W = 68;
const ROAD_ASPHALT_W = 58;
const CAR_COLORS = ['#EF4444', '#3B82F6', '#F59E0B', '#10B981', '#F8FAFC', '#8B5CF6', '#06B6D4'];

function drawCityRoadsLayer(
  ctx: CanvasRenderingContext2D,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  overlayOnly: boolean,
  nowSec: number
) {
  const ixStart = Math.max(0, Math.floor(minX / ROAD_SPACING));
  const ixEnd = Math.min(Math.ceil(WORLD_SIZE / ROAD_SPACING), Math.ceil(maxX / ROAD_SPACING));
  const iyStart = Math.max(0, Math.floor(minY / ROAD_SPACING));
  const iyEnd = Math.min(Math.ceil(WORLD_SIZE / ROAD_SPACING), Math.ceil(maxY / ROAD_SPACING));

  if (!overlayOnly) {
    // 1. Subtle city parks & building rooftops inside each small block
    for (let by = Math.max(0, iyStart - 1); by <= iyEnd; by++) {
      for (let bx = Math.max(0, ixStart - 1); bx <= ixEnd; bx++) {
        const blockX = bx * ROAD_SPACING + 44;
        const blockY = by * ROAD_SPACING + 44;
        const blockS = ROAD_SPACING - 88;
        if (blockX + blockS < minX || blockX > maxX || blockY + blockS < minY || blockY > maxY) continue;

        if ((bx + by) % 4 === 0) {
          // Small neighborhood park block
          ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
          ctx.fillRect(blockX, blockY, blockS, blockS);
          ctx.fillStyle = 'rgba(22, 163, 74, 0.22)';
          ctx.beginPath();
          ctx.arc(blockX + blockS * 0.3, blockY + blockS * 0.35, 22, 0, Math.PI * 2);
          ctx.arc(blockX + blockS * 0.72, blockY + blockS * 0.68, 26, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Urban building pads
          ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.fillRect(blockX, blockY, blockS * 0.45, blockS * 0.44);
          ctx.fillRect(blockX + blockS * 0.55, blockY, blockS * 0.45, blockS * 0.48);
          ctx.fillRect(blockX, blockY + blockS * 0.54, blockS * 0.5, blockS * 0.46);
          ctx.fillRect(blockX + blockS * 0.58, blockY + blockS * 0.56, blockS * 0.42, blockS * 0.44);
        }
      }
    }

    // 2. Sidewalk curbs
    ctx.fillStyle = '#CBD5E1';
    for (let ix = ixStart; ix <= ixEnd; ix++) {
      const rx = ix * ROAD_SPACING;
      ctx.fillRect(rx - ROAD_CURB_W / 2, minY, ROAD_CURB_W, maxY - minY);
    }
    for (let iy = iyStart; iy <= iyEnd; iy++) {
      const ry = iy * ROAD_SPACING;
      ctx.fillRect(minX, ry - ROAD_CURB_W / 2, maxX - minX, ROAD_CURB_W);
    }
  }

  // 3. Asphalt streets (solid on base paper, translucent over captured territory)
  ctx.save();
  ctx.fillStyle = overlayOnly ? 'rgba(30, 41, 59, 0.34)' : '#334155';
  for (let ix = ixStart; ix <= ixEnd; ix++) {
    const rx = ix * ROAD_SPACING;
    ctx.fillRect(rx - ROAD_ASPHALT_W / 2, minY, ROAD_ASPHALT_W, maxY - minY);
  }
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = iy * ROAD_SPACING;
    ctx.fillRect(minX, ry - ROAD_ASPHALT_W / 2, maxX - minX, ROAD_ASPHALT_W);
  }

  // 4. Dashed lane markings along streets
  ctx.strokeStyle = overlayOnly ? 'rgba(255, 255, 255, 0.5)' : 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 16]);
  ctx.beginPath();
  for (let ix = ixStart; ix <= ixEnd; ix++) {
    const rx = ix * ROAD_SPACING;
    ctx.moveTo(rx, minY);
    ctx.lineTo(rx, maxY);
  }
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = iy * ROAD_SPACING;
    ctx.moveTo(minX, ry);
    ctx.lineTo(maxX, ry);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. Intersections: clean junction pads, zebra crosswalks, and mini roundabouts
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = iy * ROAD_SPACING;
    for (let ix = ixStart; ix <= ixEnd; ix++) {
      const rx = ix * ROAD_SPACING;
      ctx.fillStyle = overlayOnly ? 'rgba(30, 41, 59, 0.36)' : '#334155';
      ctx.fillRect(rx - ROAD_ASPHALT_W / 2, ry - ROAD_ASPHALT_W / 2, ROAD_ASPHALT_W, ROAD_ASPHALT_W);

      if ((ix + iy) % 3 === 0) {
        // Mini green-island roundabout
        ctx.fillStyle = overlayOnly ? 'rgba(16, 185, 129, 0.5)' : '#10B981';
        ctx.beginPath();
        ctx.arc(rx, ry, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = overlayOnly ? 'rgba(255, 255, 255, 0.55)' : '#F8FAFC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 23, 0, Math.PI * 2);
        ctx.stroke();
      } else if (!overlayOnly) {
        // Zebra crosswalks on 4 approaches
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        for (let s = -20; s <= 20; s += 10) {
          ctx.fillRect(rx + s - 2, ry - ROAD_ASPHALT_W / 2 - 10, 4, 9);
          ctx.fillRect(rx + s - 2, ry + ROAD_ASPHALT_W / 2 + 1, 4, 9);
          ctx.fillRect(rx - ROAD_ASPHALT_W / 2 - 10, ry + s - 2, 9, 4);
          ctx.fillRect(rx + ROAD_ASPHALT_W / 2 + 1, ry + s - 2, 9, 4);
        }
      }
    }
  }

  // 6. Tiny animated cars driving along both lanes (post-territory pass)
  if (overlayOnly) {
    const drawMiniCar = (cx: number, cy: number, angle: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      // Car shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(-10, -5, 22, 12);
      // Car body
      ctx.fillStyle = color;
      ctx.fillRect(-11, -6, 22, 12);
      // Windshield
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(1, -4.5, 5, 9);
      // Warm headlights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(9.5, -4.5, 2, 2.5);
      ctx.fillRect(9.5, 2, 2, 2.5);
      ctx.restore();
    };

    const roadLen = WORLD_SIZE;
    // Horizontal traffic
    for (let iy = iyStart; iy <= iyEnd; iy++) {
      const ry = iy * ROAD_SPACING;
      const speed = 135 + ((iy * 37) % 65);
      for (let c = 0; c < 10; c++) {
        const seed = ((iy * 997 + c * 1301) % roadLen);
        const dir = c % 2 === 0 ? 1 : -1;
        const laneY = ry + (dir === 1 ? 14 : -14);
        const rawX = dir === 1
          ? (seed + nowSec * speed) % roadLen
          : roadLen - ((seed + nowSec * speed) % roadLen);
        if (rawX >= minX - 30 && rawX <= maxX + 30) {
          drawMiniCar(rawX, laneY, dir === 1 ? 0 : Math.PI, CAR_COLORS[(iy + c) % CAR_COLORS.length]);
        }
      }
    }
    // Vertical traffic
    for (let ix = ixStart; ix <= ixEnd; ix++) {
      const rx = ix * ROAD_SPACING;
      const speed = 130 + ((ix * 43) % 70);
      for (let c = 0; c < 10; c++) {
        const seed = ((ix * 1103 + c * 1277) % roadLen);
        const dir = c % 2 === 0 ? 1 : -1;
        const laneX = rx + (dir === 1 ? -14 : 14);
        const rawY = dir === 1
          ? (seed + nowSec * speed) % roadLen
          : roadLen - ((seed + nowSec * speed) % roadLen);
        if (rawY >= minY - 30 && rawY <= maxY + 30) {
          drawMiniCar(laneX, rawY, dir === 1 ? Math.PI / 2 : -Math.PI / 2, CAR_COLORS[(ix + c + 2) % CAR_COLORS.length]);
        }
      }
    }
  }

  ctx.restore();
}

// Draws the playable 2-lane asphalt street network (when arena ITSELF has road-network shape!)
function drawRoadNetworkAsphalt(
  ctx: CanvasRenderingContext2D,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  overlayOnly: boolean,
  nowSec: number
) {
  const ixStart = Math.max(0, Math.floor((minX - ROAD_MIN_CENTER) / ROAD_PERIOD));
  const ixEnd = Math.min(13, Math.ceil((maxX - ROAD_MIN_CENTER) / ROAD_PERIOD));
  const iyStart = Math.max(0, Math.floor((minY - ROAD_MIN_CENTER) / ROAD_PERIOD));
  const iyEnd = Math.min(13, Math.ceil((maxY - ROAD_MIN_CENTER) / ROAD_PERIOD));

  ctx.save();
  if (!overlayOnly) {
    // Solid dark asphalt inside street network bounds
    ctx.fillStyle = '#334155';
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  }

  // Yellow double-shoulder lines & white dashed centerlines along every playable road
  ctx.strokeStyle = overlayOnly ? 'rgba(250, 204, 21, 0.35)' : 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let ix = ixStart; ix <= ixEnd; ix++) {
    const rx = ROAD_MIN_CENTER + ix * ROAD_PERIOD;
    ctx.moveTo(rx - ROAD_HALF_WIDTH + 12, minY);
    ctx.lineTo(rx - ROAD_HALF_WIDTH + 12, maxY);
    ctx.moveTo(rx + ROAD_HALF_WIDTH - 12, minY);
    ctx.lineTo(rx + ROAD_HALF_WIDTH - 12, maxY);
  }
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = ROAD_MIN_CENTER + iy * ROAD_PERIOD;
    ctx.moveTo(minX, ry - ROAD_HALF_WIDTH + 12);
    ctx.lineTo(maxX, ry - ROAD_HALF_WIDTH + 12);
    ctx.moveTo(minX, ry + ROAD_HALF_WIDTH - 12);
    ctx.lineTo(maxX, ry + ROAD_HALF_WIDTH - 12);
  }
  ctx.stroke();

  // Dashed white center divider down every road
  ctx.strokeStyle = overlayOnly ? 'rgba(255, 255, 255, 0.45)' : 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  for (let ix = ixStart; ix <= ixEnd; ix++) {
    const rx = ROAD_MIN_CENTER + ix * ROAD_PERIOD;
    ctx.moveTo(rx, minY);
    ctx.lineTo(rx, maxY);
  }
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = ROAD_MIN_CENTER + iy * ROAD_PERIOD;
    ctx.moveTo(minX, ry);
    ctx.lineTo(maxX, ry);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Intersections: junction pads, zebra crosswalks, and mini roundabouts
  for (let iy = iyStart; iy <= iyEnd; iy++) {
    const ry = ROAD_MIN_CENTER + iy * ROAD_PERIOD;
    for (let ix = ixStart; ix <= ixEnd; ix++) {
      const rx = ROAD_MIN_CENTER + ix * ROAD_PERIOD;
      if (!overlayOnly) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(rx - ROAD_HALF_WIDTH + 14, ry - ROAD_HALF_WIDTH + 14, (ROAD_HALF_WIDTH - 14) * 2, (ROAD_HALF_WIDTH - 14) * 2);

        // Zebra crosswalks on 4 approaches
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        for (let s = -95; s <= 95; s += 24) {
          ctx.fillRect(rx + s - 5, ry - ROAD_HALF_WIDTH - 24, 10, 22);
          ctx.fillRect(rx + s - 5, ry + ROAD_HALF_WIDTH + 2, 10, 22);
          ctx.fillRect(rx - ROAD_HALF_WIDTH - 24, ry + s - 5, 22, 10);
          ctx.fillRect(rx + ROAD_HALF_WIDTH + 2, ry + s - 5, 22, 10);
        }
      }

      if ((ix + iy) % 2 === 0) {
        // Decorative roundabout ring at alternating intersections
        ctx.strokeStyle = overlayOnly ? 'rgba(255, 255, 255, 0.4)' : 'rgba(248, 250, 252, 0.7)';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 12]);
        ctx.beginPath();
        ctx.arc(rx, ry, 58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Tiny animated cars cruising in the 2 lanes along the playable streets
  if (overlayOnly) {
    const drawMiniCar = (cx: number, cy: number, angle: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.fillRect(-13, -6, 28, 15);
      ctx.fillStyle = color;
      ctx.fillRect(-14, -7.5, 28, 15);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(2, -5.5, 6, 11);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(12, -5.5, 2.5, 3);
      ctx.fillRect(12, 2.5, 2.5, 3);
      ctx.restore();
    };

    const span = ROAD_MAX_CENTER - ROAD_MIN_CENTER + ROAD_HALF_WIDTH * 2;
    const baseMin = ROAD_MIN_CENTER - ROAD_HALF_WIDTH;
    for (let iy = iyStart; iy <= iyEnd; iy++) {
      const ry = ROAD_MIN_CENTER + iy * ROAD_PERIOD;
      const speed = 155 + ((iy * 41) % 70);
      for (let c = 0; c < 12; c++) {
        const seed = (iy * 997 + c * 911) % span;
        const dir = c % 2 === 0 ? 1 : -1;
        const laneY = ry + (dir === 1 ? 62 : -62);
        const cx = dir === 1
          ? baseMin + ((seed + nowSec * speed) % span)
          : baseMin + (span - ((seed + nowSec * speed) % span));
        if (cx >= minX - 40 && cx <= maxX + 40) {
          drawMiniCar(cx, laneY, dir === 1 ? 0 : Math.PI, CAR_COLORS[(iy + c) % CAR_COLORS.length]);
        }
      }
    }
    for (let ix = ixStart; ix <= ixEnd; ix++) {
      const rx = ROAD_MIN_CENTER + ix * ROAD_PERIOD;
      const speed = 150 + ((ix * 47) % 65);
      for (let c = 0; c < 12; c++) {
        const seed = (ix * 1019 + c * 887) % span;
        const dir = c % 2 === 0 ? 1 : -1;
        const laneX = rx + (dir === 1 ? -62 : 62);
        const cy = dir === 1
          ? baseMin + ((seed + nowSec * speed) % span)
          : baseMin + (span - ((seed + nowSec * speed) % span));
        if (cy >= minY - 40 && cy <= maxY + 40) {
          drawMiniCar(laneX, cy, dir === 1 ? Math.PI / 2 : -Math.PI / 2, CAR_COLORS[(ix + c + 3) % CAR_COLORS.length]);
        }
      }
    }
  }
  ctx.restore();
}

// Draws the solid 3D urban city block islands between roads (walls masking non-playable area!)
function drawRoadNetworkCityBlocks(
  ctx: CanvasRenderingContext2D,
  vMinX: number,
  vMinY: number,
  vMaxX: number,
  vMaxY: number
) {
  const blockSize = ROAD_PERIOD - ROAD_HALF_WIDTH * 2; // 520px urban blocks
  const bxStart = Math.max(0, Math.floor((vMinX - ROAD_MIN_CENTER - ROAD_HALF_WIDTH) / ROAD_PERIOD));
  const bxEnd = Math.min(12, Math.floor((vMaxX - ROAD_MIN_CENTER) / ROAD_PERIOD));
  const byStart = Math.max(0, Math.floor((vMinY - ROAD_MIN_CENTER - ROAD_HALF_WIDTH) / ROAD_PERIOD));
  const byEnd = Math.min(12, Math.floor((vMaxY - ROAD_MIN_CENTER) / ROAD_PERIOD));

  ctx.save();
  for (let by = byStart; by <= byEnd; by++) {
    const blockY = ROAD_MIN_CENTER + by * ROAD_PERIOD + ROAD_HALF_WIDTH;
    for (let bx = bxStart; bx <= bxEnd; bx++) {
      const blockX = ROAD_MIN_CENTER + bx * ROAD_PERIOD + ROAD_HALF_WIDTH;

      // Solid raised sidewalk & dark interior matching exact ROAD_INTERSECTION_RADIUS corner curve
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(blockX, blockY, blockSize, blockSize, 50);
      ctx.fill();
      ctx.stroke();

      if ((bx + by) % 4 === 0) {
        // City park plaza block
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.roundRect(blockX + 26, blockY + 26, blockSize - 52, blockSize - 52, 26);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(blockX + 140, blockY + 150, 42, 0, Math.PI * 2);
        ctx.arc(blockX + 370, blockY + 180, 36, 0, Math.PI * 2);
        ctx.arc(blockX + 240, blockY + 360, 48, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Elevated city building rooftops inside the block
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(blockX + 32, blockY + 32, 200, 210, 14);
        ctx.roundRect(blockX + 268, blockY + 32, 220, 180, 14);
        ctx.roundRect(blockX + 32, blockY + 276, 220, 212, 14);
        ctx.roundRect(blockX + 286, blockY + 246, 202, 242, 14);
        ctx.fill();
        ctx.stroke();

        // Warm lit rooftop accents / windows
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fillRect(blockX + 60, blockY + 60, 44, 18);
        ctx.fillRect(blockX + 300, blockY + 280, 48, 18);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.fillRect(blockX + 305, blockY + 66, 52, 18);
        ctx.fillRect(blockX + 64, blockY + 310, 48, 18);
      }
    }
  }

  // Outer perimeter city wall outside [660..11340]
  const outerMin = ROAD_MIN_CENTER - ROAD_HALF_WIDTH;
  const outerMax = ROAD_MAX_CENTER + ROAD_HALF_WIDTH;
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 14;
  ctx.strokeRect(outerMin, outerMin, outerMax - outerMin, outerMax - outerMin);
  ctx.restore();
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) return true;
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(any-pointer: coarse)').matches
    );
  }
  return false;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  engine,
  onPause
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputAnglesRef = useRef<(number | null)[]>([null, null, null, null]);
  const isBoostingRef = useRef<boolean>(false);
  const touchButtonBoostingRef = useRef<boolean>(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const touchBoostIdRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const steerTouchIdRef = useRef<number | null>(null);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchEventAtRef = useRef<number>(0);
  const gpAbilityLatchRef = useRef<boolean[]>([false, false, false, false]);
  const gpPauseLatchRef = useRef<boolean>(true);
  const lastP1PadSteerAtRef = useRef<number>(0);
  const active1PPadIndexRef = useRef<number | null>(null);
  const active2PPadIndexRef = useRef<number | null>(null);
  const lastMatchStartTimeRef = useRef<number>(engine.gameStartTime);
  const padStickStateRef = useRef<{
    lastAngle: number | null;
    reverseFrames: number;
  }[]>([
    { lastAngle: null, reverseFrames: 0 },
    { lastAngle: null, reverseFrames: 0 },
    { lastAngle: null, reverseFrames: 0 },
    { lastAngle: null, reverseFrames: 0 }
  ]);
  const [touchPos, setTouchPos] = useState<{ x: number; y: number; dx: number; dy: number; active: boolean }>({
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    active: false
  });

  const [inStorm, setInStorm] = useState(false);
  const inStormRef = useRef(false);
  const nameWidthCacheRef = useRef<Map<string, number>>(new Map());
  const cityPathCacheRef = useRef<{ cityId: string | null; path: Path2D | null }>({
    cityId: null,
    path: null
  });
  const safeZoneGradCacheRef = useRef<{
    ctx: CanvasRenderingContext2D | null;
    x: number;
    y: number;
    radius: number;
    grad: CanvasGradient | null;
  }>({ ctx: null, x: 0, y: 0, radius: -1, grad: null });

  // Independent camera coordinates for up to 4 split-screen players
  const camerasRef = useRef<{ x: number; y: number }[]>([
    { x: engine.localPlayers[0]?.x ?? WORLD_SIZE / 2, y: engine.localPlayers[0]?.y ?? WORLD_SIZE / 2 },
    { x: engine.localPlayers[1]?.x ?? WORLD_SIZE / 2, y: engine.localPlayers[1]?.y ?? WORLD_SIZE / 2 },
    { x: engine.localPlayers[2]?.x ?? WORLD_SIZE / 2, y: engine.localPlayers[2]?.y ?? WORLD_SIZE / 2 },
    { x: engine.localPlayers[3]?.x ?? WORLD_SIZE / 2, y: engine.localPlayers[3]?.y ?? WORLD_SIZE / 2 }
  ]);

  const isLocalMulti = engine.localPlayers.length > 1;
  const localCount = engine.localPlayers.length;
  const controlMode = engine.settings.localControlMode || (localCount === 2 ? 'touch_plus_pad' : 'all_pads');
  const p1UsesTouch = localCount === 1 || (localCount === 2 && controlMode === 'touch_plus_pad');

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (!canvasRef.current) return;
      canvasRef.current.width = window.innerWidth;
      canvasRef.current.height = window.innerHeight;
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keyboard controls (P1 uses WASD/Arrows/Space/E in 1P or Touch+Pad 2P)
  useEffect(() => {
    const activeKeys: Record<string, boolean> = {};

    const updateDirectionFromKeys = () => {
      let dx = 0;
      let dy = 0;

      if (activeKeys['ArrowUp'] || activeKeys['KeyW'] || activeKeys['w']) dy -= 1;
      if (activeKeys['ArrowDown'] || activeKeys['KeyS'] || activeKeys['s']) dy += 1;
      if (activeKeys['ArrowLeft'] || activeKeys['KeyA'] || activeKeys['a']) dx -= 1;
      if (activeKeys['ArrowRight'] || activeKeys['KeyD'] || activeKeys['d']) dx += 1;

      if (dx !== 0 || dy !== 0) {
        inputAnglesRef.current[0] = Math.atan2(dy, dx);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        isBoostingRef.current = true;
      } else if (
        e.code === 'KeyE' ||
        e.code === 'KeyQ' ||
        e.code === 'KeyF' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        e.preventDefault();
        engine.activateHumanAbility(0);
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        onPause();
      } else {
        activeKeys[e.code] = true;
        activeKeys[e.key] = true;
        updateDirectionFromKeys();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isBoostingRef.current = false;
      } else {
        delete activeKeys[e.code];
        delete activeKeys[e.key];
        updateDirectionFromKeys();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [engine, onPause]);

  // Global Mouse controls for P1 (only steers when cursor actually moves so stationary mouse never fights Touch or Controller)
  useEffect(() => {
    if (!p1UsesTouch) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastP1PadSteerAtRef.current < 1500 || now - lastTouchEventAtRef.current < 1200) {
        lastMousePosRef.current = { x: e.clientX, y: e.clientY };
        return;
      }
      const prev = lastMousePosRef.current;
      if (prev && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 8) {
        return;
      }
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };

      const w = window.innerWidth;
      const h = window.innerHeight;
      let centerX = w / 2;
      let centerY = h / 2;
      if (localCount === 2) {
        if (w >= h) {
          centerX = w * 0.25;
        } else {
          centerY = h * 0.75;
        }
      }
      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;
      if (Math.hypot(dx, dy) > 15) {
        inputAnglesRef.current[0] = Math.atan2(dy, dx);
      }
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        isBoostingRef.current = false;
      }
    };

    const handleWindowTouch = () => {
      lastTouchEventAtRef.current = performance.now();
      setIsTouchDevice(prev => (prev ? prev : true));
    };

    const handleWindowBlur = () => {
      isBoostingRef.current = false;
      touchButtonBoostingRef.current = false;
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('touchstart', handleWindowTouch, { passive: true });
    window.addEventListener('touchend', handleWindowTouch, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('touchstart', handleWindowTouch);
      window.removeEventListener('touchend', handleWindowTouch);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [p1UsesTouch, localCount]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!p1UsesTouch) return;
    if (e.button === 0) {
      isBoostingRef.current = true;
    } else if (e.button === 2) {
      e.preventDefault();
      engine.activateHumanAbility(0);
    }
  }, [engine, p1UsesTouch]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (!p1UsesTouch) return;
    if (e.button === 0) {
      isBoostingRef.current = false;
    }
  }, [p1UsesTouch]);

  // Multi-touch direct hand steering + 2nd-finger simultaneous boost (also works alongside Gamepad & HUD buttons!)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchEventAtRef.current = performance.now();
    if (!isTouchDevice) setIsTouchDevice(true);
    if (!p1UsesTouch) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (steerTouchIdRef.current === null) {
        steerTouchIdRef.current = touch.identifier;
        touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        setTouchPos({ x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, active: true });
      } else if (touchBoostIdRef.current === null) {
        touchBoostIdRef.current = touch.identifier;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchEventAtRef.current = performance.now();
    if (!p1UsesTouch) return;
    if (steerTouchIdRef.current === null || !touchStartRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === steerTouchIdRef.current) {
        const dx = touch.clientX - touchStartRef.current.x;
        const dy = touch.clientY - touchStartRef.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          inputAnglesRef.current[0] = Math.atan2(dy, dx);
        }
        const clamped = Math.min(28, dist);
        const ang = Math.atan2(dy, dx);
        setTouchPos(prev => ({
          ...prev,
          dx: dist > 0 ? Math.cos(ang) * clamped : 0,
          dy: dist > 0 ? Math.sin(ang) * clamped : 0
        }));
        break;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchEventAtRef.current = performance.now();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const id = e.changedTouches[i].identifier;
      if (id === steerTouchIdRef.current) {
        steerTouchIdRef.current = null;
        touchStartRef.current = null;
        setTouchPos(prev => ({ ...prev, dx: 0, dy: 0, active: false }));
      } else if (id === touchBoostIdRef.current) {
        touchBoostIdRef.current = null;
      }
    }
    if (e.touches.length === 0) {
      steerTouchIdRef.current = null;
      touchBoostIdRef.current = null;
      touchStartRef.current = null;
      setTouchPos(prev => (prev.active ? { ...prev, dx: 0, dy: 0, active: false } : prev));
    }
  };

  // Main Render Loop (1 Screen OR 2-4 Split Screens!)
  useEffect(() => {
    let animId: number;
    let cachedCtx: CanvasRenderingContext2D | null = null;
    let cachedCanvas: HTMLCanvasElement | null = null;
    let lastRafMs = 0;
    let highRefreshAccMs = 0;

    // Reusable per-frame scratch buffers (zero GC allocation during 60 FPS loop)
    const padBoostsBuf = [false, false, false, false];
    const connectedPadsBuf: Gamepad[] = [];
    const stepInputsBuf = [
      { angle: null as number | null, isBoosting: false },
      { angle: null as number | null, isBoosting: false },
      { angle: null as number | null, isBoosting: false },
      { angle: null as number | null, isBoosting: false }
    ];
    const viewportsBuf = [
      { x: 0, y: 0, w: 0, h: 0, playerIdx: 0 },
      { x: 0, y: 0, w: 0, h: 0, playerIdx: 1 },
      { x: 0, y: 0, w: 0, h: 0, playerIdx: 2 },
      { x: 0, y: 0, w: 0, h: 0, playerIdx: 3 }
    ];

    const isPadInputActive = (pad: Gamepad): boolean => {
      const lx = pad.axes[0] || 0;
      const ly = pad.axes[1] || 0;
      if (lx * lx + ly * ly > 0.36 * 0.36) return true;
      for (let b = 0; b < Math.min(16, pad.buttons.length); b++) {
        if (pad.buttons[b]?.pressed) return true;
      }
      return false;
    };

    const readGamepadInput = (pad: Gamepad, playerIdx: number, nowPerf: number): boolean => {
      const st = padStickStateRef.current[playerIdx];

      // 1. D-Pad takes crisp priority and locks direction cleanly when released
      let dpx = 0;
      let dpy = 0;
      if (pad.buttons[12]?.pressed) dpy -= 1;
      if (pad.buttons[13]?.pressed) dpy += 1;
      if (pad.buttons[14]?.pressed) dpx -= 1;
      if (pad.buttons[15]?.pressed) dpx += 1;

      if (dpx !== 0 || dpy !== 0) {
        const dpadAngle = Math.atan2(dpy, dpx);
        inputAnglesRef.current[playerIdx] = dpadAngle;
        st.lastAngle = dpadAngle;
        st.reverseFrames = 0;
        if (playerIdx === 0) lastP1PadSteerAtRef.current = nowPerf;
      } else {
        // 2. Left Analog Stick: smooth zero-delay turning, lock direction on release,
        // and only require 2 frames if reversing >123° at moderate magnitude (eliminates spring snap-back!)
        const rawLx = pad.axes[0] ?? 0;
        const rawLy = pad.axes[1] ?? 0;
        const lx = Number.isFinite(rawLx) ? Math.max(-1, Math.min(1, rawLx)) : 0;
        const ly = Number.isFinite(rawLy) ? Math.max(-1, Math.min(1, rawLy)) : 0;
        const lMag = Math.hypot(lx, ly);
        const DEADZONE = 0.36;

        if (lMag <= DEADZONE) {
          st.reverseFrames = 0;
        } else {
          const rawAng = Math.atan2(ly, lx);
          const refAng =
            st.lastAngle ??
            inputAnglesRef.current[playerIdx] ??
            engine.localPlayers[playerIdx]?.angle ??
            rawAng;
          let diff = Math.abs(rawAng - refAng) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;

          let allowTurn = true;
          if (diff > 2.2 && lMag < 0.65) {
            st.reverseFrames += 1;
            allowTurn = st.reverseFrames >= 2;
          } else {
            st.reverseFrames = 0;
          }

          if (allowTurn) {
            inputAnglesRef.current[playerIdx] = rawAng;
            st.lastAngle = rawAng;
            st.reverseFrames = 0;
            if (playerIdx === 0) lastP1PadSteerAtRef.current = nowPerf;
          }
        }
      }

      const boost = Boolean(
        pad.buttons[0]?.pressed ||
        (pad.buttons[7]?.value ?? 0) > 0.35 ||
        (pad.buttons[6]?.value ?? 0) > 0.35
      );

      const padAbility = Boolean(
        pad.buttons[2]?.pressed ||
        pad.buttons[1]?.pressed ||
        pad.buttons[5]?.pressed ||
        pad.buttons[4]?.pressed
      );
      if (padAbility && !gpAbilityLatchRef.current[playerIdx]) {
        engine.activateHumanAbility(playerIdx);
      }
      gpAbilityLatchRef.current[playerIdx] = padAbility;

      return boost;
    };

    const fillSplitViewports = (w: number, h: number, count: number): number => {
      if (count <= 1) {
        viewportsBuf[0].x = 0;
        viewportsBuf[0].y = 0;
        viewportsBuf[0].w = w;
        viewportsBuf[0].h = h;
        viewportsBuf[0].playerIdx = 0;
        return 1;
      }
      if (count === 2) {
        if (w >= h) {
          const halfW = Math.floor(w / 2);
          viewportsBuf[0].x = 0;
          viewportsBuf[0].y = 0;
          viewportsBuf[0].w = halfW;
          viewportsBuf[0].h = h;
          viewportsBuf[0].playerIdx = 0;
          viewportsBuf[1].x = halfW;
          viewportsBuf[1].y = 0;
          viewportsBuf[1].w = w - halfW;
          viewportsBuf[1].h = h;
          viewportsBuf[1].playerIdx = 1;
        } else {
          const halfH = Math.floor(h / 2);
          // Portrait mobile: P1 on bottom half for comfy thumb touch, P2 on top half!
          viewportsBuf[0].x = 0;
          viewportsBuf[0].y = halfH;
          viewportsBuf[0].w = w;
          viewportsBuf[0].h = h - halfH;
          viewportsBuf[0].playerIdx = 0;
          viewportsBuf[1].x = 0;
          viewportsBuf[1].y = 0;
          viewportsBuf[1].w = w;
          viewportsBuf[1].h = halfH;
          viewportsBuf[1].playerIdx = 1;
        }
        return 2;
      }
      // 3 or 4 players -> 2x2 Grid
      const halfW = Math.floor(w / 2);
      const halfH = Math.floor(h / 2);
      viewportsBuf[0].x = 0; viewportsBuf[0].y = 0; viewportsBuf[0].w = halfW; viewportsBuf[0].h = halfH; viewportsBuf[0].playerIdx = 0;
      viewportsBuf[1].x = halfW; viewportsBuf[1].y = 0; viewportsBuf[1].w = w - halfW; viewportsBuf[1].h = halfH; viewportsBuf[1].playerIdx = 1;
      viewportsBuf[2].x = 0; viewportsBuf[2].y = halfH; viewportsBuf[2].w = halfW; viewportsBuf[2].h = h - halfH; viewportsBuf[2].playerIdx = 2;
      if (count >= 4) {
        viewportsBuf[3].x = halfW; viewportsBuf[3].y = halfH; viewportsBuf[3].w = w - halfW; viewportsBuf[3].h = h - halfH; viewportsBuf[3].playerIdx = 3;
        return 4;
      }
      return 3;
    };

    const render = (rafMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (cachedCanvas !== canvas || !cachedCtx) {
        cachedCanvas = canvas;
        cachedCtx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
      }
      const ctx = cachedCtx;
      if (!ctx) return;

      const deltaMs = lastRafMs > 0 ? Math.min(45, rafMs - lastRafMs) : 16.67;
      lastRafMs = rafMs;

      // Reset stale steering/touch refs whenever a new match starts or restarts
      if (lastMatchStartTimeRef.current !== engine.gameStartTime) {
        lastMatchStartTimeRef.current = engine.gameStartTime;
        inputAnglesRef.current = [null, null, null, null];
        padStickStateRef.current = [
          { lastAngle: null, reverseFrames: 0 },
          { lastAngle: null, reverseFrames: 0 },
          { lastAngle: null, reverseFrames: 0 },
          { lastAngle: null, reverseFrames: 0 }
        ];
        isBoostingRef.current = false;
        touchButtonBoostingRef.current = false;
        steerTouchIdRef.current = null;
        touchBoostIdRef.current = null;
        touchStartRef.current = null;
      }

      const count = engine.localPlayers.length;
      const ctrlMode = engine.settings.localControlMode || (count === 2 ? 'touch_plus_pad' : 'all_pads');
      padBoostsBuf[0] = false;
      padBoostsBuf[1] = false;
      padBoostsBuf[2] = false;
      padBoostsBuf[3] = false;

      // 0. Poll Connected Electronic Controllers / Gamepads cleanly
      if (!engine.isPaused && engine.isRunning && navigator.getGamepads) {
        const rawPads = navigator.getGamepads();
        connectedPadsBuf.length = 0;
        let anyPausePressed = false;
        for (let i = 0; i < rawPads.length; i++) {
          const gp = rawPads[i];
          if (gp && gp.connected && (gp.axes.length >= 2 || gp.buttons.length >= 1)) {
            connectedPadsBuf.push(gp);
            if (gp.buttons[9]?.pressed) anyPausePressed = true;
          }
        }
        if (connectedPadsBuf.length > 1) {
          connectedPadsBuf.sort((a, b) => a.index - b.index);
        }

        if (anyPausePressed && !gpPauseLatchRef.current) {
          gpPauseLatchRef.current = true;
          onPause();
        } else if (!anyPausePressed) {
          gpPauseLatchRef.current = false;
        }

        if (count === 1) {
          let activePad: Gamepad | undefined;
          let chosenPad: Gamepad | undefined = connectedPadsBuf[0];
          for (let i = 0; i < connectedPadsBuf.length; i++) {
            const p = connectedPadsBuf[i];
            if (!activePad && isPadInputActive(p)) activePad = p;
            if (p.index === active1PPadIndexRef.current) chosenPad = p;
          }
          if (activePad) {
            active1PPadIndexRef.current = activePad.index;
            chosenPad = activePad;
          }
          if (chosenPad) {
            padBoostsBuf[0] = readGamepadInput(chosenPad, 0, rafMs);
          }
        } else if (count === 2 && ctrlMode === 'touch_plus_pad') {
          let activeP2Pad: Gamepad | undefined;
          let p2Pad: Gamepad | undefined = connectedPadsBuf[0];
          for (let i = 0; i < connectedPadsBuf.length; i++) {
            const p = connectedPadsBuf[i];
            if (!activeP2Pad && isPadInputActive(p)) activeP2Pad = p;
            if (p.index === active2PPadIndexRef.current) p2Pad = p;
          }
          if (activeP2Pad) {
            active2PPadIndexRef.current = activeP2Pad.index;
            p2Pad = activeP2Pad;
          }
          if (p2Pad) {
            padBoostsBuf[1] = readGamepadInput(p2Pad, 1, rafMs);
          }
        } else {
          for (let pIdx = 0; pIdx < count; pIdx++) {
            if (connectedPadsBuf[pIdx]) {
              padBoostsBuf[pIdx] = readGamepadInput(connectedPadsBuf[pIdx], pIdx, rafMs);
            }
          }
        }
      } else {
        gpPauseLatchRef.current = true;
      }

      // 1. Step the game engine with a fixed 60Hz timestep accumulator so 30Hz/60Hz/75Hz/120Hz/144Hz devices move at identical real-time speed!
      const p1TouchBoost =
        isBoostingRef.current ||
        touchButtonBoostingRef.current ||
        touchBoostIdRef.current !== null;

      for (let idx = 0; idx < count; idx++) {
        stepInputsBuf[idx].angle = inputAnglesRef.current[idx];
        stepInputsBuf[idx].isBoosting = (idx === 0 && p1UsesTouch ? p1TouchBoost : false) || padBoostsBuf[idx];
      }
      stepInputsBuf.length = count;

      const STEP_MS = 1000 / 60;
      highRefreshAccMs = Math.min(STEP_MS * 3, highRefreshAccMs + deltaMs);
      let stepsThisFrame = 0;
      while (highRefreshAccMs >= STEP_MS && stepsThisFrame < 3) {
        engine.updateLocalPlayers(stepInputsBuf);
        highRefreshAccMs -= STEP_MS;
        stepsThisFrame++;
      }
      if (stepsThisFrame > 0) {
        engine.flushTerritoryCanvas();
      }

      if (engine.isHumanInStorm !== inStormRef.current) {
        inStormRef.current = engine.isHumanInStorm;
        setInStorm(engine.isHumanInStorm);
      }

      const fullW = canvas.width;
      const fullH = canvas.height;
      const nowMs = Date.now();
      const nowSec = nowMs * 0.001;

      // Clear background
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, fullW, fullH);

      const vpCount = fillSplitViewports(fullW, fullH, count);

      for (let vIdx = 0; vIdx < vpCount; vIdx++) {
        const vp = viewportsBuf[vIdx];
        const lp = engine.localPlayers[vp.playerIdx];
        if (!lp) continue;

        const cam = camerasRef.current[vp.playerIdx];
        const followTarget = lp.isAlive
          ? lp
          : count === 1 && engine.isSpectatingMode()
          ? engine.getSpectateTarget()
          : null;
        if (followTarget) {
          const camDist = Math.hypot(followTarget.x - cam.x, followTarget.y - cam.y);
          if (camDist > 1200) {
            cam.x = followTarget.x;
            cam.y = followTarget.y;
          } else {
            cam.x += (followTarget.x - cam.x) * 0.16;
            cam.y += (followTarget.y - cam.y) * 0.16;
          }
        }
        const camX = cam.x;
        const camY = cam.y;
        const viewW = vp.w;
        const viewH = vp.h;

        ctx.save();
        ctx.beginPath();
        ctx.rect(vp.x, vp.y, vp.w, vp.h);
        ctx.clip();

        // Translate to this viewport's center
        ctx.translate(vp.x + viewW / 2 - camX, vp.y + viewH / 2 - camY);

      const vMinX = camX - viewW / 2;
      const vMaxX = camX + viewW / 2;
      const vMinY = camY - viewH / 2;
      const vMaxY = camY + viewH / 2;
      const clipX = Math.max(0, vMinX);
      const clipY = Math.max(0, vMinY);
      const clipMaxX = Math.min(WORLD_SIZE, vMaxX);
      const clipMaxY = Math.min(WORLD_SIZE, vMaxY);

      const city = engine.currentCity;
      const activeCityId = city ? city.id : null;
      if (cityPathCacheRef.current.cityId !== activeCityId) {
        if (city && engine.cityPolygonWorld.length >= 3) {
          const p2d = new Path2D();
          const pts = engine.cityPolygonWorld;
          p2d.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            p2d.lineTo(pts[i].x, pts[i].y);
          }
          p2d.closePath();
          cityPathCacheRef.current = { cityId: activeCityId, path: p2d };
        } else {
          cityPathCacheRef.current = { cityId: activeCityId, path: null };
        }
      }
      const cityPath = cityPathCacheRef.current.path;

      // Subtle ocean coordinate grid outside the country silhouette
      if (cityPath) {
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
        ctx.lineWidth = 1;
        const oceanStep = 240;
        const ox0 = Math.floor(vMinX / oceanStep) * oceanStep;
        const ox1 = Math.ceil(vMaxX / oceanStep) * oceanStep;
        const oy0 = Math.floor(vMinY / oceanStep) * oceanStep;
        const oy1 = Math.ceil(vMaxY / oceanStep) * oceanStep;
        ctx.beginPath();
        for (let x = ox0; x <= ox1; x += oceanStep) {
          ctx.moveTo(x, vMinY);
          ctx.lineTo(x, vMaxY);
        }
        for (let y = oy0; y <= oy1; y += oceanStep) {
          ctx.moveTo(vMinX, y);
          ctx.lineTo(vMaxX, y);
        }
        ctx.stroke();
      }

      const showCarRoads = Boolean(city?.hasCarRoads || engine.settings.showCarRoads);

      if (engine.isRoadMap) {
        // Real Street-Network Playable Shape: streets clipped strictly to cityBounds, city blocks drawn above territory!
        const rMinX = Math.max(engine.cityBounds.minX, vMinX);
        const rMinY = Math.max(engine.cityBounds.minY, vMinY);
        const rMaxX = Math.min(engine.cityBounds.maxX, vMaxX);
        const rMaxY = Math.min(engine.cityBounds.maxY, vMaxY);

        if (rMaxX > rMinX && rMaxY > rMinY) {
          drawRoadNetworkAsphalt(ctx, rMinX, rMinY, rMaxX, rMaxY, false, 0);
        }

        // Draw captured territory on the roads
        ctx.imageSmoothingEnabled = true;
        const txStart = Math.max(0, Math.floor(vMinX / TILE_WORLD_SIZE));
        const txEnd = Math.min(TILE_GRID - 1, Math.floor(vMaxX / TILE_WORLD_SIZE));
        const tyStart = Math.max(0, Math.floor(vMinY / TILE_WORLD_SIZE));
        const tyEnd = Math.min(TILE_GRID - 1, Math.floor(vMaxY / TILE_WORLD_SIZE));

        for (let ty = tyStart; ty <= tyEnd; ty++) {
          for (let tx = txStart; tx <= txEnd; tx++) {
            const tile = engine.territoryTiles[ty * TILE_GRID + tx];
            if (tile) {
              ctx.drawImage(tile.canvas, tile.wx, tile.wy, TILE_WORLD_SIZE, TILE_WORLD_SIZE);
            }
          }
        }

        // Keep road lane lines & animated cars visible over painted streets
        if (rMaxX > rMinX && rMaxY > rMinY) {
          drawRoadNetworkAsphalt(ctx, rMinX, rMinY, rMaxX, rMaxY, true, nowSec);
        }

        // Draw solid 3D urban city block islands between streets (masks block interiors cleanly!)
        drawRoadNetworkCityBlocks(ctx, vMinX, vMinY, vMaxX, vMaxY);
      } else {
        // 4. Draw Visible World Arena (Clipped strictly to Country Silhouette when a country/city is chosen!)
        if (cityPath) {
          ctx.save();
          ctx.clip(cityPath);
        }

        if (clipMaxX > clipX && clipMaxY > clipY) {
          ctx.fillStyle = city ? city.paperBg : '#FFFFFF';
          ctx.fillRect(clipX, clipY, clipMaxX - clipX, clipMaxY - clipY);

          // Faint translucent flag stripe wash across the country shape so its silhouette wears its flag colors
          if (city && city.flagColors.length > 0 && !showCarRoads) {
            const cb = engine.cityBounds;
            const bh = (cb.maxY - cb.minY) / city.flagColors.length;
            ctx.save();
            ctx.globalAlpha = 0.055;
            for (let f = 0; f < city.flagColors.length; f++) {
              const bandY = cb.minY + f * bh;
              const y0 = Math.max(clipY, bandY);
              const y1 = Math.min(clipMaxY, bandY + bh);
              if (y1 > y0) {
                ctx.fillStyle = city.flagColors[f];
                ctx.fillRect(clipX, y0, clipMaxX - clipX, y1 - y0);
              }
            }
            ctx.restore();
          }

          if (showCarRoads) {
            drawCityRoadsLayer(ctx, clipX, clipY, clipMaxX, clipMaxY, false, 0);
          } else {
            // Graph paper grid lines tinted to selected country/city
            ctx.strokeStyle = city ? city.gridColor : '#e2e8f0';
            ctx.lineWidth = 1;
            const step = 80;
            const startGridX = Math.max(0, Math.floor(clipX / step) * step);
            const endGridX = Math.min(WORLD_SIZE, Math.ceil(clipMaxX / step) * step);
            const startGridY = Math.max(0, Math.floor(clipY / step) * step);
            const endGridY = Math.min(WORLD_SIZE, Math.ceil(clipMaxY / step) * step);

            ctx.beginPath();
            for (let x = startGridX; x <= endGridX; x += step) {
              ctx.moveTo(x, clipY);
              ctx.lineTo(x, clipMaxY);
            }
            for (let y = startGridY; y <= endGridY; y += step) {
              ctx.moveTo(clipX, y);
              ctx.lineTo(clipMaxX, y);
            }
            ctx.stroke();
          }

          // Subtle center city landmark watermark when near city center
          if (city && Math.abs(camX - engine.cityCenter.x) < 1000 && Math.abs(camY - engine.cityCenter.y) < 1000) {
            ctx.save();
            ctx.globalAlpha = 0.14;
            ctx.fillStyle = city.primaryColor;
            ctx.textAlign = 'center';
            ctx.font = 'bold 72px "Plus Jakarta Sans", Tajawal, sans-serif';
            ctx.fillText(`${city.flag} ${city.cityAr}`, engine.cityCenter.x, engine.cityCenter.y - 15);
            ctx.font = 'bold 34px "Plus Jakarta Sans", Tajawal, sans-serif';
            ctx.fillText(city.countryAr, engine.cityCenter.x, engine.cityCenter.y + 38);
            ctx.restore();
          }
        }

        // 5. Draw Conquered Territory: High-resolution smooth line-following vector tiles (clipped inside country shape!)
        ctx.imageSmoothingEnabled = true;
        const txStart = Math.max(0, Math.floor(vMinX / TILE_WORLD_SIZE));
        const txEnd = Math.min(TILE_GRID - 1, Math.floor(vMaxX / TILE_WORLD_SIZE));
        const tyStart = Math.max(0, Math.floor(vMinY / TILE_WORLD_SIZE));
        const tyEnd = Math.min(TILE_GRID - 1, Math.floor(vMaxY / TILE_WORLD_SIZE));

        for (let ty = tyStart; ty <= tyEnd; ty++) {
          for (let tx = txStart; tx <= txEnd; tx++) {
            const tile = engine.territoryTiles[ty * TILE_GRID + tx];
            if (tile) {
              ctx.drawImage(tile.canvas, tile.wx, tile.wy, TILE_WORLD_SIZE, TILE_WORLD_SIZE);
            }
          }
        }

        // Keep crisp small streets & tiny moving cars visible above captured territory
        if (showCarRoads && clipMaxX > clipX && clipMaxY > clipY) {
          drawCityRoadsLayer(ctx, clipX, clipY, clipMaxX, clipMaxY, true, nowSec);
        }

        if (cityPath) {
          ctx.restore(); // Release country polygon clip before stroking outer coastline border

          ctx.save();
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.strokeStyle = city!.borderColor;
          ctx.lineWidth = 22;
          ctx.stroke(cityPath);
          if (city!.flagColors.length > 1) {
            ctx.strokeStyle = city!.trailColor;
            ctx.lineWidth = 8;
            ctx.stroke(cityPath);
          }
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 2.5;
          ctx.stroke(cityPath);
          ctx.restore();
        } else if (vMinX < 28 || vMaxX > WORLD_SIZE - 28 || vMinY < 28 || vMaxY > WORLD_SIZE - 28) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 14;
          ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);
        }
      }

      // 6. DRAW CIRCULAR PURPLE STORM SURROUNDING THE ENTIRE ARENA (fast zero-shadowBlur GPU path)
      if (engine.safeZone) {
        const sz = engine.safeZone;
        const pad = 800;
        const pulse = (Math.sin(nowMs / 220) + 1) / 2;
        ctx.save();

        // Reuse cached radial gradient unless safeZone center/radius changed meaningfully
        const gradCache = safeZoneGradCacheRef.current;
        const roundedRad = Math.round(sz.radius / 3) * 3;
        if (
          gradCache.ctx !== ctx ||
          !gradCache.grad ||
          gradCache.x !== sz.x ||
          gradCache.y !== sz.y ||
          gradCache.radius !== roundedRad
        ) {
          const grad = ctx.createRadialGradient(
            sz.x,
            sz.y,
            Math.max(10, sz.radius),
            sz.x,
            sz.y,
            sz.radius + 460
          );
          grad.addColorStop(0, 'rgba(147, 51, 234, 0.44)');
          grad.addColorStop(0.55, 'rgba(126, 34, 206, 0.62)');
          grad.addColorStop(1, 'rgba(88, 28, 135, 0.78)');
          gradCache.ctx = ctx;
          gradCache.x = sz.x;
          gradCache.y = sz.y;
          gradCache.radius = roundedRad;
          gradCache.grad = grad;
        }

        // Fill EVERYTHING outside the safe circle in vivid purple
        ctx.beginPath();
        ctx.rect(vMinX - pad, vMinY - pad, viewW + pad * 2, viewH + pad * 2);
        ctx.arc(sz.x, sz.y, sz.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradCache.grad;
        ctx.fill('evenodd');

        // Soft outer purple haze rim hugging the circle boundary (fast wide translucent stroke instead of shadowBlur)
        ctx.beginPath();
        ctx.arc(sz.x, sz.y, sz.radius + 14, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.34)';
        ctx.lineWidth = 34;
        ctx.stroke();

        // Main circular zone boundary + bright inner ring
        ctx.beginPath();
        ctx.arc(sz.x, sz.y, sz.radius, 0, Math.PI * 2);
        ctx.strokeStyle = '#9333ea';
        ctx.lineWidth = 11;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
        ctx.lineWidth = 3 + pulse * 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.setLineDash([28, 22]);
        ctx.lineDashOffset = -(nowMs * 0.04) % 50;
        ctx.arc(sz.x, sz.y, Math.max(12, sz.radius - 8), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 208, 254, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.setLineDash([]);

        // Next smaller target circle preview while shrinking
        if (sz.targetRadius < sz.radius - 10) {
          ctx.beginPath();
          ctx.setLineDash([22, 16]);
          ctx.arc(sz.x, sz.y, sz.targetRadius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(243, 232, 255, 0.76)';
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      }

      // 6.5 Draw Bed Wars Main Bases & Matching-Color Beds
      const renderPad = 180;
      const minViewX = camX - viewW / 2 - renderPad;
      const maxViewX = camX + viewW / 2 + renderPad;
      const minViewY = camY - viewH / 2 - renderPad;
      const maxViewY = camY + viewH / 2 + renderPad;

      if (engine.settings.mode === 'bed_wars') {
        drawBedWarsBeds(ctx, engine, minViewX, maxViewX, minViewY, maxViewY, nowSec);
      }

      // 7. Draw Trails & In-Arena Money Collection Points (Viewport culled)
      if (engine.coins.length > 0) {
        drawMoneyPickups(ctx, engine.coins, minViewX, maxViewX, minViewY, maxViewY, nowSec);
      }

      if (engine.hearts.length > 0) {
        drawHeartPickups(ctx, engine.hearts, minViewX, maxViewX, minViewY, maxViewY, nowSec);
      }

      for (let i = 0; i < engine.players.length; i++) {
        const p = engine.players[i];
        if (!p.isAlive || p.trail.length < 2) continue;

        const midPt = p.trail[Math.floor(p.trail.length / 2)];
        if (p.x < minViewX && p.trail[0].x < minViewX && midPt.x < minViewX) continue;
        if (p.x > maxViewX && p.trail[0].x > maxViewX && midPt.x > maxViewX) continue;
        if (p.y < minViewY && p.trail[0].y < minViewY && midPt.y < minViewY) continue;
        if (p.y > maxViewY && p.trail[0].y > maxViewY && midPt.y > maxViewY) continue;

        // Smooth rounded trail ribbon matching the captured territory curve
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let j = 1; j < p.trail.length; j++) {
          const nextPt = j + 1 < p.trail.length ? p.trail[j + 1] : p;
          const mx = (p.trail[j].x + nextPt.x) * 0.5;
          const my = (p.trail[j].y + nextPt.y) * 0.5;
          ctx.quadraticCurveTo(p.trail[j].x, p.trail[j].y, mx, my);
        }
        ctx.lineTo(p.x, p.y);

        // Subtle outer border behind trail for crisp contrast
        ctx.strokeStyle = p.darkColor;
        ctx.lineWidth = HEAD_SIZE + 4;
        ctx.stroke();

        // Main smooth trail ribbon
        ctx.strokeStyle = p.color;
        ctx.lineWidth = HEAD_SIZE;
        ctx.stroke();
      }

      // 7.5. Draw Active Ability Shockwave Rings & Projectiles (Rockets / Shurikens)
      if (engine.abilityRings.length > 0) {
        for (let i = 0; i < engine.abilityRings.length; i++) {
          const ring = engine.abilityRings[i];
          if (ring.x < minViewX - ring.maxRadius || ring.x > maxViewX + ring.maxRadius) continue;
          if (ring.y < minViewY - ring.maxRadius || ring.y > maxViewY + ring.maxRadius) continue;
          ctx.save();
          ctx.globalAlpha = Math.max(0, ring.alpha * 0.22);
          ctx.fillStyle = ring.color;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = Math.max(0, ring.alpha);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (engine.projectiles.length > 0) {
        for (let i = 0; i < engine.projectiles.length; i++) {
          const proj = engine.projectiles[i];
          if (proj.x < minViewX || proj.x > maxViewX || proj.y < minViewY || proj.y > maxViewY) continue;
          ctx.save();
          ctx.translate(proj.x, proj.y);
          if (proj.kind === 'rocket') {
            ctx.rotate(proj.angle);
            // Exhaust flame
            const flameLen = 18 + Math.sin(nowMs * 0.04) * 5;
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.moveTo(-12, -5);
            ctx.lineTo(-12 - flameLen, 0);
            ctx.lineTo(-12, 5);
            ctx.closePath();
            ctx.fill();
            // Rocket body
            ctx.fillStyle = proj.color;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(18, 0);
            ctx.lineTo(-10, -8);
            ctx.lineTo(-6, 0);
            ctx.lineTo(-10, 8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Spinning 4-blade Ninja Shuriken
            ctx.rotate(nowSec * 18);
            ctx.fillStyle = '#C084FC';
            ctx.strokeStyle = '#3B0764';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let b = 0; b < 4; b++) {
              const a = (b * Math.PI) / 2;
              ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
              ctx.lineTo(Math.cos(a + Math.PI / 4) * 5.5, Math.sin(a + Math.PI / 4) * 5.5);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 8. Draw Players (3D Shapes - uses cachedLeaderId with zero per-frame sorting!)
      const leaderId = engine.cachedLeaderId;

      for (let i = 0; i < engine.players.length; i++) {
        const p = engine.players[i];
        if (!p.isAlive) continue;

        if (p.x < minViewX || p.x > maxViewX || p.y < minViewY || p.y > maxViewY) {
          continue;
        }

        const isGhostPhased = engine.getSkinAbilityKind(p.skin) === 'ghost' && Boolean(p.abilityActiveUntil && nowMs < p.abilityActiveUntil);
        const isSlowed = Boolean(p.slowedUntil && nowMs < p.slowedUntil);
        const hasActiveAbility = Boolean(p.abilityActiveUntil && nowMs < p.abilityActiveUntil);

        if (isSlowed) {
          ctx.save();
          ctx.strokeStyle = '#06B6D4';
          ctx.fillStyle = 'rgba(6, 182, 212, 0.18)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, HEAD_SIZE * 0.92, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        if (hasActiveAbility) {
          const skinCfg = getSkinDefinition(p.skin);
          const pulseR = HEAD_SIZE * (0.95 + Math.sin(nowMs * 0.015) * 0.12);
          ctx.save();
          ctx.strokeStyle = skinCfg.abilityColor;
          ctx.lineWidth = engine.isLocalHuman(p) ? 3.5 : 2.5;
          ctx.globalAlpha = engine.isLocalHuman(p) ? 0.8 : 0.65;
          ctx.beginPath();
          ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (isGhostPhased) {
          ctx.save();
          ctx.globalAlpha = 0.5;
          drawCleanSquarePlayer(ctx, p, p.id === leaderId, nowMs);
          ctx.restore();
        } else {
          drawCleanSquarePlayer(ctx, p, p.id === leaderId, nowMs);
        }
      }

      // 9. Draw Particles (viewport-culled)
      for (let i = 0; i < engine.particles.length; i++) {
        const part = engine.particles[i];
        if (part.x < minViewX || part.x > maxViewX || part.y < minViewY || part.y > maxViewY) continue;
        ctx.globalAlpha = Math.max(0, part.alpha);
        ctx.fillStyle = part.color;
        ctx.fillRect(part.x - part.size / 2, part.y - part.size / 2, part.size, part.size);
      }
      ctx.globalAlpha = 1;

      // 10. Draw Floating Texts (viewport-culled, crisp stroke)
      if (engine.floatingTexts.length > 0) {
        ctx.font = 'bold 16px "Plus Jakarta Sans", Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        for (let i = 0; i < engine.floatingTexts.length; i++) {
          const txt = engine.floatingTexts[i];
          if (txt.x < minViewX - 180 || txt.x > maxViewX + 180 || txt.y < minViewY || txt.y > maxViewY) continue;
          ctx.globalAlpha = Math.max(0, txt.alpha);
          ctx.strokeText(txt.text, txt.x, txt.y);
          ctx.fillStyle = txt.color;
          ctx.fillText(txt.text, txt.x, txt.y);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore(); // End world-space transform for this viewport (still clipped to vp!)

      // 11. Split-screen per-viewport HUD badges, storm edge & elimination overlay
      if (count > 1) {
        const isFirstP1Touch = vp.playerIdx === 0 && ctrlMode === 'touch_plus_pad';
        const padLabel = isFirstP1Touch ? '👆 لمس/ماوس' : `🎮 يد ${ctrlMode === 'touch_plus_pad' ? vp.playerIdx : vp.playerIdx + 1}`;

        if (lp.inStorm && lp.isAlive) {
          ctx.save();
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
          ctx.lineWidth = 8;
          ctx.strokeRect(vp.x + 4, vp.y + 4, vp.w - 8, vp.h - 8);
          ctx.restore();
        }

        // Compact corner status pill per split viewport
        const padW = Math.min(vp.w - 16, 265);
        const pillX = vp.x + 10;
        const pillY = vp.y + (vp.y < 20 ? 54 : 10);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = lp.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, padW, 38, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = lp.color;
        ctx.beginPath();
        ctx.arc(pillX + 16, pillY + 19, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 12px "Plus Jakarta Sans", Tajawal, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const shortName = lp.name.length > 9 ? lp.name.slice(0, 9) : lp.name;
        ctx.fillText(shortName, pillX + 28, pillY + 13);

        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 10px "Plus Jakarta Sans", Tajawal, sans-serif';
        ctx.fillText(padLabel, pillX + 28, pillY + 28);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#34D399';
        ctx.font = 'bold 11px monospace';
        const slotCoins = engine.localSessionCoins[vp.playerIdx] || 0;
        ctx.fillText(`${lp.percentage}% · 💰${slotCoins} · 💀${lp.kills} · ❤️${lp.lives || 1}`, pillX + padW - 10, pillY + 19);
        ctx.restore();

        // Eliminated / Respawning overlay in this player's split viewport while survivors keep playing!
        if (!lp.isAlive) {
          const canRespawnBed = engine.settings.mode === 'bed_wars' && engine.isBedAlive(lp.team);
          const secLeft = lp.respawnTime ? Math.max(1, Math.ceil((lp.respawnTime - Date.now()) / 1000)) : 2;
          ctx.save();
          ctx.fillStyle = canRespawnBed ? 'rgba(15, 23, 42, 0.58)' : 'rgba(15, 23, 42, 0.72)';
          ctx.fillRect(vp.x, vp.y, vp.w, vp.h);
          ctx.fillStyle = canRespawnBed ? '#34D399' : '#F87171';
          ctx.font = 'bold 20px "Plus Jakarta Sans", Tajawal, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            canRespawnBed ? `🛏️ جاري العودة لمقرّك... (${secLeft}ث)` : '💀 تم إقصاؤك!',
            vp.x + vp.w / 2,
            vp.y + vp.h / 2 - 12
          );
          ctx.fillStyle = '#CBD5E1';
          ctx.font = 'bold 13px "Plus Jakarta Sans", Tajawal, sans-serif';
          ctx.fillText(
            canRespawnBed
              ? 'سريرك ما زال صامداً!'
              : engine.settings.mode === 'bed_wars'
              ? 'انكسر سريرك — لا عودة!'
              : 'بانتظار بقية اللاعبين...',
            vp.x + vp.w / 2,
            vp.y + vp.h / 2 + 16
          );
          ctx.restore();
        }
      }

      ctx.restore(); // Release viewport clip!
    } // end viewport loop

    // 12. For 3-Player split-screen, render live scoreboard & arena overview in 4th quadrant
    if (count === 3) {
      const halfW = Math.floor(fullW / 2);
      const halfH = Math.floor(fullH / 2);
      const qx = halfW;
      const qy = halfH;
      const qw = fullW - halfW;
      const qh = fullH - halfH;

      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(qx, qy, qw, qh);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 16px "Plus Jakarta Sans", Tajawal, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏆 لوحة المنافسة (3 لاعبين)', qx + qw / 2, qy + 34);

      const sortedLocal = [...engine.localPlayers].sort((a, b) => b.percentage - a.percentage);
      sortedLocal.forEach((lp, idx) => {
        const rowY = qy + 62 + idx * 42;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
        ctx.strokeStyle = lp.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(qx + 20, rowY, qw - 40, 34, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = lp.color;
        ctx.beginPath();
        ctx.arc(qx + 38, rowY + 17, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lp.isAlive ? '#F8FAFC' : '#64748B';
        ctx.font = 'bold 13px "Plus Jakarta Sans", Tajawal, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${idx + 1}. ${lp.name}`, qx + 54, rowY + 21);

        ctx.fillStyle = '#34D399';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${lp.percentage}% · 💀${lp.kills} · ❤️${lp.lives || 1}`, qx + qw - 34, rowY + 21);
      });
      ctx.restore();
    }

    // 13. Draw crisp divider lines between split-screen viewports
    if (count > 1) {
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      if (count === 2) {
        if (fullW >= fullH) {
          const hx = Math.floor(fullW / 2);
          ctx.beginPath();
          ctx.moveTo(hx, 0);
          ctx.lineTo(hx, fullH);
          ctx.stroke();
        } else {
          const hy = Math.floor(fullH / 2);
          ctx.beginPath();
          ctx.moveTo(0, hy);
          ctx.lineTo(fullW, hy);
          ctx.stroke();
        }
      } else {
        const hx = Math.floor(fullW / 2);
        const hy = Math.floor(fullH / 2);
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, fullH);
        ctx.moveTo(0, hy);
        ctx.lineTo(fullW, hy);
        ctx.stroke();
      }
      ctx.restore();
    }

    animId = requestAnimationFrame(render);
  };

  animId = requestAnimationFrame(render);
  return () => cancelAnimationFrame(animId);
}, [engine, onPause, p1UsesTouch]);

  // Render Money Collection Points (Coins, Cash Bags, Diamond Gems)
  const drawMoneyPickups = (
    ctx: CanvasRenderingContext2D,
    coins: MoneyPickup[],
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    nowSec: number
  ) => {
    ctx.save();
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;

      const bobY = Math.sin(nowSec * 3.4 + c.phase) * 3.2;
      const cy = c.y + bobY;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + c.radius * 0.72, c.radius * 0.65, c.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      if (c.kind === 'coin') {
        const spin = Math.max(0.28, Math.abs(Math.cos(nowSec * 3.2 + c.phase)));
        // Soft gold halo
        ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.arc(c.x, cy, c.radius + 5, 0, Math.PI * 2);
        ctx.fill();

        // 3D gold rim + coin body
        ctx.save();
        ctx.translate(c.x, cy);
        ctx.scale(spin, 1);
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.arc(0, 2.5, c.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius * 0.68, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#78350F';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.5);
        ctx.restore();
      } else if (c.kind === 'bag') {
        const pulse = 1 + Math.sin(nowSec * 4.5 + c.phase) * 0.08;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.beginPath();
        ctx.arc(c.x, cy, (c.radius + 7) * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Crisp cash bundle / bag
        ctx.save();
        ctx.translate(c.x, cy);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#065F46';
        ctx.beginPath();
        ctx.roundRect(-15, -10, 30, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.strokeStyle = '#064E3B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-15, -13, 30, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-3.5, -13, 7, 22);
        ctx.fillStyle = '#064E3B';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('25', 0, -2);
        ctx.restore();
      } else {
        // High-value Diamond Gem (+50)
        const pulse = 1 + Math.sin(nowSec * 5 + c.phase) * 0.1;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.arc(c.x, cy, (c.radius + 8) * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(c.x, cy);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#0284C7';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(15, -4);
        ctx.lineTo(0, 17);
        ctx.lineTo(-15, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(7, -4);
        ctx.lineTo(-7, -4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('50', 0, 2);
        ctx.restore();
      }
    }
    ctx.restore();
  };

  // Render Collectible Map Hearts (❤️ +1 extra protection heart)
  const drawHeartPickups = (
    ctx: CanvasRenderingContext2D,
    hearts: HeartPickup[],
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    nowSec: number
  ) => {
    ctx.save();
    for (let i = 0; i < hearts.length; i++) {
      const h = hearts[i];
      if (h.x < minX || h.x > maxX || h.y < minY || h.y > maxY) continue;

      const bobY = Math.sin(nowSec * 3.6 + h.phase) * 4;
      const cy = h.y + bobY;
      const beat = 1 + Math.sin(nowSec * 6.2 + h.phase) * 0.11;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + h.radius * 0.85, h.radius * 0.65, h.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing rose/crimson aura
      ctx.fillStyle = 'rgba(244, 63, 94, 0.26)';
      ctx.beginPath();
      ctx.arc(h.x, cy, (h.radius + 9) * beat, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(h.x, cy);
      ctx.scale(beat, beat);

      // Crisp glossy vector heart
      ctx.fillStyle = '#E11D48';
      ctx.strokeStyle = '#FFE4E6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 13);
      ctx.bezierCurveTo(-18, 1, -18, -14, -7, -14);
      ctx.bezierCurveTo(-2, -14, 0, -9, 0, -7);
      ctx.bezierCurveTo(0, -9, 2, -14, 7, -14);
      ctx.bezierCurveTo(18, -14, 18, 1, 0, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gloss highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath();
      ctx.ellipse(-6.5, -7, 3.2, 1.9, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  };

  // Render Bed Wars Team Headquarters & Matching-Color Beds
  const drawBedWarsBeds = (
    ctx: CanvasRenderingContext2D,
    eng: GameEngine,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    nowSec: number
  ) => {
    const teams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
    ctx.save();
    for (const t of teams) {
      if (!eng.activeBedTeams.has(t)) continue;
      const bed: BedState = eng.beds[t];
      if (!bed) continue;
      if (bed.x < minX || bed.x > maxX || bed.y < minY || bed.y > maxY) continue;

      const theme = TEAMS[t];
      const pulse = (Math.sin(nowSec * 3.8 + t.length) + 1) * 0.5;

      // 1. Main Base Circular Sanctuary Ring on ground
      ctx.save();
      ctx.beginPath();
      ctx.arc(bed.x, bed.y, 78, 0, Math.PI * 2);
      ctx.fillStyle = bed.alive ? 'rgba(15, 23, 42, 0.22)' : 'rgba(15, 23, 42, 0.45)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = bed.alive ? theme.lightColor : '#64748B';
      ctx.stroke();
      ctx.setLineDash([]);

      if (bed.alive) {
        ctx.beginPath();
        ctx.arc(bed.x, bed.y, 88 + pulse * 8, 0, Math.PI * 2);
        ctx.strokeStyle = `${theme.color}66`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();

      // 2. Top-Down 3D-Style Bed Sprite matching exact team primary color
      ctx.save();
      ctx.translate(bed.x, bed.y);

      // Bed shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.roundRect(-30, -17, 62, 40, 8);
      ctx.fill();

      if (bed.alive) {
        // Wooden frame & posts
        ctx.fillStyle = '#78350F';
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-30, -20, 60, 40, 7);
        ctx.fill();
        ctx.stroke();

        // White Pillow on left side of bed
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(-25, -15, 16, 30, 4);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(-23, -12, 11, 24);

        // Team-colored Blanket / Duvet (EXACT matching primary team color)
        ctx.fillStyle = theme.color;
        ctx.beginPath();
        ctx.roundRect(-8, -16, 34, 32, 4);
        ctx.fill();

        // Blanket highlight fold & dark trim
        ctx.fillStyle = theme.lightColor;
        ctx.fillRect(-8, -16, 7, 32);
        ctx.fillStyle = theme.darkColor;
        ctx.fillRect(19, -16, 6, 32);

        // White inner border accent on blanket
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-6, -13, 30, 26);
      } else {
        // Shattered / Broken Bed state ("انكسر السرير")
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-28, -18, 56, 36, 6);
        ctx.fill();
        ctx.stroke();

        // Broken wooden planks & faded team blanket scraps
        ctx.fillStyle = '#451A03';
        ctx.save();
        ctx.rotate(-0.22);
        ctx.fillRect(-22, -8, 28, 7);
        ctx.restore();
        ctx.save();
        ctx.rotate(0.28);
        ctx.fillRect(-4, 2, 26, 7);
        ctx.restore();
        ctx.fillStyle = `${theme.color}55`;
        ctx.fillRect(-10, -12, 16, 20);

        // Red X over broken bed
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -14);
        ctx.lineTo(16, 14);
        ctx.moveTo(16, -14);
        ctx.lineTo(-16, 14);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Base & Bed Arabic Label
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px "Plus Jakarta Sans", Tajawal, sans-serif';
      const label = bed.alive ? `🛏️ مقر وسرير ${theme.nameAr}` : `💔 سرير ${theme.nameAr} مكسور`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(bed.x - tw / 2 - 8, bed.y - 48, tw + 16, 20, 8);
      ctx.fill();
      ctx.strokeStyle = bed.alive ? theme.color : '#EF4444';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = bed.alive ? '#F8FAFC' : '#FCA5A5';
      ctx.fillText(label, bed.x, bed.y - 34);

      if (bed.alive && eng.humanPlayer.team && eng.humanPlayer.team !== t) {
        const distToHuman = Math.hypot(eng.humanPlayer.x - bed.x, eng.humanPlayer.y - bed.y);
        if (distToHuman < 520) {
          ctx.font = 'bold 11px "Plus Jakarta Sans", Tajawal, sans-serif';
          ctx.fillStyle = '#FDE047';
          ctx.fillText('⚔️ لوّن فوق السرير لكسره!', bed.x, bed.y + 40);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // 3D Extruded Glossy Shape Player Renderer ("شخصيات أشكال 3D")
  const drawCleanSquarePlayer = (ctx: CanvasRenderingContext2D, p: Player, isLeader: boolean, nowMs: number) => {
    const half = HEAD_SIZE / 2;

    draw3DCharacterShape(ctx, {
      x: p.x,
      y: p.y,
      angle: p.angle,
      size: HEAD_SIZE,
      skin: p.skin,
      color: p.color,
      lightColor: p.lightColor,
      darkColor: p.darkColor,
      isBoosting: p.isBoosting,
      isLeader,
      isMasterBot: p.isMasterBot,
      invulnerableUntil: p.invulnerableUntil,
      nowMs
    });

    // Name Tag & Hearts above the 3D shape (cached measureText width!)
    ctx.font = 'bold 11px "Plus Jakarta Sans", Tajawal, sans-serif';
    const text = p.name;
    let textW = nameWidthCacheRef.current.get(text);
    if (textW === undefined) {
      textW = ctx.measureText(text).width;
      nameWidthCacheRef.current.set(text, textW);
    }

    ctx.fillStyle = p.isMasterBot ? 'rgba(120, 53, 15, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(p.x - textW / 2 - 6, p.y - half - 28, textW + 12, 16);

    ctx.textAlign = 'center';
    ctx.fillStyle = engine.isLocalHuman(p) ? '#38bdf8' : p.isRemote ? '#34D399' : (p.isMasterBot ? '#FDE68A' : '#f8fafc');
    ctx.fillText(text, p.x, p.y - half - 16);

    // Clear Hearts indicator above any player or bot with > 1 heart
    if (p.lives && p.lives > 1) {
      ctx.font = '13px sans-serif';
      ctx.fillText('❤️'.repeat(p.lives), p.x, p.y - half - 35);
    } else if (p.percentage >= 0.5) {
      ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = p.darkColor;
      ctx.fillText(`${p.percentage}%`, p.x, p.y - half - 34);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-950">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onContextMenu={(e) => {
          e.preventDefault();
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="w-full h-full cursor-crosshair block touch-none"
      />

      {/* Battle Royale Storm Danger Warning Border (Solo view) */}
      {!isLocalMulti && inStorm && (
        <div className="pointer-events-none absolute inset-0 border-8 border-red-600/70 bg-purple-950/20 animate-pulse flex items-start justify-center pt-20">
          <div className="bg-red-600 text-white font-black text-sm md:text-base px-4 py-1.5 rounded-full shadow-2xl animate-bounce">
            ⚠️ أنت داخل العاصفة! تراجع للمنطقة الآمنة فوراً!
          </div>
        </div>
      )}

      {/* Floating Direct Hand-Touch Indicator (follows finger smoothly for P1!) */}
      {p1UsesTouch && touchPos.active && (
        <div
          className="pointer-events-none fixed w-20 h-20 rounded-full border-2 border-cyan-400/55 bg-slate-900/50 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.25)]"
          style={{ left: touchPos.x, top: touchPos.y }}
        >
          <div
            className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 border-2 border-white shadow-lg"
            style={{ transform: `translate3d(${touchPos.dx}px, ${touchPos.dy}px, 0)` }}
          />
        </div>
      )}

      {/* Touch/Tablet Boost Button for P1 (always visible on iPad, tablets, phones, and 2P Touch+Pad while P1 is alive!) */}
      {p1UsesTouch && (isTouchDevice || localCount === 2) && (engine.humanPlayer?.isAlive ?? true) && (
        <div className="fixed bottom-6 left-5 sm:bottom-7 sm:left-7 z-30">
          <button
            type="button"
            aria-label="زر السرعة"
            onContextMenu={(e) => e.preventDefault()}
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touchButtonBoostingRef.current = true;
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touchButtonBoostingRef.current = false;
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              touchButtonBoostingRef.current = false;
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              touchButtonBoostingRef.current = true;
            }}
            onMouseUp={(e) => {
              e.stopPropagation();
              touchButtonBoostingRef.current = false;
            }}
            onMouseLeave={() => {
              touchButtonBoostingRef.current = false;
            }}
            className="w-15 h-15 sm:w-17 sm:h-17 rounded-2xl bg-amber-500/90 active:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex flex-col items-center justify-center shadow-xl border-2 border-amber-200/80 active:scale-95 transition-transform cursor-pointer touch-none select-none"
          >
            <span className="text-lg sm:text-xl leading-none">⚡</span>
            <span>{localCount === 2 ? 'سرعة ل1' : 'سرعة'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
