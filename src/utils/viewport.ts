import { useEffect, useState } from 'react';
import { Dimensions } from 'react-native';

/**
 * Tracks viewport width across orientation changes, split-screen, and web resizes.
 * Falls back gracefully in minimal test environments where `Dimensions.addEventListener` is absent.
 */
export function useViewportWidth(fallbackWidth?: number): number {
  const [width, setWidth] = useState<number>(() => {
    try {
      return Dimensions.get('window').width || fallbackWidth || 360;
    } catch {
      return fallbackWidth || 360;
    }
  });

  useEffect(() => {
    if (typeof Dimensions.addEventListener !== 'function') return;
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      if (window?.width && window.width > 0) setWidth(window.width);
    });
    return () => {
      subscription?.remove?.();
    };
  }, []);

  return width;
}
