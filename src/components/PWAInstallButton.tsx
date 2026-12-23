import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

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

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIOSGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const isIOS = isIOSDevice();

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowIOSGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900/85 border border-sky-400/50 text-sky-200 hover:text-white hover:bg-sky-600/30 hover:scale-105 active:scale-95 transition-all shadow-lg cursor-pointer text-xs font-bold"
        title="تثبيت التطبيق على الآيفون أو الجهاز"
      >
        {isIOS ? <Smartphone size={15} className="text-sky-300" /> : <Download size={15} className="text-sky-300" />}
        <span>{isIOS ? 'تثبيت iOS' : 'تثبيت التطبيق'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          dir="rtl"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="relative w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-5 shadow-2xl space-y-4 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="absolute top-3.5 left-3.5 p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/IMG_0938_6ee1231f.jpeg"
                alt="Paper.io 2"
                className="w-12 h-12 rounded-2xl border border-amber-400/60 shadow-md"
              />
              <div>
                <h3 className="text-base font-black text-white">
                  {isIOS ? 'تثبيت اللعبة كتطبيق iOS' : 'تثبيت اللعبة كتطبيق بدون إنترنت'}
                </h3>
                <p className="text-xs text-slate-400">
                  تعمل بملء الشاشة وبدون نت في اللعب الفردي والمحلي
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 bg-emerald-950/60 rounded-2xl p-3 border border-emerald-500/40 text-xs text-emerald-200">
              <WifiOff size={17} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>
                بعد التثبيت وفتح اللعبة <strong className="text-white">مرة واحدة بالإنترنت</strong>، تُحفظ الملفات على جهازك وتعمل الأوضاع الفردية والمحلية <strong className="text-emerald-300">بدون إنترنت</strong> (الأونلاين فقط يحتاج نت).
              </span>
            </div>

            <div className="space-y-2.5 text-xs text-slate-200">
              {isIOS ? (
                <>
                  <div className="flex items-start gap-2.5 bg-slate-800/70 rounded-2xl p-3 border border-slate-700/60">
                    <Share size={18} className="text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      1. افتح اللعبة في متصفح <strong className="text-white">Safari</strong> على الآيفون أو الآيباد واضغط زر <strong className="text-sky-300">المشاركة (Share)</strong>.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 bg-slate-800/70 rounded-2xl p-3 border border-slate-700/60">
                    <PlusSquare size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      2. اختر <strong className="text-emerald-300">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط <strong className="text-white">إضافة</strong>.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2.5 bg-slate-800/70 rounded-2xl p-3 border border-slate-700/60">
                    <Download size={18} className="text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">أندرويد (Chrome):</strong> اضغط قائمة المتصفح (⋮) ثم اختر <strong className="text-sky-300">تثبيت التطبيق</strong> أو <strong className="text-emerald-300">الإضافة إلى الشاشة الرئيسية</strong>.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 bg-slate-800/70 rounded-2xl p-3 border border-slate-700/60">
                    <Share size={18} className="text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">آيفون (Safari):</strong> اضغط <strong className="text-sky-300">مشاركة (Share)</strong> ثم <strong className="text-emerald-300">إضافة إلى الشاشة الرئيسية</strong>.
                    </span>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-black text-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
