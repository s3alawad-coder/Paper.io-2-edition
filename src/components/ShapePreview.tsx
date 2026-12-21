import React, { useEffect, useRef } from 'react';
import { draw3DCharacterShape } from '../utils/shapes';
import { hslToHex } from '../utils/colors';

interface ShapePreviewProps {
  skin: string;
  color: string;
  size?: number;
  className?: string;
  spin?: boolean;
}

function derivePalette(hex: string): { color: string; lightColor: string; darkColor: string } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return { color: hex, lightColor: hex, darkColor: '#0F172A' };
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  const sPct = Math.round(s * 100);
  const lPct = Math.round(l * 100);
  return {
    color: hex,
    lightColor: hslToHex(h, Math.min(100, sPct + 8), Math.min(72, lPct + 14)),
    darkColor: hslToHex(h, Math.min(100, sPct + 5), Math.max(14, lPct - 24))
  };
}

export const ShapePreview: React.FC<ShapePreviewProps> = ({
  skin,
  color,
  size = 64,
  className = '',
  spin = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const palette = derivePalette(color);
    let animId = 0;
    let angle = -0.35;

    const drawFrame = () => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      draw3DCharacterShape(ctx, {
        x: size / 2,
        y: size / 2 + 2,
        angle,
        size: size * 0.48,
        skin,
        color: palette.color,
        lightColor: palette.lightColor,
        darkColor: palette.darkColor,
        depth: Math.max(5, Math.round(size * 0.14)),
        liftY: -Math.max(2, Math.round(size * 0.05)),
        nowMs: Date.now()
      });

      ctx.restore();
      if (spin) {
        angle += 0.015;
        animId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [skin, color, size, spin]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={className}
    />
  );
};
