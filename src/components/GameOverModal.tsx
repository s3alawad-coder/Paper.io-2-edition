import React, { useEffect, useRef, useState } from 'react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import confetti from 'canvas-confetti';
import { GameMode, GameStats, TeamId } from '../types/game';
import { TEAMS } from '../utils/colors';
import { Trophy, RotateCcw, Home, Skull, Clock, MapPin, Award, Swords, Crown, Sparkles, Users, BarChart3, Medal } from 'lucide-react';
import { sound } from '../utils/audio';

interface GameOverModalProps {
  stats: GameStats;
  mode: GameMode;
  onPlayAgain: () => void;
  onHome: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ stats, mode, onPlayAgain, onHome }) => {
  const [tab, setTab] = useState<'stats' | 'scoreboard'>('stats');
  const modalRef = useRef<HTMLDivElement | null>(null);

  useControllerMenuNav({
    containerRef: modalRef,
    enabled: true,
    onBack: onHome,
    onStart: onPlayAgain
  });

  const isWinner = stats.isVictoryRoyale || stats.isDuelVictory || stats.isFfaVictory || stats.isTeamVictory || stats.isBedWarsVictory || stats.isSurvivalVictory || stats.rank === 1;
  const isTopThree = stats.rank <= 3;

  useEffect(() => {
    if (isWinner || isTopThree || stats.maxPercentage > 15) {
      sound.playVictory();
      try {
        confetti({
          particleCount: 140,
          spread: 90,
          origin: { y: 0.55 }
        });
      } catch {
        // Fallback
      }
    }
  }, [isWinner, isTopThree, stats.maxPercentage]);

  const winningTeam = stats.winningTeam ? TEAMS[stats.winningTeam] : null;
  const isZoneTeams = Boolean(stats.isZoneTeams || (mode === 'battle_royale' && stats.winningTeam));
  const showTeamsBreakdown = mode === 'teams' || mode === 'bed_wars' || isZoneTeams;

  // Title and subtitle depending on mode and outcome
  let title = 'انتهت الجولة!';
  let subtitle = 'تفقد إحصائياتك ونتائج الجولة أدناه!';

  if (stats.isLocalMultiplayer && stats.localWinnerName && !stats.isTeamVictory && !stats.isBedWarsVictory && !stats.isManualFinish) {
    title = `🏆 الفائز: ${stats.localWinnerName}!`;
    subtitle = 'مواجهة شاشات محلية حماسية! تفقد ترتيب جميع اللاعبين أدناه.';
  } else if (stats.isBedWarsVictory) {
    title = '🛏️🏆 انتصار أسطوري في Bed Wars!';
    subtitle = `حافظ ${winningTeam ? winningTeam.nameAr : 'فريقك'} على سريره وحطّم أسرّة الخصوم حتى النهاية!`;
  } else if (stats.isSurvivalVictory) {
    title = '🌿🏆 ناجٍ أسطوري في البقاء على قيد الحياة!';
    subtitle = `صمدت عبر ${stats.survivalWave || 1} موجات متصاعدة وهزمت جميع المنافسين!`;
  } else if (stats.isVictoryRoyale && isZoneTeams) {
    title = '🛡️🏆 فوز أسطوري لفريقك في الزون!';
    subtitle = `صمد ${winningTeam ? winningTeam.nameAr : 'فريقك'} وسط العاصفة حتى النهاية وتفوق على جميع الفرق!`;
  } else if (stats.isVictoryRoyale) {
    title = '🏆 VICTORY ROYALE!';
    subtitle = 'أداء أسطوري! أنت المربع الوحيد الصامد وتفوقت على الجميع في الباتل رويال!';
  } else if (stats.isDuelVictory) {
    title = '⚔️ فوز ساحق في مبارزة 1 ضد 1!';
    subtitle = 'لقد حطمت دروع روبوت الماستر وأثبت جدارتك كبطل الساحة!';
  } else if (stats.isTeamVictory) {
    title = '🏆 فوز كاسح لفريقك!';
    subtitle = `اكتسح ${winningTeam ? winningTeam.nameAr : 'فريقك'} الساحة وحقق أعلى نسبة سيطرة!`;
  } else if (stats.isFfaVictory) {
    title = '👑 بطل الساحة في طور سادة!';
    subtitle = 'سيطرة تامة! أحكمت قبضتك على الورقة البيضاء وتصدرت المركز الأول!';
  } else if (stats.isManualFinish) {
    title = '📊 ملخص ونتائج الجولة';
    subtitle = 'نتائج الأداء الحالية وترتيب الساحة لهذا الطور:';
  } else if (stats.isOnlineMatch && !isWinner && stats.localWinnerName && (mode === 'ffa' || mode === 'battle_royale' || mode === 'survival')) {
    title = `🏆 انتهت الجولة — الفائز: ${stats.localWinnerName}!`;
    subtitle = `حصلت على المركز #${stats.rank} بين ${stats.totalPlayers} لاعباً! شاهد لوحة الترتيب أدناه.`;
  } else if (mode === 'survival') {
    title = '🌿 انتهت رحلة البقاء على قيد الحياة!';
    subtitle = `صمدت حتى الموجة #${stats.survivalWave || 1} لمدة ${stats.timeAlive} ثانية!`;
  } else if (mode === 'duel' && !stats.isDuelVictory) {
    title = 'هزيمة أمام الماستر!';
    subtitle = 'تفوق عليك الماستر هذه المرة، تدرب وتحدى ذكاءه مجدداً!';
  } else if (mode === 'bed_wars') {
    title = '💔 انكسر السرير وانتهت الجولة!';
    subtitle = winningTeam ? `انتصر ${winningTeam.nameAr} في تحدي حرب الأسرّة!` : 'انتهت معركة Bed Wars، تفقد حالة الأسرّة أدناه!';
  } else if (isZoneTeams) {
    title = 'انتهت جولة زون الأفرقة!';
    subtitle = winningTeam ? `تفوق ${winningTeam.nameAr} في تحدي الزون.` : 'انتهت منافسة الزون بالأفرقة، تفقد النتائج أدناه!';
  } else if (mode === 'teams') {
    title = 'نهاية جولة الفرق!';
    subtitle = winningTeam ? `فاز ${winningTeam.nameAr} بهذه الجولة.` : 'انتهت منافسة الفرق، تفقد النتائج!';
  } else if (isTopThree) {
    title = '🥈 أداء رائع بين المتصدرين!';
    subtitle = `حققت المركز #${stats.rank} بين ${stats.totalPlayers} لاعباً وبوتاً!`;
  }

  // Calculate Match Score
  const matchScore = (stats.kills * 350) + (Math.round(stats.territoryCaptured * 0.15)) + (isWinner ? 1200 : isTopThree ? 500 : 150);
  const trophiesEarned = Math.max(5, Math.round(matchScore / 80));

  // Mode badge title
  const modeNames: Record<GameMode, string> = {
    ffa: 'طور سادة (Free For All)',
    teams: 'طور الفرق (Teams 4)',
    bed_wars: 'تحدي حرب الأسرّة (Bed Wars 🛏️)',
    battle_royale: 'طور باتل رويال (Battle Royale)',
    survival: 'طور البقاء على قيد الحياة 🌿',
    duel: 'تحدي 1 ضد 1 (Duel Master)'
  };

  return (
    <div ref={modalRef} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-fade-in select-none overflow-y-auto">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col items-center text-center my-auto">
        {/* Mode Pill Header */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-[11px] font-bold text-slate-300 shadow-inner">
            <Sparkles size={12} className="text-amber-400" />
            <span>
              نتائج {isZoneTeams ? (mode === 'teams' ? 'طور الفرق مع الزون (🛡️🟣)' : 'زون مع أفرقة (Battle Royale 🛡️)') : modeNames[mode]}
            </span>
          </div>
          {stats.isOnlineMatch && (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-bold text-emerald-300">
              <span>🌐 أونلاين</span>
            </div>
          )}
          {stats.isLocalMultiplayer && (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/50 text-[11px] font-bold text-indigo-300">
              <Users size={12} />
              <span>لوكل ({stats.localResults?.length || 2} شاشات)</span>
            </div>
          )}
        </div>

        {/* Header Crown / Medal Icon */}
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-2.5 shadow-xl transition-transform hover:scale-105 ${
          isWinner
            ? 'bg-gradient-to-br from-amber-500/30 to-yellow-500/20 border-2 border-amber-400/60 shadow-amber-500/20'
            : isTopThree
            ? 'bg-gradient-to-br from-indigo-500/30 to-purple-500/20 border-2 border-indigo-400/50 shadow-indigo-500/20'
            : 'bg-rose-500/15 border border-rose-500/30'
        }`}>
          {isWinner ? (
            <Crown size={38} className="text-amber-400 animate-bounce" />
          ) : isTopThree ? (
            <Trophy size={34} className="text-amber-400" />
          ) : (
            <Skull size={32} className="text-rose-400" />
          )}
        </div>

        {/* Title & Subtitle */}
        <h2 className="text-2xl sm:text-3xl font-black text-white mb-1">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mb-3.5 max-w-sm">
          {subtitle}
        </p>

        {/* Local Split-Screen 2-4 Players Standings */}
        {stats.isLocalMultiplayer && stats.localResults && stats.localResults.length > 1 && (
          <div className="w-full mb-3.5 bg-slate-800/55 border border-indigo-500/40 rounded-2xl p-2.5 space-y-1.5" dir="rtl">
            <div className="text-[11px] font-black text-indigo-300 flex items-center justify-between px-1">
              <span>📺 ترتيب اللاعبين المحليين</span>
              <span className="text-slate-400 font-normal">الشاشات</span>
            </div>
            {stats.localResults.map((lp, idx) => (
              <div
                key={lp.id}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs ${
                  idx === 0
                    ? 'bg-amber-500/15 border-amber-400/60 text-white font-black'
                    : 'bg-slate-900/60 border-slate-700/50 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-amber-300 w-5 text-center">
                    {idx === 0 ? '👑' : `#${idx + 1}`}
                  </span>
                  <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: lp.color }} />
                  <span className="truncate max-w-[120px]">{lp.name}</span>
                  {!lp.isAlive && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">مُقصى</span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 font-mono text-[11px]">
                  <span className="text-yellow-300">💰 +{lp.coinsEarned ?? 0}</span>
                  <span className="text-amber-300">💀 {lp.kills}</span>
                  <span className="text-emerald-400 font-bold">{lp.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Score, Trophies & Coins Ribbon */}
        <div className="w-full bg-gradient-to-r from-amber-500/15 via-indigo-500/15 to-emerald-500/15 border border-amber-500/30 rounded-2xl p-2.5 mb-3 flex items-center justify-around font-mono">
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold font-sans">نقاط الجولة</span>
            <span className="text-sm sm:text-base font-black text-amber-400">+{matchScore} XP</span>
          </div>
          <div className="h-6 w-px bg-slate-700/60" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold font-sans">العملات المجموعة</span>
            <span className="text-sm sm:text-base font-black text-yellow-300">💰 +{stats.coinsEarned ?? 0}</span>
          </div>
          <div className="h-6 w-px bg-slate-700/60" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold font-sans">الكؤوس</span>
            <span className="text-sm sm:text-base font-black text-amber-300">🏆 +{trophiesEarned}</span>
          </div>
        </div>

        {Boolean(stats.seasonXpEarned && stats.seasonXpEarned > 0) && (
          <div className="w-full mb-3 px-3 py-1.5 rounded-xl bg-gradient-to-l from-pink-600/30 via-purple-600/30 to-cyan-600/30 border border-fuchsia-400/50 flex items-center justify-center gap-2 text-xs font-black text-pink-100">
            <Crown size={14} className="text-yellow-300 fill-yellow-300" />
            <span>الموسم 1 · باتل باس: +{stats.seasonXpEarned} XP</span>
          </div>
        )}

        {/* Tab switchers if podium or team breakdown exists */}
        {(showTeamsBreakdown || (stats.podium && stats.podium.length > 0)) && (
          <div className="w-full flex rounded-xl bg-slate-800/80 p-1 mb-3.5 border border-slate-700/60 text-xs font-bold">
            <button
              onClick={() => setTab('stats')}
              className={`flex-1 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                tab === 'stats'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 size={14} />
              <span>إحصائياتك</span>
            </button>
            <button
              onClick={() => setTab('scoreboard')}
              className={`flex-1 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                tab === 'scoreboard'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Medal size={14} />
              <span>جدول نتائج الجولة</span>
            </button>
          </div>
        )}

        {/* Tab 1: Player Stats Grid */}
        {tab === 'stats' && (
          <div className="w-full grid grid-cols-2 gap-2 mb-4 text-right">
            {/* Final Rank */}
            <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-2xl flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                <Award size={15} className="text-indigo-400" />
                <span>الترتيب النهائي</span>
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-white">
                #{stats.rank} <span className="text-xs font-normal text-slate-400">/ {stats.totalPlayers}</span>
              </div>
            </div>

            {/* Max Territory Percentage */}
            <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-2xl flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                <MapPin size={15} className="text-emerald-400" />
                <span>أعلى نسبة مساحة</span>
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-emerald-400">
                {stats.maxPercentage}%
              </div>
            </div>

            {/* Total Kills */}
            <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-2xl flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                <Skull size={15} className="text-amber-400" />
                <span>عمليات الإقصاء</span>
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-amber-400">
                {stats.kills}
              </div>
            </div>

            {/* Survival Time */}
            <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-2xl flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                <Clock size={15} className="text-cyan-400" />
                <span>وقت الصمود</span>
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-cyan-400">
                {stats.timeAlive} ثانية
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Scoreboard / Team Results */}
        {tab === 'scoreboard' && (
          <div className="w-full mb-4 space-y-2">
            {showTeamsBreakdown && stats.teamScores && (
              <div className="space-y-1.5">
                {(Object.keys(TEAMS) as TeamId[]).map((tId) => {
                  const t = TEAMS[tId];
                  const score = stats.teamScores![tId];
                  const isLead = stats.winningTeam === tId;
                  const bedAlive = stats.bedStates ? stats.bedStates[tId] : true;
                  return (
                    <div
                      key={tId}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between text-xs ${
                        isLead ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-800/50 border-slate-700/50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-xs" style={{ backgroundColor: t.color }} />
                        <span className="font-bold text-white">{t.nameAr}</span>
                        {mode === 'bed_wars' && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${bedAlive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                            {bedAlive ? '🛏️ صامد' : '💔 مكسور'}
                          </span>
                        )}
                        {isLead && <span className="text-amber-400 text-[10px] font-black">👑 الفائز</span>}
                      </div>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-slate-400 text-[11px]">{score?.count || 0} مربع</span>
                        <span className="font-black text-sm" style={{ color: t.lightColor }}>
                          {score?.pct || '0'}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* FFA / Battle Royale Podium */}
            {(!showTeamsBreakdown || isZoneTeams) && stats.podium && (
              <div className="space-y-1.5">
                {stats.podium.map((p) => (
                  <div
                    key={p.rank}
                    className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                      p.isHuman
                        ? 'bg-indigo-600/20 border-indigo-500/60 font-bold'
                        : 'bg-slate-800/40 border-slate-700/40 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-center font-mono font-black text-amber-400">
                        #{p.rank}
                      </span>
                      <span className="w-3 h-3 rounded-xs" style={{ backgroundColor: p.color }} />
                      <span className="truncate max-w-[120px]">{p.name}</span>
                      {p.isHuman && <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-500 text-white font-sans">أنت</span>}
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-amber-400 font-bold">⚔️ {p.kills}</span>
                      <span className="text-emerald-400 font-bold">{p.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Buttons */}
        <div className="w-full flex flex-col gap-2">
          {stats.isOnlineMatch && (
            <div className="text-[11px] font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/40 rounded-xl px-3 py-1.5">
              🌐 مجموعتك وأصدقاؤك والرسائل محفوظة — لن تخرج من المجموعة إلا إذا غادرت يدوياً
            </div>
          )}
          <button
            onClick={() => {
              sound.playClick();
              onPlayAgain();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 active:scale-98 transition-all cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>{stats.isOnlineMatch ? 'العب جولة جديدة مع المجموعة' : 'العب جولة جديدة فوراً'}</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onHome();
            }}
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white font-medium text-xs flex items-center justify-center gap-2 border border-slate-700/60 active:scale-98 transition-all cursor-pointer"
          >
            <Home size={15} />
            <span>{stats.isOnlineMatch ? 'العودة لغرفة المجموعة والرسائل (دون مغادرة)' : 'الردهة الرئيسية وتغيير الأطوار'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
