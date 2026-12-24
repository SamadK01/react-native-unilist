import React, {
  forwardRef,
  type ComponentType,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  LayoutAnimation,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type SectionListData,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SkeletonList, type SkeletonPreset } from './components/Skeleton';
import { SwipeableItem, type SwipeActions } from './components/SwipeableItem';
import { CarouselLayout } from './components/layouts/CarouselLayout';
import { MasonryLayout } from './components/layouts/MasonryLayout';
import { useViewability } from './hooks/useViewability';
import { useTheme } from './utils/theme';

/** Visual treatment used by the built-in empty-list loading placeholders. */
export type SkeletonVariant = 'modern' | 'classic' | 'glass' | 'material' | 'minimal' | 'neumorphic';

/** Layout modes supported directly by {@link UniList}. */
export type UniListLayout = 'list' | 'grid' | 'masonry' | 'carousel';

/** A typed group for `UniList.sections`. @example `{ title: 'Today', data: messages }` */
export interface UniListSection<ItemT> {
  /** Stable optional key for the section. */
  key?: string;
  /** Optional label available to `renderSectionHeader`. */
  title?: string;
  /** Items rendered within the section. */
  data: readonly ItemT[];
}

/**
 * Props for {@link UniList}.
 *
 * @example
 * ```tsx
 * <UniList<User> data={users} keyExtractor={user => user.id}
 *   renderItem={user => <UserRow user={user} />} recycleItems />
 * ```
 */
export interface UniListProps<ItemT>
  extends Omit<FlatListProps<ItemT>, 'data' | 'renderItem' | 'horizontal' | 'contentContainerStyle' | 'ListEmptyComponent'>,
    Omit<ScrollViewProps, 'children' | 'horizontal' | 'contentContainerStyle'> {
  /** Items to virtualize. Omit `data` to use ScrollView/children mode. */
  data?: readonly ItemT[];
  /** Typed sections select SectionList mode and support sticky headers. */
  sections?: readonly UniListSection<ItemT>[];
  /** Renders one typed list item. */
  renderItem?: (item: ItemT, index: number) => ReactElement | null;
  /** Renders a section heading in `sections` mode. */
  renderSectionHeader?: (section: UniListSection<ItemT>) => ReactElement | null;
  /** Keeps section headers visible while vertically scrolling. */
  stickySectionHeadersEnabled?: boolean;
  /** Content for non-virtualized ScrollView mode. */
  children?: ReactNode;
  /**
   * Bring-your-own list engine (e.g. `FlashList` from `@shopify/flash-list` or `LegendList` from `@legendapp/list`).
   * Defaults to React Native's built-in `FlatList` with zero external dependencies.
   */
  listComponent?: ComponentType<any>;
  /** Unified layout mode: `'list'` (default), `'grid'`, `'masonry'`, or `'carousel'`. */
  layout?: UniListLayout;
  /** Column count when `layout` is `'grid'` or `'masonry'` (default 2). */
  columns?: number;
  /** Optional height estimator for shortest-column balancing when `layout="masonry"`. */
  getItemEstimatedHeight?: (item: ItemT, index: number) => number;
  /** Optional slide width when `layout="carousel"` (default 300). */
  carouselItemWidth?: number;
  /** Enables working autoplay when `layout="carousel"`. */
  carouselAutoplay?: boolean;
  /** Autoplay interval in ms when `layout="carousel"` (default 3000). */
  carouselInterval?: number;
  /** Shows interactive pagination dots when `layout="carousel"` (default true). */
  carouselShowDots?: boolean;
  /** Gap in points between adjacent cells. */
  spacing?: number;
  /** Renders cells horizontally. Chat mode should remain vertical. */
  horizontal?: boolean;
  /** Content shown when the list is empty and not loading. */
  ListEmptyComponent?: FlatListProps<ItemT>['ListEmptyComponent'];
  /** Shows skeletons while an otherwise-empty list is loading. */
  loading?: boolean;
  /** Number of skeleton items shown during initial loading. */
  skeletonCount?: number;
  /** Skeleton color variant matching your card style. */
  skeletonVariant?: SkeletonVariant;
  /** Structural shape of skeleton placeholders (`'card' | 'chat' | 'row' | 'grid'`). */
  skeletonPreset?: SkeletonPreset;
  /** Initial load error rendered automatically when `data` is empty. */
  error?: Error | string | null;
  /** Retry handler wired to the built-in empty error state. */
  onRetry?: () => void;
  /** Custom renderer for the empty error state. */
  renderError?: (error: Error, retry?: () => void) => ReactElement | null;
  /** Displays a built-in pull-to-refresh spinner when paired with `onRefresh`. */
  refreshing?: boolean;
  /** Enables built-in theme-tinted `RefreshControl`. */
  onRefresh?: () => void;
  /** Shows a built-in pagination footer spinner when true (unless custom `ListFooterComponent` is supplied). */
  loadingMore?: boolean;
  /** Pagination error shown in the built-in footer with an inline Retry button. */
  loadMoreError?: Error | string | null;
  /** Retry handler for `loadMoreError` (falls back to `onRetry`). */
  onRetryLoadMore?: () => void;
  /** When false and `endReachedText` is set, displays an end-of-list footer message. */
  hasMore?: boolean;
  /** Optional message shown in the footer when `hasMore === false`. */
  endReachedText?: string;
  /** Native React Native container style. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the native list/container. */
  className?: string;
  /** Enables conservative virtualized windowing tuning for large feeds. */
  recycleItems?: boolean;
  /** Opt-in native layout transition on structural data length changes (skipped during streaming). */
  animateLayout?: boolean;
  /** Bottom-aligned, non-inverted mode for chat and streaming AI responses. */
  chatMode?: boolean;
  /** Distance from the bottom (in px) still considered "at bottom" in `chatMode` (default 64). */
  bottomThreshold?: number;
  /** Called near the visual top in chat mode; prepend older items in chronological order. */
  onLoadOlder?: () => void;
  /** Called near the visual bottom in chat mode. */
  onLoadNewer?: () => void;
  /** Prevents duplicate top pagination callbacks while older items are loading. */
  loadingOlder?: boolean;
  /** Prevents duplicate bottom pagination callbacks while newer items are loading. */
  loadingNewer?: boolean;
  /** Typed leading/trailing swipe action configuration for every cell. */
  swipeActions?: SwipeActions<ItemT>;
  /** Dwell-time viewport impression callback powered by `useViewability`. */
  onItemImpression?: (item: ItemT, index: number) => void;
  /** Minimum percent visible before counting an impression (default 50). */
  impressionMinVisiblePercent?: number;
  /** Minimum dwell duration in ms before firing `onItemImpression` (default 500). */
  impressionMinDwellMs?: number;
  /** Highlight tint used when `ref.scrollToId(id, { highlight: true })` runs. */
  highlightColor?: string;
  /** Highlight pulse duration in ms (default 1200). */
  highlightDurationMs?: number;
}

/** Imperative controls exposed through `ref` on {@link UniList}. */
export interface UniListRef {
  /** Scrolls to a virtualized item index. */
  scrollToIndex: (opts: { index: number; animated?: boolean; viewPosition?: number }) => void;
  /** Finds an item by extracted key (or `.id`), scrolls to it, and optionally flashes a highlight. */
  scrollToId: (id: string, opts?: { animated?: boolean; viewPosition?: number; highlight?: boolean }) => boolean;
  /** Scrolls to the start of any list mode. */
  scrollToTop: (animated?: boolean) => void;
  /** Scrolls to the end of any list mode. */
  scrollToEnd: (animated?: boolean) => void;
  /** Returns true when the viewport is currently near the bottom/end. */
  isAtBottom: () => boolean;
  /** Returns the latest vertical (or horizontal) scroll offset in points. */
  getScrollOffset: () => number;
}

function normalizeError(err: Error | string): Error {
  return err instanceof Error ? err : new Error(err);
}

function defaultKeyFor<ItemT>(item: ItemT, index: number): string {
  if (item && typeof item === 'object' && 'id' in item) {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' || typeof id === 'number') return String(id);
  }
  return String(index);
}

interface HighlightCellProps {
  highlighted: boolean;
  highlightColor: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

const HighlightCell = React.memo(function HighlightCell({ highlighted, highlightColor, style, children }: HighlightCellProps) {
  const flash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!highlighted) {
      flash.setValue(0);
      return;
    }
    const anim = Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 900, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [flash, highlighted]);

  return (
    <View style={style}>
      {children}
      {highlighted ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFillObject, styles.highlightOverlay, { backgroundColor: highlightColor, opacity: flash }]}
        />
      ) : null}
    </View>
  );
});

function UniListInner<ItemT>(
  {
    data,
    sections,
    renderItem,
    renderSectionHeader,
    stickySectionHeadersEnabled = true,
    children,
    listComponent,
    layout = 'list',
    columns = 2,
    getItemEstimatedHeight,
    carouselItemWidth = 300,
    carouselAutoplay = false,
    carouselInterval = 3000,
    carouselShowDots = true,
    spacing = 0,
    horizontal = false,
    ListEmptyComponent,
    ListFooterComponent,
    loading = false,
    skeletonCount = 3,
    skeletonVariant = 'modern',
    skeletonPreset,
    error,
    onRetry,
    renderError,
    refreshing = false,
    onRefresh,
    loadingMore = false,
    loadMoreError,
    onRetryLoadMore,
    hasMore,
    endReachedText,
    contentContainerStyle,
    className,
    recycleItems = false,
    animateLayout = false,
    chatMode = false,
    bottomThreshold = 64,
    onLoadOlder,
    onLoadNewer,
    loadingOlder = false,
    loadingNewer = false,
    swipeActions,
    onItemImpression,
    impressionMinVisiblePercent = 50,
    impressionMinDwellMs = 500,
    highlightColor = 'rgba(59, 130, 246, 0.22)',
    highlightDurationMs = 1200,
    keyExtractor,
    onScroll,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollEnd,
    onContentSizeChange,
    onEndReached,
    onEndReachedThreshold,
    getItemLayout,
    refreshControl,
    scrollEventThrottle = 16,
    ...rest
  }: UniListProps<ItemT>,
  ref: React.ForwardedRef<UniListRef>
) {
  const theme = useTheme();
  const listRef = useRef<any>(null);
  const sectionRef = useRef<SectionList<ItemT>>(null);
  const scrollRef = useRef<ScrollView>(null);

  const isNearBottomRef = useRef(true);
  const isUserDraggingRef = useRef(false);
  const scrollOffsetRef = useRef(0);
  const dataRef = useRef(data);
  const sectionsRef = useRef(sections);
  const prevLengthRef = useRef(data?.length ?? 0);
  const scrollCooldownRef = useRef<number | null>(null);
  const pendingTrailingScrollRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  dataRef.current = data;
  sectionsRef.current = sections;

  const resolveKey = useCallback(
    (item: ItemT, index: number) => (keyExtractor ? keyExtractor(item, index) : defaultKeyFor(item, index)),
    [keyExtractor]
  );

  // Only fire LayoutAnimation on structural additions/removals — never on 60Hz chat token updates.
  useEffect(() => {
    const nextLength = data?.length ?? 0;
    if (animateLayout && !chatMode && nextLength !== prevLengthRef.current) {
      LayoutAnimation?.configureNext?.(LayoutAnimation.Presets.easeInEaseOut);
    }
    prevLengthRef.current = nextLength;
  }, [animateLayout, chatMode, data]);

  useEffect(() => {
    return () => {
      if (scrollCooldownRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(scrollCooldownRef.current);
      }
      if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const viewability = useViewability<ItemT>({
    minVisiblePercent: impressionMinVisiblePercent,
    minDwellMs: impressionMinDwellMs,
    keyExtractor: resolveKey,
    onImpression: onItemImpression,
  });

  // Leading + trailing frame coalescing: 0ms latency on first update, at most 1 scroll per animation frame during bursts.
  const scheduleScrollToEnd = useCallback((animated: boolean) => {
    if (scrollCooldownRef.current !== null) {
      pendingTrailingScrollRef.current = true;
      return;
    }
    if (!isUserDraggingRef.current && isNearBottomRef.current) {
      listRef.current?.scrollToEnd?.({ animated });
    }
    if (typeof requestAnimationFrame === 'function') {
      scrollCooldownRef.current = requestAnimationFrame(() => {
        scrollCooldownRef.current = null;
        if (pendingTrailingScrollRef.current) {
          pendingTrailingScrollRef.current = false;
          if (!isUserDraggingRef.current && isNearBottomRef.current) {
            listRef.current?.scrollToEnd?.({ animated: false });
          }
        }
      });
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex: ({ index, animated = true, viewPosition }) => {
        if (listRef.current?.scrollToIndex) {
          listRef.current.scrollToIndex({ index, animated, viewPosition });
        } else if (sectionRef.current) {
          sectionRef.current.scrollToLocation({ sectionIndex: 0, itemIndex: index, animated, viewPosition });
        }
      },
      scrollToId: (id, opts) => {
        const items = dataRef.current;
        if (!items) return false;
        const index = items.findIndex((item, i) => resolveKey(item, i) === id);
        if (index < 0) return false;
        listRef.current?.scrollToIndex?.({
          index,
          animated: opts?.animated ?? true,
          viewPosition: opts?.viewPosition ?? 0.35,
        });
        if (opts?.highlight !== false) {
          setHighlightedId(id);
          if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = setTimeout(() => setHighlightedId(null), highlightDurationMs);
        }
        return true;
      },
      scrollToTop: (animated = true) => {
        if (listRef.current?.scrollToOffset) listRef.current.scrollToOffset({ offset: 0, animated });
        else if (sectionRef.current) sectionRef.current.scrollToLocation({ sectionIndex: 0, itemIndex: 0, animated });
        else scrollRef.current?.scrollTo({ y: 0, animated });
      },
      scrollToEnd: (animated = true) => {
        isNearBottomRef.current = true;
        if (listRef.current?.scrollToEnd) listRef.current.scrollToEnd({ animated });
        else if (sectionRef.current) {
          const lastSectionIndex = Math.max(0, (sectionsRef.current?.length ?? 1) - 1);
          const lastSection = sectionsRef.current?.[lastSectionIndex];
          sectionRef.current.scrollToLocation({
            sectionIndex: lastSectionIndex,
            itemIndex: Math.max(0, (lastSection?.data.length ?? 1) - 1),
            animated,
          });
        } else {
          scrollRef.current?.scrollToEnd({ animated });
        }
      },
      isAtBottom: () => isNearBottomRef.current,
      getScrollOffset: () => scrollOffsetRef.current,
    }),
    [highlightDurationMs, resolveKey]
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      scrollOffsetRef.current = horizontal ? contentOffset.x : contentOffset.y;
      const distanceFromEnd = horizontal
        ? contentSize.width - contentOffset.x - layoutMeasurement.width
        : contentSize.height - contentOffset.y - layoutMeasurement.height;
      isNearBottomRef.current = distanceFromEnd < bottomThreshold;
      onScroll?.(event);
    },
    [bottomThreshold, horizontal, onScroll]
  );

  const handleScrollBeginDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isUserDraggingRef.current = true;
      onScrollBeginDrag?.(event);
    },
    [onScrollBeginDrag]
  );

  const handleScrollEndDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isUserDraggingRef.current = false;
      onScrollEndDrag?.(event);
    },
    [onScrollEndDrag]
  );

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isUserDraggingRef.current = false;
      onMomentumScrollEnd?.(event);
    },
    [onMomentumScrollEnd]
  );

  const handleContentSizeChange = useCallback(
    (width: number, height: number) => {
      onContentSizeChange?.(width, height);
      if (chatMode && isNearBottomRef.current && !isUserDraggingRef.current) {
        scheduleScrollToEnd(false);
      }
    },
    [chatMode, onContentSizeChange, scheduleScrollToEnd]
  );

  const safeColumns = Math.max(1, Math.floor(columns));
  const isGrid = layout === 'grid' && !horizontal && !chatMode;

  const renderCell = useCallback(
    (item: ItemT, index: number, totalInGroup: number) => {
      if (!renderItem) return null;
      const id = resolveKey(item, index);
      const isLast = index === totalInGroup - 1;
      const cellStyle: StyleProp<ViewStyle> = isGrid
        ? {
            flex: 1,
            marginBottom: spacing,
            marginRight: index % safeColumns < safeColumns - 1 ? spacing : 0,
          }
        : horizontal
          ? { marginRight: isLast ? 0 : spacing }
          : { marginBottom: isLast ? 0 : spacing };

      const content = renderItem(item, index);
      const wrapped = (
        <HighlightCell highlighted={highlightedId === id} highlightColor={highlightColor} style={cellStyle}>
          {content}
        </HighlightCell>
      );
      return swipeActions ? (
        <SwipeableItem item={item} index={index} actions={swipeActions}>
          {wrapped}
        </SwipeableItem>
      ) : (
        wrapped
      );
    },
    [highlightColor, highlightedId, horizontal, isGrid, renderItem, resolveKey, safeColumns, spacing, swipeActions]
  );

  const renderFlatItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ItemT>) => renderCell(item, index, data?.length ?? 0),
    [data?.length, renderCell]
  );

  const resolvedRefreshControl = useMemo(() => {
    if (refreshControl) return refreshControl;
    if (!onRefresh || !RefreshControl) return undefined;
    return (
      <RefreshControl
        refreshing={Boolean(refreshing)}
        onRefresh={onRefresh}
        tintColor={theme.colors.primary}
        colors={[theme.colors.primary]}
      />
    );
  }, [onRefresh, refreshControl, refreshing, theme.colors.primary]);

  const resolvedEmpty = useMemo(() => {
    if (loading) {
      const preset: SkeletonPreset = skeletonPreset ?? (chatMode ? 'chat' : isGrid || layout === 'masonry' ? 'grid' : 'card');
      return <SkeletonList count={skeletonCount} variant={skeletonVariant} preset={preset} />;
    }
    if (error) {
      const errObj = normalizeError(error);
      if (renderError) return renderError(errObj, onRetry);
      return (
        <View style={styles.stateBox} accessibilityRole="alert">
          <Text style={[styles.errorTitle, { color: theme.colors.text }]}>Something went wrong</Text>
          <Text style={[styles.errorMessage, { color: theme.colors.textSecondary }]}>{errObj.message}</Text>
          {onRetry ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={[styles.retryButton, { backgroundColor: theme.colors.primary }]}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    return ListEmptyComponent;
  }, [
    ListEmptyComponent,
    chatMode,
    error,
    isGrid,
    layout,
    loading,
    onRetry,
    renderError,
    skeletonCount,
    skeletonPreset,
    skeletonVariant,
    theme.colors.primary,
    theme.colors.text,
    theme.colors.textSecondary,
  ]);

  const resolvedFooter = useMemo(() => {
    if (ListFooterComponent !== undefined) return ListFooterComponent;
    if (loadMoreError) {
      const errObj = normalizeError(loadMoreError);
      const retryAction = onRetryLoadMore ?? onRetry;
      return (
        <View style={styles.footerBox}>
          <Text style={[styles.footerError, { color: theme.colors.error }]}>{errObj.message}</Text>
          {retryAction ? (
            <Pressable
              accessibilityRole="button"
              onPress={retryAction}
              style={[styles.footerRetry, { borderColor: theme.colors.border }]}
            >
              <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>Tap to retry</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    if (loadingMore) {
      return (
        <View style={styles.footerBox} accessibilityLabel="Loading more items">
          {ActivityIndicator ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <Text style={{ color: theme.colors.textSecondary }}>Loading...</Text>
          )}
        </View>
      );
    }
    if (hasMore === false && endReachedText && (data?.length ?? 0) > 0) {
      return (
        <View style={styles.footerBox}>
          <Text style={[styles.endText, { color: theme.colors.textSecondary }]}>{endReachedText}</Text>
        </View>
      );
    }
    return undefined;
  }, [
    ListFooterComponent,
    data?.length,
    endReachedText,
    hasMore,
    loadMoreError,
    loadingMore,
    onRetry,
    onRetryLoadMore,
    theme.colors.border,
    theme.colors.error,
    theme.colors.primary,
    theme.colors.textSecondary,
  ]);

  if (sections !== undefined && renderItem) {
    return (
      <SectionList
        ref={sectionRef}
        sections={sections as SectionListData<ItemT>[]}
        renderItem={({ item, index, section }) => renderCell(item, index, section.data.length)}
        renderSectionHeader={
          renderSectionHeader ? ({ section }) => renderSectionHeader(section as UniListSection<ItemT>) : undefined
        }
        stickySectionHeadersEnabled={stickySectionHeadersEnabled}
        keyExtractor={resolveKey}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={scrollEventThrottle}
        refreshControl={resolvedRefreshControl}
        ListEmptyComponent={resolvedEmpty as never}
        ListFooterComponent={resolvedFooter as never}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingBottom: spacing }, contentContainerStyle]}
        {...({ className } as object)}
        {...rest}
      />
    );
  }

  if (data !== undefined && renderItem && layout === 'carousel') {
    return (
      <CarouselLayout
        data={data}
        renderItem={renderItem}
        keyExtractor={resolveKey}
        itemWidth={carouselItemWidth}
        spacing={spacing || 16}
        autoplay={carouselAutoplay}
        interval={carouselInterval}
        showDots={carouselShowDots}
        className={className}
      />
    );
  }

  if (data !== undefined && renderItem && layout === 'masonry') {
    return (
      <ScrollView
        ref={scrollRef}
        onScroll={handleScroll}
        scrollEventThrottle={scrollEventThrottle}
        refreshControl={resolvedRefreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ padding: spacing }, contentContainerStyle]}
        {...({ className } as object)}
      >
        {data.length === 0 ? (
          typeof resolvedEmpty === 'function' ? (
            React.createElement(resolvedEmpty)
          ) : (
            resolvedEmpty
          )
        ) : (
          <MasonryLayout
            data={data}
            renderItem={renderItem}
            keyExtractor={resolveKey}
            getItemHeight={getItemEstimatedHeight}
            columns={safeColumns}
            spacing={spacing || 8}
          />
        )}
        {typeof resolvedFooter === 'function' ? React.createElement(resolvedFooter) : resolvedFooter}
      </ScrollView>
    );
  }

  if (data !== undefined && renderItem) {
    const ListEngine = listComponent ?? FlatList;
    const listContentStyle: StyleProp<ViewStyle> = chatMode
      ? { flexGrow: 1, justifyContent: 'flex-end', paddingBottom: spacing }
      : horizontal
        ? { paddingRight: spacing }
        : { paddingBottom: spacing };

    const viewabilityProps = onItemImpression
      ? { viewabilityConfig: viewability.viewabilityConfig, onViewableItemsChanged: viewability.onViewableItemsChanged }
      : {};

    return (
      <ListEngine
        key={isGrid ? `unilist-grid-${safeColumns}` : undefined}
        ref={listRef}
        data={data as ItemT[]}
        renderItem={renderFlatItem}
        horizontal={horizontal}
        numColumns={isGrid ? safeColumns : undefined}
        ListEmptyComponent={resolvedEmpty}
        ListFooterComponent={resolvedFooter}
        keyExtractor={resolveKey}
        getItemLayout={getItemLayout}
        refreshControl={resolvedRefreshControl}
        removeClippedSubviews={recycleItems || rest.removeClippedSubviews}
        windowSize={recycleItems ? 7 : rest.windowSize}
        maxToRenderPerBatch={recycleItems ? 12 : rest.maxToRenderPerBatch}
        initialNumToRender={recycleItems ? 10 : rest.initialNumToRender}
        maintainVisibleContentPosition={chatMode ? ({ minIndexForVisible: 0 } as never) : rest.maintainVisibleContentPosition}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={scrollEventThrottle}
        onContentSizeChange={handleContentSizeChange}
        onEndReached={(info: { distanceFromEnd: number }) => {
          onEndReached?.(info);
          if (chatMode && !loadingNewer) onLoadNewer?.();
        }}
        onEndReachedThreshold={onEndReachedThreshold ?? (chatMode ? 0.15 : undefined)}
        onStartReached={
          chatMode
            ? () => {
                if (!loadingOlder) onLoadOlder?.();
              }
            : rest.onStartReached
        }
        onStartReachedThreshold={chatMode ? 0.15 : rest.onStartReachedThreshold}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[listContentStyle, contentContainerStyle]}
        {...viewabilityProps}
        {...({ className } as object)}
        {...rest}
      />
    );
  }

  return (
    <ScrollView
      ref={scrollRef}
      horizontal={horizontal}
      onScroll={handleScroll}
      scrollEventThrottle={scrollEventThrottle}
      refreshControl={resolvedRefreshControl}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[{ flexDirection: horizontal ? 'row' : 'column' }, contentContainerStyle]}
      {...({ className } as object)}
      {...rest}
    >
      {React.Children.map(children, (child, index) => (
        <View key={index} style={horizontal ? { marginRight: spacing } : { marginBottom: spacing }}>
          {child}
        </View>
      ))}
    </ScrollView>
  );
}

/**
 * Supercharged, zero-dependency React Native list engine for feeds, grids, masonry, carousels, and AI chat.
 * Works out of the box with FlatList and accepts `listComponent={FlashList}` or `listComponent={LegendList}`.
 *
 * @example
 * ```tsx
 * const ref = useRef<UniListRef>(null);
 * <UniList<Product> ref={ref} data={products} layout="grid" columns={2}
 *   keyExtractor={p => p.id} renderItem={p => <ProductCard product={p} />} />
 * ```
 */
export const UniList = forwardRef(UniListInner) as <ItemT>(
  props: UniListProps<ItemT> & { ref?: React.Ref<UniListRef> }
) => ReactElement;

const styles = StyleSheet.create({
  highlightOverlay: { borderRadius: 12 },
  stateBox: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  errorTitle: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  errorMessage: { fontSize: 14, marginBottom: 16, textAlign: 'center' },
  retryButton: { borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: '#ffffff', fontWeight: '600' },
  footerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  footerError: { fontSize: 13, marginBottom: 8, textAlign: 'center' },
  footerRetry: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6 },
  endText: { fontSize: 13 },
});
