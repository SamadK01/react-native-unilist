import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

/** One typed action revealed by swiping a UniList cell. @example `{ label: 'Delete', onPress: item => remove(item.id) }` */
export interface SwipeAction<ItemT> {
  /** Accessible visible label. */
  label: string;
  /** Underlay color; defaults to blue. */
  color?: string;
  /** Receives the exact item and index associated with the swiped row. */
  onPress: (item: ItemT, index: number) => void;
}

/** Left/right swipe configuration passed to `UniList.swipeActions`. */
export interface SwipeActions<ItemT> {
  /** Action revealed by a rightward swipe. */
  left?: SwipeAction<ItemT>;
  /** Action revealed by a leftward swipe. */
  right?: SwipeAction<ItemT>;
  /** Distance in points needed to trigger or reveal an action; default is 72. */
  threshold?: number;
  /**
   * `'release'` triggers `onPress` immediately when released past threshold (default, v2 compatible).
   * `'reveal'` snaps the row open so the user taps the revealed button explicitly.
   */
  confirmMode?: 'release' | 'reveal';
  /** Optional hook invoked once when crossing threshold (ideal for haptics). */
  onThresholdCross?: (side: 'left' | 'right', item: ItemT, index: number) => void;
  /** Disables swipe gestures when true. */
  disabled?: boolean;
}

// Coordinates open swipe rows so revealing one automatically closes any previously open row.
let activeCloseHandler: (() => void) | null = null;

/** Programmatically closes any currently revealed {@link SwipeableItem}. */
export function closeActiveSwipe(): void {
  activeCloseHandler?.();
  activeCloseHandler = null;
}

function SwipeableItemInner<ItemT>({
  item,
  index,
  actions,
  children,
}: {
  item: ItemT;
  index: number;
  actions: SwipeActions<ItemT>;
  children: React.ReactNode;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const openSideRef = useRef<'left' | 'right' | null>(null);
  const crossedRef = useRef<'left' | 'right' | null>(null);
  const threshold = actions.threshold ?? 72;
  const confirmMode = actions.confirmMode ?? 'release';

  const close = useCallback(() => {
    openSideRef.current = null;
    crossedRef.current = null;
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
  }, [translateX]);

  useEffect(() => {
    return () => {
      if (activeCloseHandler === close) activeCloseHandler = null;
    };
  }, [close]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => {
          if (actions.disabled) return false;
          // Require clear horizontal intent so vertical FlatList scrolling never misfires a swipe.
          return Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
        },
        onPanResponderGrant: () => {
          if (activeCloseHandler && activeCloseHandler !== close) {
            activeCloseHandler();
            activeCloseHandler = null;
          }
          crossedRef.current = null;
        },
        onPanResponderMove: (_, gesture) => {
          const offset = openSideRef.current === 'left' ? threshold : openSideRef.current === 'right' ? -threshold : 0;
          const next = offset + gesture.dx;
          const allowed = next > 0 ? Boolean(actions.left) : next < 0 ? Boolean(actions.right) : true;
          if (!allowed) {
            translateX.setValue(0);
            return;
          }
          const clamped = Math.max(-threshold, Math.min(threshold, next));
          translateX.setValue(clamped);

          const crossed: 'left' | 'right' | null =
            clamped >= threshold && actions.left ? 'left' : clamped <= -threshold && actions.right ? 'right' : null;
          if (crossed && crossedRef.current !== crossed) {
            crossedRef.current = crossed;
            actions.onThresholdCross?.(crossed, item, index);
          } else if (!crossed) {
            crossedRef.current = null;
          }
        },
        onPanResponderRelease: (_, gesture) => {
          const offset = openSideRef.current === 'left' ? threshold : openSideRef.current === 'right' ? -threshold : 0;
          const total = offset + gesture.dx;
          const side: 'left' | 'right' | undefined =
            total >= threshold && actions.left ? 'left' : total <= -threshold && actions.right ? 'right' : undefined;

          if (!side) {
            close();
            return;
          }

          if (confirmMode === 'reveal') {
            openSideRef.current = side;
            activeCloseHandler = close;
            Animated.spring(translateX, {
              toValue: side === 'left' ? threshold : -threshold,
              useNativeDriver: true,
            }).start();
            return;
          }

          const action = side === 'left' ? actions.left : actions.right;
          action?.onPress(item, index);
          close();
        },
        onPanResponderTerminate: () => close(),
      }),
    [actions, close, confirmMode, index, item, threshold, translateX]
  );

  const handleActionPress = useCallback(
    (action: SwipeAction<ItemT>) => {
      action.onPress(item, index);
      close();
    },
    [close, index, item]
  );

  return (
    <View style={styles.root}>
      {actions.left ? <Action action={actions.left} onPress={handleActionPress} side="left" /> : null}
      {actions.right ? <Action action={actions.right} onPress={handleActionPress} side="right" /> : null}
      <Animated.View style={{ transform: [{ translateX }] }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

/** Cell wrapper with horizontal swipe actions and single-open-row coordination. */
export const SwipeableItem = React.memo(SwipeableItemInner) as typeof SwipeableItemInner;

function Action<ItemT>({
  action,
  onPress,
  side,
}: {
  action: SwipeAction<ItemT>;
  onPress: (action: SwipeAction<ItemT>) => void;
  side: 'left' | 'right';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={() => onPress(action)}
      style={[
        styles.action,
        side === 'left' ? styles.left : styles.right,
        { backgroundColor: action.color ?? '#2563eb' },
      ]}
    >
      <Text style={styles.actionText}>{action.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'center', overflow: 'hidden' },
  action: { bottom: 0, justifyContent: 'center', paddingHorizontal: 24, position: 'absolute', top: 0 },
  left: { alignItems: 'flex-start', left: 0, right: '50%' },
  right: { alignItems: 'flex-end', left: '50%', right: 0 },
  actionText: { color: '#fff', fontWeight: '600' },
});
