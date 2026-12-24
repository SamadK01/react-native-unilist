import { useCallback, useEffect, useRef } from 'react';
import type { ViewToken, ViewabilityConfig } from 'react-native';

/** Options for {@link useViewability}. */
export interface ViewabilityOptions<T> {
  /** Minimum percent of an item that must be visible to count as viewed (default 50). */
  minVisiblePercent?: number;
  /** Minimum dwell duration in milliseconds before firing `onImpression` (default 500). */
  minDwellMs?: number;
  /** Fires `onImpression` at most once per unique item key (default true). */
  once?: boolean;
  /** Extracts a stable ID from an item; defaults to `ViewToken.key`. */
  keyExtractor?: (item: T, index: number) => string;
  /** Called after an item stays visible for `minDwellMs`. */
  onImpression?: (item: T, index: number) => void;
  /** Called whenever the set of currently visible item keys changes. */
  onVisibleChange?: (visibleKeys: string[]) => void;
}

/** Return value of {@link useViewability}, ready to spread onto `FlatList` or `UniList`. */
export interface ViewabilityResult<T> {
  /** Referentially stable viewability configuration object. */
  viewabilityConfig: ViewabilityConfig;
  /** Referentially stable callback safe to pass directly to `FlatList` / `UniList`. */
  onViewableItemsChanged: (info: { viewableItems: ViewToken<T>[]; changed: ViewToken<T>[] }) => void;
  /** Clears the recorded impressions set so items can fire again. */
  resetImpressions: () => void;
  /** Returns the current set of already-impressed item keys. */
  getImpressedKeys: () => ReadonlySet<string>;
}

/**
 * Dwell-time viewport impression tracking with referentially stable callbacks.
 * Safe to pass directly to `FlatList` and `UniList` without triggering invariance warnings.
 *
 * @example
 * ```tsx
 * const tracking = useViewability<Post>({
 *   minVisiblePercent: 60,
 *   minDwellMs: 500,
 *   onImpression: post => analytics.track('post_viewed', { id: post.id }),
 * });
 * <UniList data={posts} renderItem={renderPost} {...tracking} />
 * ```
 */
export function useViewability<T>({
  minVisiblePercent = 50,
  minDwellMs = 500,
  once = true,
  keyExtractor,
  onImpression,
  onVisibleChange,
}: ViewabilityOptions<T> = {}): ViewabilityResult<T> {
  const optionsRef = useRef({ minDwellMs, once, keyExtractor, onImpression, onVisibleChange });
  optionsRef.current = { minDwellMs, once, keyExtractor, onImpression, onVisibleChange };

  const impressedRef = useRef(new Set<string>());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const viewabilityConfig = useRef<ViewabilityConfig>({
    itemVisiblePercentThreshold: minVisiblePercent,
    minimumViewTime: 0,
  }).current;

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const onViewableItemsChanged = useRef(
    ({ viewableItems, changed }: { viewableItems: ViewToken<T>[]; changed: ViewToken<T>[] }) => {
      const { minDwellMs: dwell, once: fireOnce, keyExtractor: getKey, onImpression: report, onVisibleChange: notifyVisible } = optionsRef.current;

      const resolveKey = (token: ViewToken<T>): string => {
        if (getKey && token.item !== undefined && token.index != null) {
          return getKey(token.item, token.index);
        }
        return token.key;
      };

      if (notifyVisible) {
        notifyVisible(viewableItems.filter((t) => t.isViewable).map(resolveKey));
      }

      if (!report) return;

      for (const token of changed) {
        const key = resolveKey(token);
        if (token.isViewable) {
          if (fireOnce && impressedRef.current.has(key)) continue;
          if (timersRef.current.has(key)) continue;

          const item = token.item;
          const index = token.index ?? 0;

          if (dwell <= 0) {
            if (fireOnce) impressedRef.current.add(key);
            report(item, index);
          } else {
            const timer = setTimeout(() => {
              timersRef.current.delete(key);
              if (fireOnce && impressedRef.current.has(key)) return;
              if (fireOnce) impressedRef.current.add(key);
              optionsRef.current.onImpression?.(item, index);
            }, dwell);
            timersRef.current.set(key, timer);
          }
        } else {
          const pending = timersRef.current.get(key);
          if (pending !== undefined) {
            clearTimeout(pending);
            timersRef.current.delete(key);
          }
        }
      }
    }
  ).current;

  const resetImpressions = useCallback(() => {
    impressedRef.current.clear();
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  const getImpressedKeys = useCallback((): ReadonlySet<string> => impressedRef.current, []);

  return { viewabilityConfig, onViewableItemsChanged, resetImpressions, getImpressedKeys };
}
