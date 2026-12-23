import React, { useEffect, useState } from 'react';
import {
  Download,
  Share,
  PlusSquare,
  X,
  Smartphone,
  WifiOff,
  Copy,
  Check,
  ExternalLink,
  Link2
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const GITHUB_REPO_STORAGE_KEY = 'paperio2_github_repo';

const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
};

const isIOSDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
};

const parseGitHubRepo = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let path = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      if (!/(^|\.)github\.com$/i.test(url.hostname)) return null;
      path = url.pathname;
    } else if (/^github\.com\//i.test(trimmed)) {
      path = trimmed.slice('github.com/'.length);
    }
  } catch {
    return null;
  }

  const parts = path
    .replace(/^\/+/, '')
    .replace(/\.git$/i, '')
    .split('/')
    .filter(Boolean);

  if (parts.length < 2) return null;
  const slug = `${parts[0]}/${parts[1]}`;
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(slug) ? slug : null;
};

const readInitialRepo = (): string => {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const fromQuery = parseGitHubRepo(params.get('repo') || '');
  if (fromQuery) {
    try {
      window.localStorage.setItem(GITHUB_REPO_STORAGE_KEY, fromQuery);
    } catch {
      // ignore storage errors
    }
    return fromQuery;
  }
  try {
    return parseGitHubRepo(window.localStorage.getItem(GITHUB_REPO_STORAGE_KEY) || '') || '';
  } catch {
    return '';
  }
};

const shouldAutoOpenDownloadCenter = (): boolean => {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    window.location.pathname.replace(/\/+$/, '') === '/download' ||
    params.get('download') === '1' ||
    Boolean(params.get('repo'))
  );
};

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [showGuide, setShowGuide] = useState<boolean>(() => shouldAutoOpenDownloadCenter());
  const [savedRepo, setSavedRepo] = useState<string>(() => readInitialRepo());
  const [repoInput, setRepoInput] = useState<string>(() => readInitialRepo());
  const [repoError, setRepoError] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [editingRepo, setEditingRepo] = useState<boolean>(() => !readInitialRepo());

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const isIOS = isIOSDevice();

  const dedicatedDownloadUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/download${savedRepo ? `?repo=${encodeURIComponent(savedRepo)}` : ''}`
      : '/download';

  const apkUrl = savedRepo
    ? `https://github.com/${savedRepo}/releases/latest/download/PaperIO2-android.apk`
    : '';
  const ipaUrl = savedRepo
    ? `https://github.com/${savedRepo}/releases/latest/download/PaperIO2-unsigned.ipa`
    : '';
  const releasesUrl = savedRepo ? `https://github.com/${savedRepo}/releases/latest` : '';

  const handleInstallNow = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleSaveRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = repoInput.trim();
    if (!cleaned) {
      setSavedRepo('');
      setRepoError('');
      try {
        window.localStorage.removeItem(GITHUB_REPO_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setEditingRepo(true);
      return;
    }

    const parsed = parseGitHubRepo(cleaned);
    if (!parsed) {
      setRepoError('اكتب رابط GitHub صحيح مثل: username/paper-io-2');
      return;
    }

    setSavedRepo(parsed);
    setRepoInput(parsed);
    setRepoError('');
    setEditingRepo(false);
    try {
      window.localStorage.setItem(GITHUB_REPO_STORAGE_KEY, parsed);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopyDownloadLink = async () => {
    try {
      await navigator.clipboard.writeText(dedicatedDownloadUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = dedicatedDownloadUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore copy errors
      }
      document.body.removeChild(textarea);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const closeModal = () => {
    setShowGuide(false);
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/download') {
      window.history.replaceState({}, '', '/');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900/85 border border-sky-400/50 text-sky-200 hover:text-white hover:bg-sky-600/30 hover:scale-105 active:scale-95 transition-all shadow-lg cursor-pointer text-xs font-bold"
        title="تحميل وتثبيت اللعبة (APK / IPA / بدون إنترنت)"
      >
        {isIOS && !installed ? (
          <Smartphone size={15} className="text-sky-300" />
        ) : (
          <Download size={15} className="text-sky-300" />
        )}
        <span>{installed ? 'تحميل APK / IPA' : 'تحميل / تثبيت'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto"
          dir="rtl"
          onClick={closeModal}
        >
          <div
            className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-5 shadow-2xl space-y-4 text-right my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              className="absolute top-3.5 left-3.5 p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/IMG_0938_6ee1231f.jpeg"
                alt="Paper.io 2"
                className="w-12 h-12 rounded-2xl border border-amber-400/60 shadow-md shrink-0"
              />
              <div>
                <h3 className="text-base font-black text-white">تحميل وتثبيت Paper.io 2</h3>
                <p className="text-xs text-slate-400">
                  رابط تحميل APK و IPA مباشر + تثبيت بدون إنترنت
                </p>
              </div>
            </div>

            {/* Direct APK & IPA Links Section */}
            <div className="bg-slate-800/70 rounded-2xl p-3.5 border border-slate-700/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-white">تحميل مباشر (APK / IPA)</span>
                {savedRepo && !editingRepo && (
                  <button
                    type="button"
                    onClick={() => setEditingRepo(true)}
                    className="text-[11px] text-sky-300 hover:text-sky-200 underline cursor-pointer"
                  >
                    تغيير الرابط
                  </button>
                )}
              </div>

              {savedRepo && !editingRepo ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all shadow-md"
                    >
                      <Download size={15} />
                      <span>أندرويد (APK)</span>
                    </a>
                    <a
                      href={ipaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black transition-all shadow-md"
                    >
                      <Smartphone size={15} />
                      <span>آيفون (IPA)</span>
                    </a>
                  </div>
                  <a
                    href={releasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 text-[11px] text-slate-300 hover:text-white transition-colors"
                  >
                    <ExternalLink size={12} />
                    <span>صفحة جميع الإصدارات ({savedRepo})</span>
                  </a>
                </div>
              ) : (
                <form onSubmit={handleSaveRepo} className="space-y-2">
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    بعد رفع اللعبة إلى GitHub واكتمال البناء في Actions، الصق رابط مستودعك هنا لتتفعّل روابط تحميل <strong className="text-emerald-300">APK</strong> و<strong className="text-sky-300">IPA</strong> المباشرة:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={repoInput}
                      onChange={(e) => {
                        setRepoInput(e.target.value);
                        if (repoError) setRepoError('');
                      }}
                      placeholder="username/paper-io-2"
                      dir="ltr"
                      className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-600 focus:border-sky-400 focus:outline-none px-3 py-2 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black shrink-0 cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>
                  {repoError && <p className="text-[11px] text-rose-400 font-bold">{repoError}</p>}
                </form>
              )}
            </div>

            {/* Dedicated Game Download Link */}
            <div className="bg-slate-800/50 rounded-2xl p-3 border border-slate-700/60 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Link2 size={14} />
                <span>رابط التحميل الخاص بلعبتك</span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  dir="ltr"
                  className="flex-1 min-w-0 truncate rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-[11px] text-slate-200 select-all"
                >
                  {dedicatedDownloadUrl}
                </div>
                <button
                  type="button"
                  onClick={handleCopyDownloadLink}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0 cursor-pointer transition-colors"
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedLink ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
              {typeof window !== 'undefined' && /ais-dev-/i.test(window.location.hostname) && (
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  ملاحظة: هذا رابط المعاينة المؤقت (خاص بحسابك فقط). اضغط <strong>نشر (Publish)</strong> للحصول على رابط عام يفتح على أي جوال.
                </p>
              )}
            </div>

            {/* Instant Offline Web App Install */}
            {!installed && (
              <div className="space-y-2">
                <div className="flex items-start gap-2.5 bg-emerald-950/60 rounded-2xl p-3 border border-emerald-500/40 text-xs text-emerald-200">
                  <WifiOff size={17} className="text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    تثبيت فوري على الجوال: بعد فتح اللعبة <strong className="text-white">مرة واحدة بالإنترنت</strong>، تعمل الأوضاع الفردية والمحلية <strong className="text-emerald-300">بدون إنترنت</strong>.
                  </span>
                </div>

                {deferredPrompt ? (
                  <button
                    type="button"
                    onClick={handleInstallNow}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Download size={16} />
                    <span>تثبيت التطبيق الآن على جهازك</span>
                  </button>
                ) : (
                  <div className="space-y-2 text-[11px] text-slate-200">
                    {isIOS ? (
                      <div className="flex items-start gap-2 bg-slate-800/70 rounded-xl p-2.5 border border-slate-700/60">
                        <Share size={16} className="text-sky-400 shrink-0 mt-0.5" />
                        <span>
                          في <strong className="text-white">Safari</strong> اضغط <strong className="text-sky-300">المشاركة (Share)</strong> ثم <strong className="text-emerald-300">إضافة إلى الشاشة الرئيسية</strong>.
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 bg-slate-800/70 rounded-xl p-2.5 border border-slate-700/60">
                        <PlusSquare size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          في <strong className="text-white">Chrome (أندرويد)</strong> اضغط القائمة (⋮) ثم <strong className="text-sky-300">تثبيت التطبيق</strong>، وفي <strong className="text-white">Safari (آيفون)</strong> اضغط <strong className="text-sky-300">مشاركة</strong> ثم <strong className="text-emerald-300">إضافة إلى الشاشة الرئيسية</strong>.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={closeModal}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-black text-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
};
