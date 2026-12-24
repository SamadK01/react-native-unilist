import React, { useEffect, useRef, type ReactElement } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SkeletonVariant } from '../UniList';
import { useTheme } from '../utils/theme';

/** Structural shape rendered by {@link Skeleton} and {@link SkeletonList}. */
export type SkeletonPreset = 'card' | 'chat' | 'row' | 'grid';

/** Props for one animated loading placeholder. @example `<Skeleton variant="glass" preset="chat" />` */
export interface SkeletonProps {
  /** Color treatment matching a card style. */
  variant?: SkeletonVariant;
  /** Layout shape of the placeholder (default `'card'`). */
  preset?: SkeletonPreset;
  /** Alternates alignment in `'chat'` preset (odd = user right, even = assistant left). */
  index?: number;
  /** Optional shared opacity driver supplied by {@link SkeletonList} to run one animation loop for all items. */
  sharedOpacity?: Animated.Value;
  /** Adapts placeholder palette to the active UniList theme (default true). */
  themed?: boolean;
  /** Native style override for one placeholder. */
  style?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the animated surface. */
  className?: string;
}

const lightBackgrounds: Record<SkeletonVariant, string> = {
  modern: '#e5e7eb',
  classic: '#e5e7eb',
  glass: 'rgba(255,255,255,0.42)',
  material: '#dfe3e8',
  minimal: '#f0f0f0',
  neumorphic: '#e8ecf2',
};

const darkBackgrounds: Record<SkeletonVariant, string> = {
  modern: '#26262a',
  classic: '#27272a',
  glass: 'rgba(255,255,255,0.12)',
  material: '#2c2c30',
  minimal: '#1f1f23',
  neumorphic: '#23252c',
};

function usePulseOpacity(external?: Animated.Value): Animated.Value {
  const own = useRef(new Animated.Value(0.45)).current;
  const active = external ?? own;

  useEffect(() => {
    if (external) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(own, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(own, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [external, own]);

  return active;
}

/** Animated, native-driver, theme-aware loading placeholder. @example `<Skeleton variant="material" />` */
export const Skeleton = React.memo(function Skeleton({
  variant = 'modern',
  preset = 'card',
  index = 0,
  sharedOpacity,
  themed = true,
  style,
  className,
}: SkeletonProps): ReactElement {
  const theme = useTheme();
  const opacity = usePulseOpacity(sharedOpacity);
  const isDark = themed && theme.type === 'dark';
  const surfaceColor = isDark ? darkBackgrounds[variant] : lightBackgrounds[variant];
  const barColor = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.68)';

  if (preset === 'chat') {
    const isUser = index % 2 === 1;
    return (
      <View style={[styles.chatRow, isUser ? styles.chatRight : styles.chatLeft]}>
        <Animated.View
          accessibilityLabel="Loading content"
          style={[
            styles.chatBubble,
            isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant,
            { backgroundColor: surfaceColor, opacity },
            style,
          ]}
          {...({ className } as object)}
        >
          <View style={[styles.line, { backgroundColor: barColor, marginTop: 0, width: isUser ? '82%' : '94%' }]} />
          {!isUser ? <View style={[styles.line, styles.shortLine, { backgroundColor: barColor }]} /> : null}
        </Animated.View>
      </View>
    );
  }

  if (preset === 'row') {
    return (
      <Animated.View
        accessibilityLabel="Loading content"
        style={[styles.rowCard, { backgroundColor: surfaceColor, opacity }, style]}
        {...({ className } as object)}
      >
        <View style={[styles.avatar, { backgroundColor: barColor }]} />
        <View style={styles.rowLines}>
          <View style={[styles.title, { backgroundColor: barColor, width: '58%' }]} />
          <View style={[styles.line, { backgroundColor: barColor, marginTop: 10, width: '86%' }]} />
        </View>
      </Animated.View>
    );
  }

  if (preset === 'grid') {
    return (
      <Animated.View
        accessibilityLabel="Loading content"
        style={[styles.gridCard, { backgroundColor: surfaceColor, opacity }, style]}
        {...({ className } as object)}
      >
        <View style={[styles.gridMedia, { backgroundColor: barColor }]} />
        <View style={[styles.title, { backgroundColor: barColor, marginTop: 12, width: '70%' }]} />
        <View style={[styles.line, { backgroundColor: barColor, marginTop: 8, width: '48%' }]} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      accessibilityLabel="Loading content"
      style={[styles.card, { backgroundColor: surfaceColor, opacity }, style]}
      {...({ className } as object)}
    >
      <View style={[styles.title, { backgroundColor: barColor }]} />
      <View style={[styles.line, { backgroundColor: barColor }]} />
      <View style={[styles.line, styles.shortLine, { backgroundColor: barColor }]} />
    </Animated.View>
  );
});

/** Renders a synchronized group of skeleton placeholders powered by a single native animation loop. */
export function SkeletonList({
  count,
  variant = 'modern',
  preset = 'card',
  themed = true,
}: {
  count: number;
  variant?: SkeletonVariant;
  preset?: SkeletonPreset;
  themed?: boolean;
}): ReactElement {
  const sharedOpacity = usePulseOpacity();
  const safeCount = Math.max(0, Math.floor(count));

  if (preset === 'grid') {
    return (
      <View style={styles.gridWrap}>
        {Array.from({ length: safeCount }, (_, index) => (
          <View key={index} style={styles.gridCell}>
            <Skeleton variant={variant} preset="grid" index={index} sharedOpacity={sharedOpacity} themed={themed} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View>
      {Array.from({ length: safeCount }, (_, index) => (
        <Skeleton key={index} variant={variant} preset={preset} index={index} sharedOpacity={sharedOpacity} themed={themed} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, height: 116, marginBottom: 12, padding: 16 },
  title: { borderRadius: 4, height: 16, width: '54%' },
  line: { borderRadius: 4, height: 11, marginTop: 16, width: '90%' },
  shortLine: { marginTop: 9, width: '62%' },
  chatRow: { flexDirection: 'row', marginBottom: 12, paddingHorizontal: 12 },
  chatLeft: { justifyContent: 'flex-start' },
  chatRight: { justifyContent: 'flex-end' },
  chatBubble: { borderRadius: 16, padding: 14 },
  chatBubbleAssistant: { width: '78%' },
  chatBubbleUser: { width: '56%' },
  rowCard: { alignItems: 'center', borderRadius: 12, flexDirection: 'row', marginBottom: 10, padding: 14 },
  avatar: { borderRadius: 20, height: 40, marginRight: 12, width: 40 },
  rowLines: { flex: 1 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 8 },
  gridCell: { marginBottom: 12, width: '48%' },
  gridCard: { borderRadius: 12, padding: 12 },
  gridMedia: { borderRadius: 8, height: 92, width: '100%' },
});
