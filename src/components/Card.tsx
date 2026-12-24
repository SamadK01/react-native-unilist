import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../utils/theme';

/** Built-in card surface variants. */
export type CardType = 'elevated' | 'outlined' | 'filled' | 'gradient' | 'glass';
/** Built-in card shape and shadow treatments. */
export type CardStyle = 'modern' | 'classic' | 'minimal' | 'material' | 'neumorphic';

/**
 * Shared props for every card component.
 *
 * @example
 * ```tsx
 * <OutlinedCard title="Invoice" subtitle="Paid" onPress={openInvoice} />
 * ```
 */
export interface CardProps {
  /** Surface variant. Wrapper components set this automatically. */
  type?: CardType;
  /** Shape/shadow recipe layered over the surface variant. */
  cardStyle?: CardStyle;
  /** Optional heading rendered above children. */
  title?: string;
  /** Optional secondary text rendered under the title. */
  subtitle?: string;
  /** Application-defined card body. */
  children?: React.ReactNode;
  /** Overrides the surface background color. */
  backgroundColor?: string;
  /** Overrides the surface border color. */
  borderColor?: string;
  /** Overrides the selected style's radius. */
  borderRadius?: number;
  /** Android elevation for elevated cards. */
  elevation?: number;
  /** Native React Native style override. */
  style?: StyleProp<ViewStyle>;
  /** Removes library chrome while retaining semantic card structure. */
  headless?: boolean;
  /** Connects colors automatically to {@link useTheme} (default true). */
  themed?: boolean;
  /** Highlights the card with a selection ring (pairs with `useSelection`). */
  selected?: boolean;
  /** Override color for the selected ring; defaults to theme primary. */
  selectionColor?: string;
  /** NativeWind class forwarded to the native card surface. */
  className?: string;
  /** Makes the card keyboard- and screen-reader-accessible as a button. */
  onPress?: () => void;
  /** Optional long-press handler (e.g. entering multi-select mode). */
  onLongPress?: () => void;
}

const styleStyles: Record<CardStyle, ViewStyle> = {
  modern: { borderRadius: 16 },
  classic: { borderRadius: 6 },
  minimal: { borderRadius: 0, elevation: 0, shadowOpacity: 0 },
  material: { borderRadius: 12, elevation: 3 },
  neumorphic: {
    borderRadius: 18,
    shadowColor: '#b8bec8',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
};

function getTypeStyle(type: CardType, isDark: boolean, borderFallback: string): ViewStyle {
  switch (type) {
    case 'elevated':
      return {
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.35 : 0.12,
        shadowRadius: 8,
      };
    case 'outlined':
      return { borderColor: borderFallback, borderWidth: StyleSheet.hairlineWidth };
    case 'filled':
      return { backgroundColor: isDark ? '#1e293b' : '#e8f0fe' };
    case 'gradient':
      return isDark
        ? { backgroundColor: '#1e1b4b', borderColor: '#4338ca', borderWidth: 1 }
        : { backgroundColor: '#eef2ff', borderColor: '#c7d2fe', borderWidth: 1 };
    case 'glass':
      return isDark
        ? { backgroundColor: 'rgba(28,28,30,0.72)', borderColor: 'rgba(255,255,255,0.16)', borderWidth: 1 }
        : { backgroundColor: 'rgba(255,255,255,0.72)', borderColor: 'rgba(255,255,255,0.8)', borderWidth: 1 };
  }
}

/**
 * Raised, theme-aware, memoized card primitive.
 *
 * @example
 * ```tsx
 * <ElevatedCard title="Summary" cardStyle="material"><Text>42 tasks</Text></ElevatedCard>
 * ```
 */
export const ElevatedCard: React.FC<CardProps> = React.memo(({
  children,
  title,
  subtitle,
  style,
  elevation = 5,
  borderRadius,
  backgroundColor,
  borderColor,
  type = 'elevated',
  cardStyle = 'modern',
  headless = false,
  themed = true,
  selected = false,
  selectionColor,
  className,
  onPress,
  onLongPress,
}) => {
  const theme = useTheme();
  const isDark = themed && theme.type === 'dark';
  const baseBg = themed ? (isDark ? theme.colors.surface : '#ffffff') : '#ffffff';
  const baseBorder = themed ? theme.colors.border : '#d1d5db';
  const titleColor = themed ? theme.colors.text : '#111827';
  const subtitleColor = themed ? theme.colors.textSecondary : '#6b7280';
  const typeStyle = getTypeStyle(type, isDark, baseBorder);
  const ringColor = selectionColor ?? theme.colors.primary;

  const surface: StyleProp<ViewStyle> = [
    !headless && styles.card,
    !headless && { backgroundColor: baseBg },
    !headless && typeStyle,
    !headless && styleStyles[cardStyle],
    !headless && {
      elevation: type === 'elevated' ? elevation : typeStyle.elevation,
      ...(borderRadius !== undefined ? { borderRadius } : null),
    },
    selected && { borderColor: ringColor, borderWidth: 2 },
    backgroundColor !== undefined ? { backgroundColor } : null,
    borderColor !== undefined ? { borderColor } : null,
    style,
  ];

  const content = (
    <>
      {title || subtitle ? (
        <View style={!headless && styles.header}>
          {title ? <Text style={[!headless && styles.title, !headless && { color: titleColor }]}>{title}</Text> : null}
          {subtitle ? <Text style={[!headless && styles.subtitle, !headless && { color: subtitleColor }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children ? <View style={!headless && styles.content}>{children}</View> : null}
    </>
  );

  if (!onPress && !onLongPress) {
    return (
      <View style={surface} {...({ className } as object)}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [surface, pressed && styles.pressed]}
      {...({ className } as object)}
    >
      {content}
    </Pressable>
  );
});

/** Outlined card with a low-emphasis border. @example `<OutlinedCard title="Settings" />` */
export const OutlinedCard: React.FC<CardProps> = (props) => <ElevatedCard {...props} type="outlined" />;
/** Filled card for grouped or selected content. @example `<FilledCard title="Selected" />` */
export const FilledCard: React.FC<CardProps> = (props) => <ElevatedCard {...props} type="filled" />;
/** Gradient-like dependency-free fallback. @example `<GradientCard title="Featured" />` */
export const GradientCard: React.FC<CardProps> = (props) => <ElevatedCard {...props} type="gradient" />;
/** Translucent glass-like card. @example `<GlassCard title="Now playing" />` */
export const GlassCard: React.FC<CardProps> = (props) => <ElevatedCard {...props} type="glass" />;

const styles = StyleSheet.create({
  card: { padding: 16 },
  header: { marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 14 },
  content: {},
  pressed: { opacity: 0.82 },
});
