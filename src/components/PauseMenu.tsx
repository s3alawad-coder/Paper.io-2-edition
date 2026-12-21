import React, { useRef } from 'react';
import { Play, RotateCcw, Home, Volume2, VolumeX } from 'lucide-react';
import { sound } from '../utils/audio';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onFinishMatch: () => void;
  onHome: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onRestart,
  onFinishMatch,
  onHome
}) => {
  const [soundOn, setSoundOn] = React.useState(sound.isEnabled());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useControllerMenuNav({
    containerRef: menuRef,
    enabled: true,
    onBack: onResume,
    onStart: onResume
  });

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    sound.setEnabled(next);
  };

  return (
    <div ref={menuRef} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-lg mb-3 bg-sky-600">
          <img
            src="/assets/aistudio/IMG_0938_6ee1231f.jpeg"
            alt="Paper.io 2 Gold Edition"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h2 className="text-2xl font-black text-white mb-1">اللعبة متوقفة مؤقتاً</h2>
        <p className="text-xs text-slate-400 mb-6">خذ نفساً عميقاً قبل العودة للساحة</p>

        <div className="w-full space-y-2.5">
          <button
            onClick={() => {
              sound.playClick();
              onResume();
            }}
            className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 active:scale-98 transition-all cursor-pointer"
          >
            <Play size={18} className="fill-current" />
            <span>استئناف اللعب</span>
          </button>

          {/* Finish & View Results button */}
          <button
            onClick={() => {
              sound.playClick();
              onFinishMatch();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-amber-600/20 active:scale-98 transition-all cursor-pointer"
          >
            <span>📊 إنهاء الجولة وعرض النتائج</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onRestart();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700/80 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-700 active:scale-98 transition-all cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>إعادة تشغيل الجولة</span>
          </button>

          <button
            onClick={toggleSound}
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-medium text-xs flex items-center justify-center gap-2 border border-slate-700/60 active:scale-98 transition-all cursor-pointer"
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span>{soundOn ? 'الصوت: مفعل' : 'الصوت: مكتوم'}</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onHome();
            }}
            className="w-full py-2.5 px-4 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-medium text-xs flex items-center justify-center gap-2 border border-rose-500/20 active:scale-98 transition-all cursor-pointer"
          >
            <Home size={15} />
            <span>العودة للقائمة الرئيسية</span>
          </button>
        </div>
      </div>
    </div>
  );
};
