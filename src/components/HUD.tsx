import React, { useState, useEffect } from 'react';
import { GameEngine } from '../game/GameEngine';
import { BedBreakEvent } from '../types/game';
import { TEAMS, getSkinDefinition } from '../utils/colors';
import { Volume2, VolumeX, Pause, Trophy, X, Users, Swords, ShieldAlert, Flag, Sparkles, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { sound } from '../utils/audio';
import { getAbilityCooldownMultiplier } from '../utils/playerProgress';

interface HUDProps {
  engine: GameEngine;
  onPause: () => void;
  onFinishMatch?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  engine,
  onPause,
  onFinishMatch
}) => {
  const [, setTick] = useState(0);
  const [soundOn, setSoundOn] = useState(sound.isEnabled());
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [killBanner, setKillBanner] = useState<{ victimName: string; count: number } | null>(null);
  const [bedBreakBanner, setBedBreakBanner] = useState<BedBreakEvent | null>(null);

  useEffect(() => {
    let bedTimer: number | undefined;

    engine.onStateUpdate = () => {
      setTick(t => t + 1);
    };

    engine.onHumanKill = (victimName, _victimColor, currentKills) => {
      setKillBanner({ victimName, count: currentKills });
      setTimeout(() => {
        setKillBanner(null);
      }, 2500);
    };

    engine.onBedBroken = (evt) => {
      setBedBreakBanner(evt);
      if (bedTimer) window.clearTimeout(bedTimer);
      bedTimer = window.setTimeout(() => {
        setBedBreakBanner(null);
      }, 4000);
    };

    const cdTimer = setInterval(() => {
      setTick(t => t + 1);
    }, 250);

    return () => {
      clearInterval(cdTimer);
      if (bedTimer) window.clearTimeout(bedTimer);
      engine.onStateUpdate = undefined;
      engine.onHumanKill = undefined;
      engine.onBedBroken = undefined;
    };
  }, [engine]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    sound.setEnabled(next);
  };

  const human = engine.humanPlayer;
  const rank = engine.cachedHumanRank;
  const leaderboard = showLeaderboard ? engine.cachedLeaderboard : [];
  const mode = engine.settings.mode;
  const aliveCount = engine.cachedAliveCount || engine.getAliveCount();
  const totalPlayers = engine.players.length;
  const localPlayers = engine.localPlayers;
  const localCount = localPlayers.length;
  const isLocalSplit = localCount > 1;
  const aliveLocalCount = localPlayers.filter(lp => lp.isAlive).length;
  const localControlMode =
    engine.settings.localControlMode || (localCount === 2 ? 'touch_plus_pad' : 'all_pads');
  const showTouchAbilityButton =
    human.isAlive && (!isLocalSplit || localControlMode === 'touch_plus_pad');

  // Team percentages calculation (relative to selected country's playable area)
  const total = engine.playableCells || engine.totalCells;
  const bluePct = ((engine.teamCellCounts.blue / total) * 100).toFixed(1);
  const redPct = ((engine.teamCellCounts.red / total) * 100).toFixed(1);
  const yellowPct = ((engine.teamCellCounts.yellow / total) * 100).toFixed(1);
  const greenPct = ((engine.teamCellCounts.green / total) * 100).toFixed(1);

  // Active character ability state (reflects ability upgrade level)
  const skinDef = getSkinDefinition(human.skin);
  const nowMs = Date.now();
  const cdRemainingMs = Math.max(0, (human.abilityCooldownUntil || 0) - nowMs);
  const activeRemainingMs = Math.max(0, (human.abilityActiveUntil || 0) - nowMs);
  const isAbilityActive = skinDef.durationSec > 0 && activeRemainingMs > 0;
  const isAbilityReady = cdRemainingMs <= 0;
  const effectiveCooldownMs = skinDef.cooldownSec * 1000 * getAbilityCooldownMultiplier(engine.settings.abilityLevel || 0);
  const cdPct = effectiveCooldownMs > 0
    ? Math.min(100, Math.max(0, 100 - (cdRemainingMs / effectiveCooldownMs) * 100))
    : 100;

  return (
    <div className="absolute inset-0 pointer-events-none z-30 flex flex-col items-center justify-start p-2 md:p-3 select-none">
      {/* 1. SINGLE COMPACT TOP BAR */}
      <header className="w-full max-w-5xl pointer-events-auto flex flex-col items-center gap-1.5">
        <div className={`w-full bg-slate-900/95 ${isLocalSplit ? 'px-2.5 py-1.5' : 'px-3.5 py-2'} rounded-2xl border border-slate-700/70 shadow-2xl flex items-center justify-between gap-2`}>
          {/* Start: Stats Badges */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {isLocalSplit ? (
              <>
                <div className="flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-400/50 px-2.5 py-1 rounded-xl">
                  <span className="text-sm">📺</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[9px] text-indigo-300 font-bold">لعب محلي</span>
                    <span className="text-xs sm:text-sm font-black font-mono text-white">
                      {aliveLocalCount}/{localCount} صامد
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-yellow-500/20 border border-yellow-400/45 px-2.5 py-1 rounded-xl">
                  <span className="text-sm">💰</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[9px] text-yellow-300 font-bold">العملات</span>
                    <span className="text-xs sm:text-sm font-black font-mono text-yellow-300">
                      +{engine.sessionCoins}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 bg-purple-500/20 border border-purple-400/45 px-2.5 py-1 rounded-xl">
                  <Users size={14} className="text-purple-300" />
                  <span className="text-xs font-black font-mono text-purple-200">
                    {aliveCount}/{totalPlayers}
                  </span>
                </div>
              </>
            ) : (
              <>
                {/* Kills Badge */}
                <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/40 px-3 py-1 rounded-xl shadow-inner">
                  <span className="text-xl sm:text-2xl">💀</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[10px] text-amber-300 font-bold">القتلى</span>
                    <span className="text-lg sm:text-2xl font-black font-mono text-amber-400 tracking-tight">
                      {human.kills}
                    </span>
                  </div>
                </div>

                {/* Territory Percentage Badge */}
                <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 rounded-xl shadow-inner">
                  <span className="text-base sm:text-lg">🗺️</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[10px] text-emerald-300 font-bold">المساحة</span>
                    <span className="text-base sm:text-xl font-black font-mono text-emerald-400">
                      {human.percentage}%
                    </span>
                  </div>
                </div>

                {/* Session Coins Badge */}
                <div className="flex items-center gap-1.5 bg-yellow-500/20 border border-yellow-400/45 px-2.5 py-1 rounded-xl shadow-inner">
                  <span className="text-base sm:text-lg">💰</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[10px] text-yellow-300 font-bold">العملات</span>
                    <span className="text-base sm:text-xl font-black font-mono text-yellow-300">
                      +{engine.sessionCoins}
                    </span>
                  </div>
                </div>

                {/* Hearts Badge */}
                <div className="flex items-center gap-1.5 bg-rose-500/20 border border-rose-400/45 px-2.5 py-1 rounded-xl shadow-inner">
                  <span className="text-base sm:text-lg">❤️</span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[10px] text-rose-300 font-bold">القلوب</span>
                    <span className="text-base sm:text-xl font-black font-mono text-rose-300">
                      {human.lives || 1}
                    </span>
                  </div>
                </div>

                {/* MODE-SPECIFIC BADGES: Battle Royale, Teams, Bed Wars & Survival Alive Counter */}
                {(mode === 'battle_royale' || mode === 'teams' || mode === 'bed_wars' || mode === 'survival') && (
                  <div className="flex items-center gap-1.5 bg-purple-500/20 border border-purple-400/50 px-2.5 py-1 rounded-xl shadow-inner">
                    <Users size={16} className="text-purple-300" />
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[10px] text-purple-300 font-bold">المتبقين</span>
                      <span className="text-sm sm:text-base font-black font-mono text-purple-200">
                        {aliveCount} <span className="text-[10px] font-normal text-purple-400">/{totalPlayers}</span>
                      </span>
                    </div>
                  </div>
                )}

                {/* Rank badge for FFA, Teams, Bed Wars & Survival */}
                {(mode === 'ffa' || mode === 'teams' || mode === 'bed_wars' || mode === 'survival') && (
                  <div className="hidden sm:flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-400/40 px-2.5 py-1 rounded-xl shadow-inner">
                    <span className="text-sm">🏆</span>
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[10px] text-indigo-300 font-bold">الترتيب</span>
                      <span className="text-xs sm:text-sm font-black font-mono text-indigo-300">
                        #{rank} <span className="text-[10px] font-normal text-slate-400">/{totalPlayers}</span>
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Center in 1v1 DUEL MODE */}
          {mode === 'duel' && engine.masterBot && !isLocalSplit && (
            <div className="flex items-center gap-3 bg-slate-950/90 px-3.5 py-1.5 rounded-2xl border border-amber-500/50 shadow-lg font-mono text-xs font-bold">
              <div className="flex items-center gap-1.5 text-cyan-400">
                <span className="hidden sm:inline">أنت</span>
                <span className="text-rose-500 font-sans tracking-tight">
                  {'❤️'.repeat(human.lives || 1)}
                </span>
                <span className="text-[11px] text-slate-400">({human.percentage}%)</span>
              </div>
              <Swords size={16} className="text-amber-400 animate-pulse" />
              <div className="flex items-center gap-1.5 text-amber-400">
                <span className="text-rose-500 font-sans tracking-tight">
                  {'❤️'.repeat(engine.masterBot.lives || 1)}
                </span>
                <span className="hidden sm:inline">الماستر 👑</span>
                <span className="text-[11px] text-slate-400">({engine.masterBot.percentage}%)</span>
              </div>
            </div>
          )}

          {/* Center in BATTLE ROYALE or TEAMS + ZONE MODE (Zone 1..20 with Timer) */}
          {engine.safeZone && (() => {
            const sz = engine.safeZone;
            const maxPhase = sz.maxPhase || 20;
            const secLeft = Math.max(0, Math.ceil((sz.nextShrinkTime - nowMs) / 1000));
            const totalDurationMs = Math.max(1000, (sz.durationSec || 12) * 1000);
            const pct = Math.max(0, Math.min(100, ((sz.nextShrinkTime - nowMs) / totalDurationMs) * 100));
            const isFinalHold = sz.phase >= maxPhase && secLeft === 0;
            return (
              <div className="flex flex-col items-center gap-1 bg-slate-950/85 px-3 py-1 rounded-xl border border-purple-500/45 text-xs font-mono shadow-md min-w-[140px]">
                <div className="flex items-center gap-1.5 w-full justify-center">
                  <ShieldAlert size={14} className={sz.phase >= 15 ? 'text-fuchsia-400' : 'text-purple-400'} />
                  <span className="text-purple-200 font-bold">
                    زون {sz.phase}/{maxPhase}
                  </span>
                  {engine.isTeamMode() && (
                    <span className="text-[10px] px-1 py-0.2 rounded bg-indigo-500/30 border border-indigo-400/50 text-indigo-200 font-sans font-bold">
                      🛡️ أفرقة
                    </span>
                  )}
                  <span className="text-slate-500">·</span>
                  <span className={isFinalHold ? 'text-fuchsia-300 font-bold' : secLeft <= 3 ? 'text-rose-300 font-bold' : 'text-purple-300 font-bold'}>
                    {isFinalHold ? '🔥 النهائي' : `${secLeft}ث`}
                  </span>
                </div>
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-400 transition-all duration-200"
                    style={{ width: `${isFinalHold ? 100 : pct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {/* Center in SURVIVAL MODE */}
          {mode === 'survival' && (
            <div className="flex items-center gap-2 bg-slate-950/85 px-2.5 py-1 rounded-xl border border-emerald-400/50 text-xs font-mono shadow-md">
              <span className="text-sm leading-none">🌿</span>
              <span className="text-emerald-300 font-bold">
                الموجة {engine.survivalWave} · {Math.max(0, Math.ceil((engine.nextSurvivalWaveAt - nowMs) / 1000))}ث
              </span>
            </div>
          )}

          {/* Center in TEAMS, BED WARS & ZONE TEAMS MODES */}
          {engine.isTeamMode() && (
            <div className="hidden md:flex flex-col items-center flex-1 max-w-sm mx-2">
              <div className="flex items-center justify-between w-full text-[10px] font-mono font-bold mb-0.5 px-1 gap-1.5">
                <span className="text-blue-400">
                  {mode === 'bed_wars' ? (engine.isBedAlive('blue') ? '🛏️' : '💔') : ''} أزرق {bluePct}%
                </span>
                <span className="text-red-400">
                  {mode === 'bed_wars' ? (engine.isBedAlive('red') ? '🛏️' : '💔') : ''} أحمر {redPct}%
                </span>
                <span className="text-yellow-400">
                  {mode === 'bed_wars' ? (engine.isBedAlive('yellow') ? '🛏️' : '💔') : ''} أصفر {yellowPct}%
                </span>
                <span className="text-green-400">
                  {mode === 'bed_wars' ? (engine.isBedAlive('green') ? '🛏️' : '💔') : ''} أخضر {greenPct}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden flex border border-slate-700">
                <div style={{ width: `${bluePct}%` }} className="h-full bg-blue-500 transition-all duration-300" />
                <div style={{ width: `${redPct}%` }} className="h-full bg-red-500 transition-all duration-300" />
                <div style={{ width: `${yellowPct}%` }} className="h-full bg-yellow-500 transition-all duration-300" />
                <div style={{ width: `${greenPct}%` }} className="h-full bg-green-500 transition-all duration-300" />
              </div>
            </div>
          )}

          {/* Actions: Online badge, Finish Match, Leaderboard, Sound, Pause */}
          <div className="flex items-center gap-1.5">
            {engine.settings.isOnline && (
              <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-mono font-bold text-emerald-300">
                <span className={`w-2 h-2 rounded-full ${engine.isOnlineConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span className="hidden sm:inline">{engine.settings.roomCode}</span>
                <span>· {engine.remotePlayers.size + 1} 🌐</span>
                <span className="hidden md:inline">
                  · <span className={engine.onlinePing <= 70 ? 'text-emerald-300' : engine.onlinePing <= 140 ? 'text-amber-300' : 'text-rose-300'}>{engine.onlinePing}ms</span>
                </span>
              </div>
            )}

            {onFinishMatch && (
              <button
                onClick={onFinishMatch}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 font-bold text-xs flex items-center gap-1 transition-all shadow-sm active:scale-95 cursor-pointer"
                title="إنهاء الجولة وعرض النتائج الشاملة"
              >
                <Flag size={13} />
                <span className="hidden md:inline">إنهاء الجولة</span>
              </button>
            )}

            {mode !== 'duel' && (
              <button
                onClick={() => setShowLeaderboard(!showLeaderboard)}
                className={`px-2 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-colors ${
                  showLeaderboard
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
                title="عرض المتصدرين"
              >
                <Trophy size={14} className="text-amber-400" />
                <span className="hidden sm:inline">المتصدرين</span>
              </button>
            )}

            <button
              onClick={toggleSound}
              aria-label="Toggle Sound"
              className="p-1.5 sm:p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              onClick={onPause}
              aria-label="Pause Game"
              className="p-1.5 sm:p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <Pause size={16} />
            </button>
          </div>
        </div>

        {/* 2. PROMINENT KILL & BED-BROKEN BANNERS */}
        {mode === 'bed_wars' && human.team && !engine.isBedAlive(human.team) && (
          <div className="bg-rose-950/90 border border-rose-400/70 text-rose-200 px-3.5 py-1 rounded-xl shadow-lg text-xs font-black flex items-center gap-1.5">
            <span>💔</span>
            <span>سرير فريقك مكسور — ما في رجعة إذا خسرت!</span>
          </div>
        )}

        {bedBreakBanner && (
          <div className="animate-bounce bg-gradient-to-r from-rose-700 via-red-600 to-rose-700 text-white px-5 py-2 rounded-2xl shadow-2xl border-2 border-amber-300 flex items-center gap-2.5 text-center" dir="rtl">
            <span className="text-xl">💔💥</span>
            <div className="text-xs sm:text-sm font-black">
              انكسر سرير {TEAMS[bedBreakBanner.team].nameAr} بواسطة {bedBreakBanner.killerName}! لا عودة بعد الآن!
            </div>
          </div>
        )}

        {killBanner && (
          <div className="animate-bounce bg-gradient-to-r from-red-600 via-amber-600 to-red-600 text-white px-5 py-2 rounded-2xl shadow-2xl border-2 border-amber-300 flex items-center gap-2.5">
            <span className="text-xl">⚔️</span>
            <div className="flex items-center gap-2 text-sm sm:text-base font-black">
              <span>تم إقصاء</span>
              <span className="underline decoration-amber-300 decoration-2">{killBanner.victimName}</span>
              <span className="bg-slate-950/80 text-amber-400 px-2 py-0.5 rounded-lg text-xs sm:text-sm font-mono">
                +{killBanner.count} قتلى
              </span>
            </div>
            <span className="text-xl">💥</span>
          </div>
        )}
      </header>

      {/* SOLO / ONLINE BED WARS & FFA RESPAWN OVERLAY */}
      {!isLocalSplit && !human.isAlive && ((mode === 'bed_wars' && engine.isBedAlive(human.team)) || (mode === 'ffa' && engine.shouldContinueRoundAfterDeath())) && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-30">
          <div className="bg-slate-950/90 border-2 border-emerald-400/80 px-6 py-4 rounded-2xl shadow-2xl text-center space-y-1.5" dir="rtl">
            <div className="text-2xl">{mode === 'bed_wars' ? '🛏️✨' : '🔄⚡'}</div>
            <div className="text-base sm:text-lg font-black text-emerald-300">
              {mode === 'bed_wars'
                ? 'سرير فريقك صامد! جاري العودة لمقرّك الأساسي...'
                : 'تم إقصاؤك — عودة سريعة لتكمل الجولة!'}
            </div>
            <div className="text-xs font-mono font-bold text-amber-300">
              {Math.max(0.1, (((human.respawnTime || nowMs + 2400) - nowMs) / 1000)).toFixed(1)} ثانية
            </div>
          </div>
        </div>
      )}

      {/* ONLINE SPECTATOR MODE BAR (Teams, Battle Royale, Survival, Bed Wars after bed broken) */}
      {!isLocalSplit && engine.isSpectatingMode() && (() => {
        const specTarget = engine.getSpectateTarget();
        const candidates = engine.getSpectateCandidates();
        const isTeam = engine.isTeamMode();
        const sameTeamSurvivors = isTeam && human.team
          ? candidates.filter(c => c.team === human.team).length
          : 0;
        const specModeSubtitle =
          mode === 'bed_wars'
            ? sameTeamSurvivors > 0
              ? `انكسر سريرك · بقي ${sameTeamSurvivors} من فريقك في المعركة`
              : 'انكسر سريرك · تتابع المنافسة حتى يحسم الفائز'
            : isTeam
            ? sameTeamSurvivors > 0
              ? `بقي ${sameTeamSurvivors} من فريقك يقاتلون للفوز بالجولة!`
              : 'سقطت في هذه الجولة · تتابع بقية المتنافسين'
            : 'فرصة واحدة في هذا الطور · تتابع البقية حتى نهاية الجولة';
        return (
          <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md" dir="rtl">
            <div className="bg-slate-950/92 backdrop-blur-xl border-2 border-sky-400/60 rounded-2xl p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center shrink-0">
                    <Eye size={16} className="text-sky-300" />
                  </div>
                  <div className="min-w-0 text-right">
                    <div className="text-xs font-black text-sky-200 flex items-center gap-1.5">
                      <span>وضع المشاهدة</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-purple-300">
                        {aliveCount} متبقي
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{specModeSubtitle}</div>
                  </div>
                </div>
                {onFinishMatch && (
                  <button
                    type="button"
                    onClick={onFinishMatch}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 font-black text-[11px] shrink-0 cursor-pointer transition-all active:scale-95"
                  >
                    عرض النتائج
                  </button>
                )}
              </div>

              {specTarget && (
                <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-700/80 rounded-xl px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => engine.cycleSpectateTarget(-1)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="اللاعب السابق"
                  >
                    <ChevronRight size={15} />
                  </button>
                  <div className="flex items-center gap-2 min-w-0 text-xs font-bold">
                    <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: specTarget.color }} />
                    <span className="text-white truncate">
                      {specTarget.isRemote ? `🌐 ${specTarget.name}` : specTarget.name}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300 shrink-0">
                      {specTarget.percentage}%
                    </span>
                    <span className="text-[11px] font-mono text-amber-300 shrink-0">
                      💀{specTarget.kills}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.cycleSpectateTarget(1)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="اللاعب التالي"
                  >
                    <ChevronLeft size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* 3. OPTIONAL POPUP LEADERBOARD */}
      {showLeaderboard && (
        <div className="pointer-events-auto fixed top-16 right-4 z-40 bg-slate-900/95 backdrop-blur-xl p-3.5 rounded-2xl border border-slate-700 shadow-2xl w-64 text-xs animate-fade-in">
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700 text-slate-300 font-bold">
            <div className="flex items-center gap-1.5">
              <Trophy size={14} className="text-amber-400" />
              <span>ترتيب المتصدرين</span>
            </div>
            <button
              onClick={() => setShowLeaderboard(false)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>

          <div className="space-y-1 max-h-56 overflow-y-auto">
            {leaderboard.map((p, idx) => {
              const isLocal = engine.isLocalHuman(p);
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-2 py-1 rounded-lg ${
                    isLocal
                      ? 'bg-indigo-600/30 border border-indigo-500/50 font-bold'
                      : p.isRemote
                      ? 'bg-emerald-600/20 border border-emerald-500/40'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-slate-500 text-[10px] w-4">{idx === 0 ? '👑' : `${idx + 1}`}</span>
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: p.color }} />
                    <span className={`truncate ${isLocal ? 'text-indigo-200 font-bold' : p.isRemote ? 'text-emerald-200 font-bold' : 'text-slate-300'}`}>
                      {p.isRemote ? `🌐 ${p.name}` : p.name}
                    </span>
                  </div>
                  <span className="font-mono text-slate-400 text-[11px]">{p.percentage}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. ABILITY ACTION BUTTON (for P1 Touch/Keyboard in Solo or 2P touch_plus_pad) */}
      {showTouchAbilityButton && (
        <div
          className={`pointer-events-auto fixed z-30 flex flex-col items-start gap-1.5 ${
            isLocalSplit
              ? 'bottom-24 left-5 md:bottom-28 md:left-7'
              : 'bottom-24 left-4 md:bottom-5 md:left-1/2 md:-translate-x-1/2 md:items-center'
          }`}
          dir="rtl"
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isAbilityReady && !isAbilityActive) {
                engine.activateHumanAbility(0);
              }
            }}
            disabled={!isAbilityReady && !isAbilityActive}
            className={`relative overflow-hidden flex items-center gap-2 px-3.5 py-2 rounded-2xl border-2 backdrop-blur-xl shadow-2xl transition-all active:scale-95 touch-none ${
              isAbilityActive
                ? 'bg-slate-900/95 text-white border-amber-300 ring-2 ring-amber-400/60 scale-105 cursor-default'
                : isAbilityReady
                ? 'bg-slate-900/95 hover:bg-slate-800 text-white border-emerald-400/80 shadow-emerald-500/20 cursor-pointer'
                : 'bg-slate-950/85 text-slate-400 border-slate-700/70 cursor-not-allowed'
            }`}
          >
            {!isAbilityReady && !isAbilityActive && (
              <div
                className="absolute inset-y-0 right-0 bg-indigo-500/20 transition-all duration-150"
                style={{ width: `${cdPct}%` }}
              />
            )}

            <span className="relative text-xl sm:text-2xl leading-none">{skinDef.icon}</span>
            <div className="relative flex flex-col items-start text-right leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-black text-white">
                  {isLocalSplit ? `ل1: ${skinDef.abilityName}` : skinDef.abilityName}
                </span>
                <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-mono text-slate-300">
                  E
                </span>
              </div>
              <span
                className={`text-[10px] sm:text-[11px] font-bold font-mono ${
                  isAbilityActive
                    ? 'text-amber-300'
                    : isAbilityReady
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                {isAbilityActive
                  ? `مفعّل ✨ ${(activeRemainingMs / 1000).toFixed(1)}ث`
                  : isAbilityReady
                  ? 'جاهز للتفعيل! اضغط الآن'
                  : `متبقي ${(cdRemainingMs / 1000).toFixed(1)} ثانية`}
              </span>
            </div>
            {isAbilityReady && !isAbilityActive && (
              <Sparkles size={15} className="relative text-amber-300 animate-pulse" />
            )}
          </button>

          {!isLocalSplit && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-950/75 border border-slate-800 text-[10px] text-slate-300">
              <span className="text-indigo-300 font-bold">ميزة دائمة:</span>
              <span>{skinDef.passiveDesc}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
