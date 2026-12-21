import React, { useEffect, useRef, useState } from 'react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import confetti from 'canvas-confetti';
import {
  BASE_DAILY_INCOME,
  CITY_BUILDINGS,
  CityBuildingId,
  EXTRA_UPGRADES,
  ExtraUpgradeId,
  MAX_ABILITY_LEVEL,
  MAX_HEART_LEVEL,
  PlayerProgress,
  TOTAL_MAX_UPGRADES,
  UpgradeCategoryTab,
  canClaimDailyReward,
  formatDailyCountdown,
  getAbilityCooldownMultiplier,
  getAbilityPowerMultiplier,
  getAbilityUpgradeCost,
  getBuildingUpgradeCost,
  getCityLevel,
  getCityTierName,
  getDailyIncome,
  getExtraUpgradeCost,
  getHeartUpgradeCost,
  getMsUntilNextDailyClaim,
  getTotalUpgradeCount
} from '../utils/playerProgress';
import {
  ArrowUpCircle,
  Building2,
  CalendarCheck2,
  Clock,
  Coins,
  Gauge,
  Heart,
  Sparkles,
  Swords,
  TrendingUp,
  X
} from 'lucide-react';
import { sound } from '../utils/audio';

interface CityUpgradeModalProps {
  progress: PlayerProgress;
  initialTab?: UpgradeCategoryTab | 'powers';
  playerLabel?: string;
  playerSlots?: { index: number; name: string; color: string; coins: number }[];
  activeSlot?: number;
  onSelectSlot?: (slot: number) => void;
  onUpgradeBuilding: (buildingId: CityBuildingId) => void;
  onUpgradeAbility: () => void;
  onUpgradeHeart: () => void;
  onUpgradeExtra: (upgradeId: ExtraUpgradeId) => void;
  onClaimDaily: () => number;
  onClose: () => void;
}

const normalizeTab = (t?: UpgradeCategoryTab | 'powers'): UpgradeCategoryTab => {
  if (t === 'powers' || t === 'combat') return 'combat';
  if (t === 'mobility') return 'mobility';
  return 'city';
};

export const CityUpgradeModal: React.FC<CityUpgradeModalProps> = ({
  progress,
  initialTab = 'city',
  playerLabel,
  playerSlots,
  activeSlot = 0,
  onSelectSlot,
  onUpgradeBuilding,
  onUpgradeAbility,
  onUpgradeHeart,
  onUpgradeExtra,
  onClaimDaily,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<UpgradeCategoryTab>(() => normalizeTab(initialTab));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [claimedToast, setClaimedToast] = useState<number | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useControllerMenuNav({
    containerRef: modalRef,
    enabled: true,
    onBack: onClose
  });

  useEffect(() => {
    setActiveTab(normalizeTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dailyIncome = getDailyIncome(progress.buildings);
  const cityLevel = getCityLevel(progress.buildings);
  const cityTier = getCityTierName(cityLevel);
  const isClaimReady = canClaimDailyReward(progress, nowMs);
  const msRemaining = getMsUntilNextDailyClaim(progress, nowMs);
  const totalUpgrades = getTotalUpgradeCount(progress);

  const cityUpgradesDone = CITY_BUILDINGS.reduce(
    (sum, b) => sum + Math.min(b.maxLevel, progress.buildings?.[b.id] || 0),
    0
  );
  const combatExtras = EXTRA_UPGRADES.filter(u => u.category === 'combat');
  const mobilityExtras = EXTRA_UPGRADES.filter(u => u.category === 'mobility');
  const combatUpgradesDone =
    Math.min(MAX_ABILITY_LEVEL, progress.abilityLevel || 0) +
    Math.min(MAX_HEART_LEVEL, progress.heartLevel || 0) +
    combatExtras.reduce((s, u) => s + Math.min(u.maxLevel, progress.upgrades?.[u.id] || 0), 0);
  const mobilityUpgradesDone = mobilityExtras.reduce(
    (s, u) => s + Math.min(u.maxLevel, progress.upgrades?.[u.id] || 0),
    0
  );

  const handleClaim = () => {
    if (!isClaimReady) return;
    const earned = onClaimDaily();
    if (earned > 0) {
      sound.playUpgrade();
      setClaimedToast(earned);
      try {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.45 } });
      } catch {
        // Ignore confetti glitches
      }
      window.setTimeout(() => setClaimedToast(null), 3000);
    }
  };

  const resLvl = progress.buildings.residential || 0;
  const mktLvl = progress.buildings.market || 0;
  const roadLvl = progress.buildings.roads || 0;
  const pwrLvl = progress.buildings.power || 0;
  const twrLvl = progress.buildings.towers || 0;
  const lndLvl = progress.buildings.landmark || 0;

  const renderExtraUpgradeCard = (u: (typeof EXTRA_UPGRADES)[number]) => {
    const lvl = Math.min(u.maxLevel, progress.upgrades?.[u.id] || 0);
    const isMax = lvl >= u.maxLevel;
    const cost = getExtraUpgradeCost(u, lvl);
    const canAfford = !isMax && progress.coins >= cost;

    return (
      <div
        key={u.id}
        className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 flex flex-col justify-between gap-2.5 shadow"
      >
        <div className="flex items-start gap-2.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-white/15"
            style={{ backgroundColor: `${u.accentColor}24` }}
          >
            {u.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <h3 className="font-black text-sm text-white truncate">{u.nameAr}</h3>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-slate-950 border shrink-0"
                style={{ color: u.accentColor, borderColor: `${u.accentColor}66` }}
              >
                {lvl}/{u.maxLevel}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{u.descriptionAr}</p>
          </div>
        </div>

        <div className="flex gap-1">
          {Array.from({ length: u.maxLevel }).map((_, idx) => (
            <div
              key={idx}
              className="h-2 flex-1 rounded-full transition-colors"
              style={{
                backgroundColor: idx < lvl ? u.accentColor : 'rgba(51, 65, 85, 0.7)'
              }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] font-bold text-emerald-300">{u.bonusPerLevelAr}</span>
          <button
            type="button"
            disabled={isMax || !canAfford}
            onClick={() => {
              sound.playUpgrade();
              onUpgradeExtra(u.id);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all shrink-0 ${
              isMax
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : canAfford
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md cursor-pointer active:scale-95'
                : 'bg-slate-950 text-slate-500 border border-slate-700 cursor-not-allowed'
            }`}
          >
            {isMax ? (
              <span>✓ أقصى مستوى</span>
            ) : (
              <>
                <ArrowUpCircle size={14} />
                <span>ترقية · {cost.toLocaleString()} 💰</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md select-none overflow-y-auto"
      dir="rtl"
    >
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl my-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/25 to-emerald-500/25 border border-amber-400/40 flex items-center justify-center text-2xl shadow-inner">
              🏆
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 flex-wrap">
                <span>{playerLabel ? `تطويرات: ${playerLabel}` : 'مركز التطويرات الشامل'}</span>
                <span className="text-xs px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono font-black">
                  {totalUpgrades} / {TOTAL_MAX_UPGRADES} تطوير
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {cityTier} · 90 تطويراً في المدينة والقتال والسرعة والأرض والمال
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 font-mono font-black text-amber-300 text-sm">
              <Coins size={16} className="text-amber-400" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Overall 90-Upgrade Progress Bar */}
        <div className="bg-slate-950/75 border border-slate-800 rounded-2xl px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-300">تقدم التطويرات الكلي (90 تطويراً من كل شيء)</span>
            <span className="font-mono text-amber-300">
              {Math.round((totalUpgrades / TOTAL_MAX_UPGRADES) * 100)}% ({totalUpgrades}/{TOTAL_MAX_UPGRADES})
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(2, (totalUpgrades / TOTAL_MAX_UPGRADES) * 100)}%` }}
            />
          </div>
        </div>

        {/* Local Multiplayer Slot Switcher inside Modal */}
        {playerSlots && playerSlots.length > 1 && onSelectSlot && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-950/60 p-1.5 rounded-2xl border border-slate-800">
            {playerSlots.map(ps => {
              const isCur = ps.index === activeSlot;
              return (
                <button
                  key={ps.index}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSelectSlot(ps.index);
                  }}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    isCur
                      ? 'bg-slate-800 border-amber-300 text-white shadow'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: ps.color }} />
                    <span className="truncate">{ps.name}</span>
                  </div>
                  <span className="font-mono text-[10px] text-amber-300 shrink-0">{ps.coins}💰</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3 Single-Line Category Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-950/70 p-1 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setActiveTab('city');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'city'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Building2 size={14} className="shrink-0" />
            <span>المدينة ({cityUpgradesDone}/36)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setActiveTab('combat');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'combat'
                ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Swords size={14} className="shrink-0" />
            <span>القتال ({combatUpgradesDone}/30)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setActiveTab('mobility');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'mobility'
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Gauge size={14} className="shrink-0" />
            <span>الحركة والمال ({mobilityUpgradesDone}/24)</span>
          </button>
        </div>

        {activeTab === 'combat' ? (
          <div className="space-y-3 max-h-[54vh] overflow-y-auto pr-0.5">
            {/* 1. Ability Power & Cooldown Upgrade */}
            {(() => {
              const abilityLvl = progress.abilityLevel || 0;
              const isMax = abilityLvl >= MAX_ABILITY_LEVEL;
              const cost = getAbilityUpgradeCost(abilityLvl);
              const canAfford = !isMax && progress.coins >= cost;
              const cdPctReduction = Math.round((1 - getAbilityCooldownMultiplier(abilityLvl)) * 100);
              const powerPctBoost = Math.round((getAbilityPowerMultiplier(abilityLvl) - 1) * 100);

              return (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-500/45 space-y-2.5 shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/50 flex items-center justify-center text-2xl shrink-0">
                        ⚡
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-black text-sm sm:text-base text-white">تطوير قوة القدرات</h3>
                          <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-slate-950 text-indigo-300 border border-indigo-500/40">
                            {abilityLvl}/{MAX_ABILITY_LEVEL}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5">
                          يسرّع شحن جميع القدرات، ويزيد المدى والمدة وعدد الشوريكن والكنوز وحجم الصاروخ
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    {Array.from({ length: MAX_ABILITY_LEVEL }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-2 flex-1 rounded-full transition-colors"
                        style={{
                          backgroundColor: idx < abilityLvl ? '#6366F1' : 'rgba(51, 65, 85, 0.7)'
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 font-bold">
                        تقليل التجهيز: -{cdPctReduction}%
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-bold">
                        القوة والمدى: +{powerPctBoost}%
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => {
                        sound.playUpgrade();
                        onUpgradeAbility();
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shrink-0 ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : canAfford
                          ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-slate-950 shadow-lg cursor-pointer active:scale-95'
                          : 'bg-slate-950 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <span>✓ أقصى مستوى</span>
                      ) : (
                        <>
                          <ArrowUpCircle size={14} />
                          <span>ترقية · {cost.toLocaleString()} 💰</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* 2. Starting Hearts Upgrade */}
            {(() => {
              const heartLvl = progress.heartLevel || 0;
              const isMax = heartLvl >= MAX_HEART_LEVEL;
              const cost = getHeartUpgradeCost(heartLvl);
              const canAfford = !isMax && progress.coins >= cost;
              const baseHearts = 1 + heartLvl;

              return (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-950/65 via-slate-900 to-slate-900 border border-rose-500/50 space-y-2.5 shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-2xl shrink-0">
                        <Heart size={22} className="text-rose-400 fill-rose-500" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-black text-sm sm:text-base text-white">تطوير القلوب الإضافية</h3>
                          <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-slate-950 text-rose-300 border border-rose-500/40">
                            {heartLvl}/{MAX_HEART_LEVEL}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5">
                          يمنحك +1 قلب بداية إضافي في كل جولة يحميك من الإقصاء ويعيدك لأرضك بأمان
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    {Array.from({ length: MAX_HEART_LEVEL }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-2 flex-1 rounded-full transition-colors"
                        style={{
                          backgroundColor: idx < heartLvl ? '#F43F5E' : 'rgba(51, 65, 85, 0.7)'
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">
                        قلوب البداية: ❤️×{baseHearts}
                      </span>
                      {!isMax && (
                        <span className="text-[11px] text-amber-300 font-semibold">
                          القادم: ❤️×{baseHearts + 1}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => {
                        sound.playUpgrade();
                        onUpgradeHeart();
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shrink-0 ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : canAfford
                          ? 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 shadow-lg cursor-pointer active:scale-95'
                          : 'bg-slate-950 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <span>✓ أقصى مستوى</span>
                      ) : (
                        <>
                          <ArrowUpCircle size={14} />
                          <span>شراء قلب · {cost.toLocaleString()} 💰</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* 3-5 Combat Extras: Shield Duration, Kill Bounty, Blast Radius */}
            <div className="grid grid-cols-1 gap-2.5">
              {combatExtras.map(renderExtraUpgradeCard)}
            </div>
          </div>
        ) : activeTab === 'mobility' ? (
          <div className="grid grid-cols-1 gap-2.5 max-h-[54vh] overflow-y-auto pr-0.5">
            {mobilityExtras.map(renderExtraUpgradeCard)}
          </div>
        ) : (
          <>
            {/* Visual Dynamic City Skyline */}
            <div className="relative w-full h-28 rounded-2xl overflow-hidden border border-slate-700/70 bg-gradient-to-b from-slate-950 via-indigo-950/60 to-slate-900 flex flex-col justify-end">
              <div className="absolute top-3 left-5 w-7 h-7 rounded-full bg-amber-200/90 shadow-[0_0_24px_rgba(253,230,138,0.65)]" />
              <div className="absolute top-4 right-10 w-1 h-1 rounded-full bg-white/70" />
              <div className="absolute top-8 right-24 w-1.5 h-1.5 rounded-full bg-cyan-200/70" />

              <div className="relative z-10 flex items-end justify-around px-4 pb-5 gap-1.5">
                <div className="flex items-end gap-1">
                  {Array.from({ length: Math.max(1, Math.min(3, resLvl)) }).map((_, i) => (
                    <div
                      key={i}
                      className="w-6 rounded-t-md bg-sky-700/90 border border-sky-400/40 flex flex-col items-center justify-center gap-1 py-1 transition-all"
                      style={{ height: `${22 + resLvl * 4 + (i % 2) * 7}px` }}
                    >
                      <span className="w-2.5 h-1.5 bg-amber-200/85 rounded-xs" />
                      <span className="w-2.5 h-1.5 bg-amber-200/60 rounded-xs" />
                    </div>
                  ))}
                </div>

                {mktLvl > 0 && (
                  <div
                    className="w-11 rounded-t-lg bg-amber-700/85 border border-amber-400/50 flex flex-col items-center justify-end pb-1 transition-all"
                    style={{ height: `${26 + mktLvl * 5}px` }}
                  >
                    <span className="text-xs">🏪</span>
                  </div>
                )}

                {pwrLvl > 0 && (
                  <div
                    className="w-9 rounded-t-lg bg-emerald-700/85 border border-emerald-400/50 flex flex-col items-center justify-start pt-1 transition-all"
                    style={{ height: `${30 + pwrLvl * 6}px` }}
                  >
                    <span className="text-xs">⚡</span>
                  </div>
                )}

                {twrLvl > 0 && (
                  <div
                    className="w-8 rounded-t-md bg-indigo-600/90 border border-indigo-300/50 flex flex-wrap justify-center gap-0.5 p-1 transition-all"
                    style={{ height: `${40 + twrLvl * 9}px` }}
                  >
                    <span className="w-1.5 h-1.5 bg-cyan-200/85 rounded-xs" />
                    <span className="w-1.5 h-1.5 bg-cyan-200/85 rounded-xs" />
                    <span className="w-1.5 h-1.5 bg-cyan-200/85 rounded-xs" />
                    <span className="w-1.5 h-1.5 bg-cyan-200/85 rounded-xs" />
                  </div>
                )}

                {lndLvl > 0 && (
                  <div
                    className="w-12 rounded-t-2xl bg-gradient-to-t from-amber-600 to-yellow-400 border border-yellow-200/70 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.45)] transition-all"
                    style={{ height: `${42 + lndLvl * 9}px` }}
                  >
                    <span className="text-base drop-shadow">🕌</span>
                  </div>
                )}
              </div>

              <div
                className={`w-full h-4 border-t border-slate-600 flex items-center justify-center ${
                  roadLvl > 0 ? 'bg-slate-700' : 'bg-slate-800'
                }`}
              >
                <div className="w-full border-t-2 border-dashed border-amber-300/60" />
              </div>

              <div className="absolute top-2 right-2 px-2.5 py-1 rounded-xl bg-slate-950/80 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                <TrendingUp size={13} />
                <span>الدخل اليومي: +{dailyIncome} 💰</span>
              </div>
            </div>

            {/* Daily Income Claim Banner */}
            <div
              className={`rounded-2xl p-3 border flex flex-col sm:flex-row items-center justify-between gap-2.5 transition-all ${
                isClaimReady
                  ? 'bg-gradient-to-r from-emerald-950/80 via-teal-950/70 to-amber-950/60 border-emerald-400/60 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-800/60 border-slate-700/70'
              }`}
            >
              <div className="flex items-center gap-3 text-right">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    isClaimReady ? 'bg-emerald-500/20 text-emerald-300 animate-pulse' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  {isClaimReady ? <CalendarCheck2 size={20} /> : <Clock size={20} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 font-black text-sm text-white">
                    <span>مكافأة المدينة اليومية</span>
                    <span className="text-amber-300 font-mono">+{dailyIncome} 💰</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isClaimReady
                      ? `دخل يومي جاهز للاستلام! (الأساسي ${BASE_DAILY_INCOME} + مباني المدينة +${dailyIncome - BASE_DAILY_INCOME})`
                      : `تم استلام دخل اليوم · الدفعة القادمة بعد ${formatDailyCountdown(msRemaining)}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!isClaimReady}
                onClick={handleClaim}
                className={`w-full sm:w-auto px-4 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shrink-0 ${
                  isClaimReady
                    ? 'bg-gradient-to-r from-emerald-500 to-amber-400 hover:from-emerald-400 hover:to-amber-300 text-slate-950 shadow-lg cursor-pointer active:scale-95'
                    : 'bg-slate-900/90 text-slate-400 border border-slate-700 cursor-not-allowed font-mono'
                }`}
              >
                {isClaimReady ? (
                  <>
                    <Sparkles size={15} />
                    <span>استلام +{dailyIncome} 💰</span>
                  </>
                ) : (
                  <span>⏳ {formatDailyCountdown(msRemaining)}</span>
                )}
              </button>
            </div>

            {claimedToast !== null && (
              <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold text-center">
                🎉 تم إضافة +{claimedToast} عملة من دخل مدينتك اليومي!
              </div>
            )}

            {/* City Buildings Upgrade Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[38vh] overflow-y-auto pr-0.5">
              {CITY_BUILDINGS.map((b) => {
                const lvl = progress.buildings[b.id] || 0;
                const isMax = lvl >= b.maxLevel;
                const cost = getBuildingUpgradeCost(b, lvl);
                const canAfford = !isMax && progress.coins >= cost;
                const currentIncome = lvl * b.dailyIncomePerLevel;

                return (
                  <div
                    key={b.id}
                    className="p-3 rounded-2xl bg-slate-800/65 border border-slate-700/70 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border border-white/10"
                          style={{ backgroundColor: `${b.accentColor}22` }}
                        >
                          {b.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-white">{b.nameAr}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-slate-700">
                              {lvl}/{b.maxLevel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{b.descriptionAr}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-1">
                      {Array.from({ length: b.maxLevel }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-1.5 flex-1 rounded-full transition-colors"
                          style={{
                            backgroundColor: idx < lvl ? b.accentColor : 'rgba(51, 65, 85, 0.7)'
                          }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="text-[11px] flex flex-col">
                        <span className="text-emerald-400 font-bold">
                          الدخل الحالي: +{currentIncome}/يوم
                        </span>
                        {!isMax && (
                          <span className="text-slate-400 text-[10px]">
                            التطوير القادم: +{b.dailyIncomePerLevel}/يوم إضافي
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => {
                          sound.playUpgrade();
                          onUpgradeBuilding(b.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all shrink-0 ${
                          isMax
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 cursor-default'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md cursor-pointer active:scale-95'
                            : 'bg-slate-900/90 text-slate-500 border border-slate-700 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          <span>✓ مكتمل</span>
                        ) : (
                          <>
                            <ArrowUpCircle size={13} />
                            <span>{cost} 💰</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Footer Tip */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800">
          <span className="flex items-center gap-1">
            <Building2 size={13} className="text-indigo-400" />
            <span>اجمع العملات داخل الساحة لإكمال الـ 90 تطويراً وفتح جميع الشخصيات والمراحل</span>
          </span>
          <span className="font-mono text-slate-500 shrink-0">الأيام: {progress.totalDailyClaims}</span>
        </div>
      </div>
    </div>
  );
};
