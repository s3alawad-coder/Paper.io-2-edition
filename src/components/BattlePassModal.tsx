import React, { useRef, useState } from 'react';
import { Crown, Coins, Lock, Check, Sparkles, X, Gift, Star } from 'lucide-react';
import { PlayerProgress } from '../utils/playerProgress';
import {
  BattlePassReward,
  BattlePassTrack,
  MAX_SEASON_TIER,
  SEASON_1_TIERS,
  SEASON_NAME_AR,
  SEASON_PREMIUM_COST,
  SEASON_SUBTITLE_AR,
  canClaimTierReward,
  getClaimableRewardCount,
  getSeasonTierProgress,
  isTierRewardClaimed
} from '../utils/battlePass';
import { getSkinDefinition } from '../utils/colors';
import { ShapePreview } from './ShapePreview';
import { sound } from '../utils/audio';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';

interface PlayerSlotInfo {
  index: number;
  name: string;
  color: string;
  coins: number;
}

interface BattlePassModalProps {
  progress: PlayerProgress;
  activeColor: string;
  activeSkin: string;
  activeSlot: number;
  playerSlots: PlayerSlotInfo[];
  onSelectSlot: (slot: number) => void;
  onUnlockPremium: () => boolean;
  onClaimReward: (tier: number, track: BattlePassTrack) => boolean;
  onClaimAll: () => number;
  onEquipSkin: (skinId: string) => void;
  onClose: () => void;
}

const SKIN_PREVIEW_COLORS: Record<string, string> = {
  fg_pink_bean: '#EC4899',
  fg_hotdog: '#F59E0B',
  fg_pigeon: '#06B6D4',
  fg_pineapple: '#FACC15',
  fg_cactus: '#22C55E',
  fg_dino: '#10B981',
  fg_knight: '#64748B',
  fg_astro: '#38BDF8',
  fg_rainbow: '#A855F7',
  fg_gold_crown: '#FACC15'
};

export const BattlePassModal: React.FC<BattlePassModalProps> = ({
  progress,
  activeColor,
  activeSkin,
  activeSlot,
  playerSlots,
  onSelectSlot,
  onUnlockPremium,
  onClaimReward,
  onClaimAll,
  onEquipSkin,
  onClose
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [selectedReward, setSelectedReward] = useState<{
    tier: number;
    track: BattlePassTrack;
    reward: BattlePassReward;
  } | null>(null);

  useControllerMenuNav({
    containerRef: modalRef,
    enabled: true,
    onBack: onClose
  });

  const xp = progress.seasonXp || 0;
  const tierInfo = getSeasonTierProgress(xp);
  const claimableCount = getClaimableRewardCount(progress);
  const canAffordPremium = progress.coins >= SEASON_PREMIUM_COST;

  const showToast = (text: string, type: 'ok' | 'err') => {
    setNotice({ text, type });
    window.setTimeout(() => {
      setNotice(prev => (prev?.text === text ? null : prev));
    }, 2800);
  };

  const handleUnlockPremium = () => {
    if (progress.seasonPremiumUnlocked) return;
    if (!canAffordPremium) {
      sound.playHit();
      showToast(
        `تحتاج ${SEASON_PREMIUM_COST - progress.coins} عملة إضافية لفتح المسار المميز!`,
        'err'
      );
      return;
    }
    const ok = onUnlockPremium();
    if (ok) {
      sound.playVictory();
      showToast('🎉 تم فتح المسار المميز للموسم 1! استمتع بكل سكنات Fall Guys!', 'ok');
    }
  };

  const handleClaimAll = () => {
    const claimed = onClaimAll();
    if (claimed > 0) {
      sound.playVictory();
      showToast(`🎁 تم استلام ${claimed} مكافآت بنجاح!`, 'ok');
    } else {
      sound.playClick();
    }
  };

  const handleCardClick = (tier: number, track: BattlePassTrack, reward: BattlePassReward) => {
    setSelectedReward({ tier, track, reward });
    const claimed = isTierRewardClaimed(progress, tier, track);
    const ready = canClaimTierReward(progress, tier, track);

    if (ready) {
      const ok = onClaimReward(tier, track);
      if (ok) {
        sound.playUpgrade();
        if (reward.type === 'skin' && reward.skinId) {
          onEquipSkin(reward.skinId);
          showToast(`✨ تم استلام وتجهيز سكن "${reward.labelAr}"!`, 'ok');
        } else {
          showToast(`💰 تم استلام ${reward.labelAr}!`, 'ok');
        }
      }
      return;
    }

    if (claimed && reward.type === 'skin' && reward.skinId) {
      sound.playClick();
      onEquipSkin(reward.skinId);
      showToast(`✓ تم تجهيز "${reward.labelAr}"!`, 'ok');
      return;
    }

    if (track === 'premium' && !progress.seasonPremiumUnlocked) {
      sound.playHit();
      showToast(`افتح المسار المميز (${SEASON_PREMIUM_COST} عملة) لاستلام هذه المكافأة!`, 'err');
      return;
    }

    if (tier > tierInfo.tier) {
      sound.playClick();
      showToast(`العب جولات أكثر لجمع XP والوصول للمستوى ${tier}!`, 'err');
    }
  };

  const renderRewardCard = (tier: number, track: BattlePassTrack, reward: BattlePassReward) => {
    const isUnlockedTier = tier <= tierInfo.tier;
    const isTrackUnlocked = track === 'free' || progress.seasonPremiumUnlocked;
    const claimed = isTierRewardClaimed(progress, tier, track);
    const ready = canClaimTierReward(progress, tier, track);
    const isSkin = reward.type === 'skin' && Boolean(reward.skinId);
    const isEquipped = isSkin && activeSkin === reward.skinId;
    const isSelected = selectedReward?.tier === tier && selectedReward?.track === track;
    const isGrand = tier === MAX_SEASON_TIER && track === 'premium';

    const previewColor = (reward.skinId && SKIN_PREVIEW_COLORS[reward.skinId]) || activeColor;

    return (
      <button
        key={`${track}-${tier}`}
        type="button"
        onClick={() => handleCardClick(tier, track, reward)}
        className={`relative flex flex-col items-center justify-between p-2 rounded-2xl border-2 min-w-[104px] sm:min-w-[114px] h-[134px] transition-all cursor-pointer active:scale-95 ${
          isGrand
            ? ready
              ? 'bg-gradient-to-b from-amber-400 via-yellow-500/40 to-purple-900 border-yellow-200 shadow-lg shadow-amber-400/40'
              : 'bg-gradient-to-b from-amber-500/30 via-purple-900/70 to-slate-950 border-amber-400/80'
            : ready
            ? 'bg-gradient-to-b from-emerald-500/35 to-cyan-900/50 border-emerald-300 shadow-lg shadow-emerald-500/25 ring-2 ring-emerald-300/60'
            : claimed
            ? isEquipped
              ? 'bg-gradient-to-b from-indigo-500/35 to-slate-900 border-indigo-300'
              : 'bg-slate-900/80 border-slate-700/80'
            : !isTrackUnlocked
            ? 'bg-gradient-to-b from-fuchsia-950/55 to-slate-950/90 border-fuchsia-500/35 opacity-90'
            : !isUnlockedTier
            ? 'bg-slate-900/65 border-slate-800 opacity-75'
            : 'bg-slate-900 border-slate-700'
        } ${isSelected ? 'scale-[1.03]' : 'hover:scale-[1.02]'}`}
      >
        {/* Top badges */}
        <div className="w-full flex items-center justify-between gap-1 text-[9px] font-black">
          <span
            className={`px-1.5 py-0.5 rounded-md ${
              track === 'premium'
                ? 'bg-amber-400/25 text-amber-200 border border-amber-300/40'
                : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
            }`}
          >
            {track === 'premium' ? 'مميز 👑' : 'مجاني'}
          </span>
          {isGrand && <Sparkles size={12} className="text-yellow-300 animate-pulse" />}
        </div>

        {/* Visual preview */}
        <div className="flex-1 flex items-center justify-center relative my-0.5">
          {isSkin && reward.skinId ? (
            <div className={!isUnlockedTier || !isTrackUnlocked ? 'opacity-75 grayscale-[25%]' : ''}>
              <ShapePreview
                skin={reward.skinId}
                color={previewColor}
                size={52}
                spin={ready || isGrand || isEquipped}
              />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 border-2 border-yellow-100 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Coins size={24} className="text-amber-950" />
            </div>
          )}

          {(!isUnlockedTier || !isTrackUnlocked) && !claimed && (
            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-slate-950 border border-slate-600 flex items-center justify-center">
              <Lock size={10} className="text-slate-300" />
            </div>
          )}
        </div>

        {/* Name + status */}
        <div className="w-full text-center space-y-0.5">
          <div className="text-[10px] font-black text-white truncate">{reward.labelAr}</div>
          {ready ? (
            <div className="w-full py-0.5 rounded-lg bg-emerald-400 text-slate-950 text-[10px] font-black animate-pulse">
              استلم!
            </div>
          ) : claimed ? (
            <div
              className={`w-full py-0.5 rounded-lg text-[9px] font-bold flex items-center justify-center gap-0.5 ${
                isEquipped
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-800 text-emerald-300'
              }`}
            >
              <Check size={10} />
              <span>{isEquipped ? 'مجهّز' : isSkin ? 'تجهيز' : 'تم الاستلام'}</span>
            </div>
          ) : !isTrackUnlocked ? (
            <div className="w-full py-0.5 rounded-lg bg-fuchsia-500/20 text-fuchsia-200 text-[9px] font-bold">
              يتطلب المميز
            </div>
          ) : (
            <div className="w-full py-0.5 rounded-lg bg-slate-800/80 text-slate-400 text-[9px] font-bold">
              مستوى {tier}
            </div>
          )}
        </div>
      </button>
    );
  };

  const selectedSkinDef =
    selectedReward?.reward.type === 'skin' && selectedReward.reward.skinId
      ? getSkinDefinition(selectedReward.reward.skinId)
      : null;

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-fade-in select-none overflow-y-auto"
      dir="rtl"
    >
      <div className="relative w-full max-w-4xl rounded-3xl overflow-hidden border-2 border-fuchsia-400/50 bg-slate-950 shadow-2xl shadow-fuchsia-900/40 my-auto">
        {/* Vibrant Fall Guys-inspired Season 1 Header */}
        <div className="relative bg-gradient-to-l from-pink-600 via-purple-700 to-cyan-600 p-4 sm:p-5 border-b border-white/15">
          <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_20%_30%,#FDE047_0%,transparent_45%),radial-gradient(circle_at_80%_70%,#38BDF8_0%,transparent_45%)]" />

          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-yellow-300 border-2 border-white shadow-lg flex items-center justify-center shrink-0">
                <Crown size={28} className="text-purple-900 fill-yellow-400" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <span className="px-2 py-0.5 rounded-full bg-yellow-300 text-purple-950 text-[10px] font-black">
                    FALL GUYS EDITION
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-950/35 text-white text-[10px] font-bold">
                    عملات فقط · بدون جواهر
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow">
                  {SEASON_NAME_AR}
                </h2>
                <p className="text-[11px] sm:text-xs text-pink-100/95 font-medium">
                  {SEASON_SUBTITLE_AR}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/55 border border-yellow-300/60 text-yellow-200 font-mono font-black text-sm">
                <Coins size={16} className="text-yellow-300" />
                <span>{progress.coins.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-slate-950/45 hover:bg-slate-950/75 border border-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Player Slots Switcher */}
          <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
            {playerSlots.map(slot => {
              const active = slot.index === activeSlot;
              return (
                <button
                  key={slot.index}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSelectSlot(slot.index);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-purple-950 border-yellow-300 shadow'
                      : 'bg-slate-950/35 text-white/90 border-white/20 hover:bg-slate-950/55'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/70"
                    style={{ backgroundColor: slot.color }}
                  />
                  <span>{slot.name}</span>
                  <span className="font-mono text-[10px] opacity-80">💰{slot.coins}</span>
                </button>
              );
            })}
          </div>

          {/* XP Level Progress Bar & Action Buttons */}
          <div className="relative mt-3.5 bg-slate-950/45 border border-white/20 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-black text-white">
                <span className="flex items-center gap-1.5">
                  <Star size={14} className="text-yellow-300 fill-yellow-300" />
                  <span>
                    المستوى {tierInfo.tier} / {MAX_SEASON_TIER}
                  </span>
                </span>
                <span className="font-mono text-yellow-200 text-[11px]">
                  {tierInfo.isMax
                    ? `اكتمل الموسم! (${xp} XP)`
                    : `${tierInfo.currentXpInTier} / ${tierInfo.neededXp} XP للمستوى ${tierInfo.tier + 1}`}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-950/70 overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-l from-yellow-300 via-pink-400 to-cyan-400 transition-all duration-500 rounded-full"
                  style={{ width: `${tierInfo.percent}%` }}
                />
              </div>
              <p className="text-[10px] text-cyan-100/85">
                اجمع XP تلقائياً مع كل مباراة: إقصاءات · مساحة أرض · وقت الصمود · الفوز!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {claimableCount > 0 && (
                <button
                  type="button"
                  onClick={handleClaimAll}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/30 cursor-pointer active:scale-95 transition-all"
                >
                  <Gift size={15} />
                  <span>استلام الكل ({claimableCount})</span>
                </button>
              )}

              {progress.seasonPremiumUnlocked ? (
                <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-300/25 border border-yellow-300 text-yellow-200 font-black text-xs">
                  <Crown size={15} className="fill-yellow-300 text-yellow-300" />
                  <span>المسار المميز مفتوح ✓</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleUnlockPremium}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer active:scale-95 ${
                    canAffordPremium
                      ? 'bg-gradient-to-l from-yellow-300 to-amber-400 text-slate-950 border-white shadow-lg shadow-amber-400/30 hover:brightness-105'
                      : 'bg-slate-900/80 text-amber-200 border-amber-400/40'
                  }`}
                >
                  <Crown size={15} />
                  <span>افتح المميز ({SEASON_PREMIUM_COST} 💰)</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Toast notice */}
        {notice && (
          <div
            className={`mx-4 mt-3 px-3 py-2 rounded-xl text-xs font-bold text-center border ${
              notice.type === 'ok'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Dual-track 10-Tier Reward Scroller */}
        <div className="p-4 space-y-3">
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex flex-col gap-2.5 min-w-max">
              {/* Tier Number Header Row */}
              <div className="flex items-center gap-2">
                <div className="w-[82px] shrink-0 text-[10px] font-black text-slate-400 text-center">
                  المستوى
                </div>
                {SEASON_1_TIERS.map(row => {
                  const reached = row.tier <= tierInfo.tier;
                  return (
                    <div
                      key={row.tier}
                      className={`min-w-[104px] sm:min-w-[114px] py-1 rounded-xl text-center text-xs font-black border ${
                        reached
                          ? 'bg-gradient-to-l from-yellow-300 to-amber-400 text-slate-950 border-yellow-100'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      Lv.{row.tier}
                    </div>
                  );
                })}
              </div>

              {/* Free Track */}
              <div className="flex items-center gap-2">
                <div className="w-[82px] shrink-0 h-[134px] rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex flex-col items-center justify-center text-center p-1.5">
                  <span className="text-lg">🎁</span>
                  <span className="text-[11px] font-black text-cyan-200">المسار المجاني</span>
                  <span className="text-[9px] text-cyan-300/80">5 سكنات + عملات</span>
                </div>
                {SEASON_1_TIERS.map(row => renderRewardCard(row.tier, 'free', row.free))}
              </div>

              {/* Premium Track */}
              <div className="flex items-center gap-2">
                <div className="w-[82px] shrink-0 h-[134px] rounded-2xl bg-gradient-to-b from-fuchsia-500/30 to-amber-500/20 border border-amber-400/50 flex flex-col items-center justify-center text-center p-1.5">
                  <span className="text-lg">👑</span>
                  <span className="text-[11px] font-black text-amber-200">المسار المميز</span>
                  <span className="text-[9px] text-pink-200/90">5 سكنات أسطورية</span>
                </div>
                {SEASON_1_TIERS.map(row => renderRewardCard(row.tier, 'premium', row.premium))}
              </div>
            </div>
          </div>

          {/* Selected Skin Ability Details */}
          {selectedSkinDef && (
            <div className="rounded-2xl bg-slate-900/90 border border-fuchsia-400/35 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ShapePreview
                  skin={selectedSkinDef.id}
                  color={SKIN_PREVIEW_COLORS[selectedSkinDef.id] || activeColor}
                  size={54}
                  spin
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-white">
                      {selectedSkinDef.icon} {selectedSkinDef.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[10px] font-bold">
                      المستوى {selectedSkinDef.battlePassTier}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">{selectedSkinDef.description}</p>
                  <p className="text-[11px] text-cyan-300 font-semibold">
                    ⚡ {selectedSkinDef.abilityName}: {selectedSkinDef.abilityDesc}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
