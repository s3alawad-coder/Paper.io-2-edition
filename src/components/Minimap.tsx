import React, { useEffect, useRef, useState } from 'react';
import { GameEngine, GRID_SIZE, WORLD_SIZE } from '../game/GameEngine';
import { TeamId } from '../types/game';
import { TEAMS } from '../utils/colors';
import { Map, ChevronDown, ChevronUp } from 'lucide-react';

interface MinimapProps {
  engine: GameEngine;
}

export const Minimap: React.FC<MinimapProps> = ({ engine }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const minimapCityCacheRef = useRef<{ cityId: string | null; key: string; path: Path2D | null }>({
    cityId: null,
    key: '',
    path: null
  });
  const roadBlocksCacheRef = useRef<{ built: boolean; canvas: HTMLCanvasElement | null }>({
    built: false,
    canvas: null
  });

  useEffect(() => {
    let animId: number;
    let lastDrawTime = 0;

    const render = (now: number) => {
      animId = requestAnimationFrame(render);
      if (now - lastDrawTime < 125) return; // ~8 FPS is plenty for minimap!
      lastDrawTime = now;

      const canvas = canvasRef.current;
      if (!canvas || collapsed) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = canvas.width;
      ctx.clearRect(0, 0, size, size);

      const city = engine.currentCity;
      const activeCityId = city ? city.id : null;

      // Compute zoomed square world viewport so Small Stages fill the minimap cleanly
      let viewMinX = 0;
      let viewMinY = 0;
      let viewSpan = WORLD_SIZE;
      if (city && !engine.isRoadMap && (city.sizeScale ?? 1) < 0.88) {
        const b = engine.cityBounds;
        const bw = Math.max(400, b.maxX - b.minX);
        const bh = Math.max(400, b.maxY - b.minY);
        const pad = Math.max(bw, bh) * 0.1;
        viewSpan = Math.min(WORLD_SIZE, Math.max(bw, bh) + pad * 2);
        const cx = (b.minX + b.maxX) * 0.5;
        const cy = (b.minY + b.maxY) * 0.5;
        viewMinX = Math.max(0, Math.min(WORLD_SIZE - viewSpan, cx - viewSpan * 0.5));
        viewMinY = Math.max(0, Math.min(WORLD_SIZE - viewSpan, cy - viewSpan * 0.5));
      }

      const toMX = (wx: number) => ((wx - viewMinX) / viewSpan) * size;
      const toMY = (wy: number) => ((wy - viewMinY) / viewSpan) * size;
      const toMR = (wr: number) => (wr / viewSpan) * size;

      const cacheKey = `${activeCityId}_${Math.round(viewMinX)}_${Math.round(viewSpan)}`;
      if (minimapCityCacheRef.current.key !== cacheKey) {
        if (city && !engine.isRoadMap && engine.cityPolygonWorld.length >= 3) {
          const p2d = new Path2D();
          const pts = engine.cityPolygonWorld;
          p2d.moveTo(toMX(pts[0].x), toMY(pts[0].y));
          for (let i = 1; i < pts.length; i++) {
            p2d.lineTo(toMX(pts[i].x), toMY(pts[i].y));
          }
          p2d.closePath();
          minimapCityCacheRef.current = { cityId: activeCityId, key: cacheKey, path: p2d };
        } else {
          minimapCityCacheRef.current = { cityId: activeCityId, key: cacheKey, path: null };
        }
      }
      const cityPath = minimapCityCacheRef.current.path;

      const drawTerritorySlice = () => {
        ctx.imageSmoothingEnabled = false;
        const tc = engine.territoryCanvas;
        if (viewSpan < WORLD_SIZE - 1) {
          const sx = (viewMinX / WORLD_SIZE) * tc.width;
          const sy = (viewMinY / WORLD_SIZE) * tc.height;
          const sw = (viewSpan / WORLD_SIZE) * tc.width;
          const sh = (viewSpan / WORLD_SIZE) * tc.height;
          ctx.drawImage(tc, sx, sy, sw, sh, 0, 0, size, size);
        } else {
          ctx.drawImage(tc, 0, 0, size, size);
        }
      };

      if (engine.isRoadMap) {
        if (!roadBlocksCacheRef.current.built || !roadBlocksCacheRef.current.canvas) {
          const mc = document.createElement('canvas');
          mc.width = GRID_SIZE;
          mc.height = GRID_SIZE;
          const mCtx = mc.getContext('2d');
          if (mCtx) {
            const img = mCtx.createImageData(GRID_SIZE, GRID_SIZE);
            const px = new Uint32Array(img.data.buffer);
            for (let i = 0; i < engine.cityMask.length; i++) {
              px[i] = engine.cityMask[i] === 1 ? 0x00000000 : 0xff1a0f0f;
            }
            mCtx.putImageData(img, 0, 0);
          }
          roadBlocksCacheRef.current = { built: true, canvas: mc };
        }

        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, size, size);

        drawTerritorySlice();

        if (roadBlocksCacheRef.current.canvas) {
          ctx.drawImage(roadBlocksCacheRef.current.canvas, 0, 0, size, size);
        }

        ctx.strokeStyle = city ? city.borderColor : '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, size - 4, size - 4);
      } else {
        if (cityPath) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, size, size);
          ctx.save();
          ctx.clip(cityPath);
        }

        ctx.fillStyle = city ? city.paperBg : '#FFFFFF';
        ctx.fillRect(0, 0, size, size);

        drawTerritorySlice();

        if (engine.isTeamMode()) {
          const cx = toMX(engine.cityCenter.x);
          const cy = toMY(engine.cityCenter.y);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, size);
          ctx.moveTo(0, cy);
          ctx.lineTo(size, cy);
          ctx.stroke();
        }

        if (cityPath) {
          ctx.restore();
          ctx.save();
          ctx.lineJoin = 'round';
          ctx.strokeStyle = city!.borderColor;
          ctx.lineWidth = 2;
          ctx.stroke(cityPath);
          ctx.restore();
        } else {
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 2;
          ctx.strokeRect(0, 0, size, size);
        }
      }

      // Draw Circular Purple Storm & Safe Zone on Minimap
      if (engine.safeZone) {
        const sz = engine.safeZone;
        const sx = toMX(sz.x);
        const sy = toMY(sz.y);
        const sr = Math.max(2, toMR(sz.radius));
        const tr = Math.max(1.5, toMR(sz.targetRadius));

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, size, size);
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(126, 34, 206, 0.58)';
        ctx.fill('evenodd');

        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (sz.targetRadius < sz.radius - 20) {
          ctx.beginPath();
          ctx.setLineDash([3, 3]);
          ctx.arc(sx, sy, tr, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Draw Top 3 Leaders
      const leaders = engine.cachedLeaderboard;
      for (let i = 0; i < Math.min(3, leaders.length); i++) {
        const lead = leaders[i];
        if (!lead.isAlive || engine.isLocalHuman(lead) || lead.isRemote) continue;
        const mx = toMX(lead.x);
        const my = toMY(lead.y);
        ctx.fillStyle = lead.color;
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }

      // Draw Remote Online Players
      engine.remotePlayerEntities.forEach((remote) => {
        if (!remote.isAlive) return;
        const rx = toMX(remote.x);
        const ry = toMY(remote.y);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx - 3.5, ry - 3.5, 7, 7);
        ctx.fillStyle = remote.color;
        ctx.fillRect(rx - 2.5, ry - 2.5, 5, 5);
      });

      // Draw Bed Wars Beds on minimap
      const pulse = (Math.sin(Date.now() / 180) + 1) / 2;
      if (engine.settings.mode === 'bed_wars') {
        (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach((t) => {
          if (!engine.activeBedTeams.has(t)) return;
          const bed = engine.beds[t];
          if (!bed) return;
          const bx = toMX(bed.x);
          const by = toMY(bed.y);
          const isOwn = engine.humanPlayer?.team === t;
          if (bed.alive) {
            if (isOwn) {
              ctx.strokeStyle = `rgba(255,255,255,${0.45 + pulse * 0.45})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(bx, by, 5.5 + pulse * 2, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.fillStyle = TEAMS[t].color;
            ctx.fillRect(bx - 3.5, by - 3.5, 7, 7);
            ctx.strokeStyle = isOwn ? '#FACC15' : '#FFFFFF';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(bx - 3.5, by - 3.5, 7, 7);
          } else {
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(bx - 3, by - 3, 6, 6);
            ctx.strokeStyle = '#EF4444';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(bx - 2.5, by - 2.5);
            ctx.lineTo(bx + 2.5, by + 2.5);
            ctx.moveTo(bx + 2.5, by - 2.5);
            ctx.lineTo(bx - 2.5, by + 2.5);
            ctx.stroke();
          }
        });
      }

      // Draw ALL Alive Local Players (1P..4P)
      for (let i = 0; i < engine.localPlayers.length; i++) {
        const lp = engine.localPlayers[i];
        if (!lp || !lp.isAlive) continue;
        const hx = toMX(lp.x);
        const hy = toMY(lp.y);

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hx - 4 - pulse * 2, hy - 4 - pulse * 2, 8 + pulse * 4, 8 + pulse * 4);

        ctx.fillStyle = lp.color;
        ctx.fillRect(hx - 3, hy - 3, 6, 6);
      }
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [engine, collapsed]);

  const isLocalSplit = engine.localPlayers.length > 1;

  return (
    <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 pointer-events-auto">
      <div className="bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/70 shadow-2xl flex flex-col items-center transition-all">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-between w-full px-2 py-1 text-[11px] text-slate-200 hover:text-white transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1 font-bold">
            <Map size={13} className="text-amber-400" />
            <span>خريطة</span>
          </div>
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {!collapsed && (
          <div className="mt-1 flex flex-col items-center">
            <canvas
              ref={canvasRef}
              width={128}
              height={128}
              className={`${
                isLocalSplit
                  ? 'w-[84px] h-[84px] sm:w-[104px] sm:h-[104px]'
                  : 'w-[104px] h-[104px] sm:w-[128px] sm:h-[128px]'
              } rounded-xl block border border-slate-700/60`}
            />
          </div>
        )}
      </div>
    </div>
  );
};
