export const CHAT_RULES_AR: string[] = [
  'ممنوع السب أو الشتم أو استخدام الألفاظ النابية نهائياً.',
  'احترم جميع اللاعبين والأصدقاء داخل المجموعة وخلال اللعب.',
  'يُمنع إرسال رسائل مزعجة أو تكرار الكلمات بشكل متواصل.'
];

export const DEFAULT_BANNED_WORDS: string[] = [
  // Arabic profanity / insults filter
  'كلب',
  'حمار',
  'غبي',
  'تافه',
  'سافل',
  'حقير',
  'منحط',
  'قذر',
  'زفت',
  'لعنة',
  'يلعن',
  'ملعون',
  'ابن الكلب',
  'ابن الحرام',
  'يا حيوان',
  'حيوان',
  'بهيمة',
  'احمق',
  'مجنون',
  'متخلف',
  'وسخ',
  'نجس',
  'خسيس',
  'نذل',
  'واطي',
  'منيوك',
  'شرموط',
  'قحبة',
  'كسم',
  'كس ام',
  'عرص',
  'خول',
  'طيز',
  'زب',
  'زبي',
  'عير',
  'لعن',
  'تفو',
  'انقلع',
  'اخرس',
  // Common English profanity
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'pussy',
  'whore',
  'slut',
  'idiot',
  'stupid',
  'moron',
  'loser'
];

const CUSTOM_BANNED_KEY = 'paperio_custom_banned_words_v1';

export function normalizeModerationText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Strip Arabic diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function collapseRepeatedChars(text: string): string {
  return text.replace(/(.)\1+/gu, '$1');
}

export function findBlockedWord(
  message: string,
  extraBannedWords: string[] = []
): string | null {
  const normMsg = normalizeModerationText(message);
  if (!normMsg) return null;
  const collapsedMsg = collapseRepeatedChars(normMsg);
  const msgWords = new Set(normMsg.split(' ').filter(Boolean));
  const collapsedWords = new Set(collapsedMsg.split(' ').filter(Boolean));

  const combined = [...DEFAULT_BANNED_WORDS, ...extraBannedWords];
  for (let i = 0; i < combined.length; i++) {
    const raw = combined[i];
    if (!raw || typeof raw !== 'string') continue;
    const normWord = normalizeModerationText(raw);
    if (normWord.length < 2) continue;
    const collapsedWord = collapseRepeatedChars(normWord);

    if (normWord.includes(' ')) {
      if (normMsg.includes(normWord) || collapsedMsg.includes(collapsedWord)) {
        return raw.trim();
      }
    } else {
      if (
        msgWords.has(normWord) ||
        collapsedWords.has(collapsedWord) ||
        (normWord.length >= 3 && (normMsg.includes(normWord) || collapsedMsg.includes(collapsedWord)))
      ) {
        return raw.trim();
      }
    }
  }
  return null;
}

export function loadCustomBannedWords(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_BANNED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((w): w is string => typeof w === 'string' && w.trim().length >= 2)
      .map(w => w.trim())
      .slice(0, 60);
  } catch {
    return [];
  }
}

export function saveCustomBannedWords(words: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = Array.from(
      new Set(words.map(w => w.trim()).filter(w => w.length >= 2))
    ).slice(0, 60);
    window.localStorage.setItem(CUSTOM_BANNED_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota errors
  }
}
