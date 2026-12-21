import { hslToHex } from './colors';

export type WorldRegion = 'all' | 'arab' | 'asia' | 'europe' | 'americas' | 'africa';

export interface CountryCityTheme {
  id: string;
  countryAr: string;
  cityAr: string;
  flag: string;
  region: Exclude<WorldRegion, 'all'>;
  flagColors: string[];
  primaryColor: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
  paperBg: string;
  gridColor: string;
  borderColor: string;
  hasCarRoads?: boolean;
  isRoadNetwork?: boolean;
  price?: number;
  sizeScale?: number;
  stageCategory?: 'country' | 'small' | 'themed';
  // Normalized geographic silhouette polygon [x, y] in 0..1 (x: West->East, y: North->South)
  polygon: [number, number][];
}

export const WORLD_COUNTRIES: CountryCityTheme[] = [
  // ================= ARAB WORLD =================
  {
    id: 'saudi',
    countryAr: 'السعودية',
    cityAr: 'الرياض',
    flag: '🇸🇦',
    region: 'arab',
    flagColors: ['#16A34A', '#FFFFFF', '#15803D'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#15803D',
    paperBg: '#F4FBF6',
    gridColor: '#D6EFE0',
    borderColor: '#16A34A',
    polygon: [
      [0.14, 0.25], [0.28, 0.20], [0.40, 0.14], [0.55, 0.24], [0.64, 0.35],
      [0.70, 0.43], [0.85, 0.49], [0.88, 0.62], [0.76, 0.72], [0.54, 0.77],
      [0.44, 0.84], [0.34, 0.80], [0.26, 0.62], [0.19, 0.44], [0.12, 0.32]
    ]
  },
  {
    id: 'uae',
    countryAr: 'الإمارات',
    cityAr: 'دبي',
    flag: '🇦🇪',
    region: 'arab',
    flagColors: ['#DC2626', '#16A34A', '#0F172A'],
    primaryColor: '#0D9488',
    lightColor: '#14B8A6',
    darkColor: '#115E59',
    trailColor: '#0F766E',
    paperBg: '#F4FBF9',
    gridColor: '#D5EDE8',
    borderColor: '#DC2626',
    polygon: [
      [0.10, 0.58], [0.26, 0.50], [0.48, 0.45], [0.68, 0.34], [0.86, 0.16],
      [0.90, 0.36], [0.80, 0.52], [0.74, 0.68], [0.54, 0.76], [0.26, 0.82],
      [0.12, 0.74]
    ]
  },
  {
    id: 'egypt',
    countryAr: 'مصر',
    cityAr: 'القاهرة',
    flag: '🇪🇬',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#0F172A'],
    primaryColor: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#B45309',
    paperBg: '#FDF9F2',
    gridColor: '#EFE4CE',
    borderColor: '#DC2626',
    polygon: [
      [0.16, 0.18], [0.42, 0.16], [0.56, 0.14], [0.76, 0.16], [0.82, 0.28],
      [0.77, 0.46], [0.69, 0.36], [0.74, 0.56], [0.86, 0.82], [0.20, 0.82],
      [0.14, 0.52]
    ]
  },
  {
    id: 'palestine',
    countryAr: 'فلسطين',
    cityAr: 'القدس',
    flag: '🇵🇸',
    region: 'arab',
    flagColors: ['#0F172A', '#FFFFFF', '#16A34A', '#DC2626'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F5FBF7',
    gridColor: '#D8EEE0',
    borderColor: '#15803D',
    polygon: [
      [0.44, 0.08], [0.60, 0.10], [0.62, 0.28], [0.68, 0.44], [0.62, 0.62],
      [0.54, 0.78], [0.48, 0.92], [0.40, 0.76], [0.28, 0.56], [0.36, 0.34],
      [0.39, 0.18]
    ]
  },
  {
    id: 'qatar',
    countryAr: 'قطر',
    cityAr: 'الدوحة',
    flag: '🇶🇦',
    region: 'arab',
    flagColors: ['#881337', '#FFFFFF'],
    primaryColor: '#9F1239',
    lightColor: '#E11D48',
    darkColor: '#4C0519',
    trailColor: '#881337',
    paperBg: '#FDF4F6',
    gridColor: '#F2D7DF',
    borderColor: '#9F1239',
    polygon: [
      [0.44, 0.10], [0.58, 0.12], [0.68, 0.26], [0.72, 0.48], [0.68, 0.72],
      [0.58, 0.88], [0.40, 0.88], [0.32, 0.72], [0.30, 0.48], [0.34, 0.26]
    ]
  },
  {
    id: 'kuwait',
    countryAr: 'الكويت',
    cityAr: 'الكويت',
    flag: '🇰🇼',
    region: 'arab',
    flagColors: ['#16A34A', '#FFFFFF', '#DC2626'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#0369A1',
    paperBg: '#F3F9FD',
    gridColor: '#D5E7F5',
    borderColor: '#16A34A',
    polygon: [
      [0.24, 0.24], [0.56, 0.16], [0.80, 0.22], [0.74, 0.42], [0.64, 0.46],
      [0.78, 0.62], [0.78, 0.84], [0.46, 0.84], [0.16, 0.56]
    ]
  },
  {
    id: 'oman',
    countryAr: 'عُمان',
    cityAr: 'مسقط',
    flag: '🇴🇲',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#16A34A'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#B91C1C',
    paperBg: '#FDF5F5',
    gridColor: '#F3D8D8',
    borderColor: '#DC2626',
    polygon: [
      [0.46, 0.12], [0.66, 0.24], [0.84, 0.36], [0.80, 0.56], [0.60, 0.74],
      [0.36, 0.88], [0.18, 0.82], [0.22, 0.62], [0.44, 0.48], [0.42, 0.28]
    ]
  },
  {
    id: 'bahrain',
    countryAr: 'البحرين',
    cityAr: 'المنامة',
    flag: '🇧🇭',
    region: 'arab',
    flagColors: ['#E11D48', '#FFFFFF'],
    primaryColor: '#E11D48',
    lightColor: '#FB7185',
    darkColor: '#881337',
    trailColor: '#BE123C',
    paperBg: '#FDF4F6',
    gridColor: '#F4D8DF',
    borderColor: '#E11D48',
    polygon: [
      [0.40, 0.10], [0.60, 0.12], [0.68, 0.28], [0.66, 0.56], [0.56, 0.86],
      [0.46, 0.90], [0.38, 0.66], [0.32, 0.40], [0.34, 0.20]
    ]
  },
  {
    id: 'jordan',
    countryAr: 'الأردن',
    cityAr: 'عمّان',
    flag: '🇯🇴',
    region: 'arab',
    flagColors: ['#0F172A', '#FFFFFF', '#16A34A', '#DC2626'],
    primaryColor: '#B91C1C',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#16A34A',
    paperBg: '#FCF6F5',
    gridColor: '#EEDADA',
    borderColor: '#B91C1C',
    polygon: [
      [0.24, 0.20], [0.56, 0.22], [0.86, 0.12], [0.88, 0.34], [0.68, 0.50],
      [0.64, 0.74], [0.34, 0.88], [0.20, 0.84], [0.24, 0.54]
    ]
  },
  {
    id: 'iraq',
    countryAr: 'العراق',
    cityAr: 'بغداد',
    flag: '🇮🇶',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#0F172A'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#B91C1C',
    paperBg: '#F6FAF7',
    gridColor: '#DCECE0',
    borderColor: '#DC2626',
    polygon: [
      [0.28, 0.12], [0.58, 0.12], [0.70, 0.30], [0.84, 0.58], [0.82, 0.82],
      [0.54, 0.86], [0.16, 0.62], [0.14, 0.44], [0.24, 0.26]
    ]
  },
  {
    id: 'morocco',
    countryAr: 'المغرب',
    cityAr: 'الرباط',
    flag: '🇲🇦',
    region: 'arab',
    flagColors: ['#DC2626', '#16A34A'],
    primaryColor: '#C81E1E',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#15803D',
    paperBg: '#FDF5F4',
    gridColor: '#F1D9D7',
    borderColor: '#C81E1E',
    polygon: [
      [0.52, 0.12], [0.76, 0.14], [0.86, 0.28], [0.72, 0.46], [0.52, 0.64],
      [0.34, 0.88], [0.14, 0.86], [0.26, 0.54], [0.38, 0.30]
    ]
  },
  {
    id: 'algeria',
    countryAr: 'الجزائر',
    cityAr: 'الجزائر',
    flag: '🇩🇿',
    region: 'arab',
    flagColors: ['#16A34A', '#FFFFFF', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#4ADE80',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F4FBF6',
    gridColor: '#D6EFE0',
    borderColor: '#16A34A',
    polygon: [
      [0.30, 0.16], [0.68, 0.12], [0.78, 0.32], [0.86, 0.62], [0.66, 0.88],
      [0.44, 0.80], [0.16, 0.56], [0.18, 0.36]
    ]
  },
  {
    id: 'tunisia',
    countryAr: 'تونس',
    cityAr: 'تونس',
    flag: '🇹🇳',
    region: 'arab',
    flagColors: ['#E11D48', '#FFFFFF'],
    primaryColor: '#E11D48',
    lightColor: '#F43F5E',
    darkColor: '#9F1239',
    trailColor: '#BE123C',
    paperBg: '#FDF4F5',
    gridColor: '#F4D8DC',
    borderColor: '#E11D48',
    polygon: [
      [0.42, 0.08], [0.66, 0.12], [0.68, 0.36], [0.72, 0.60], [0.54, 0.92],
      [0.38, 0.72], [0.30, 0.44], [0.34, 0.20]
    ]
  },
  {
    id: 'syria',
    countryAr: 'سوريا',
    cityAr: 'دمشق',
    flag: '🇸🇾',
    region: 'arab',
    flagColors: ['#16A34A', '#FFFFFF', '#0F172A'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#166534',
    paperBg: '#F5FAF6',
    gridColor: '#D8ECDD',
    borderColor: '#15803D',
    polygon: [
      [0.24, 0.18], [0.76, 0.14], [0.88, 0.24], [0.76, 0.54], [0.52, 0.74],
      [0.22, 0.86], [0.16, 0.62], [0.20, 0.36]
    ]
  },
  {
    id: 'lebanon',
    countryAr: 'لبنان',
    cityAr: 'بيروت',
    flag: '🇱🇧',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#16A34A'],
    primaryColor: '#DC2626',
    lightColor: '#F87171',
    darkColor: '#7F1D1D',
    trailColor: '#16A34A',
    paperBg: '#FDF6F6',
    gridColor: '#F1DCDC',
    borderColor: '#DC2626',
    polygon: [
      [0.46, 0.10], [0.70, 0.14], [0.68, 0.44], [0.56, 0.72], [0.42, 0.90],
      [0.30, 0.78], [0.34, 0.48], [0.38, 0.24]
    ]
  },
  {
    id: 'yemen',
    countryAr: 'اليمن',
    cityAr: 'صنعاء',
    flag: '🇾🇪',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#0F172A'],
    primaryColor: '#B91C1C',
    lightColor: '#EF4444',
    darkColor: '#450A0A',
    trailColor: '#991B1B',
    paperBg: '#FDF6F5',
    gridColor: '#EED9D7',
    borderColor: '#B91C1C',
    polygon: [
      [0.14, 0.24], [0.42, 0.22], [0.76, 0.14], [0.88, 0.34], [0.72, 0.58],
      [0.44, 0.78], [0.22, 0.84], [0.14, 0.58]
    ]
  },
  {
    id: 'libya',
    countryAr: 'ليبيا',
    cityAr: 'طرابلس',
    flag: '🇱🇾',
    region: 'arab',
    flagColors: ['#DC2626', '#0F172A', '#16A34A'],
    primaryColor: '#059669',
    lightColor: '#34D399',
    darkColor: '#064E3B',
    trailColor: '#047857',
    paperBg: '#F3FBF8',
    gridColor: '#D3ECE3',
    borderColor: '#059669',
    polygon: [
      [0.16, 0.20], [0.42, 0.28], [0.58, 0.36], [0.78, 0.22], [0.86, 0.42],
      [0.84, 0.82], [0.64, 0.86], [0.34, 0.76], [0.14, 0.56]
    ]
  },
  {
    id: 'sudan',
    countryAr: 'السودان',
    cityAr: 'الخرطوم',
    flag: '🇸🇩',
    region: 'arab',
    flagColors: ['#DC2626', '#FFFFFF', '#16A34A'],
    primaryColor: '#0F766E',
    lightColor: '#14B8A6',
    darkColor: '#134E4A',
    trailColor: '#DC2626',
    paperBg: '#F4FAFA',
    gridColor: '#D6EBEB',
    borderColor: '#0F766E',
    polygon: [
      [0.24, 0.12], [0.76, 0.12], [0.86, 0.36], [0.76, 0.64], [0.64, 0.88],
      [0.32, 0.82], [0.14, 0.56], [0.20, 0.30]
    ]
  },
  {
    id: 'mauritania',
    countryAr: 'موريتانيا',
    cityAr: 'نواكشوط',
    flag: '🇲🇷',
    region: 'arab',
    flagColors: ['#16A34A', '#EAB308', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#D97706',
    paperBg: '#F6FBF4',
    gridColor: '#D9EED4',
    borderColor: '#16A34A',
    polygon: [
      [0.24, 0.20], [0.60, 0.12], [0.86, 0.24], [0.84, 0.68], [0.52, 0.84],
      [0.22, 0.82], [0.16, 0.54]
    ]
  },
  {
    id: 'somalia',
    countryAr: 'الصومال',
    cityAr: 'مقديشو',
    flag: '🇸🇴',
    region: 'arab',
    flagColors: ['#0EA5E9', '#FFFFFF'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#0369A1',
    paperBg: '#F2FAFE',
    gridColor: '#D3EAF8',
    borderColor: '#0284C7',
    polygon: [
      [0.38, 0.18], [0.72, 0.12], [0.86, 0.20], [0.72, 0.52], [0.48, 0.78],
      [0.26, 0.90], [0.20, 0.72], [0.40, 0.52], [0.34, 0.34]
    ]
  },

  // ================= ASIA =================
  {
    id: 'turkey',
    countryAr: 'تركيا',
    cityAr: 'إسطنبول',
    flag: '🇹🇷',
    region: 'asia',
    flagColors: ['#DC2626', '#FFFFFF'],
    primaryColor: '#DC2626',
    lightColor: '#F87171',
    darkColor: '#7F1D1D',
    trailColor: '#B91C1C',
    paperBg: '#FDF5F5',
    gridColor: '#F3DADA',
    borderColor: '#DC2626',
    polygon: [
      [0.10, 0.28], [0.38, 0.26], [0.68, 0.24], [0.88, 0.28], [0.90, 0.58],
      [0.74, 0.68], [0.46, 0.72], [0.22, 0.70], [0.12, 0.52]
    ]
  },
  {
    id: 'japan',
    countryAr: 'اليابان',
    cityAr: 'طوكيو',
    flag: '🇯🇵',
    region: 'asia',
    flagColors: ['#FFFFFF', '#E11D48'],
    primaryColor: '#E11D48',
    lightColor: '#FB7185',
    darkColor: '#881337',
    trailColor: '#BE123C',
    paperBg: '#FFF6F8',
    gridColor: '#F6DCE3',
    borderColor: '#E11D48',
    polygon: [
      [0.72, 0.10], [0.88, 0.16], [0.80, 0.34], [0.76, 0.56], [0.56, 0.70],
      [0.34, 0.86], [0.18, 0.86], [0.20, 0.68], [0.46, 0.52], [0.62, 0.32]
    ]
  },
  {
    id: 'korea',
    countryAr: 'كوريا الجنوبية',
    cityAr: 'سيول',
    flag: '🇰🇷',
    region: 'asia',
    flagColors: ['#2563EB', '#DC2626', '#0F172A'],
    primaryColor: '#2563EB',
    lightColor: '#60A5FA',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F7FE',
    gridColor: '#D8E2F8',
    borderColor: '#2563EB',
    polygon: [
      [0.34, 0.16], [0.64, 0.12], [0.76, 0.36], [0.74, 0.68], [0.56, 0.88],
      [0.32, 0.86], [0.26, 0.58], [0.28, 0.34]
    ]
  },
  {
    id: 'china',
    countryAr: 'الصين',
    cityAr: 'بكين',
    flag: '🇨🇳',
    region: 'asia',
    flagColors: ['#DC2626', '#FACC15'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#D97706',
    paperBg: '#FEF7F4',
    gridColor: '#F4DFD6',
    borderColor: '#DC2626',
    polygon: [
      [0.14, 0.34], [0.36, 0.24], [0.62, 0.22], [0.78, 0.10], [0.90, 0.22],
      [0.78, 0.42], [0.84, 0.62], [0.66, 0.82], [0.40, 0.82], [0.16, 0.62]
    ]
  },
  {
    id: 'india',
    countryAr: 'الهند',
    cityAr: 'نيودلهي',
    flag: '🇮🇳',
    region: 'asia',
    flagColors: ['#EA580C', '#FFFFFF', '#16A34A'],
    primaryColor: '#EA580C',
    lightColor: '#FB923C',
    darkColor: '#9A3412',
    trailColor: '#16A34A',
    paperBg: '#FEF8F3',
    gridColor: '#F3E2D4',
    borderColor: '#EA580C',
    polygon: [
      [0.38, 0.08], [0.54, 0.12], [0.64, 0.26], [0.88, 0.26], [0.74, 0.46],
      [0.60, 0.68], [0.48, 0.92], [0.36, 0.68], [0.20, 0.42], [0.24, 0.24]
    ]
  },
  {
    id: 'pakistan',
    countryAr: 'باكستان',
    cityAr: 'إسلام آباد',
    flag: '🇵🇰',
    region: 'asia',
    flagColors: ['#15803D', '#FFFFFF'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#052E16',
    trailColor: '#166534',
    paperBg: '#F3FAF5',
    gridColor: '#D5ECD9',
    borderColor: '#15803D',
    polygon: [
      [0.54, 0.10], [0.82, 0.18], [0.78, 0.44], [0.64, 0.68], [0.50, 0.84],
      [0.16, 0.78], [0.20, 0.52], [0.40, 0.30]
    ]
  },
  {
    id: 'indonesia',
    countryAr: 'إندونيسيا',
    cityAr: 'جاكرتا',
    flag: '🇮🇩',
    region: 'asia',
    flagColors: ['#DC2626', '#FFFFFF'],
    primaryColor: '#B91C1C',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#991B1B',
    paperBg: '#FDF5F5',
    gridColor: '#F1D9D9',
    borderColor: '#B91C1C',
    polygon: [
      [0.10, 0.24], [0.36, 0.28], [0.64, 0.24], [0.90, 0.36], [0.88, 0.72],
      [0.62, 0.76], [0.36, 0.76], [0.14, 0.58]
    ]
  },
  {
    id: 'malaysia',
    countryAr: 'ماليزيا',
    cityAr: 'كوالالمبور',
    flag: '🇲🇾',
    region: 'asia',
    flagColors: ['#1D4ED8', '#DC2626', '#FACC15'],
    primaryColor: '#1D4ED8',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#CA8A04',
    paperBg: '#F4F7FD',
    gridColor: '#D9E1F6',
    borderColor: '#1D4ED8',
    polygon: [
      [0.18, 0.18], [0.44, 0.24], [0.68, 0.22], [0.88, 0.28], [0.82, 0.62],
      [0.54, 0.78], [0.34, 0.80], [0.16, 0.52]
    ]
  },
  {
    id: 'thailand',
    countryAr: 'تايلاند',
    cityAr: 'بانكوك',
    flag: '🇹🇭',
    region: 'asia',
    flagColors: ['#DC2626', '#FFFFFF', '#1D4ED8'],
    primaryColor: '#4F46E5',
    lightColor: '#6366F1',
    darkColor: '#312E81',
    trailColor: '#DC2626',
    paperBg: '#F5F5FE',
    gridColor: '#DDDDF7',
    borderColor: '#4F46E5',
    polygon: [
      [0.26, 0.12], [0.62, 0.12], [0.76, 0.34], [0.64, 0.58], [0.54, 0.90],
      [0.36, 0.88], [0.32, 0.56], [0.22, 0.34]
    ]
  },
  {
    id: 'vietnam',
    countryAr: 'فيتنام',
    cityAr: 'هانوي',
    flag: '🇻🇳',
    region: 'asia',
    flagColors: ['#DC2626', '#FACC15'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#EAB308',
    paperBg: '#FEF6F4',
    gridColor: '#F3DDD7',
    borderColor: '#DC2626',
    polygon: [
      [0.24, 0.10], [0.58, 0.10], [0.66, 0.36], [0.74, 0.62], [0.56, 0.90],
      [0.36, 0.86], [0.40, 0.56], [0.26, 0.30]
    ]
  },
  {
    id: 'philippines',
    countryAr: 'الفلبين',
    cityAr: 'مانيلا',
    flag: '🇵🇭',
    region: 'asia',
    flagColors: ['#2563EB', '#DC2626', '#FACC15'],
    primaryColor: '#2563EB',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F8FE',
    gridColor: '#D7E3F8',
    borderColor: '#2563EB',
    polygon: [
      [0.36, 0.08], [0.62, 0.12], [0.72, 0.38], [0.78, 0.68], [0.62, 0.90],
      [0.34, 0.86], [0.24, 0.62], [0.30, 0.32]
    ]
  },
  {
    id: 'kazakhstan',
    countryAr: 'كازاخستان',
    cityAr: 'أستانا',
    flag: '🇰🇿',
    region: 'asia',
    flagColors: ['#0891B2', '#FACC15'],
    primaryColor: '#0891B2',
    lightColor: '#06B6D4',
    darkColor: '#155E75',
    trailColor: '#CA8A04',
    paperBg: '#F2FAFC',
    gridColor: '#D2ECF2',
    borderColor: '#0891B2',
    polygon: [
      [0.10, 0.36], [0.36, 0.20], [0.70, 0.22], [0.90, 0.40], [0.80, 0.72],
      [0.52, 0.78], [0.24, 0.72], [0.10, 0.54]
    ]
  },
  {
    id: 'azerbaijan',
    countryAr: 'أذربيجان',
    cityAr: 'باكو',
    flag: '🇦🇿',
    region: 'asia',
    flagColors: ['#0284C7', '#DC2626', '#16A34A'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#16A34A',
    paperBg: '#F3FAFE',
    gridColor: '#D4EBF8',
    borderColor: '#0284C7',
    polygon: [
      [0.18, 0.24], [0.54, 0.16], [0.86, 0.42], [0.78, 0.78], [0.46, 0.82],
      [0.16, 0.58]
    ]
  },
  {
    id: 'iran',
    countryAr: 'إيران',
    cityAr: 'طهران',
    flag: '🇮🇷',
    region: 'asia',
    flagColors: ['#16A34A', '#FFFFFF', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F5FBF6',
    gridColor: '#D8EEE0',
    borderColor: '#16A34A',
    polygon: [
      [0.14, 0.18], [0.46, 0.22], [0.78, 0.16], [0.86, 0.44], [0.82, 0.82],
      [0.54, 0.84], [0.34, 0.66], [0.16, 0.44]
    ]
  },
  {
    id: 'maldives',
    countryAr: 'المالديف',
    cityAr: 'ماليه',
    flag: '🇲🇻',
    region: 'asia',
    flagColors: ['#DC2626', '#16A34A'],
    primaryColor: '#0D9488',
    lightColor: '#2DD4BF',
    darkColor: '#115E59',
    trailColor: '#DC2626',
    paperBg: '#F2FBFA',
    gridColor: '#D1ECE9',
    borderColor: '#0D9488',
    polygon: [
      [0.38, 0.10], [0.62, 0.10], [0.68, 0.36], [0.68, 0.66], [0.58, 0.90],
      [0.42, 0.90], [0.32, 0.66], [0.32, 0.36]
    ]
  },

  // ================= EUROPE =================
  {
    id: 'france',
    countryAr: 'فرنسا',
    cityAr: 'باريس',
    flag: '🇫🇷',
    region: 'europe',
    flagColors: ['#2563EB', '#FFFFFF', '#DC2626'],
    primaryColor: '#2563EB',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F7FE',
    gridColor: '#D8E2F9',
    borderColor: '#2563EB',
    polygon: [
      [0.50, 0.10], [0.78, 0.24], [0.84, 0.56], [0.78, 0.78], [0.54, 0.88],
      [0.28, 0.86], [0.24, 0.54], [0.10, 0.36], [0.30, 0.24]
    ]
  },
  {
    id: 'uk',
    countryAr: 'بريطانيا',
    cityAr: 'لندن',
    flag: '🇬🇧',
    region: 'europe',
    flagColors: ['#1D4ED8', '#FFFFFF', '#DC2626'],
    primaryColor: '#1D4ED8',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F6FD',
    gridColor: '#D9DFF5',
    borderColor: '#DC2626',
    polygon: [
      [0.38, 0.10], [0.64, 0.12], [0.62, 0.34], [0.76, 0.56], [0.82, 0.78],
      [0.50, 0.88], [0.22, 0.88], [0.32, 0.64], [0.28, 0.36]
    ]
  },
  {
    id: 'germany',
    countryAr: 'ألمانيا',
    cityAr: 'برلين',
    flag: '🇩🇪',
    region: 'europe',
    flagColors: ['#0F172A', '#DC2626', '#EAB308'],
    primaryColor: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#DC2626',
    paperBg: '#FDF9F2',
    gridColor: '#EFE3CD',
    borderColor: '#DC2626',
    polygon: [
      [0.38, 0.10], [0.68, 0.14], [0.82, 0.38], [0.78, 0.66], [0.72, 0.88],
      [0.34, 0.88], [0.18, 0.62], [0.20, 0.34]
    ]
  },
  {
    id: 'italy',
    countryAr: 'إيطاليا',
    cityAr: 'روما',
    flag: '🇮🇹',
    region: 'europe',
    flagColors: ['#16A34A', '#FFFFFF', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#4ADE80',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F5FBF6',
    gridColor: '#D9EFE0',
    borderColor: '#16A34A',
    polygon: [
      [0.18, 0.10], [0.54, 0.08], [0.58, 0.24], [0.52, 0.34], [0.72, 0.48],
      [0.88, 0.68], [0.80, 0.76], [0.70, 0.68], [0.64, 0.88], [0.54, 0.84],
      [0.52, 0.60], [0.34, 0.36], [0.16, 0.24]
    ]
  },
  {
    id: 'spain',
    countryAr: 'إسبانيا',
    cityAr: 'مدريد',
    flag: '🇪🇸',
    region: 'europe',
    flagColors: ['#DC2626', '#EAB308', '#DC2626'],
    primaryColor: '#DC2626',
    lightColor: '#F87171',
    darkColor: '#7F1D1D',
    trailColor: '#CA8A04',
    paperBg: '#FEF6F3',
    gridColor: '#F3DFD6',
    borderColor: '#DC2626',
    polygon: [
      [0.14, 0.18], [0.46, 0.14], [0.84, 0.24], [0.86, 0.46], [0.68, 0.78],
      [0.40, 0.88], [0.18, 0.80], [0.16, 0.46]
    ]
  },
  {
    id: 'portugal',
    countryAr: 'البرتغال',
    cityAr: 'لشبونة',
    flag: '🇵🇹',
    region: 'europe',
    flagColors: ['#16A34A', '#DC2626', '#EAB308'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F5FAF6',
    gridColor: '#D8ECDD',
    borderColor: '#DC2626',
    polygon: [
      [0.34, 0.10], [0.68, 0.12], [0.66, 0.48], [0.64, 0.88], [0.36, 0.88],
      [0.28, 0.60], [0.28, 0.30]
    ]
  },
  {
    id: 'netherlands',
    countryAr: 'هولندا',
    cityAr: 'أمستردام',
    flag: '🇳🇱',
    region: 'europe',
    flagColors: ['#DC2626', '#FFFFFF', '#2563EB'],
    primaryColor: '#EA580C',
    lightColor: '#F97316',
    darkColor: '#9A3412',
    trailColor: '#C2410C',
    paperBg: '#FEF7F3',
    gridColor: '#F4E0D4',
    borderColor: '#EA580C',
    polygon: [
      [0.42, 0.12], [0.76, 0.16], [0.80, 0.50], [0.66, 0.86], [0.22, 0.82],
      [0.24, 0.46]
    ]
  },
  {
    id: 'russia',
    countryAr: 'روسيا',
    cityAr: 'موسكو',
    flag: '🇷🇺',
    region: 'europe',
    flagColors: ['#FFFFFF', '#2563EB', '#DC2626'],
    primaryColor: '#2563EB',
    lightColor: '#60A5FA',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F7FE',
    gridColor: '#D9E2F8',
    borderColor: '#2563EB',
    polygon: [
      [0.10, 0.34], [0.32, 0.22], [0.64, 0.18], [0.90, 0.26], [0.88, 0.62],
      [0.72, 0.78], [0.44, 0.74], [0.16, 0.76], [0.10, 0.56]
    ]
  },
  {
    id: 'switzerland',
    countryAr: 'سويسرا',
    cityAr: 'زيورخ',
    flag: '🇨🇭',
    region: 'europe',
    flagColors: ['#DC2626', '#FFFFFF'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#B91C1C',
    paperBg: '#FDF5F5',
    gridColor: '#F3D9D9',
    borderColor: '#DC2626',
    polygon: [
      [0.32, 0.22], [0.68, 0.20], [0.88, 0.42], [0.80, 0.74], [0.46, 0.80],
      [0.14, 0.70], [0.16, 0.42]
    ]
  },
  {
    id: 'sweden',
    countryAr: 'السويد',
    cityAr: 'ستوكهولم',
    flag: '🇸🇪',
    region: 'europe',
    flagColors: ['#0284C7', '#EAB308'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#CA8A04',
    paperBg: '#F3FAFE',
    gridColor: '#D4EBF8',
    borderColor: '#0284C7',
    polygon: [
      [0.44, 0.08], [0.68, 0.16], [0.66, 0.48], [0.58, 0.88], [0.34, 0.90],
      [0.30, 0.54], [0.36, 0.24]
    ]
  },
  {
    id: 'norway',
    countryAr: 'النرويج',
    cityAr: 'أوسلو',
    flag: '🇳🇴',
    region: 'europe',
    flagColors: ['#DC2626', '#FFFFFF', '#1D4ED8'],
    primaryColor: '#1D4ED8',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F5F6FD',
    gridColor: '#DCDEF6',
    borderColor: '#DC2626',
    polygon: [
      [0.64, 0.08], [0.84, 0.14], [0.64, 0.36], [0.58, 0.68], [0.40, 0.90],
      [0.20, 0.82], [0.28, 0.50], [0.44, 0.24]
    ]
  },
  {
    id: 'greece',
    countryAr: 'اليونان',
    cityAr: 'أثينا',
    flag: '🇬🇷',
    region: 'europe',
    flagColors: ['#0284C7', '#FFFFFF'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#0369A1',
    paperBg: '#F2FAFE',
    gridColor: '#D3EAF8',
    borderColor: '#0284C7',
    polygon: [
      [0.22, 0.16], [0.76, 0.14], [0.72, 0.46], [0.68, 0.78], [0.44, 0.90],
      [0.24, 0.70], [0.18, 0.40]
    ]
  },
  {
    id: 'poland',
    countryAr: 'بولندا',
    cityAr: 'وارسو',
    flag: '🇵🇱',
    region: 'europe',
    flagColors: ['#FFFFFF', '#E11D48'],
    primaryColor: '#E11D48',
    lightColor: '#F43F5E',
    darkColor: '#881337',
    trailColor: '#BE123C',
    paperBg: '#FDF5F7',
    gridColor: '#F3DAE0',
    borderColor: '#E11D48',
    polygon: [
      [0.22, 0.16], [0.66, 0.14], [0.86, 0.34], [0.82, 0.76], [0.54, 0.86],
      [0.18, 0.72], [0.14, 0.40]
    ]
  },
  {
    id: 'ukraine',
    countryAr: 'أوكرانيا',
    cityAr: 'كييف',
    flag: '🇺🇦',
    region: 'europe',
    flagColors: ['#0284C7', '#EAB308'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#CA8A04',
    paperBg: '#F5FAFE',
    gridColor: '#D8ECF8',
    borderColor: '#0284C7',
    polygon: [
      [0.16, 0.24], [0.52, 0.16], [0.86, 0.34], [0.84, 0.68], [0.58, 0.82],
      [0.22, 0.74], [0.12, 0.48]
    ]
  },
  {
    id: 'belgium',
    countryAr: 'بلجيكا',
    cityAr: 'بروكسل',
    flag: '🇧🇪',
    region: 'europe',
    flagColors: ['#0F172A', '#EAB308', '#DC2626'],
    primaryColor: '#CA8A04',
    lightColor: '#FACC15',
    darkColor: '#713F12',
    trailColor: '#DC2626',
    paperBg: '#FEFBF2',
    gridColor: '#EFE7CD',
    borderColor: '#CA8A04',
    polygon: [
      [0.16, 0.30], [0.56, 0.18], [0.84, 0.34], [0.76, 0.82], [0.46, 0.78],
      [0.14, 0.52]
    ]
  },

  // ================= AMERICAS & OCEANIA =================
  {
    id: 'brazil',
    countryAr: 'البرازيل',
    cityAr: 'ريو دي جانيرو',
    flag: '🇧🇷',
    region: 'americas',
    flagColors: ['#16A34A', '#EAB308', '#1D4ED8'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#CA8A04',
    paperBg: '#F4FBF5',
    gridColor: '#D6EFDA',
    borderColor: '#16A34A',
    polygon: [
      [0.36, 0.08], [0.60, 0.14], [0.90, 0.32], [0.80, 0.60], [0.64, 0.76],
      [0.50, 0.92], [0.40, 0.66], [0.10, 0.42], [0.20, 0.22]
    ]
  },
  {
    id: 'argentina',
    countryAr: 'الأرجنتين',
    cityAr: 'بوينس آيرس',
    flag: '🇦🇷',
    region: 'americas',
    flagColors: ['#0EA5E9', '#FFFFFF', '#0EA5E9'],
    primaryColor: '#0EA5E9',
    lightColor: '#38BDF8',
    darkColor: '#0369A1',
    trailColor: '#0284C7',
    paperBg: '#F2FAFE',
    gridColor: '#D3ECF9',
    borderColor: '#0EA5E9',
    polygon: [
      [0.36, 0.08], [0.68, 0.14], [0.72, 0.38], [0.60, 0.60], [0.48, 0.90],
      [0.32, 0.88], [0.28, 0.54], [0.30, 0.24]
    ]
  },
  {
    id: 'usa',
    countryAr: 'أمريكا',
    cityAr: 'نيويورك',
    flag: '🇺🇸',
    region: 'americas',
    flagColors: ['#1D4ED8', '#FFFFFF', '#DC2626'],
    primaryColor: '#1D4ED8',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F6FE',
    gridColor: '#D8DFF8',
    borderColor: '#1D4ED8',
    polygon: [
      [0.10, 0.16], [0.56, 0.16], [0.92, 0.14], [0.86, 0.44], [0.82, 0.82],
      [0.74, 0.82], [0.72, 0.66], [0.58, 0.66], [0.48, 0.86], [0.34, 0.68],
      [0.14, 0.64], [0.08, 0.38]
    ]
  },
  {
    id: 'canada',
    countryAr: 'كندا',
    cityAr: 'تورنتو',
    flag: '🇨🇦',
    region: 'americas',
    flagColors: ['#DC2626', '#FFFFFF', '#DC2626'],
    primaryColor: '#DC2626',
    lightColor: '#F87171',
    darkColor: '#7F1D1D',
    trailColor: '#B91C1C',
    paperBg: '#FDF5F5',
    gridColor: '#F3D9D9',
    borderColor: '#DC2626',
    polygon: [
      [0.10, 0.28], [0.44, 0.12], [0.74, 0.14], [0.90, 0.40], [0.72, 0.72],
      [0.54, 0.84], [0.32, 0.72], [0.12, 0.64]
    ]
  },
  {
    id: 'mexico',
    countryAr: 'المكسيك',
    cityAr: 'مكسيكو سيتي',
    flag: '🇲🇽',
    region: 'americas',
    flagColors: ['#15803D', '#FFFFFF', '#DC2626'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#DC2626',
    paperBg: '#F5FAF6',
    gridColor: '#D8EDDE',
    borderColor: '#15803D',
    polygon: [
      [0.10, 0.14], [0.48, 0.20], [0.64, 0.48], [0.86, 0.56], [0.88, 0.78],
      [0.64, 0.84], [0.40, 0.70], [0.22, 0.48]
    ]
  },
  {
    id: 'colombia',
    countryAr: 'كولومبيا',
    cityAr: 'بوغوتا',
    flag: '🇨🇴',
    region: 'americas',
    flagColors: ['#EAB308', '#1D4ED8', '#DC2626'],
    primaryColor: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#1D4ED8',
    paperBg: '#FEFBF3',
    gridColor: '#EFE6CE',
    borderColor: '#D97706',
    polygon: [
      [0.36, 0.10], [0.64, 0.16], [0.80, 0.44], [0.70, 0.84], [0.44, 0.88],
      [0.22, 0.66], [0.22, 0.34]
    ]
  },
  {
    id: 'chile',
    countryAr: 'تشيلي',
    cityAr: 'سانتياغو',
    flag: '🇨🇱',
    region: 'americas',
    flagColors: ['#1D4ED8', '#FFFFFF', '#DC2626'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#1D4ED8',
    paperBg: '#FDF5F6',
    gridColor: '#F2D9DC',
    borderColor: '#1D4ED8',
    polygon: [
      [0.36, 0.08], [0.62, 0.10], [0.64, 0.44], [0.62, 0.88], [0.40, 0.90],
      [0.36, 0.52]
    ]
  },
  {
    id: 'peru',
    countryAr: 'بيرو',
    cityAr: 'ليما',
    flag: '🇵🇪',
    region: 'americas',
    flagColors: ['#DC2626', '#FFFFFF', '#DC2626'],
    primaryColor: '#B91C1C',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#991B1B',
    paperBg: '#FDF5F5',
    gridColor: '#F1D9D9',
    borderColor: '#B91C1C',
    polygon: [
      [0.24, 0.16], [0.56, 0.12], [0.74, 0.44], [0.78, 0.84], [0.48, 0.84],
      [0.24, 0.52]
    ]
  },

  // ================= AFRICA =================
  {
    id: 'nigeria',
    countryAr: 'نيجيريا',
    cityAr: 'لاغوس',
    flag: '🇳🇬',
    region: 'africa',
    flagColors: ['#16A34A', '#FFFFFF', '#16A34A'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#15803D',
    paperBg: '#F4FBF6',
    gridColor: '#D7EFE0',
    borderColor: '#16A34A',
    polygon: [
      [0.18, 0.22], [0.54, 0.16], [0.84, 0.24], [0.80, 0.62], [0.52, 0.84],
      [0.16, 0.74], [0.14, 0.46]
    ]
  },
  {
    id: 'south_africa',
    countryAr: 'جنوب أفريقيا',
    cityAr: 'كيب تاون',
    flag: '🇿🇦',
    region: 'africa',
    flagColors: ['#16A34A', '#EAB308', '#1D4ED8', '#DC2626'],
    primaryColor: '#0D9488',
    lightColor: '#14B8A6',
    darkColor: '#115E59',
    trailColor: '#D97706',
    paperBg: '#F3FBFA',
    gridColor: '#D4ECE9',
    borderColor: '#16A34A',
    polygon: [
      [0.24, 0.26], [0.64, 0.16], [0.86, 0.34], [0.74, 0.68], [0.44, 0.86],
      [0.18, 0.78], [0.14, 0.48]
    ]
  },
  {
    id: 'senegal',
    countryAr: 'السنغال',
    cityAr: 'داكار',
    flag: '🇸🇳',
    region: 'africa',
    flagColors: ['#16A34A', '#EAB308', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#EAB308',
    paperBg: '#F6FBF4',
    gridColor: '#DCEFD4',
    borderColor: '#16A34A',
    polygon: [
      [0.28, 0.20], [0.68, 0.18], [0.86, 0.50], [0.82, 0.80], [0.30, 0.82],
      [0.14, 0.50]
    ]
  },
  {
    id: 'kenya',
    countryAr: 'كينيا',
    cityAr: 'نيروبي',
    flag: '🇰🇪',
    region: 'africa',
    flagColors: ['#0F172A', '#DC2626', '#16A34A'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#16A34A',
    paperBg: '#FDF6F5',
    gridColor: '#F1DADA',
    borderColor: '#DC2626',
    polygon: [
      [0.26, 0.12], [0.66, 0.14], [0.82, 0.44], [0.70, 0.86], [0.34, 0.78],
      [0.20, 0.46]
    ]
  },
  {
    id: 'ghana',
    countryAr: 'غانا',
    cityAr: 'أكرا',
    flag: '🇬🇭',
    region: 'africa',
    flagColors: ['#DC2626', '#EAB308', '#16A34A'],
    primaryColor: '#CA8A04',
    lightColor: '#FACC15',
    darkColor: '#713F12',
    trailColor: '#DC2626',
    paperBg: '#FEFBF2',
    gridColor: '#EFE6CD',
    borderColor: '#CA8A04',
    polygon: [
      [0.30, 0.10], [0.66, 0.12], [0.74, 0.46], [0.66, 0.82], [0.34, 0.88],
      [0.24, 0.54]
    ]
  },
  {
    id: 'ethiopia',
    countryAr: 'إثيوبيا',
    cityAr: 'أديس أبابا',
    flag: '🇪🇹',
    region: 'africa',
    flagColors: ['#16A34A', '#EAB308', '#DC2626'],
    primaryColor: '#16A34A',
    lightColor: '#4ADE80',
    darkColor: '#14532D',
    trailColor: '#CA8A04',
    paperBg: '#F6FBF4',
    gridColor: '#DAEED4',
    borderColor: '#16A34A',
    polygon: [
      [0.34, 0.14], [0.62, 0.24], [0.88, 0.46], [0.74, 0.78], [0.36, 0.84],
      [0.14, 0.56], [0.22, 0.30]
    ]
  },
  {
    id: 'australia',
    countryAr: 'أستراليا',
    cityAr: 'سيدني',
    flag: '🇦🇺',
    region: 'americas',
    flagColors: ['#1D4ED8', '#FFFFFF', '#DC2626'],
    primaryColor: '#2563EB',
    lightColor: '#60A5FA',
    darkColor: '#1E3A8A',
    trailColor: '#DC2626',
    paperBg: '#F4F8FE',
    gridColor: '#D8E3F9',
    borderColor: '#2563EB',
    polygon: [
      [0.12, 0.42], [0.34, 0.22], [0.54, 0.18], [0.72, 0.14], [0.88, 0.44],
      [0.80, 0.76], [0.56, 0.82], [0.36, 0.70], [0.14, 0.72]
    ]
  }
];

export const CAR_ROADS_CITY: CountryCityTheme = {
  id: 'city_roads',
  countryAr: 'شكل طرق السيارات',
  cityAr: 'مدينة الطرق',
  flag: '🛣️',
  region: 'arab',
  flagColors: ['#334155', '#FACC15', '#F8FAFC'],
  primaryColor: '#2563EB',
  lightColor: '#3B82F6',
  darkColor: '#1E3A8A',
  trailColor: '#F59E0B',
  paperBg: '#334155',
  gridColor: '#475569',
  borderColor: '#F59E0B',
  hasCarRoads: true,
  isRoadNetwork: true,
  // Outer city frame polygon (actual playable mask is the interconnected street & avenue network!)
  polygon: [
    [0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]
  ]
};

export const SPECIAL_STAGES: CountryCityTheme[] = [
  // ================= SMALL STAGES (مراحل صغيرة وسريعة) =================
  {
    id: 'mini_square',
    countryAr: 'مربع سريع',
    cityAr: 'مرحلة صغيرة',
    flag: '🟦',
    region: 'arab',
    stageCategory: 'small',
    price: 0,
    sizeScale: 0.3,
    flagColors: ['#2563EB', '#38BDF8', '#1E3A8A'],
    primaryColor: '#2563EB',
    lightColor: '#3B82F6',
    darkColor: '#1E3A8A',
    trailColor: '#1D4ED8',
    paperBg: '#F0F7FF',
    gridColor: '#D5E7FC',
    borderColor: '#2563EB',
    polygon: [
      [0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]
    ]
  },
  {
    id: 'mini_circle',
    countryAr: 'دائرة مصغّرة',
    cityAr: 'حلبة صغيرة',
    flag: '⭕',
    region: 'arab',
    stageCategory: 'small',
    price: 0,
    sizeScale: 0.3,
    flagColors: ['#0EA5E9', '#38BDF8', '#0369A1'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#0369A1',
    paperBg: '#F0FAFF',
    gridColor: '#D2EEF9',
    borderColor: '#0284C7',
    polygon: Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return [0.5 + Math.cos(a) * 0.44, 0.5 + Math.sin(a) * 0.44] as [number, number];
    })
  },
  {
    id: 'mini_star',
    countryAr: 'نجمة سريعة',
    cityAr: 'ميدان صغير',
    flag: '⭐',
    region: 'arab',
    stageCategory: 'small',
    price: 60,
    sizeScale: 0.34,
    flagColors: ['#F59E0B', '#FACC15', '#B45309'],
    primaryColor: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#B45309',
    paperBg: '#FFFBEB',
    gridColor: '#FDE68A',
    borderColor: '#D97706',
    polygon: Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 0.46 : 0.24;
      return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r] as [number, number];
    })
  },
  {
    id: 'mini_heart',
    countryAr: 'جزيرة القلب',
    cityAr: 'ساحة صغيرة',
    flag: '💖',
    region: 'europe',
    stageCategory: 'small',
    price: 80,
    sizeScale: 0.34,
    flagColors: ['#EC4899', '#F472B6', '#9D174D'],
    primaryColor: '#DB2777',
    lightColor: '#EC4899',
    darkColor: '#831843',
    trailColor: '#BE185D',
    paperBg: '#FDF2F8',
    gridColor: '#FBCFE8',
    borderColor: '#DB2777',
    polygon: [
      [0.5, 0.28], [0.64, 0.14], [0.82, 0.16], [0.92, 0.34], [0.86, 0.56],
      [0.68, 0.76], [0.5, 0.92], [0.32, 0.76], [0.14, 0.56], [0.08, 0.34],
      [0.18, 0.16], [0.36, 0.14]
    ]
  },
  {
    id: 'mini_diamond',
    countryAr: 'معين الماس',
    cityAr: 'حلبة صغيرة',
    flag: '💎',
    region: 'asia',
    stageCategory: 'small',
    price: 100,
    sizeScale: 0.32,
    flagColors: ['#06B6D4', '#22D3EE', '#155E75'],
    primaryColor: '#0891B2',
    lightColor: '#06B6D4',
    darkColor: '#155E75',
    trailColor: '#0E7490',
    paperBg: '#ECFEFF',
    gridColor: '#CFFAFE',
    borderColor: '#0891B2',
    polygon: [
      [0.5, 0.06], [0.94, 0.5], [0.5, 0.94], [0.06, 0.5]
    ]
  },
  {
    id: 'mini_cross',
    countryAr: 'تقاطع الأبطال',
    cityAr: 'ميدان صغير',
    flag: '✚',
    region: 'europe',
    stageCategory: 'small',
    price: 120,
    sizeScale: 0.36,
    flagColors: ['#EF4444', '#F87171', '#991B1B'],
    primaryColor: '#DC2626',
    lightColor: '#EF4444',
    darkColor: '#7F1D1D',
    trailColor: '#B91C1C',
    paperBg: '#FEF2F2',
    gridColor: '#FECACA',
    borderColor: '#DC2626',
    polygon: [
      [0.34, 0.08], [0.66, 0.08], [0.66, 0.34], [0.92, 0.34],
      [0.92, 0.66], [0.66, 0.66], [0.66, 0.92], [0.34, 0.92],
      [0.34, 0.66], [0.08, 0.66], [0.08, 0.34], [0.34, 0.34]
    ]
  },
  {
    id: 'mini_hexagon',
    countryAr: 'خلية النحل',
    cityAr: 'ساحة سداسية',
    flag: '⬡',
    region: 'africa',
    stageCategory: 'small',
    price: 150,
    sizeScale: 0.35,
    flagColors: ['#EAB308', '#FACC15', '#854D0E'],
    primaryColor: '#CA8A04',
    lightColor: '#EAB308',
    darkColor: '#713F12',
    trailColor: '#A16207',
    paperBg: '#FEFCE8',
    gridColor: '#FEF08A',
    borderColor: '#CA8A04',
    polygon: Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return [0.5 + Math.cos(a) * 0.45, 0.5 + Math.sin(a) * 0.45] as [number, number];
    })
  },
  {
    id: 'mini_moon',
    countryAr: 'هلال الليل',
    cityAr: 'قمر مصغّر',
    flag: '🌙',
    region: 'arab',
    stageCategory: 'small',
    price: 180,
    sizeScale: 0.36,
    flagColors: ['#6366F1', '#818CF8', '#312E81'],
    primaryColor: '#4F46E5',
    lightColor: '#6366F1',
    darkColor: '#312E81',
    trailColor: '#4338CA',
    paperBg: '#EEF2FF',
    gridColor: '#C7D2FE',
    borderColor: '#4F46E5',
    polygon: [
      [0.64, 0.08], [0.84, 0.22], [0.92, 0.5], [0.84, 0.78], [0.64, 0.92],
      [0.34, 0.88], [0.16, 0.68], [0.32, 0.72], [0.54, 0.62], [0.54, 0.38],
      [0.32, 0.28], [0.16, 0.32], [0.34, 0.12]
    ]
  },
  {
    id: 'mini_crown',
    countryAr: 'تاج الملوك',
    cityAr: 'حلبة صغيرة',
    flag: '👑',
    region: 'arab',
    stageCategory: 'small',
    price: 220,
    sizeScale: 0.36,
    flagColors: ['#F59E0B', '#FBBF24', '#78350F'],
    primaryColor: '#B45309',
    lightColor: '#F59E0B',
    darkColor: '#451A03',
    trailColor: '#D97706',
    paperBg: '#FFFBEB',
    gridColor: '#FDE68A',
    borderColor: '#B45309',
    polygon: [
      [0.1, 0.24], [0.3, 0.44], [0.5, 0.14], [0.7, 0.44], [0.9, 0.24],
      [0.86, 0.84], [0.14, 0.84]
    ]
  },
  {
    id: 'mini_turbo',
    countryAr: 'مضمار البرق',
    cityAr: 'سريعة جداً',
    flag: '🏁',
    region: 'americas',
    stageCategory: 'small',
    price: 280,
    sizeScale: 0.26,
    flagColors: ['#10B981', '#34D399', '#065F46'],
    primaryColor: '#059669',
    lightColor: '#10B981',
    darkColor: '#064E3B',
    trailColor: '#047857',
    paperBg: '#ECFDF5',
    gridColor: '#A7F3D0',
    borderColor: '#059669',
    polygon: [
      [0.18, 0.2], [0.82, 0.2], [0.94, 0.5], [0.82, 0.8], [0.18, 0.8], [0.06, 0.5]
    ]
  },

  // ================= THEMED FOOD, ANIMAL & FANTASY STAGES =================
  {
    id: 'arena_pizza',
    countryAr: 'مملكة البيتزا',
    cityAr: 'مثلث ساخن',
    flag: '🍕',
    region: 'europe',
    stageCategory: 'themed',
    price: 140,
    sizeScale: 0.42,
    flagColors: ['#F59E0B', '#DC2626', '#FEF08A'],
    primaryColor: '#EA580C',
    lightColor: '#F97316',
    darkColor: '#9A3412',
    trailColor: '#DC2626',
    paperBg: '#FFF7ED',
    gridColor: '#FED7AA',
    borderColor: '#EA580C',
    polygon: [
      [0.5, 0.08], [0.92, 0.82], [0.7, 0.9], [0.3, 0.9], [0.08, 0.82]
    ]
  },
  {
    id: 'arena_donut',
    countryAr: 'جزيرة الدونات',
    cityAr: 'ساحة الحلوى',
    flag: '🍩',
    region: 'americas',
    stageCategory: 'themed',
    price: 170,
    sizeScale: 0.44,
    flagColors: ['#EC4899', '#F472B6', '#FDE047'],
    primaryColor: '#DB2777',
    lightColor: '#F472B6',
    darkColor: '#831843',
    trailColor: '#EC4899',
    paperBg: '#FFF1F7',
    gridColor: '#FBCFE8',
    borderColor: '#DB2777',
    polygon: Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      const r = 0.43 + (i % 3 === 0 ? 0.03 : 0);
      return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r] as [number, number];
    })
  },
  {
    id: 'arena_burger',
    countryAr: 'مدينة البرجر',
    cityAr: 'مطعم الساحة',
    flag: '🍔',
    region: 'americas',
    stageCategory: 'themed',
    price: 210,
    sizeScale: 0.5,
    flagColors: ['#D97706', '#22C55E', '#DC2626'],
    primaryColor: '#D97706',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#B45309',
    paperBg: '#FEF9EE',
    gridColor: '#FDE68A',
    borderColor: '#D97706',
    polygon: [
      [0.2, 0.22], [0.5, 0.12], [0.8, 0.22], [0.92, 0.45], [0.9, 0.72],
      [0.74, 0.86], [0.26, 0.86], [0.1, 0.72], [0.08, 0.45]
    ]
  },
  {
    id: 'arena_candy',
    countryAr: 'عالم الآيس كريم',
    cityAr: 'مملكة السكر',
    flag: '🍦',
    region: 'europe',
    stageCategory: 'themed',
    price: 250,
    sizeScale: 0.68,
    flagColors: ['#A855F7', '#F472B6', '#38BDF8'],
    primaryColor: '#9333EA',
    lightColor: '#C084FC',
    darkColor: '#581C87',
    trailColor: '#7E22CE',
    paperBg: '#FAF5FF',
    gridColor: '#E9D5FF',
    borderColor: '#9333EA',
    polygon: [
      [0.26, 0.16], [0.5, 0.08], [0.74, 0.16], [0.86, 0.38], [0.74, 0.62],
      [0.5, 0.94], [0.26, 0.62], [0.14, 0.38]
    ]
  },
  {
    id: 'arena_jungle',
    countryAr: 'غابة الحيوانات',
    cityAr: 'سفاري الأسود',
    flag: '🦁',
    region: 'africa',
    stageCategory: 'themed',
    price: 290,
    sizeScale: 0.85,
    flagColors: ['#16A34A', '#84CC16', '#14532D'],
    primaryColor: '#15803D',
    lightColor: '#22C55E',
    darkColor: '#14532D',
    trailColor: '#16A34A',
    paperBg: '#F2FBF4',
    gridColor: '#BBF7D0',
    borderColor: '#15803D',
    polygon: [
      [0.14, 0.22], [0.36, 0.1], [0.66, 0.14], [0.88, 0.3], [0.92, 0.58],
      [0.78, 0.84], [0.5, 0.92], [0.22, 0.86], [0.08, 0.62], [0.1, 0.38]
    ]
  },
  {
    id: 'arena_ocean',
    countryAr: 'قاع المحيط',
    cityAr: 'بحر القرش',
    flag: '🦈',
    region: 'asia',
    stageCategory: 'themed',
    price: 340,
    sizeScale: 0.88,
    flagColors: ['#0284C7', '#06B6D4', '#0C4A6E'],
    primaryColor: '#0369A1',
    lightColor: '#0EA5E9',
    darkColor: '#0C4A6E',
    trailColor: '#0284C7',
    paperBg: '#F0F9FF',
    gridColor: '#BAE6FD',
    borderColor: '#0369A1',
    polygon: [
      [0.1, 0.42], [0.28, 0.2], [0.56, 0.12], [0.82, 0.24], [0.94, 0.52],
      [0.82, 0.78], [0.52, 0.9], [0.24, 0.82], [0.08, 0.62]
    ]
  },
  {
    id: 'arena_desert',
    countryAr: 'صحراء الذئاب',
    cityAr: 'كثبان الذهب',
    flag: '🐺',
    region: 'arab',
    stageCategory: 'themed',
    price: 390,
    sizeScale: 0.9,
    flagColors: ['#D97706', '#FBBF24', '#78350F'],
    primaryColor: '#B45309',
    lightColor: '#F59E0B',
    darkColor: '#78350F',
    trailColor: '#D97706',
    paperBg: '#FFFBEB',
    gridColor: '#FDE68A',
    borderColor: '#B45309',
    polygon: [
      [0.08, 0.3], [0.3, 0.16], [0.6, 0.12], [0.88, 0.22], [0.92, 0.54],
      [0.84, 0.82], [0.52, 0.9], [0.18, 0.84], [0.1, 0.58]
    ]
  },
  {
    id: 'arena_ice',
    countryAr: 'القطب المتجمد',
    cityAr: 'جزيرة الجليد',
    flag: '❄️',
    region: 'europe',
    stageCategory: 'themed',
    price: 440,
    sizeScale: 0.78,
    flagColors: ['#38BDF8', '#BAE6FD', '#0369A1'],
    primaryColor: '#0284C7',
    lightColor: '#38BDF8',
    darkColor: '#075985',
    trailColor: '#0EA5E9',
    paperBg: '#F0FAFF',
    gridColor: '#E0F2FE',
    borderColor: '#38BDF8',
    polygon: [
      [0.5, 0.06], [0.72, 0.24], [0.94, 0.32], [0.82, 0.58], [0.9, 0.84],
      [0.62, 0.88], [0.5, 0.96], [0.38, 0.88], [0.1, 0.84], [0.18, 0.58],
      [0.06, 0.32], [0.28, 0.24]
    ]
  },
  {
    id: 'arena_space',
    countryAr: 'مجرة الفضاء',
    cityAr: 'مدار النجوم',
    flag: '🚀',
    region: 'americas',
    stageCategory: 'themed',
    price: 500,
    sizeScale: 0.92,
    flagColors: ['#4F46E5', '#818CF8', '#1E1B4B'],
    primaryColor: '#4338CA',
    lightColor: '#6366F1',
    darkColor: '#1E1B4B',
    trailColor: '#4F46E5',
    paperBg: '#EEF2FF',
    gridColor: '#C7D2FE',
    borderColor: '#4338CA',
    polygon: Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.45 : 0.38;
      return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r] as [number, number];
    })
  },
  {
    id: 'arena_cyber',
    countryAr: 'مدينة المستقبل',
    cityAr: 'سايبر نيون',
    flag: '⚡',
    region: 'asia',
    stageCategory: 'themed',
    price: 550,
    sizeScale: 0.82,
    hasCarRoads: true,
    flagColors: ['#06B6D4', '#A855F7', '#0F172A'],
    primaryColor: '#7C3AED',
    lightColor: '#A855F7',
    darkColor: '#4C1D95',
    trailColor: '#06B6D4',
    paperBg: '#F5F3FF',
    gridColor: '#DDD6FE',
    borderColor: '#7C3AED',
    polygon: [
      [0.14, 0.14], [0.86, 0.14], [0.94, 0.36], [0.94, 0.64], [0.86, 0.86],
      [0.14, 0.86], [0.06, 0.64], [0.06, 0.36]
    ]
  },
  {
    id: 'arena_dragon',
    countryAr: 'وكر التنين',
    cityAr: 'جزيرة النار',
    flag: '🐉',
    region: 'asia',
    stageCategory: 'themed',
    price: 600,
    sizeScale: 0.86,
    flagColors: ['#DC2626', '#F97316', '#7F1D1D'],
    primaryColor: '#DC2626',
    lightColor: '#F97316',
    darkColor: '#7F1D1D',
    trailColor: '#EA580C',
    paperBg: '#FEF2F2',
    gridColor: '#FECACA',
    borderColor: '#DC2626',
    polygon: [
      [0.5, 0.08], [0.78, 0.2], [0.92, 0.48], [0.84, 0.8], [0.6, 0.92],
      [0.4, 0.92], [0.16, 0.8], [0.08, 0.48], [0.22, 0.2]
    ]
  },
  {
    id: 'arena_olympus',
    countryAr: 'القمة الذهبية',
    cityAr: 'عرش الأبطال',
    flag: '🏆',
    region: 'arab',
    stageCategory: 'themed',
    price: 650,
    sizeScale: 0.95,
    flagColors: ['#FACC15', '#F59E0B', '#78350F'],
    primaryColor: '#D97706',
    lightColor: '#FACC15',
    darkColor: '#78350F',
    trailColor: '#F59E0B',
    paperBg: '#FFFDF0',
    gridColor: '#FDE68A',
    borderColor: '#D97706',
    polygon: [
      [0.24, 0.12], [0.76, 0.12], [0.92, 0.34], [0.92, 0.68], [0.72, 0.9],
      [0.28, 0.9], [0.08, 0.68], [0.08, 0.34]
    ]
  }
];

export const ALL_STAGES: CountryCityTheme[] = [...SPECIAL_STAGES, ...WORLD_COUNTRIES];

export function getCityThemeById(cityId?: string): CountryCityTheme | null {
  if (!cityId || cityId === 'all') return null;
  if (cityId === 'city_roads') return CAR_ROADS_CITY;
  return SPECIAL_STAGES.find(c => c.id === cityId) ?? WORLD_COUNTRIES.find(c => c.id === cityId) ?? null;
}

// Converts #RRGGBB to [h, s, l] for distinct per-bot variations inside a country's flag palette
function hexToHsl(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const r = parseInt(c.substring(0, 2), 16) / 255;
  const g = parseInt(c.substring(2, 4), 16) / 255;
  const b = parseInt(c.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

// Ensures every bot gets a country/city identity and distinct vivid color from that country's flag colors
export function getBotCountryIdentity(index: number): {
  name: string;
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
} {
  const country = WORLD_COUNTRIES[index % WORLD_COUNTRIES.length];
  const cycle = Math.floor(index / WORLD_COUNTRIES.length) + 1;
  const displayName = cycle === 1
    ? `${country.flag} ${country.cityAr}`
    : `${country.flag} ${country.countryAr} ${cycle}`;

  const vividFlags = country.flagColors.filter(
    hex => hex.toUpperCase() !== '#FFFFFF' && hex.toUpperCase() !== '#0F172A'
  );
  const baseHex = vividFlags.length > 0
    ? vividFlags[(cycle - 1) % vividFlags.length]
    : country.primaryColor;

  if (cycle === 1) {
    return {
      name: displayName,
      color: country.primaryColor,
      lightColor: country.lightColor,
      darkColor: country.darkColor,
      trailColor: country.trailColor
    };
  }

  const [bh, bs, bl] = hexToHsl(baseHex);
  const hueShift = ((cycle * 13) % 24) - 12;
  const h = (bh + hueShift + 360) % 360;
  const s = Math.max(76, Math.min(96, bs));
  const l = Math.max(38, Math.min(54, bl + ((cycle % 3) - 1) * 5));

  return {
    name: displayName,
    color: hslToHex(h, s, l),
    lightColor: hslToHex(h, Math.min(100, s + 6), Math.min(64, l + 10)),
    darkColor: hslToHex(h, s, Math.max(16, l - 22)),
    trailColor: hslToHex(h, s, Math.max(26, l - 6))
  };
}
