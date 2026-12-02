// Small layout hooks: a media-query hook used for the phone / tablet split of the layout, and an
// element-width hook for canvases that have to be sized in pixels.
import { useCallback, useEffect, useRef, useState } from 'react';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent): void => setMatches(e.matches);
    setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Phones and small foldable screens: the navigation lives in a drawer and the status bar is hidden. */
export function useIsPhone(): boolean {
  return !useMediaQuery('(min-width: 768px)');
}

/**
 * Measures an element's content width and keeps it up to date. The returned ref is a callback ref,
 * so the observer attaches as soon as the element exists: screens that only render it after a file
 * is picked are measured correctly, which an effect that runs once on mount would miss.
 */
export function useMeasuredWidth(): [(el: HTMLDivElement | null) => void, number] {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    observer.current = ro;
  }, []);
  useEffect(
    () => () => {
      observer.current?.disconnect();
    },
    [],
  );
  return [ref, width];
}
