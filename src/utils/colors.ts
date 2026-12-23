import { TeamConfig, TeamId } from '../types/game';

// Rich, bold, fully saturated colors with NO pale or whitish tones
export const TEAMS: Record<TeamId, TeamConfig> = {
  blue: {
    id: 'blue',
    name: 'Blue Team',
    nameAr: 'الفريق الأزرق',
    color: '#2563EB',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#1D4ED8'
  },
  red: {
    id: 'red',
    name: 'Red Team',
    nameAr: 'الفريق الأحمر',
    color: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#991B1B',
    trailColor: '#B91C1C'
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow Team',
    nameAr: 'الفريق الأصفر',
    color: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#B45309'
  },
  green: {
    id: 'green',
    name: 'Green Team',
    nameAr: 'الفريق الأخضر',
    color: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#15803D'
  }
};

export function hslToHex(h: number, s: number, l: number): string {
  const normL = l / 100;
  const a = (s * Math.min(normL, 1 - normL)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = normL - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function getRandomColorTheme(index: number = 0): {
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
} {
  const hue = Math.floor((index * 137.5077 + 19) % 360);
  const sat = 82 + ((index * 3) % 15);
  const light = 45 + ((index * 2) % 9);

  return {
    color: hslToHex(hue, sat, light),
    lightColor: hslToHex(hue, Math.min(100, sat + 8), Math.min(62, light + 10)),
    darkColor: hslToHex(hue, Math.min(100, sat + 5), Math.max(16, light - 22)),
    trailColor: hslToHex(hue, sat, Math.max(28, light - 6))
  };
}

export function getTeamVariation(team: TeamId, index: number): {
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
} {
  const baseHSL: Record<TeamId, { h: number; s: number; l: number }> = {
    blue: { h: 221, s: 84, l: 52 },
    red: { h: 0, s: 84, l: 50 },
    yellow: { h: 32, s: 94, l: 45 },
    green: { h: 142, s: 76, l: 38 }
  };
  const base = baseHSL[team];
  const jitterHue = (base.h + ((index * 3) % 7) - 3 + 360) % 360;
  const sat = Math.min(98, base.s + ((index * 2) % 6) - 2);
  const light = Math.max(32, Math.min(58, base.l + ((index * 2) % 7) - 3));

  return {
    color: hslToHex(jitterHue, sat, light),
    lightColor: hslToHex(jitterHue, sat, Math.min(66, light + 10)),
    darkColor: hslToHex(jitterHue, Math.min(100, sat + 5), Math.max(16, light - 20)),
    trailColor: hslToHex(jitterHue, sat, Math.max(26, light - 5))
  };
}

export const FFA_COLORS = [
  { color: '#7C3AED', lightColor: '#8B5CF6', darkColor: '#5B21B6', trailColor: '#6D28D9' },
  { color: '#DB2777', lightColor: '#EC4899', darkColor: '#9D174D', trailColor: '#BE185D' },
  { color: '#0891B2', lightColor: '#06B6D4', darkColor: '#155E75', trailColor: '#0E7490' },
  { color: '#EA580C', lightColor: '#F97316', darkColor: '#9A3412', trailColor: '#C2410C' },
  { color: '#0D9488', lightColor: '#14B8A6', darkColor: '#115E59', trailColor: '#0F766E' },
  { color: '#4F46E5', lightColor: '#6366F1', darkColor: '#3730A3', trailColor: '#4338CA' },
  { color: '#C026D3', lightColor: '#D946EF', darkColor: '#86198F', trailColor: '#A21CAF' },
  { color: '#65A30D', lightColor: '#84CC16', darkColor: '#3F6212', trailColor: '#4D7C0F' },
  { color: '#2563EB', lightColor: '#3B82F6', darkColor: '#1E3A8A', trailColor: '#1D4ED8' },
  { color: '#DC2626', lightColor: '#EF4444', darkColor: '#991B1B', trailColor: '#B91C1C' },
  { color: '#D97706', lightColor: '#F59E0B', darkColor: '#78350F', trailColor: '#B45309' },
  { color: '#16A34A', lightColor: '#22C55E', darkColor: '#14532D', trailColor: '#15803D' }
];

export type SkinCategory = 'shapes' | 'animals' | 'food' | 'heroes' | 'season1';

export type SkinAbilityKind =
  | 'classic'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star_shape'
  | 'car'
  | 'rocket'
  | 'ninja'
  | 'visor'
  | 'ghost'
  | 'crown';

export interface SkinDefinition {
  id: string;
  name: string;
  icon: string;
  category: SkinCategory;
  abilityKind: SkinAbilityKind;
  price: number;
  description: string;
  abilityName: string;
  abilityDesc: string;
  passiveDesc: string;
  cooldownSec: number;
  durationSec: number;
  abilityColor: string;
  battlePassTier?: number;
  battlePassTrack?: 'free' | 'premium';
}

export const SKIN_CATEGORIES: { id: 'all' | SkinCategory; label: string; icon: string }[] = [
  { id: 'all', label: 'الكل', icon: '✨' },
  { id: 'season1', label: 'الموسم 1 🏆', icon: '🫘' },
  { id: 'shapes', label: 'أشكال', icon: '🔷' },
  { id: 'animals', label: 'حيوانات', icon: '🦁' },
  { id: 'food', label: 'أشكال أكل', icon: '🍕' },
  { id: 'heroes', label: 'أبطال ومركبات', icon: '🚀' }
];

// 58 distinct 3D characters across 5 categories (including Season 1 Fall Guys Battle Pass)
export const SKINS: SkinDefinition[] = [
  // ================= SHAPES (12) =================
  {
    id: 'classic',
    name: 'مكعب نقي',
    icon: '■',
    category: 'shapes',
    abilityKind: 'classic',
    price: 0,
    description: 'الشكل الكلاسيكي المتوازن',
    abilityName: 'بناء فوري',
    abilityDesc: 'يلوّن دائرة فورية حولك لتأمين المساحة بسرعة',
    passiveDesc: 'مساحة بداية أكبر بنسبة 35%',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#38BDF8'
  },
  {
    id: 'circle',
    name: 'كرة ثلاثية',
    icon: '⚪',
    category: 'shapes',
    abilityKind: 'circle',
    price: 0,
    description: 'قرص دائري انسيابي',
    abilityName: 'مغناطيس العملات',
    abilityDesc: 'يسحب جميع العملات القريبة نحوك مع سرعة إضافية',
    passiveDesc: 'جذب تلقائي للعملات القريبة',
    cooldownSec: 11,
    durationSec: 4,
    abilityColor: '#FBBF24'
  },
  {
    id: 'triangle',
    name: 'سهم نفاث',
    icon: '🔺',
    category: 'shapes',
    abilityKind: 'triangle',
    price: 0,
    description: 'طائرة حادة وسريعة',
    abilityName: 'اندفاع نفاث',
    abilityDesc: 'انطلاقة خارقة بسرعة نفاثة مع حماية مؤقتة لاقتناص الأعداء',
    passiveDesc: 'سرعة حركة أساسية أعلى +10%',
    cooldownSec: 8,
    durationSec: 2.2,
    abilityColor: '#F43F5E'
  },
  {
    id: 'diamond',
    name: 'جوهرة ماسية',
    icon: '💎',
    category: 'shapes',
    abilityKind: 'diamond',
    price: 0,
    description: 'معيّن ماسي لامع',
    abilityName: 'بريق الكنوز',
    abilityDesc: 'يولّد عملات وجواهر حولك ويضاعف أرباح المال x2',
    passiveDesc: '+50% عملات إضافية من كل نقطة تجمعها',
    cooldownSec: 13,
    durationSec: 5,
    abilityColor: '#22D3EE'
  },
  {
    id: 'hexagon',
    name: 'سداسي مدرع',
    icon: '⬡',
    category: 'shapes',
    abilityKind: 'hexagon',
    price: 0,
    description: 'درع سداسي متين',
    abilityName: 'درع فولاذي',
    abilityDesc: 'يمنحك حصانة كاملة ضد قطع خطك لمدة 4 ثوانٍ',
    passiveDesc: 'فرصة حماية إضافية عند أول قطع لخطك',
    cooldownSec: 14,
    durationSec: 4,
    abilityColor: '#10B981'
  },
  {
    id: 'star_shape',
    name: 'نجمة ذهبية',
    icon: '⭐',
    category: 'shapes',
    abilityKind: 'star_shape',
    price: 0,
    description: 'نجمة خماسية بارزة',
    abilityName: 'صدمة النجم',
    abilityDesc: 'موجة صدمة تدفع الأعداء وتقطع أي خط مكشوف قريب',
    passiveDesc: 'نقاط إضافية عند كل توسيع للمنطقة',
    cooldownSec: 12,
    durationSec: 0,
    abilityColor: '#F59E0B'
  },
  {
    id: 'crescent',
    name: 'هلال السماء',
    icon: '🌙',
    category: 'shapes',
    abilityKind: 'ghost',
    price: 80,
    description: 'هلال ليلي انسيابي رشيق',
    abilityName: 'عبور القمر',
    abilityDesc: 'يمنحك عبوراً خفياً بأمان تام مع زيادة في السرعة',
    passiveDesc: 'محصن ضد خطك الذاتي أثناء الالتفاف',
    cooldownSec: 11,
    durationSec: 3.4,
    abilityColor: '#E2E8F0'
  },
  {
    id: 'heart_shape',
    name: 'قلب الحياة',
    icon: '💖',
    category: 'shapes',
    abilityKind: 'hexagon',
    price: 100,
    description: 'شكل قلب وردي نابض بالطاقة',
    abilityName: 'درع النبض',
    abilityDesc: 'درع حماية يحفظ مسارك من أي قطع مفاجئ',
    passiveDesc: 'حماية إضافية للخط عند بداية الخطر',
    cooldownSec: 13,
    durationSec: 3.8,
    abilityColor: '#EC4899'
  },
  {
    id: 'lightning',
    name: 'صاعقة البرق',
    icon: '⚡',
    category: 'shapes',
    abilityKind: 'triangle',
    price: 140,
    description: 'شكل برق حاد يخترق الساحة',
    abilityName: 'ومضة البرق',
    abilityDesc: 'قفزة سرعة خاطفة تسبق كل المنافسين',
    passiveDesc: 'سرعة حركة أساسية أعلى +10%',
    cooldownSec: 8,
    durationSec: 2.4,
    abilityColor: '#FACC15'
  },
  {
    id: 'crystal',
    name: 'بلورة الطاقة',
    icon: '💠',
    category: 'shapes',
    abilityKind: 'diamond',
    price: 190,
    description: 'بلورة مثمنة مشعة بالذهب',
    abilityName: 'انفجار البلور',
    abilityDesc: 'يمطر الساحة عملات وجواهر ويضاعف أرباحك',
    passiveDesc: '+50% عملات إضافية من كل كنز',
    cooldownSec: 12,
    durationSec: 5,
    abilityColor: '#06B6D4'
  },
  {
    id: 'pyramid',
    name: 'هرم الفراعنة',
    icon: '🔺',
    category: 'shapes',
    abilityKind: 'classic',
    price: 240,
    description: 'هرم ذهبي عريض القاعدة',
    abilityName: 'توسيع المعبد',
    abilityDesc: 'يلون مساحة دائرية فورية كبيرة حول موقعك',
    passiveDesc: 'بداية بمساحة أرض أكبر +35%',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#F59E0B'
  },
  {
    id: 'meteor',
    name: 'نيزك ملتهب',
    icon: '☄️',
    category: 'shapes',
    abilityKind: 'rocket',
    price: 310,
    description: 'صخرة نيزك نارية سريعة',
    abilityName: 'قذيفة النيزك',
    abilityDesc: 'يطلق نيزكاً متفجراً يقطع الخطوط ويستحوذ على الأرض',
    passiveDesc: 'اندفاع أسرع عند العودة لأرضك',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#FB7185'
  },

  // ================= ANIMALS (12) =================
  {
    id: 'cat',
    name: 'قطة سريعة',
    icon: '🐱',
    category: 'animals',
    abilityKind: 'triangle',
    price: 90,
    description: 'قطة بأذنين بارزتين وشارب لطيف',
    abilityName: 'قفزة القط',
    abilityDesc: 'اندفاع سريع ورشيق لمباغتة الخصوم وقطع خطوطهم',
    passiveDesc: 'سرعة أعلى +10% طوال الجولة',
    cooldownSec: 8,
    durationSec: 2.3,
    abilityColor: '#F472B6'
  },
  {
    id: 'rabbit',
    name: 'أرنب قافز',
    icon: '🐰',
    category: 'animals',
    abilityKind: 'car',
    price: 110,
    description: 'أرنب بأذنين طويلتين وحركة سريعة',
    abilityName: 'قفزة التيربو',
    abilityDesc: 'سرعة فائقة لمدة 3 ثوانٍ لتوسيع أرضك بسرعة',
    passiveDesc: '+14% سرعة حركة دائمة',
    cooldownSec: 9,
    durationSec: 3,
    abilityColor: '#FB7185'
  },
  {
    id: 'frog',
    name: 'ضفدع النهر',
    icon: '🐸',
    category: 'animals',
    abilityKind: 'circle',
    price: 130,
    description: 'ضفدع مرح بعيون بارزة كبيرة',
    abilityName: 'لسان الكنوز',
    abilityDesc: 'يجذب العملات والمجوهرات من مسافة بعيدة بسرعة',
    passiveDesc: 'جذب تلقائي للعملات القريبة',
    cooldownSec: 10,
    durationSec: 4.2,
    abilityColor: '#22C55E'
  },
  {
    id: 'bee',
    name: 'نحلة العسل',
    icon: '🐝',
    category: 'animals',
    abilityKind: 'ninja',
    price: 160,
    description: 'نحلة مخططة بإبرة وأجنحة سريعة',
    abilityName: 'لدغة النحلة',
    abilityDesc: 'تطلق 3 إبر طائرة تقطع خطوط المنافسين عن بُعد',
    passiveDesc: '+20 عملة مكافأة إضافية لكل إقصاء',
    cooldownSec: 9,
    durationSec: 0,
    abilityColor: '#FACC15'
  },
  {
    id: 'fox',
    name: 'ثعلب ماكر',
    icon: '🦊',
    category: 'animals',
    abilityKind: 'visor',
    price: 190,
    description: 'ثعلب ذكي بذيل كثيف وعيون حادة',
    abilityName: 'خدعة الثعلب',
    abilityDesc: 'موجة تبطئ كل المنافسين القريبين منك بنسبة 70%',
    passiveDesc: 'استدارة ومناورة أسرع بكثير',
    cooldownSec: 12,
    durationSec: 3.5,
    abilityColor: '#F97316'
  },
  {
    id: 'panda',
    name: 'باندا لطيف',
    icon: '🐼',
    category: 'animals',
    abilityKind: 'hexagon',
    price: 230,
    description: 'باندا بأذنين سوداوين ودرع الخيزران',
    abilityName: 'درع الخيزران',
    abilityDesc: 'يحميك تماماً من أي قطع لخطك لمدة 4 ثوانٍ',
    passiveDesc: 'حماية إضافية عند تلقي ضربة على الخط',
    cooldownSec: 13,
    durationSec: 4,
    abilityColor: '#10B981'
  },
  {
    id: 'wolf',
    name: 'ذئب الصحراء',
    icon: '🐺',
    category: 'animals',
    abilityKind: 'triangle',
    price: 270,
    description: 'ذئب مفترس سريع الانقضاض',
    abilityName: 'انقضاض الذئب',
    abilityDesc: 'سرعة مطاردة صاروخية لاصطياد الأعداء في الساحة',
    passiveDesc: '+10% سرعة حركة دائمة',
    cooldownSec: 8,
    durationSec: 2.5,
    abilityColor: '#94A3B8'
  },
  {
    id: 'octopus',
    name: 'أخطبوط الأعماق',
    icon: '🐙',
    category: 'animals',
    abilityKind: 'visor',
    price: 310,
    description: 'أخطبوط بـ 8 أذرع تشل حركة الخصوم',
    abilityName: 'سحابة الحبر',
    abilityDesc: 'تبطئ كل الأعداء المحيطين بك وتمنحك الأفضلية',
    passiveDesc: 'انعطاف سريع للغاية بين الأذرع',
    cooldownSec: 12,
    durationSec: 3.6,
    abilityColor: '#C084FC'
  },
  {
    id: 'falcon',
    name: 'صقر جارح',
    icon: '🦅',
    category: 'animals',
    abilityKind: 'car',
    price: 360,
    description: 'صقر بجناحين مفرودين وسرعة التحليق',
    abilityName: 'تحليق الصقر',
    abilityDesc: 'أقصى سرعة طيران متواصلة لمدة 3 ثوانٍ',
    passiveDesc: 'أسرع طائر (+14% سرعة أساسية)',
    cooldownSec: 9,
    durationSec: 3,
    abilityColor: '#D97706'
  },
  {
    id: 'lion',
    name: 'أسد الغابة',
    icon: '🦁',
    category: 'animals',
    abilityKind: 'star_shape',
    price: 420,
    description: 'ملك الغابة بلبدة ذهبية مهيبة',
    abilityName: 'زئير الأسد',
    abilityDesc: 'موجة زئير عملاقة تدفع الأعداء وتقطع خطوطهم القريبة',
    passiveDesc: 'نقاط إضافية مع كل أرض تستولي عليها',
    cooldownSec: 11,
    durationSec: 0,
    abilityColor: '#F59E0B'
  },
  {
    id: 'shark',
    name: 'قرش المحيط',
    icon: '🦈',
    category: 'animals',
    abilityKind: 'rocket',
    price: 490,
    description: 'قرش بزعنفة حادة وهجوم مدمر',
    abilityName: 'طوربيد القرش',
    abilityDesc: 'يطلق طوربيداً سريعاً يفجر الخطوط ويلوّن المكان',
    passiveDesc: 'عودة سريعة لقاعدتك من أي نقطة',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#0EA5E9'
  },
  {
    id: 'dragon',
    name: 'تنين ناري',
    icon: '🐉',
    category: 'animals',
    abilityKind: 'crown',
    price: 620,
    description: 'تنين أسطوري بأجنحة وتاج ناري',
    abilityName: 'نَفَس التنين',
    abilityDesc: 'يبسط سيطرة هائلة حولك ويسحب كل العملات القريبة',
    passiveDesc: '+20% عملات إضافية طوال الجولة',
    cooldownSec: 13,
    durationSec: 0,
    abilityColor: '#EF4444'
  },

  // ================= FOOD (12) =================
  {
    id: 'apple',
    name: 'تفاحة حمراء',
    icon: '🍎',
    category: 'food',
    abilityKind: 'classic',
    price: 70,
    description: 'تفاحة طازجة بورقة خضراء',
    abilityName: 'توسعة طازجة',
    abilityDesc: 'تلون دائرة فورية حولك لتأمين مكسبك',
    passiveDesc: 'أرض بداية أكبر بنسبة 35%',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#EF4444'
  },
  {
    id: 'donut',
    name: 'دونات حلوة',
    icon: '🍩',
    category: 'food',
    abilityKind: 'circle',
    price: 95,
    description: 'دونات بحلوى ملونة وسكر لامع',
    abilityName: 'جذب السكر',
    abilityDesc: 'تسحب العملات القريبة مع اندفاع لذيذ',
    passiveDesc: 'مغناطيس تلقائي للعملات القريبة',
    cooldownSec: 10,
    durationSec: 4,
    abilityColor: '#F472B6'
  },
  {
    id: 'cookie',
    name: 'كوكيز مقرمش',
    icon: '🍪',
    category: 'food',
    abilityKind: 'diamond',
    price: 120,
    description: 'بسكويت بقطع الشوكولاتة الغنية',
    abilityName: 'مطر الكوكيز',
    abilityDesc: 'يولّد عملات حولك ويضاعف قيمتها مرتين',
    passiveDesc: '+50% عملات إضافية من الساحة',
    cooldownSec: 12,
    durationSec: 5,
    abilityColor: '#D97706'
  },
  {
    id: 'strawberry',
    name: 'فراولة طازجة',
    icon: '🍓',
    category: 'food',
    abilityKind: 'circle',
    price: 145,
    description: 'فراولة ببذور ذهبية وتاج أخضر',
    abilityName: 'رحيق الفراولة',
    abilityDesc: 'يجذب كل العملات المحيطة ويزيد سرعتك',
    passiveDesc: 'التقاط تلقائي للعملات القريبة',
    cooldownSec: 10,
    durationSec: 4,
    abilityColor: '#FB7185'
  },
  {
    id: 'watermelon',
    name: 'بطيخ منعش',
    icon: '🍉',
    category: 'food',
    abilityKind: 'star_shape',
    price: 175,
    description: 'قطعة بطيخ صيفية بألوان زاهية',
    abilityName: 'انفجار الصيف',
    abilityDesc: 'صدمة تدفع الخصوم وتقطع خطوطهم المكشوفة',
    passiveDesc: 'نقاط مضاعفة عند إغلاق المساحات',
    cooldownSec: 11,
    durationSec: 0,
    abilityColor: '#22C55E'
  },
  {
    id: 'icecream',
    name: 'آيس كريم',
    icon: '🍦',
    category: 'food',
    abilityKind: 'visor',
    price: 205,
    description: 'مثلجات باردة تجمد حركة الأعداء',
    abilityName: 'موجة التبريد',
    abilityDesc: 'تجمد سرعة كل الأعداء القريبين بنسبة 70%',
    passiveDesc: 'تحكم سلس وانعطاف حاد جداً',
    cooldownSec: 12,
    durationSec: 3.5,
    abilityColor: '#38BDF8'
  },
  {
    id: 'pizza',
    name: 'شريحة بيتزا',
    icon: '🍕',
    category: 'food',
    abilityKind: 'triangle',
    price: 240,
    description: 'شريحة بيتزا بالجبن والبيبروني الساخن',
    abilityName: 'توصيل سريع',
    abilityDesc: 'اندفاع خاطف كأسرع توصيل بيتزا في المدينة',
    passiveDesc: 'سرعة حركة أساسية +10%',
    cooldownSec: 8,
    durationSec: 2.4,
    abilityColor: '#F59E0B'
  },
  {
    id: 'taco',
    name: 'تاكو حار',
    icon: '🌮',
    category: 'food',
    abilityKind: 'classic',
    price: 280,
    description: 'تاكو محشو بالتوابل الحارة',
    abilityName: 'توسع التوابل',
    abilityDesc: 'يلون دائرة كبيرة حولك فوراً لزيادة مساحتك',
    passiveDesc: 'منطقة بداية أوسع بنسبة 35%',
    cooldownSec: 9,
    durationSec: 0,
    abilityColor: '#EAB308'
  },
  {
    id: 'fries',
    name: 'بطاطس مقلية',
    icon: '🍟',
    category: 'food',
    abilityKind: 'ninja',
    price: 320,
    description: 'علبة بطاطس مقرمشة ترمي أصابعاً ذهبية',
    abilityName: 'رمي البطاطس',
    abilityDesc: 'ترمي 3 مقذوفات حادة تقطع خطوط الأعداء عن بُعد',
    passiveDesc: '+20 عملة مكافأة لكل إقصاء',
    cooldownSec: 9,
    durationSec: 0,
    abilityColor: '#FBBF24'
  },
  {
    id: 'cupcake',
    name: 'كب كيك فاخر',
    icon: '🧁',
    category: 'food',
    abilityKind: 'hexagon',
    price: 360,
    description: 'كب كيك بكريمة مخفوقة وكرزة',
    abilityName: 'درع الكريمة',
    abilityDesc: 'يغلفك بحماية كاملة ضد أي محاولة لقطع خطك',
    passiveDesc: 'فرصة إنقاذ تلقائي لخطك من الضربة الأولى',
    cooldownSec: 13,
    durationSec: 4,
    abilityColor: '#EC4899'
  },
  {
    id: 'sushi',
    name: 'سوشي الساموراي',
    icon: '🍣',
    category: 'food',
    abilityKind: 'ninja',
    price: 410,
    description: 'لفافة سوشي بدقة النينجا الياباني',
    abilityName: 'شفرة السوشي',
    abilityDesc: 'تطلق 3 شفرات سريعة تقطع خطوط المنافسين فوراً',
    passiveDesc: '+20 عملة لكل عدو تقصيه',
    cooldownSec: 9,
    durationSec: 0,
    abilityColor: '#F97316'
  },
  {
    id: 'burger',
    name: 'برجر عملاق',
    icon: '🍔',
    category: 'food',
    abilityKind: 'crown',
    price: 480,
    description: 'ملك الوجبات السريعة بطبقات متكاملة',
    abilityName: 'وليمة الملك',
    abilityDesc: 'يسيطر على مساحة ضخمة حولك ويجذب كل الكنوز',
    passiveDesc: '+20% عملات إضافية من كل كنوز الساحة',
    cooldownSec: 13,
    durationSec: 0,
    abilityColor: '#FACC15'
  },

  // ================= HEROES & VEHICLES (12) =================
  {
    id: 'car',
    name: 'سيارة سباق',
    icon: '🏎️',
    category: 'heroes',
    abilityKind: 'car',
    price: 120,
    description: 'سيارة رياضية لطرق المدينة',
    abilityName: 'نيترو التيربو',
    abilityDesc: 'تيربو خارق بسرعة عالية جداً لمدة 3 ثوانٍ',
    passiveDesc: 'أسرع مركبة في الساحة (+14% سرعة دائمة)',
    cooldownSec: 9,
    durationSec: 3,
    abilityColor: '#3B82F6'
  },
  {
    id: 'rocket',
    name: 'صاروخ فضائي',
    icon: '🚀',
    category: 'heroes',
    abilityKind: 'rocket',
    price: 200,
    description: 'صاروخ بأجنحة ولهب',
    abilityName: 'إطلاق صاروخ',
    abilityDesc: 'يطلق صاروخاً يقطع خطوط الأعداء وينفجر ملوناً باسمك',
    passiveDesc: 'قفزات أسرع عند العودة للأرض',
    cooldownSec: 11,
    durationSec: 0,
    abilityColor: '#F97316'
  },
  {
    id: 'ninja',
    name: 'نجمة نينجا',
    icon: '✴️',
    category: 'heroes',
    abilityKind: 'ninja',
    price: 280,
    description: 'شوريكن حادة بـ 4 شفرات',
    abilityName: 'رمي الشوريكن',
    abilityDesc: 'يرمي 3 شفرات نينجا تقطع خطوط المنافسين عن بُعد',
    passiveDesc: '+20 عملة مكافأة إضافية لكل إقصاء',
    cooldownSec: 9,
    durationSec: 0,
    abilityColor: '#A855F7'
  },
  {
    id: 'visor',
    name: 'روبوت سايبر',
    icon: '🥽',
    category: 'heroes',
    abilityKind: 'visor',
    price: 350,
    description: 'مقاتل بقناع ليزر أزرق',
    abilityName: 'نبضة التجميد',
    abilityDesc: 'موجة كهرومغناطيسية تبطئ كل الأعداء القريبين 70%',
    passiveDesc: 'مناورة حادة وسريعة بالالتفاف',
    cooldownSec: 13,
    durationSec: 3.5,
    abilityColor: '#06B6D4'
  },
  {
    id: 'ghost',
    name: 'شبح لطيف',
    icon: '👻',
    category: 'heroes',
    abilityKind: 'ghost',
    price: 450,
    description: 'شبح ثلاثي الأبعاد',
    abilityName: 'وضع الشبح',
    abilityDesc: 'تختفي وتمر بأمان كامل دون أن يُقطع خطك مع سرعة إضافية',
    passiveDesc: 'محصن تماماً ضد الاصطدام بخطك الذاتي',
    cooldownSec: 12,
    durationSec: 3.5,
    abilityColor: '#E2E8F0'
  },
  {
    id: 'crown',
    name: 'الملك الذهبي',
    icon: '👑',
    category: 'heroes',
    abilityKind: 'crown',
    price: 600,
    description: 'تاج ملكي وشكل مثمن',
    abilityName: 'المرسوم الملكي',
    abilityDesc: 'سيطرة ملكية عملاقة تلون مساحة ضخمة وتجذب العملات حولك',
    passiveDesc: '+20% عملات إضافية من الساحة',
    cooldownSec: 14,
    durationSec: 0,
    abilityColor: '#FACC15'
  },
  {
    id: 'soccer',
    name: 'كرة القدم',
    icon: '⚽',
    category: 'heroes',
    abilityKind: 'car',
    price: 150,
    description: 'كرة بطولات متدحرجة بسرعة فائقة',
    abilityName: 'ركلة التيربو',
    abilityDesc: 'انطلاقة صاروخية كالركلة الحرة عبر الملعب',
    passiveDesc: '+14% سرعة حركة دائمة',
    cooldownSec: 9,
    durationSec: 3,
    abilityColor: '#10B981'
  },
  {
    id: 'knight',
    name: 'فارس الدرع',
    icon: '🛡️',
    category: 'heroes',
    abilityKind: 'hexagon',
    price: 260,
    description: 'درع فارس صلب لا يُخترق بسهولة',
    abilityName: 'جدار الفرسان',
    abilityDesc: 'حصانة كاملة تحمي مسارك لمدة 4 ثوانٍ',
    passiveDesc: 'صد تلقائي لأول ضربة على خطك',
    cooldownSec: 13,
    durationSec: 4,
    abilityColor: '#60A5FA'
  },
  {
    id: 'butterfly',
    name: 'فراشة مضيئة',
    icon: '🦋',
    category: 'heroes',
    abilityKind: 'ghost',
    price: 330,
    description: 'فراشة بأجنحة متوهجة ورشيقة',
    abilityName: 'طيران الأطياف',
    abilityDesc: 'تطير فوق الخطوط بأمان تام وسرعة عالية',
    passiveDesc: 'لا تنقطع أبداً عند ملامسة خطك الذاتي',
    cooldownSec: 11,
    durationSec: 3.5,
    abilityColor: '#A78BFA'
  },
  {
    id: 'ufo',
    name: 'صحن طائر',
    icon: '🛸',
    category: 'heroes',
    abilityKind: 'visor',
    price: 430,
    description: 'مركبة فضائية بشعاع جاذبية قوي',
    abilityName: 'شعاع الشلل',
    abilityDesc: 'يشل حركة الخصوم المحيطين بك بنسبة 70%',
    passiveDesc: 'انعطاف فوري فائق الاستجابة',
    cooldownSec: 12,
    durationSec: 3.6,
    abilityColor: '#2DD4BF'
  },
  {
    id: 'sun',
    name: 'شمس متوهجة',
    icon: '☀️',
    category: 'heroes',
    abilityKind: 'star_shape',
    price: 540,
    description: 'شمس ساطعة بـ 12 شعاعاً ذهبياً',
    abilityName: 'انفجار شمسي',
    abilityDesc: 'موجة لهب شمسية تدفع وتقطع خطوط الأعداء القريبين',
    passiveDesc: 'نقاط إضافية مضاعفة عند توسيع أرضك',
    cooldownSec: 11,
    durationSec: 0,
    abilityColor: '#F59E0B'
  },
  {
    id: 'phoenix',
    name: 'طائر العنقاء',
    icon: '🔥',
    category: 'heroes',
    abilityKind: 'crown',
    price: 700,
    description: 'العنقاء الأسطورية بأجنحة اللهب الذهبي',
    abilityName: 'نهضة العنقاء',
    abilityDesc: 'سيطرة نارية ضخمة تلون محيطك وتسحب العملات فوراً',
    passiveDesc: '+20% عملات إضافية من كل الساحة',
    cooldownSec: 12,
    durationSec: 0,
    abilityColor: '#FB923C'
  },

  // ================= SEASON 1: FALL GUYS BATTLE PASS (10) =================
  {
    id: 'fg_pink_bean',
    name: 'فاصولياء وردية',
    icon: '🫘',
    category: 'season1',
    abilityKind: 'circle',
    price: 0,
    battlePassTier: 1,
    battlePassTrack: 'free',
    description: 'سكن الموسم 1 الكلاسيكي المستوحى من Fall Guys',
    abilityName: 'قفزة الفاصولياء',
    abilityDesc: 'يندفع بخفة ويجذب العملات القريبة نحوك مع سرعة إضافية',
    passiveDesc: 'جذب تلقائي للعملات القريبة',
    cooldownSec: 9,
    durationSec: 3.5,
    abilityColor: '#EC4899'
  },
  {
    id: 'fg_hotdog',
    name: 'هوت دوج الفاصولياء',
    icon: '🌭',
    category: 'season1',
    abilityKind: 'car',
    price: 0,
    battlePassTier: 2,
    battlePassTrack: 'premium',
    description: 'زي الهوت دوج الشهير بصلصة الخردل المتعرجة',
    abilityName: 'انزلاق الكرنفال',
    abilityDesc: 'تيربو قوي مع درع أمامي لاختراق خطوط الخصوم',
    passiveDesc: 'سرعة إضافية +10% عند الاندفاع',
    cooldownSec: 10,
    durationSec: 2.8,
    abilityColor: '#F59E0B'
  },
  {
    id: 'fg_pigeon',
    name: 'حمامة الكرنفال',
    icon: '🕊️',
    category: 'season1',
    abilityKind: 'ghost',
    price: 0,
    battlePassTier: 3,
    battlePassTrack: 'free',
    description: 'حمامة مهرجان الفاصولياء الظريفة',
    abilityName: 'طيران الريش',
    abilityDesc: 'تطير بأمان فوق خطوط الخصوم بسرعة عالية',
    passiveDesc: 'حماية من قطع خطك الذاتي',
    cooldownSec: 11,
    durationSec: 3.2,
    abilityColor: '#38BDF8'
  },
  {
    id: 'fg_pineapple',
    name: 'أناناس الحفلة',
    icon: '🍍',
    category: 'season1',
    abilityKind: 'hexagon',
    price: 0,
    battlePassTier: 4,
    battlePassTrack: 'premium',
    description: 'زي الأناناس الاستوائي بتاج الأوراق الخضراء',
    abilityName: 'درع الحفلة',
    abilityDesc: 'موجة حماية ذهبية تلوّن مساحتك وتصد الهجمات',
    passiveDesc: 'استحواذ أسرع على المساحات الصغيرة',
    cooldownSec: 11,
    durationSec: 3.4,
    abilityColor: '#FACC15'
  },
  {
    id: 'fg_cactus',
    name: 'صبار القفز',
    icon: '🌵',
    category: 'season1',
    abilityKind: 'diamond',
    price: 0,
    battlePassTier: 5,
    battlePassTrack: 'free',
    description: 'صبار لطيف بزهرة وردية في الأعلى',
    abilityName: 'أشواك الساحة',
    abilityDesc: 'موجة شوكية تبعد الخصوم وتحمي خطك المكشوف',
    passiveDesc: 'درع حماية أطول عند العودة للقاعدة',
    cooldownSec: 10,
    durationSec: 2.5,
    abilityColor: '#22C55E'
  },
  {
    id: 'fg_dino',
    name: 'ديناصور لطيف',
    icon: '🦖',
    category: 'season1',
    abilityKind: 'rocket',
    price: 0,
    battlePassTier: 6,
    battlePassTrack: 'premium',
    description: 'فاصولياء بزي الديناصور الأخضر الودود',
    abilityName: 'زئير الانطلاق',
    abilityDesc: 'اندفاع صاروخي مع موجة تلوّن محيطك وتقطع الخطوط',
    passiveDesc: 'مكافأة عملات إضافية عند كل إقصاء',
    cooldownSec: 10,
    durationSec: 2.4,
    abilityColor: '#10B981'
  },
  {
    id: 'fg_knight',
    name: 'فارس الساحة',
    icon: '🛡️',
    category: 'season1',
    abilityKind: 'ninja',
    price: 0,
    battlePassTier: 7,
    battlePassTrack: 'free',
    description: 'درع فارس الكرنفال بخوذة معدنية وريشة حمراء',
    abilityName: 'اندفاع الفارس',
    abilityDesc: 'اختراق سريع مع حصانة كاملة لقطع خطوط الخصوم',
    passiveDesc: 'انعطاف سريع وثبات عالٍ بالمناورة',
    cooldownSec: 10,
    durationSec: 2.6,
    abilityColor: '#60A5FA'
  },
  {
    id: 'fg_astro',
    name: 'رائد الفضاء',
    icon: '🧑‍🚀',
    category: 'season1',
    abilityKind: 'visor',
    price: 0,
    battlePassTier: 8,
    battlePassTrack: 'premium',
    description: 'بدلة فضاء لامعة وخوذة زجاجية زرقاء',
    abilityName: 'جاذبية المدار',
    abilityDesc: 'يبطّئ الخصوم القريبين ويسحب العملات من مدى بعيد',
    passiveDesc: 'استجابة التفاف فائقة الدقة',
    cooldownSec: 11,
    durationSec: 3.6,
    abilityColor: '#06B6D4'
  },
  {
    id: 'fg_rainbow',
    name: 'فاصولياء قوس قزح',
    icon: '🌈',
    category: 'season1',
    abilityKind: 'star_shape',
    price: 0,
    battlePassTier: 9,
    battlePassTrack: 'free',
    description: 'فاصولياء متوهجة بألوان قوس قزح الاحتفالية',
    abilityName: 'انفجار الألوان',
    abilityDesc: 'موجة ملونة ساطعة تلوّن دائرة واسعة وتشتت الخصوم',
    passiveDesc: '+15% نقاط إضافية عند توسيع أرضك',
    cooldownSec: 10,
    durationSec: 0,
    abilityColor: '#A855F7'
  },
  {
    id: 'fg_gold_crown',
    name: 'ملك التاج الذهبي',
    icon: '👑',
    category: 'season1',
    abilityKind: 'crown',
    price: 0,
    battlePassTier: 10,
    battlePassTrack: 'premium',
    description: 'الجائزة الكبرى للموسم 1! بطل الفاصولياء المتوّج بالذهب',
    abilityName: 'تتويج البطل',
    abilityDesc: 'سيطرة ذهبية ضخمة تسحب العملات وتدفع جميع الخصوم',
    passiveDesc: '+25% عملات إضافية طوال المباراة',
    cooldownSec: 11,
    durationSec: 0,
    abilityColor: '#FACC15'
  }
];

export function getSkinDefinition(skinId: string): SkinDefinition {
  const normalized = skinId === 'star' ? 'star_shape' : skinId;
  return SKINS.find(s => s.id === normalized) || SKINS[0];
}

export const BOT_NAMES = [
  'Shadow', 'Viper', 'Ghost', 'Blaze', 'Frost', 'Echo', 'Titan', 'Apex', 'Storm',
  'Falcon', 'Nova', 'Raptor', 'Zenith', 'Phantom', 'Blitz', 'Scythe', 'Comet',
  'Pulse', 'Raven', 'Onyx', 'Spectre', 'Zephyr', 'Turbo', 'Bullet', 'Cobra',
  'صقر', 'بركان', 'نمر', 'شبح', 'فارس', 'رعد', 'زلزال', 'شهاب', 'بطل', 'كاسر',
  'البرق', 'الصاروخ', 'الفهد', 'الذئب', 'الموج'
];

export function getRandomBotName(index: number): string {
  const base = BOT_NAMES[index % BOT_NAMES.length];
  const num = Math.floor(index / BOT_NAMES.length) + 1;
  return num > 1 ? `${base}_${num}` : base;
}
