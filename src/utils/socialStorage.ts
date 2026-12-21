import { FriendEntry } from '../types/game';

const FRIENDS_STORAGE_KEY = 'paperio_friends_list_v1';
const MY_FRIEND_CODE_KEY = 'paperio_my_friend_code_v1';

export function getOrCreateMyFriendCode(): string {
  if (typeof window === 'undefined') return 'PIO-1001';
  try {
    const existing = window.localStorage.getItem(MY_FRIEND_CODE_KEY);
    if (existing && /^PIO-[A-Z0-9]{4,6}$/.test(existing)) {
      return existing;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const code = `PIO-${suffix}`;
    window.localStorage.setItem(MY_FRIEND_CODE_KEY, code);
    return code;
  } catch {
    return 'PIO-1001';
  }
}

export function loadFriendsList(): FriendEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((f): f is FriendEntry => Boolean(f && typeof f === 'object' && typeof f.name === 'string' && typeof f.code === 'string'))
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveFriendsList(friends: FriendEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(friends.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}
