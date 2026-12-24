import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../utils/theme';

/** Props for {@link CarouselLayout}. @example `<CarouselLayout autoplay showDots>{slides}</CarouselLayout>` */
export interface CarouselLayoutProps<ItemT = unknown> {
  /** Slide elements (optional when using `data` + `renderItem`). */
  children?: React.ReactNode;
  /** Optional typed data array; renders with `renderItem`. */
  data?: readonly ItemT[];
  /** Renders one slide when `data` is passed. */
  renderItem?: (item: ItemT, index: number) => React.ReactNode;
  /** Key extractor for `data` mode. */
  keyExtractor?: (item: ItemT, index: number) => string;
  /** Advances and scrolls to the next slide at the configured interval. */
  autoplay?: boolean;
  /** Wraps back to slide 0 after the final slide during autoplay (default true). */
  loop?: boolean;
  /** Autoplay delay in milliseconds (default 3000). */
  interval?: number;
  /** Renders interactive slide position dots below the carousel. */
  showDots?: boolean;
  /** Inactive dot color. */
  dotColor?: string;
  /** Active dot color; defaults to theme primary color. */
  activeDotColor?: string;
  /** Fixed slide width in points (default 300). */
  itemWidth?: number;
  /** Gap after each slide in points (default 16). */
  spacing?: number;
  /** Called whenever the active slide index changes. */
  onIndexChange?: (index: number) => void;
  /** Native style applied to the carousel container. */
  style?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the carousel container. */
  className?: string;
}

/**
 * Horizontal snap-aligned carousel with working drag-aware autoplay and interactive pagination dots.
 *
 * @example
 * ```tsx
 * <CarouselLayout itemWidth={280} autoplay showDots>{banners}</CarouselLayout>
 * ```
 */
export function CarouselLayout<ItemT = unknown>({
  children,
  data,
  renderItem,
  keyExtractor,
  autoplay = false,
  loop = true,
  interval = 3000,
  showDots = false,
  dotColor,
  activeDotColor,
  itemWidth = 300,
  spacing = 16,
  onIndexChange,
  style,
  className,
}: CarouselLayoutProps<ItemT>): React.ReactElement {
  const theme = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentIndexRef = useRef(0);
  const isDraggingRef = useRef(false);
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  const slides = useMemo(() => {
    if (data && renderItem) {
      return data.map((item, idx) => ({
        key: keyExtractor ? keyExtractor(item, idx) : String(idx),
        node: renderItem(item, idx),
      }));
    }
    return React.Children.toArray(children).map((child, idx) => ({ key: String(idx), node: child }));
  }, [children, data, keyExtractor, renderItem]);

  const step = Math.max(1, itemWidth + spacing);

  const scrollToSlide = useCallback(
    (index: number, animated = true) => {
      if (slides.length === 0) return;
      const clamped = Math.max(0, Math.min(slides.length - 1, index));
      scrollViewRef.current?.scrollTo({ x: clamped * step, animated });
      if (clamped !== currentIndexRef.current) {
        currentIndexRef.current = clamped;
        setCurrentIndex(clamped);
        onIndexChangeRef.current?.(clamped);
      }
    },
    [slides.length, step]
  );

  useEffect(() => {
    if (!autoplay || slides.length <= 1) return;
    const timer = setInterval(() => {
      if (isDraggingRef.current) return;
      const next = currentIndexRef.current + 1;
      if (next >= slides.length) {
        if (!loop) return;
        scrollToSlide(0, true);
      } else {
        scrollToSlide(next, true);
      }
    }, Math.max(250, interval));

    return () => clearInterval(timer);
  }, [autoplay, interval, loop, scrollToSlide, slides.length]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = event.nativeEvent.contentOffset.x;
      const nextIndex = Math.max(0, Math.min(slides.length - 1, Math.round(x / step)));
      if (nextIndex !== currentIndexRef.current) {
        currentIndexRef.current = nextIndex;
        setCurrentIndex(nextIndex);
        onIndexChangeRef.current?.(nextIndex);
      }
    },
    [slides.length, step]
  );

  const resolvedActiveDot = activeDotColor ?? theme.colors.primary;
  const resolvedDot = dotColor ?? theme.colors.border;

  return (
    <View style={[styles.container, style]} {...({ className } as object)}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        onScroll={handleScroll}
        onScrollBeginDrag={() => { isDraggingRef.current = true; }}
        onScrollEndDrag={() => { isDraggingRef.current = false; }}
        onMomentumScrollEnd={() => { isDraggingRef.current = false; }}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {slides.map((slide, index) => (
          <View
            key={slide.key}
            style={[
              styles.item,
              { width: itemWidth, marginRight: index < slides.length - 1 ? spacing : 0 },
            ]}
          >
            {slide.node}
          </View>
        ))}
      </ScrollView>

      {showDots && slides.length > 1 ? (
        <View style={styles.dotsContainer} accessibilityRole="tablist">
          {slides.map((slide, index) => {
            const active = index === currentIndex;
            return (
              <Pressable
                key={slide.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Slide ${index + 1} of ${slides.length}`}
                onPress={() => scrollToSlide(index, true)}
                hitSlop={6}
                style={[
                  styles.dot,
                  active && styles.activeDot,
                  { backgroundColor: active ? resolvedActiveDot : resolvedDot },
                ]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 16 },
  item: { flex: 1 },
  dotsContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 4 },
  activeDot: { width: 18 },
});
