import {useEffect, useState} from 'react';

export interface MobileViewportState {
  /** True strictly on phone viewports (< 600px width, or compact phone landscape <= 460px height & <= 932px width) */
  isMobile: boolean;
  /** True strictly on compact phone landscape (e.g. 844×390) */
  isMobileLandscape: boolean;
  /** True when OS requests reduced motion */
  prefersReducedMotion: boolean;
}

const MOBILE_QUERY = '(max-width: 599px), (max-height: 460px) and (max-width: 932px)';
const MOBILE_LANDSCAPE_QUERY = '(max-height: 460px) and (max-width: 932px) and (orientation: landscape)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function useMobileViewport(): MobileViewportState {
  const [state, setState] = useState<MobileViewportState>(() => ({
    isMobile: readMatch(MOBILE_QUERY),
    isMobileLandscape: readMatch(MOBILE_LANDSCAPE_QUERY),
    prefersReducedMotion: readMatch(REDUCED_MOTION_QUERY),
  }));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mqMobile = window.matchMedia(MOBILE_QUERY);
    const mqLandscape = window.matchMedia(MOBILE_LANDSCAPE_QUERY);
    const mqMotion = window.matchMedia(REDUCED_MOTION_QUERY);

    const update = () => {
      setState({
        isMobile: mqMobile.matches,
        isMobileLandscape: mqLandscape.matches,
        prefersReducedMotion: mqMotion.matches,
      });
    };

    update();
    mqMobile.addEventListener('change', update);
    mqLandscape.addEventListener('change', update);
    mqMotion.addEventListener('change', update);
    window.addEventListener('orientationchange', update);

    return () => {
      mqMobile.removeEventListener('change', update);
      mqLandscape.removeEventListener('change', update);
      mqMotion.removeEventListener('change', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return state;
}
