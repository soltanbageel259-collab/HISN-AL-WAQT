import {useEffect, useState} from 'react';

export type DeviceClass =
  | 'mobile'
  | 'mobile_landscape'
  | 'tablet_portrait'
  | 'tablet_landscape'
  | 'square'
  | 'desktop'
  | 'ultrawide'
  | 'tv_4k';

export interface DeviceLayoutState {
  deviceClass: DeviceClass;
  width: number;
  height: number;
  isMobile: boolean;
  isMobileLandscape: boolean;
  isTablet: boolean;
  isTabletPortrait: boolean;
  isSquare: boolean;
  isUltrawide: boolean;
  isTV: boolean;
  /** True on phones, portrait/square tablets — uses single-page 3D physical Mushaf flip */
  useSinglePageMushaf: boolean;
  /** True when viewport is wide & landscape enough for readable 2-page facing spread */
  canShowSpread: boolean;
  /** True on phones and tablets where auto-hide compact audio player saves reading space */
  useAutoHideAudio: boolean;
  prefersReducedMotion: boolean;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function computeDeviceLayout(): DeviceLayoutState {
  if (typeof window === 'undefined') {
    return {
      deviceClass: 'desktop',
      width: 1280,
      height: 800,
      isMobile: false,
      isMobileLandscape: false,
      isTablet: false,
      isTabletLandscape: false,
      isTabletPortrait: false,
      isSquare: false,
      isUltrawide: false,
      isTV: false,
      useSinglePageMushaf: false,
      canShowSpread: true,
      useAutoHideAudio: false,
      prefersReducedMotion: false,
    } as DeviceLayoutState;
  }

  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 800;
  const ratio = width / Math.max(1, height);
  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
      ? window.matchMedia(REDUCED_MOTION_QUERY).matches
      : false;

  const isMobileLandscape = height <= 460 && width <= 932 && width > height;
  const isMobile = width < 600 || isMobileLandscape;
  const isSquare = !isMobile && width >= 600 && width <= 1150 && ratio >= 0.85 && ratio <= 1.22;
  const isTabletPortrait = !isMobile && !isSquare && width >= 600 && width < 1100 && height > width;
  const isTabletLandscape = !isMobile && !isSquare && width >= 600 && width < 1200 && width >= height;
  const isTablet = isTabletPortrait || isTabletLandscape || isSquare;
  const isUltrawide = !isMobile && width >= 1600 && ratio >= 2.05;
  const isTV = width >= 2400 || (width >= 1920 && height >= 1080 && !isUltrawide);

  // Two facing Mushaf pages are ONLY readable without vertical stacking or cramping
  // when the viewport is genuinely wide landscape (>= 1024px wide and wider than tall).
  const canShowSpread = !isMobile && width >= 1024 && width >= height * 1.08;
  const useSinglePageMushaf = !canShowSpread;

  // Compact auto-hide audio dock on phones AND tablets (portrait/landscape/square <= 1199px)
  const useAutoHideAudio = isMobile || isTabletPortrait || isSquare || (isTabletLandscape && width < 1100);

  let deviceClass: DeviceClass = 'desktop';
  if (isMobileLandscape) deviceClass = 'mobile_landscape';
  else if (isMobile) deviceClass = 'mobile';
  else if (isSquare) deviceClass = 'square';
  else if (isTabletPortrait) deviceClass = 'tablet_portrait';
  else if (isTabletLandscape) deviceClass = 'tablet_landscape';
  else if (isUltrawide) deviceClass = 'ultrawide';
  else if (isTV) deviceClass = 'tv_4k';

  return {
    deviceClass,
    width,
    height,
    isMobile,
    isMobileLandscape,
    isTablet,
    isTabletPortrait,
    isSquare,
    isUltrawide,
    isTV,
    useSinglePageMushaf,
    canShowSpread,
    useAutoHideAudio,
    prefersReducedMotion,
  };
}

export function useDeviceLayout(): DeviceLayoutState {
  const [state, setState] = useState<DeviceLayoutState>(() => computeDeviceLayout());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const next = computeDeviceLayout();
        setState((prev) =>
          prev.deviceClass === next.deviceClass &&
          prev.isMobile === next.isMobile &&
          prev.isMobileLandscape === next.isMobileLandscape &&
          prev.isTablet === next.isTablet &&
          prev.isTabletPortrait === next.isTabletPortrait &&
          prev.isSquare === next.isSquare &&
          prev.isUltrawide === next.isUltrawide &&
          prev.isTV === next.isTV &&
          prev.useSinglePageMushaf === next.useSinglePageMushaf &&
          prev.canShowSpread === next.canShowSpread &&
          prev.useAutoHideAudio === next.useAutoHideAudio &&
          prev.prefersReducedMotion === next.prefersReducedMotion
            ? prev
            : next
        );
      });
    };

    const mqMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(REDUCED_MOTION_QUERY)
        : null;

    scheduleUpdate();
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('orientationchange', scheduleUpdate);
    mqMotion?.addEventListener('change', scheduleUpdate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      mqMotion?.removeEventListener('change', scheduleUpdate);
    };
  }, []);

  return state;
}
