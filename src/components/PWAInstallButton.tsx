import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="安裝至手機或桌面主畫面"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 hover:border-amber-500/50 hover:text-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">安裝 App</span>
        <span className="sm:hidden">安裝</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="加入手機主畫面"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 hover:border-amber-500/50 hover:text-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>加入主畫面</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setShowIOSGuide(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-sm rounded-xl bg-[#11151E] border border-slate-800 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-100">加入 iPhone / iPad 主畫面</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="關閉引導"
                  className="p-1 text-slate-400 hover:text-slate-100 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-amber-400 font-semibold">1.</span>
                  <span>
                    點擊 Safari 下方工具列的{' '}
                    <strong className="inline-flex items-center gap-1 text-slate-100">
                      <Share className="w-3.5 h-3.5 text-amber-400" /> 分享
                    </strong>{' '}
                    按鈕。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-amber-400 font-semibold">2.</span>
                  <span>
                    向下滑動選單，點選 <strong className="text-slate-100">「加入主畫面」</strong>。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-amber-400 font-semibold">3.</span>
                  <span>點擊右上角「新增」即可像原生 App 一樣全螢幕開啟。</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-amber-400 hover:bg-amber-300 py-2 text-xs font-semibold text-slate-950 transition-colors"
              >
                我知道了
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
