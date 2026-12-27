import React, {useEffect, useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import type {UILabels} from '../utils/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{labels: UILabels}> = ({labels}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={handleInstall}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] text-[#0D3B2E] px-3 py-2.5 text-xs font-bold hover:bg-[#e5c364] transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{labels.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#134E3D] text-[#E5C364] px-3 py-2 text-xs font-bold hover:bg-[#195E4A] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{labels.installApp}</span>
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/50 p-5 text-[#0D3B2E] dark:text-[#FBF8F1] shadow-2xl space-y-3">
              <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                تثبيت التطبيق على iPhone / iPad
              </h3>
              <ol className="text-xs leading-relaxed space-y-1.5 list-decimal list-inside">
                <li>افتح التطبيق عبر متصفح <strong>Safari</strong>.</li>
                <li>اضغط على زر <strong>المشاركة (Share)</strong> أسفل أو أعلى الشاشة.</li>
                <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم <strong>إضافة</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#0D3B2E] text-[#E5C364] py-2 text-xs font-bold cursor-pointer"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC<{labels: UILabels}> = ({labels}) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-4 start-[max(1rem,env(safe-area-inset-left,0px))] z-50 flex items-center gap-2 rounded-xl bg-[#0D3B2E] border border-[#D4AF37]/40 px-3.5 py-2 text-xs font-medium text-[#FBF8F1] shadow-lg max-w-[calc(100vw-2rem)]"
    >
      <WifiOff className="w-4 h-4 text-[#E5C364] shrink-0" />
      <span>{labels.offlineReady}</span>
    </div>
  );
};
