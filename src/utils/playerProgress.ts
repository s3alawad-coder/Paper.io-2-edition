import { LocalPlayerConfig } from '../types/game';

export type CityBuildingId =
  | 'residential'
  | 'market'
  | 'roads'
  | 'power'
  | 'towers'
  | 'landmark';

export type ExtraUpgradeId =
  | 'shieldDuration'
  | 'killBounty'
  | 'blastRadius'
  | 'moveSpeed'
  | 'turnAgility'
  | 'coinMagnet'
  | 'startTerritory';

export type UpgradeCategoryTab = 'city' | 'combat' | 'mobility';

export interface CityBuildingConfig {
  id: CityBuildingId;
  nameAr: string;
  descriptionAr: string;
  icon: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  dailyIncomePerLevel: number;
  accentColor: string;
}

export interface ExtraUpgradeConfig {
  id: ExtraUpgradeId;
  category: 'combat' | 'mobility';
  nameAr: string;
  descriptionAr: string;
  bonusPerLevelAr: string;
  icon: string;
  maxLevel: number;
  costs: number[];
  accentColor: string;
}

export interface PlayerProgress {
  coins: number;
  unlockedSkins: string[];
  unlockedStages: string[];
  buildings: Record<CityBuildingId, number>;
  abilityLevel: number;
  heartLevel: number;
  upgrades: Record<ExtraUpgradeId, number>;
  lastDailyClaimAt: number;
  totalDailyClaims: number;
  lifetimeCoins: number;
  seasonXp: number;
  seasonPremiumUnlocked: boolean;
  seasonClaimedFree: number[];
  seasonClaimedPremium: number[];
}

export const STARTER_SKINS = [
  'classic',
  'circle',
  'triangle',
  'diamond',
  'hexagon',
  'star_shape'
];

export const FREE_STARTER_STAGES = [
  'all',
  'city_roads',
  'mini_square',
  'mini_circle'
];

export const BASE_DAILY_INCOME = 50;
export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const MAX_ABILITY_LEVEL = 6;
export const ABILITY_UPGRADE_COSTS = [200, 420, 760, 1250, 2000, 3200];

export const MAX_HEART_LEVEL = 6;
export const HEART_UPGRADE_COSTS = [500, 1100, 2000, 3400, 5200, 7500];

// 6 city buildings × 6 levels = 36 upgrades
export const CITY_BUILDINGS: CityBuildingConfig[] = [
  {
    id: 'residential',
    nameAr: 'الأحياء السكنية',
    descriptionAr: 'تزيد عدد السكان والضرائب اليومية للمدينة',
    icon: '🏘️',
    maxLevel: 6,
    baseCost: 60,
    costMultiplier: 1.65,
    dailyIncomePerLevel: 45,
    accentColor: '#38BDF8'
  },
  {
    id: 'market',
    nameAr: 'الأسواق التجارية',
    descriptionAr: 'تنشط التجارة وترفع العائد اليومي',
    icon: '🏪',
    maxLevel: 6,
    baseCost: 110,
    costMultiplier: 1.7,
    dailyIncomePerLevel: 80,
    accentColor: '#F59E0B'
  },
  {
    id: 'roads',
    nameAr: 'الطرق والجسور',
    descriptionAr: 'تربط مناطق المدينة وتسرّع حركة المال',
    icon: '🛣️',
    maxLevel: 6,
    baseCost: 170,
    costMultiplier: 1.7,
    dailyIncomePerLevel: 125,
    accentColor: '#94A3B8'
  },
  {
    id: 'power',
    nameAr: 'محطة الطاقة',
    descriptionAr: 'تغذي المصانع والأبراج بدخل ثابت ومرتفع',
    icon: '⚡',
    maxLevel: 6,
    baseCost: 260,
    costMultiplier: 1.72,
    dailyIncomePerLevel: 190,
    accentColor: '#10B981'
  },
  {
    id: 'towers',
    nameAr: 'أبراج المال والأعمال',
    descriptionAr: 'ناطحات سحاب تضاعف أرباحك اليومية',
    icon: '🏙️',
    maxLevel: 6,
    baseCost: 400,
    costMultiplier: 1.75,
    dailyIncomePerLevel: 290,
    accentColor: '#818CF8'
  },
  {
    id: 'landmark',
    nameAr: 'المعلم الذهبي',
    descriptionAr: 'رمز المدينة الأعظم بأعلى دخل يومي ممكن',
    icon: '🕌',
    maxLevel: 6,
    baseCost: 650,
    costMultiplier: 1.8,
    dailyIncomePerLevel: 450,
    accentColor: '#FBBF24'
  }
];

// 7 extra combat & mobility tracks × 6 levels = 42 upgrades (+ ability 6 + heart 6 = 54 + 36 city = 90 total!)
export const EXTRA_UPGRADES: ExtraUpgradeConfig[] = [
  {
    id: 'shieldDuration',
    category: 'combat',
    nameAr: 'درع الحماية الزمني',
    descriptionAr: 'يزيد مدة الدرع والحصانة بعد الظهور أو تفعيل القدرات',
    bonusPerLevelAr: '+0.45 ثانية حصانة إضافية لكل مستوى',
    icon: '🛡️',
    maxLevel: 6,
    costs: [140, 280, 520, 880, 1400, 2200],
    accentColor: '#38BDF8'
  },
  {
    id: 'killBounty',
    category: 'combat',
    nameAr: 'غنيمة الإقصاء',
    descriptionAr: 'يرفع مكافأة العملات الذهبية عند قطع خط أي خصم',
    bonusPerLevelAr: '+12 عملة إضافية لكل إقصاء',
    icon: '⚔️',
    maxLevel: 6,
    costs: [150, 310, 560, 940, 1500, 2350],
    accentColor: '#F43F5E'
  },
  {
    id: 'blastRadius',
    category: 'combat',
    nameAr: 'نطاق الضربة والتأثير',
    descriptionAr: 'يكبّر نصف قطر الانفجارات والموجات والمقذوفات الهجومية',
    bonusPerLevelAr: '+10% مدى وقوة تدمير لكل مستوى',
    icon: '💥',
    maxLevel: 6,
    costs: [160, 330, 600, 1000, 1600, 2500],
    accentColor: '#F97316'
  },
  {
    id: 'moveSpeed',
    category: 'mobility',
    nameAr: 'محرك السرعة الفائقة',
    descriptionAr: 'يزيد سرعتك الأساسية وسرعة التيربو داخل الساحة',
    bonusPerLevelAr: '+3.5% سرعة حركة دائمة لكل مستوى',
    icon: '🚀',
    maxLevel: 6,
    costs: [130, 260, 480, 820, 1320, 2100],
    accentColor: '#22D3EE'
  },
  {
    id: 'turnAgility',
    category: 'mobility',
    nameAr: 'رشاقة الانعطاف',
    descriptionAr: 'يجعل الاستدارة والمناورة الحادة أسرع لتفادي الفخاخ',
    bonusPerLevelAr: '+8% سرعة التفاف واستجابة لكل مستوى',
    icon: '🌀',
    maxLevel: 6,
    costs: [120, 240, 440, 750, 1200, 1900],
    accentColor: '#A855F7'
  },
  {
    id: 'coinMagnet',
    category: 'mobility',
    nameAr: 'مغناطيس ومضاعف المال',
    descriptionAr: 'يسحب العملات القريبة تلقائياً ويزيد قيمة كل عملة',
    bonusPerLevelAr: '+55px سحب +12% قيمة عملات لكل مستوى',
    icon: '🧲',
    maxLevel: 6,
    costs: [150, 300, 540, 920, 1480, 2300],
    accentColor: '#FACC15'
  },
  {
    id: 'startTerritory',
    category: 'mobility',
    nameAr: 'توسعة القاعدة والبداية',
    descriptionAr: 'يمنحك أرضاً ملوّنة أكبر عند بدء المباراة ويزيد نقاط الاستحواذ',
    bonusPerLevelAr: '+12% مساحة بداية أكبر +8% نقاط',
    icon: '🗺️',
    maxLevel: 6,
    costs: [140, 290, 520, 880, 1420, 2250],
    accentColor: '#10B981'
  }
];

export const TOTAL_MAX_UPGRADES = 90; // 6*6 city (36) + 6 ability + 6 heart + 7*6 extra (42) = 90

export const DEFAULT_EXTRA_UPGRADES: Record<ExtraUpgradeId, number> = {
  shieldDuration: 0,
  killBounty: 0,
  blastRadius: 0,
  moveSpeed: 0,
  turnAgility: 0,
  coinMagnet: 0,
  startTerritory: 0
};

const STORAGE_KEY = 'paperio_city_progress_v1';
const PLAYER_STORAGE_KEYS = [
  STORAGE_KEY,
  'paperio_city_progress_p2_v1',
  'paperio_city_progress_p3_v1',
  'paperio_city_progress_p4_v1'
];

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 120,
  unlockedSkins: [...STARTER_SKINS],
  unlockedStages: [...FREE_STARTER_STAGES],
  buildings: {
    residential: 1,
    market: 0,
    roads: 0,
    power: 0,
    towers: 0,
    landmark: 0
  },
  abilityLevel: 0,
  heartLevel: 0,
  upgrades: { ...DEFAULT_EXTRA_UPGRADES },
  lastDailyClaimAt: 0,
  totalDailyClaims: 0,
  lifetimeCoins: 120,
  seasonXp: 0,
  seasonPremiumUnlocked: false,
  seasonClaimedFree: [],
  seasonClaimedPremium: []
};

export function getAbilityUpgradeCost(currentLevel: number): number {
  return ABILITY_UPGRADE_COSTS[currentLevel] ?? 0;
}

export function getHeartUpgradeCost(currentLevel: number): number {
  return HEART_UPGRADE_COSTS[currentLevel] ?? 0;
}

export function getExtraUpgradeCost(cfg: ExtraUpgradeConfig, currentLevel: number): number {
  return cfg.costs[currentLevel] ?? 0;
}

export function getAbilityCooldownMultiplier(abilityLevel: number = 0): number {
  return Math.max(0.5, 1 - Math.min(MAX_ABILITY_LEVEL, Math.max(0, abilityLevel)) * 0.08);
}

export function getAbilityPowerMultiplier(abilityLevel: number = 0): number {
  return 1 + Math.min(MAX_ABILITY_LEVEL, Math.max(0, abilityLevel)) * 0.12;
}

export function getMoveSpeedMultiplier(moveSpeedLevel: number = 0): number {
  return 1 + Math.min(6, Math.max(0, moveSpeedLevel)) * 0.035;
}

export function getTurnAgilityMultiplier(turnAgilityLevel: number = 0): number {
  return 1 + Math.min(6, Math.max(0, turnAgilityLevel)) * 0.08;
}

export function getMagnetRadiusBonus(coinMagnetLevel: number = 0): number {
  return Math.min(6, Math.max(0, coinMagnetLevel)) * 55;
}

export function getCoinValueMultiplier(coinMagnetLevel: number = 0): number {
  return 1 + Math.min(6, Math.max(0, coinMagnetLevel)) * 0.12;
}

export function getStartTerritoryMultiplier(startTerritoryLevel: number = 0): number {
  return 1 + Math.min(6, Math.max(0, startTerritoryLevel)) * 0.12;
}

export function getShieldDurationBonusMs(shieldDurationLevel: number = 0): number {
  return Math.min(6, Math.max(0, shieldDurationLevel)) * 450;
}

export function getKillBountyBonus(killBountyLevel: number = 0): number {
  return Math.min(6, Math.max(0, killBountyLevel)) * 12;
}

export function getBlastScaleMultiplier(blastRadiusLevel: number = 0): number {
  return 1 + Math.min(6, Math.max(0, blastRadiusLevel)) * 0.1;
}

export function getTotalUpgradeCount(progress: PlayerProgress): number {
  let total = 0;
  for (const b of CITY_BUILDINGS) {
    total += Math.min(b.maxLevel, Math.max(0, progress.buildings?.[b.id] || 0));
  }
  total += Math.min(MAX_ABILITY_LEVEL, Math.max(0, progress.abilityLevel || 0));
  total += Math.min(MAX_HEART_LEVEL, Math.max(0, progress.heartLevel || 0));
  for (const u of EXTRA_UPGRADES) {
    total += Math.min(u.maxLevel, Math.max(0, progress.upgrades?.[u.id] || 0));
  }
  return Math.min(TOTAL_MAX_UPGRADES, total);
}

function cloneDefaultProgress(): PlayerProgress {
  return {
    ...DEFAULT_PROGRESS,
    unlockedSkins: [...STARTER_SKINS],
    unlockedStages: [...FREE_STARTER_STAGES],
    buildings: { ...DEFAULT_PROGRESS.buildings },
    upgrades: { ...DEFAULT_EXTRA_UPGRADES },
    seasonClaimedFree: [],
    seasonClaimedPremium: []
  };
}

export function loadPlayerProgress(slotIndex: number = 0): PlayerProgress {
  if (typeof window === 'undefined') return cloneDefaultProgress();
  const key = PLAYER_STORAGE_KEYS[slotIndex] || STORAGE_KEY;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return cloneDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const unlockedSet = new Set([
      ...STARTER_SKINS,
      ...(Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : [])
    ]);
    const unlockedStageSet = new Set([
      ...FREE_STARTER_STAGES,
      ...(Array.isArray(parsed.unlockedStages) ? parsed.unlockedStages : [])
    ]);
    const mergedUpgrades: Record<ExtraUpgradeId, number> = { ...DEFAULT_EXTRA_UPGRADES };
    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const u of EXTRA_UPGRADES) {
        const val = parsed.upgrades[u.id];
        if (typeof val === 'number' && val >= 0) {
          mergedUpgrades[u.id] = Math.min(u.maxLevel, Math.floor(val));
        }
      }
    }
    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : DEFAULT_PROGRESS.coins,
      unlockedSkins: Array.from(unlockedSet),
      unlockedStages: Array.from(unlockedStageSet),
      buildings: {
        ...DEFAULT_PROGRESS.buildings,
        ...(parsed.buildings || {})
      },
      abilityLevel:
        typeof parsed.abilityLevel === 'number' && parsed.abilityLevel >= 0
          ? Math.min(MAX_ABILITY_LEVEL, Math.floor(parsed.abilityLevel))
          : 0,
      heartLevel:
        typeof parsed.heartLevel === 'number' && parsed.heartLevel >= 0
          ? Math.min(MAX_HEART_LEVEL, Math.floor(parsed.heartLevel))
          : 0,
      upgrades: mergedUpgrades,
      lastDailyClaimAt: typeof parsed.lastDailyClaimAt === 'number' ? parsed.lastDailyClaimAt : 0,
      totalDailyClaims: typeof parsed.totalDailyClaims === 'number' ? parsed.totalDailyClaims : 0,
      lifetimeCoins: typeof parsed.lifetimeCoins === 'number' ? parsed.lifetimeCoins : 0,
      seasonXp: typeof parsed.seasonXp === 'number' && parsed.seasonXp >= 0 ? Math.floor(parsed.seasonXp) : 0,
      seasonPremiumUnlocked: Boolean(parsed.seasonPremiumUnlocked),
      seasonClaimedFree: Array.isArray(parsed.seasonClaimedFree)
        ? Array.from(new Set(parsed.seasonClaimedFree.filter((n): n is number => typeof n === 'number' && n >= 1)))
        : [],
      seasonClaimedPremium: Array.isArray(parsed.seasonClaimedPremium)
        ? Array.from(new Set(parsed.seasonClaimedPremium.filter((n): n is number => typeof n === 'number' && n >= 1)))
        : []
    };
  } catch {
    return cloneDefaultProgress();
  }
}

export function savePlayerProgress(progress: PlayerProgress, slotIndex: number = 0): void {
  if (typeof window === 'undefined') return;
  const key = PLAYER_STORAGE_KEYS[slotIndex] || STORAGE_KEY;
  try {
    window.localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAllPlayersProgress(): PlayerProgress[] {
  return [0, 1, 2, 3].map(slot => loadPlayerProgress(slot));
}

const PLAYER_PROFILES_KEY = 'paperio_player_profiles_v1';

export const DEFAULT_PLAYER_PROFILES: LocalPlayerConfig[] = [
  { id: 1, name: 'لاعب 1', skin: 'classic', color: '#3B82F6', team: 'blue' },
  { id: 2, name: 'لاعب 2', skin: 'cat', color: '#EF4444', team: 'red' },
  { id: 3, name: 'لاعب 3', skin: 'lion', color: '#F59E0B', team: 'yellow' },
  { id: 4, name: 'لاعب 4', skin: 'rocket', color: '#10B981', team: 'green' }
];

export function loadPlayerProfiles(): LocalPlayerConfig[] {
  if (typeof window === 'undefined') {
    return DEFAULT_PLAYER_PROFILES.map(p => ({ ...p }));
  }
  try {
    const raw = window.localStorage.getItem(PLAYER_PROFILES_KEY);
    if (!raw) return DEFAULT_PLAYER_PROFILES.map(p => ({ ...p }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_PLAYER_PROFILES.map(p => ({ ...p }));
    return DEFAULT_PLAYER_PROFILES.map((def, idx) => {
      const item = parsed[idx];
      if (!item || typeof item !== 'object') return { ...def };
      return {
        id: idx + 1,
        name: typeof item.name === 'string' && item.name.trim() ? item.name : def.name,
        skin: typeof item.skin === 'string' && item.skin ? item.skin : def.skin,
        color: typeof item.color === 'string' && item.color ? item.color : def.color,
        team: item.team === 'blue' || item.team === 'red' || item.team === 'yellow' || item.team === 'green' ? item.team : def.team
      };
    });
  } catch {
    return DEFAULT_PLAYER_PROFILES.map(p => ({ ...p }));
  }
}

const SELECTED_SLOT_KEY = 'paperio_selected_slot_v1';

export function loadSelectedPlayerSlot(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(SELECTED_SLOT_KEY);
    if (raw === null) return 0;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0 && n <= 3) return n;
    return 0;
  } catch {
    return 0;
  }
}

export function saveSelectedPlayerSlot(slotIndex: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Math.max(0, Math.min(3, Math.floor(slotIndex)));
    window.localStorage.setItem(SELECTED_SLOT_KEY, String(safe));
  } catch {
    // Ignore storage quota errors
  }
}

export function savePlayerProfiles(profiles: LocalPlayerConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYER_PROFILES_KEY, JSON.stringify(profiles.slice(0, 4)));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBuildingUpgradeCost(cfg: CityBuildingConfig, currentLevel: number): number {
  return Math.round((cfg.baseCost * Math.pow(cfg.costMultiplier, currentLevel)) / 5) * 5;
}

export function getDailyIncome(buildings: Record<CityBuildingId, number>): number {
  let total = BASE_DAILY_INCOME;
  for (const b of CITY_BUILDINGS) {
    const lvl = buildings[b.id] || 0;
    total += lvl * b.dailyIncomePerLevel;
  }
  return total;
}

export function getCityLevel(buildings: Record<CityBuildingId, number>): number {
  let sum = 0;
  for (const b of CITY_BUILDINGS) {
    sum += buildings[b.id] || 0;
  }
  return Math.max(1, sum);
}

export function getCityTierName(cityLevel: number): string {
  if (cityLevel < 3) return 'قرية ناشئة 🌱';
  if (cityLevel < 7) return 'بلدة متنامية 🏡';
  if (cityLevel < 13) return 'مدينة حديثة 🏙️';
  if (cityLevel < 20) return 'حاضرة كبرى 🌆';
  if (cityLevel < 28) return 'عاصمة اقتصادية 👑';
  return 'المدينة الأسطورية ✨';
}

export function canClaimDailyReward(progress: PlayerProgress, now: number = Date.now()): boolean {
  if (!progress.lastDailyClaimAt || progress.lastDailyClaimAt <= 0) return true;
  return now - progress.lastDailyClaimAt >= DAILY_COOLDOWN_MS;
}

export function getMsUntilNextDailyClaim(progress: PlayerProgress, now: number = Date.now()): number {
  if (canClaimDailyReward(progress, now)) return 0;
  return Math.max(0, DAILY_COOLDOWN_MS - (now - progress.lastDailyClaimAt));
}

export function formatDailyCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
