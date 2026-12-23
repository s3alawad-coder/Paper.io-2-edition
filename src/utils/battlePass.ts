import { GameStats } from '../types/game';
import type { PlayerProgress } from './playerProgress';

export const SEASON_ID = 'season_1';
export const SEASON_NAME_AR = 'الموسم 1: مهرجان الفاصولياء';
export const SEASON_SUBTITLE_AR = 'سكنات حصرية مستوحاة من Fall Guys · افتح المسار المميز بالعملات فقط!';
export const SEASON_PREMIUM_COST = 500;
export const XP_PER_TIER = 150;
export const MAX_SEASON_TIER = 10;

export type BattlePassTrack = 'free' | 'premium';

export interface BattlePassReward {
  type: 'skin' | 'coins';
  skinId?: string;
  coins?: number;
  labelAr: string;
}

export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  free: BattlePassReward;
  premium: BattlePassReward;
}

export const SEASON_1_TIERS: BattlePassTier[] = [
  {
    tier: 1,
    xpRequired: 150,
    free: { type: 'skin', skinId: 'fg_pink_bean', labelAr: 'فاصولياء وردية' },
    premium: { type: 'coins', coins: 120, labelAr: '120 عملة' }
  },
  {
    tier: 2,
    xpRequired: 300,
    free: { type: 'coins', coins: 80, labelAr: '80 عملة' },
    premium: { type: 'skin', skinId: 'fg_hotdog', labelAr: 'هوت دوج الفاصولياء' }
  },
  {
    tier: 3,
    xpRequired: 450,
    free: { type: 'skin', skinId: 'fg_pigeon', labelAr: 'حمامة الكرنفال' },
    premium: { type: 'coins', coins: 150, labelAr: '150 عملة' }
  },
  {
    tier: 4,
    xpRequired: 600,
    free: { type: 'coins', coins: 100, labelAr: '100 عملة' },
    premium: { type: 'skin', skinId: 'fg_pineapple', labelAr: 'أناناس الحفلة' }
  },
  {
    tier: 5,
    xpRequired: 750,
    free: { type: 'skin', skinId: 'fg_cactus', labelAr: 'صبار القفز' },
    premium: { type: 'coins', coins: 200, labelAr: '200 عملة' }
  },
  {
    tier: 6,
    xpRequired: 900,
    free: { type: 'coins', coins: 130, labelAr: '130 عملة' },
    premium: { type: 'skin', skinId: 'fg_dino', labelAr: 'ديناصور لطيف' }
  },
  {
    tier: 7,
    xpRequired: 1050,
    free: { type: 'skin', skinId: 'fg_knight', labelAr: 'فارس الساحة' },
    premium: { type: 'coins', coins: 260, labelAr: '260 عملة' }
  },
  {
    tier: 8,
    xpRequired: 1200,
    free: { type: 'coins', coins: 160, labelAr: '160 عملة' },
    premium: { type: 'skin', skinId: 'fg_astro', labelAr: 'رائد الفضاء' }
  },
  {
    tier: 9,
    xpRequired: 1350,
    free: { type: 'skin', skinId: 'fg_rainbow', labelAr: 'فاصولياء قوس قزح' },
    premium: { type: 'coins', coins: 350, labelAr: '350 عملة' }
  },
  {
    tier: 10,
    xpRequired: 1500,
    free: { type: 'coins', coins: 300, labelAr: '300 عملة' },
    premium: { type: 'skin', skinId: 'fg_gold_crown', labelAr: 'ملك التاج الذهبي' }
  }
];

export function getSeasonTier(xp: number = 0): number {
  const safeXp = Math.max(0, Math.floor(xp));
  return Math.min(MAX_SEASON_TIER, Math.floor(safeXp / XP_PER_TIER));
}

export function getSeasonTierProgress(xp: number = 0): {
  tier: number;
  currentXpInTier: number;
  neededXp: number;
  percent: number;
  isMax: boolean;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const tier = getSeasonTier(safeXp);
  const isMax = tier >= MAX_SEASON_TIER;
  if (isMax) {
    return {
      tier: MAX_SEASON_TIER,
      currentXpInTier: XP_PER_TIER,
      neededXp: XP_PER_TIER,
      percent: 100,
      isMax: true
    };
  }
  const currentXpInTier = safeXp % XP_PER_TIER;
  return {
    tier,
    currentXpInTier,
    neededXp: XP_PER_TIER,
    percent: Math.min(100, Math.round((currentXpInTier / XP_PER_TIER) * 100)),
    isMax: false
  };
}

export function calculateMatchSeasonXp(stats: GameStats): number {
  const isWinner = Boolean(
    stats.isVictoryRoyale ||
      stats.isDuelVictory ||
      stats.isFfaVictory ||
      stats.isTeamVictory ||
      stats.isBedWarsVictory ||
      stats.isSurvivalVictory ||
      stats.rank === 1
  );
  const baseXp = 35;
  const killXp = Math.min(200, Math.max(0, stats.kills) * 20);
  const territoryXp = Math.min(120, Math.round(Math.max(0, stats.maxPercentage) * 2.5));
  const timeXp = Math.min(80, Math.floor(Math.max(0, stats.timeAlive) / 5));
  const rankBonus = isWinner ? 90 : stats.rank <= 3 ? 45 : stats.rank <= 10 ? 20 : 0;
  return Math.max(25, baseXp + killXp + territoryXp + timeXp + rankBonus);
}

export function isTierRewardClaimed(
  progress: PlayerProgress,
  tier: number,
  track: BattlePassTrack
): boolean {
  const list = track === 'free' ? progress.seasonClaimedFree : progress.seasonClaimedPremium;
  return Array.isArray(list) && list.includes(tier);
}

export function canClaimTierReward(
  progress: PlayerProgress,
  tier: number,
  track: BattlePassTrack
): boolean {
  const unlockedTier = getSeasonTier(progress.seasonXp || 0);
  if (tier > unlockedTier) return false;
  if (track === 'premium' && !progress.seasonPremiumUnlocked) return false;
  return !isTierRewardClaimed(progress, tier, track);
}

export function getClaimableRewardCount(progress: PlayerProgress): number {
  let count = 0;
  for (const row of SEASON_1_TIERS) {
    if (canClaimTierReward(progress, row.tier, 'free')) count++;
    if (canClaimTierReward(progress, row.tier, 'premium')) count++;
  }
  return count;
}

export function getRewardForTier(tier: number, track: BattlePassTrack): BattlePassReward | null {
  const row = SEASON_1_TIERS.find(t => t.tier === tier);
  if (!row) return null;
  return track === 'free' ? row.free : row.premium;
}
