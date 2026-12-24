import React, {
  forwardRef,
  type ComponentType,
  type ReactElement,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SkeletonList } from './Skeleton';
import type { SkeletonVariant } from '../UniList';
import { useTheme } from '../utils/theme';

/** Props passed to a custom scroll-to-bottom floating button renderer. */
export interface ScrollToBottomRenderProps {
  /** Number of new messages received while scrolled away from bottom. */
  unreadCount: number;
  /** Scrolls smoothly to the latest message and re-enables auto-follow. */
  onPress: () => void;
}

/** Imperative controls exposed through `ref` on {@link UniChatList}. */
export interface UniChatListRef {
  /** Scrolls to the bottom and re-engages streaming auto-follow. */
  scrollToBottom: (animated?: boolean) => void;
  /** Scrolls to a message by ID and optionally flashes a highlight ring. */
  scrollToMessage: (id: string, opts?: { animated?: boolean; viewPosition?: number; highlight?: boolean }) => boolean;
  /** Returns true when auto-follow is currently engaged. */
  isFollowing: () => boolean;
}

/** Props for {@link UniChatList}. */
export interface UniChatListProps<ItemT>
  extends Omit<FlatListProps<ItemT>, 'data' | 'renderItem' | 'inverted' | 'ListEmptyComponent' | 'contentContainerStyle'> {
  /** Chronological messages (oldest -> newest). Never reverse or use `inverted`. */
  messages: readonly ItemT[];
  /** Renders one typed message bubble/row. */
  renderMessage: (message: ItemT, index: number) => ReactElement | null;
  /** Stable unique message ID extractor. Defaults to `(msg as { id?: string }).id ?? String(index)`. */
  keyExtractor?: (message: ItemT, index: number) => string;
  /** Optional BYO list engine (`FlashList`, `LegendList`, or default `FlatList`). */
  listComponent?: ComponentType<any>;
  /** Bottom-aligns short conversations naturally without `inverted` (default true). */
  alignToBottom?: boolean;
  /**
   * ChatGPT / Claude-style prompt pinning: when a new user message is appended, adds a dynamic
   * trailing viewport spacer so the prompt pins near the top while the AI response streams below.
   */
  pinUserMessageToTop?: boolean;
  /** Identifies whether a message was sent by the local user (default checks `role === 'user'`). */
  isUserMessage?: (message: ItemT) => boolean;
  /** Fraction of viewport height reserved beneath a newly pinned user prompt (default 0.62). */
  pinSpacerRatio?: number;
  /** True while an AI response is actively streaming (enables typing indicator & smooth auto-follow). */
  isStreaming?: boolean;
  /** Optional handler wired to a built-in floating "Stop generating" pill while `isStreaming` is true. */
  onStopStreaming?: () => void;
  /** Custom floating stop/streaming control bar rendered while `isStreaming` is true. */
  renderStreamingBar?: (onStop?: () => void) => ReactElement | null;
  /** Custom typing indicator rendered below the final message while `isStreaming` is true. */
  renderTypingIndicator?: () => ReactElement | null;
  /** Shows the built-in animated "Jump to latest" pill when scrolled away from bottom (default true). */
  showScrollToBottom?: boolean;
  /** Custom floating scroll-to-bottom button renderer. */
  renderScrollToBottom?: (props: ScrollToBottomRenderProps) => ReactElement | null;
  /** Distance from the bottom (in px) still treated as following latest content (default 64). */
  bottomThreshold?: number;
  /** Automatically injects smart date separators (`Today`, `Yesterday`, formatted date). */
  groupByDate?: boolean;
  /** Extracts timestamp from a message when `groupByDate` is enabled (defaults to `msg.createdAt`). */
  getMessageDate?: (message: ItemT) => number | string | Date | undefined;
  /** Formats a date into a separator label. */
  formatDateLabel?: (date: Date) => string;
  /** Custom date separator renderer. */
  renderDateSeparator?: (label: string, date: Date) => ReactElement | null;
  /** Called near the top of the thread to prepend older history. */
  onLoadOlder?: () => void;
  /** Called near the bottom of the thread to append newer history. */
  onLoadNewer?: () => void;
  /** Prevents duplicate `onLoadOlder` calls while loading. */
  loadingOlder?: boolean;
  /** Prevents duplicate `onLoadNewer` calls while loading. */
  loadingNewer?: boolean;
  /** Shows built-in `'chat'` skeleton bubbles when `messages` is empty. */
  loading?: boolean;
  /** Number of chat skeletons shown during initial load (default 5). */
  skeletonCount?: number;
  /** Skeleton palette variant (default `'modern'`). */
  skeletonVariant?: SkeletonVariant;
  /** Vertical gap in points between messages (default 8). */
  spacing?: number;
  /** Highlight tint used when `scrollToMessage(id, { highlight: true })` runs. */
  highlightColor?: string;
  /** Content shown when `messages` is empty and not loading. */
  ListEmptyComponent?: FlatListProps<ItemT>['ListEmptyComponent'];
  /** Style applied to the outer wrapper view. */
  style?: StyleProp<ViewStyle>;
  /** Native style applied to the list content container. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the outer wrapper. */
  className?: string;
}

type ChatRow<ItemT> =
  | { kind: 'date'; id: string; label: string; date: Date }
  | { kind: 'message'; id: string; message: ItemT; originalIndex: number };

function defaultExtractId<ItemT>(item: ItemT, index: number): string {
  if (item && typeof item === 'object' && 'id' in item) {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' || typeof id === 'number') return String(id);
  }
  return String(index);
}

function defaultIsUser<ItemT>(item: ItemT): boolean {
  if (item && typeof item === 'object' && 'role' in item) {
    const role = (item as { role?: unknown }).role;
    return role === 'user' || role === 'You' || role === 'me';
  }
  return false;
}

function defaultGetDate<ItemT>(item: ItemT): number | string | Date | undefined {
  if (item && typeof item === 'object' && 'createdAt' in item) {
    return (item as { createdAt?: number | string | Date }).createdAt;
  }
  return undefined;
}

function dayBucketKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Default human-readable date label (`Today`, `Yesterday`, or compact month/day). */
export function defaultFormatChatDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

const DefaultTypingIndicator = React.memo(function DefaultTypingIndicator() {
  const theme = useTheme();
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: 1, duration: 350, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0.3, duration: 350, useNativeDriver: true }),
        ])
      );
    const a1 = pulse(dot1, 0);
    const a2 = pulse(dot2, 160);
    const a3 = pulse(dot3, 320);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.typingWrap} accessibilityLabel="Assistant is typing">
      <View style={[styles.typingPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        {[dot1, dot2, dot3].map((opacity, i) => (
          <Animated.View key={i} style={[styles.typingDot, { backgroundColor: theme.colors.textSecondary, opacity }]} />
        ))}
      </View>
    </View>
  );
});

function UniChatListInner<ItemT>(
  {
    messages,
    renderMessage,
    keyExtractor,
    listComponent,
    alignToBottom = true,
    pinUserMessageToTop = false,
    isUserMessage = defaultIsUser,
    pinSpacerRatio = 0.62,
    isStreaming = false,
    onStopStreaming,
    renderStreamingBar,
    renderTypingIndicator,
    showScrollToBottom = true,
    renderScrollToBottom,
    bottomThreshold = 64,
    groupByDate = false,
    getMessageDate = defaultGetDate,
    formatDateLabel = defaultFormatChatDate,
    renderDateSeparator,
    onLoadOlder,
    onLoadNewer,
    loadingOlder = false,
    loadingNewer = false,
    loading = false,
    skeletonCount = 5,
    skeletonVariant = 'modern',
    spacing = 8,
    highlightColor = 'rgba(59, 130, 246, 0.22)',
    ListEmptyComponent,
    ListFooterComponent,
    style,
    contentContainerStyle,
    className,
    onScroll,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollEnd,
    onContentSizeChange,
    onEndReached,
    onEndReachedThreshold,
    ...rest
  }: UniChatListProps<ItemT>,
  ref: React.ForwardedRef<UniChatListRef>
) {
  const theme = useTheme();
  const listRef = useRef<any>(null);
  const isFollowingRef = useRef(true);
  const isDraggingRef = useRef(false);
  const lastOffsetYRef = useRef(0);
  const prevCountRef = useRef(messages.length);
  const prevLastIdRef = useRef<string | null>(
    messages.length > 0 ? (keyExtractor ? keyExtractor(messages[messages.length - 1]!, messages.length - 1) : defaultExtractId(messages[messages.length - 1]!, messages.length - 1)) : null
  );
  const scrollCooldownRef = useRef<number | null>(null);
  const pendingTrailingScrollRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [viewportHeight, setViewportHeight] = useState(0);
  const [showPill, setShowPill] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pinSpacerHeight, setPinSpacerHeight] = useState(0);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const pillOpacity = useRef(new Animated.Value(0)).current;

  const extractId = useCallback(
    (msg: ItemT, idx: number) => (keyExtractor ? keyExtractor(msg, idx) : defaultExtractId(msg, idx)),
    [keyExtractor]
  );

  // Build flat render rows, optionally injecting smart date separators.
  const rows = useMemo<ChatRow<ItemT>[]>(() => {
    const out: ChatRow<ItemT>[] = [];
    let lastBucket = '';
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i]!;
      const id = extractId(msg, i);
      if (groupByDate) {
        const rawDate = getMessageDate(msg);
        if (rawDate !== undefined) {
          const parsed = rawDate instanceof Date ? rawDate : new Date(rawDate);
          if (!Number.isNaN(parsed.getTime())) {
            const bucket = dayBucketKey(parsed);
            if (bucket !== lastBucket) {
              lastBucket = bucket;
              out.push({ kind: 'date', id: `__date_${bucket}`, label: formatDateLabel(parsed), date: parsed });
            }
          }
        }
      }
      out.push({ kind: 'message', id, message: msg, originalIndex: i });
    }
    return out;
  }, [extractId, formatDateLabel, getMessageDate, groupByDate, messages]);

  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const scheduleScrollToEnd = useCallback((animated: boolean) => {
    if (scrollCooldownRef.current !== null) {
      pendingTrailingScrollRef.current = true;
      return;
    }
    if (!isDraggingRef.current && isFollowingRef.current) {
      listRef.current?.scrollToEnd?.({ animated });
    }
    if (typeof requestAnimationFrame === 'function') {
      scrollCooldownRef.current = requestAnimationFrame(() => {
        scrollCooldownRef.current = null;
        if (pendingTrailingScrollRef.current) {
          pendingTrailingScrollRef.current = false;
          if (!isDraggingRef.current && isFollowingRef.current) {
            listRef.current?.scrollToEnd?.({ animated: false });
          }
        }
      });
    }
  }, []);

  const scrollToBottom = useCallback((animated = true) => {
    isFollowingRef.current = true;
    setShowPill(false);
    setUnreadCount(0);
    listRef.current?.scrollToEnd?.({ animated });
  }, []);

  // Animate floating jump-to-latest pill smoothly.
  useEffect(() => {
    Animated.timing(pillOpacity, {
      toValue: showPill ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [pillOpacity, showPill]);

  // Detect newly appended messages (vs prepended history):
  // - If user sent a new message: re-engage follow + optionally activate prompt-pinning spacer.
  // - If assistant/other message arrived while scrolled up: increment unread badge count.
  useEffect(() => {
    const count = messages.length;
    const lastMsg = count > 0 ? messages[count - 1] : undefined;
    const lastId = lastMsg ? extractId(lastMsg, count - 1) : null;
    const appended = count > prevCountRef.current && lastId !== prevLastIdRef.current;

    if (appended && lastMsg) {
      const addedCount = count - prevCountRef.current;
      if (isUserMessage(lastMsg)) {
        isFollowingRef.current = true;
        setShowPill(false);
        setUnreadCount(0);
        if (pinUserMessageToTop && viewportHeight > 0) {
          setPinSpacerHeight(Math.round(viewportHeight * Math.max(0.2, Math.min(0.85, pinSpacerRatio))));
        }
        scheduleScrollToEnd(true);
      } else if (!isFollowingRef.current) {
        setUnreadCount((c) => c + addedCount);
        setShowPill(true);
      } else {
        scheduleScrollToEnd(false);
      }
    }

    if (!isStreaming && pinSpacerHeight > 0 && lastMsg && !isUserMessage(lastMsg)) {
      setPinSpacerHeight(0);
    }

    prevCountRef.current = count;
    prevLastIdRef.current = lastId;
  }, [extractId, isStreaming, isUserMessage, messages, pinSpacerHeight, pinSpacerRatio, pinUserMessageToTop, scheduleScrollToEnd, viewportHeight]);

  useEffect(() => {
    return () => {
      if (scrollCooldownRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(scrollCooldownRef.current);
      }
      if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrollToBottom,
      scrollToMessage: (id, opts) => {
        const index = rowsRef.current.findIndex((row) => row.kind === 'message' && row.id === id);
        if (index < 0) return false;
        isFollowingRef.current = false;
        listRef.current?.scrollToIndex?.({
          index,
          animated: opts?.animated ?? true,
          viewPosition: opts?.viewPosition ?? 0.35,
        });
        if (opts?.highlight !== false) {
          setHighlightedId(id);
          if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = setTimeout(() => setHighlightedId(null), 1200);
        }
        return true;
      },
      isFollowing: () => isFollowingRef.current,
    }),
    [scrollToBottom]
  );

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const h = event.nativeEvent.layout.height;
    if (h > 0) setViewportHeight(h);
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const distanceFromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
      const scrollingUp = contentOffset.y < lastOffsetYRef.current - 2;
      lastOffsetYRef.current = contentOffset.y;

      if (isDraggingRef.current && scrollingUp && distanceFromBottom > bottomThreshold) {
        isFollowingRef.current = false;
        setShowPill(true);
      } else if (distanceFromBottom <= bottomThreshold) {
        isFollowingRef.current = true;
        setShowPill(false);
        setUnreadCount(0);
      } else if (!isFollowingRef.current) {
        setShowPill(true);
      }

      onScroll?.(event);
    },
    [bottomThreshold, onScroll]
  );

  const handleScrollBeginDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isDraggingRef.current = true;
      onScrollBeginDrag?.(event);
    },
    [onScrollBeginDrag]
  );

  const handleScrollEndDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isDraggingRef.current = false;
      onScrollEndDrag?.(event);
    },
    [onScrollEndDrag]
  );

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isDraggingRef.current = false;
      onMomentumScrollEnd?.(event);
    },
    [onMomentumScrollEnd]
  );

  const handleContentSizeChange = useCallback(
    (width: number, height: number) => {
      onContentSizeChange?.(width, height);
      if (isFollowingRef.current && !isDraggingRef.current) {
        scheduleScrollToEnd(false);
      }
    },
    [onContentSizeChange, scheduleScrollToEnd]
  );

  const renderRow = useCallback(
    ({ item, index }: ListRenderItemInfo<ChatRow<ItemT>>) => {
      if (item.kind === 'date') {
        if (renderDateSeparator) return renderDateSeparator(item.label, item.date);
        return (
          <View style={styles.dateWrap} accessibilityRole="header">
            <View style={[styles.datePill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={[styles.dateText, { color: theme.colors.textSecondary }]}>{item.label}</Text>
            </View>
          </View>
        );
      }

      const isLast = index === rowsRef.current.length - 1;
      const isHighlighted = highlightedId === item.id;
      return (
        <View
          style={[
            { marginBottom: isLast ? 0 : spacing },
            isHighlighted && { backgroundColor: highlightColor, borderRadius: 12 },
          ]}
        >
          {renderMessage(item.message, item.originalIndex)}
        </View>
      );
    },
    [highlightColor, highlightedId, renderDateSeparator, renderMessage, spacing, theme.colors.border, theme.colors.surface, theme.colors.textSecondary]
  );

  const ListEngine = listComponent ?? FlatList;

  const emptyComponent = loading ? (
    <SkeletonList count={skeletonCount} variant={skeletonVariant} preset="chat" />
  ) : (
    ListEmptyComponent
  );

  const footer = (
    <>
      {isStreaming ? (renderTypingIndicator ? renderTypingIndicator() : <DefaultTypingIndicator />) : null}
      {typeof ListFooterComponent === 'function' ? React.createElement(ListFooterComponent) : ListFooterComponent}
      {pinSpacerHeight > 0 ? <View style={{ height: pinSpacerHeight }} /> : null}
    </>
  );

  return (
    <View style={[styles.root, style]} onLayout={handleLayout} {...({ className } as object)}>
      <ListEngine
        ref={listRef}
        data={rows}
        renderItem={renderRow}
        keyExtractor={(row: ChatRow<ItemT>) => row.id}
        ListEmptyComponent={emptyComponent}
        ListFooterComponent={footer}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 } as never}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={16}
        onContentSizeChange={handleContentSizeChange}
        onStartReached={() => {
          if (!loadingOlder) onLoadOlder?.();
        }}
        onStartReachedThreshold={0.15}
        onEndReached={(info: { distanceFromEnd: number }) => {
          onEndReached?.(info);
          if (!loadingNewer) onLoadNewer?.();
        }}
        onEndReachedThreshold={onEndReachedThreshold ?? 0.15}
        keyboardDismissMode={rest.keyboardDismissMode ?? 'interactive'}
        keyboardShouldPersistTaps={rest.keyboardShouldPersistTaps ?? 'handled'}
        automaticallyAdjustKeyboardInsets={rest.automaticallyAdjustKeyboardInsets ?? true}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          alignToBottom ? styles.bottomAligned : null,
          { paddingBottom: spacing },
          contentContainerStyle,
        ]}
        {...rest}
      />

      {isStreaming && (onStopStreaming || renderStreamingBar) ? (
        <View style={[styles.stopBarContainer, showScrollToBottom && showPill && styles.stopBarOffset]} pointerEvents="box-none">
          {renderStreamingBar ? (
            renderStreamingBar(onStopStreaming)
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop generating"
              onPress={onStopStreaming}
              style={[styles.stopPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <Text style={[styles.stopPillText, { color: theme.colors.text }]}>■ Stop generating</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {showScrollToBottom && showPill ? (
        <Animated.View style={[styles.pillContainer, { opacity: pillOpacity }]} pointerEvents="box-none">
          {renderScrollToBottom ? (
            renderScrollToBottom({ unreadCount, onPress: () => scrollToBottom(true) })
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unreadCount > 0 ? `Jump to ${unreadCount} new messages` : 'Scroll to latest messages'}
              onPress={() => scrollToBottom(true)}
              style={[styles.jumpPill, { backgroundColor: theme.colors.primary }]}
            >
              <Text style={styles.jumpPillText}>
                {unreadCount > 0 ? `↓ ${unreadCount} new` : '↓ Latest'}
              </Text>
            </Pressable>
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * Production-grade, non-inverted AI Chat & Streaming list for React Native.
 * Includes zero-scroll-fighting streaming follow, ChatGPT-style prompt pinning,
 * animated jump-to-latest pill, automatic date separators, and `scrollToMessage(id)`.
 *
 * @example
 * ```tsx
 * <UniChatList
 *   messages={chat.messages}
 *   isStreaming={chat.isStreaming}
 *   pinUserMessageToTop
 *   groupByDate
 *   renderMessage={msg => <ChatBubble message={msg} />}
 * />
 * ```
 */
export const UniChatList = forwardRef(UniChatListInner) as <ItemT>(
  props: UniChatListProps<ItemT> & { ref?: React.Ref<UniChatListRef> }
) => ReactElement;

const styles = StyleSheet.create({
  root: { flex: 1 },
  bottomAligned: { flexGrow: 1, justifyContent: 'flex-end' },
  dateWrap: { alignItems: 'center', marginVertical: 12 },
  datePill: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 4 },
  dateText: { fontSize: 12, fontWeight: '600' },
  typingWrap: { alignItems: 'flex-start', paddingHorizontal: 12, paddingVertical: 8 },
  typingPill: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  typingDot: { borderRadius: 4, height: 7, width: 7 },
  pillContainer: { alignItems: 'center', bottom: 16, left: 0, position: 'absolute', right: 0 },
  jumpPill: {
    borderRadius: 20,
    elevation: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },
  jumpPillText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  stopBarContainer: { alignItems: 'center', bottom: 16, left: 0, position: 'absolute', right: 0 },
  stopBarOffset: { bottom: 60 },
  stopPill: {
    borderRadius: 20,
    borderWidth: 1,
    elevation: 3,
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  stopPillText: { fontSize: 13, fontWeight: '600' },
});
