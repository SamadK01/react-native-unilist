import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

/** Theme mode accepted by {@link ThemeManager.setThemeType}. */
export type ThemeType = 'light' | 'dark' | 'auto' | 'custom';
/** Built-in accent palette accepted by {@link ThemeManager.setThemeType}. */
export type ColorScheme = 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'custom';

/** Semantic colors exposed by a UniList theme. */
export interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  shadow: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

/** Complete theme token object returned by {@link useTheme}. */
export interface Theme {
  type: ThemeType;
  colors: ThemeColors;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  typography: {
    heading: { fontSize: number; fontWeight: string; lineHeight: number };
    subheading: { fontSize: number; fontWeight: string; lineHeight: number };
    body: { fontSize: number; fontWeight: string; lineHeight: number };
    caption: { fontSize: number; fontWeight: string; lineHeight: number };
  };
}

/** Accent overrides keyed by {@link ColorScheme}. */
export const colorSchemes: Record<ColorScheme, Partial<ThemeColors>> = {
  blue: { primary: '#007AFF', secondary: '#5856D6', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
  green: { primary: '#34C759', secondary: '#30D158', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
  purple: { primary: '#AF52DE', secondary: '#5856D6', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
  orange: { primary: '#FF9500', secondary: '#FF6B35', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
  red: { primary: '#FF3B30', secondary: '#FF6B6B', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
  custom: { primary: '#007AFF', secondary: '#5856D6', success: '#34C759', warning: '#FF9500', error: '#FF3B30', info: '#5AC8FA' },
};

const sharedMetrics = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  borderRadius: { sm: 4, md: 8, lg: 12, xl: 16 },
  typography: {
    heading: { fontSize: 24, fontWeight: '600', lineHeight: 32 },
    subheading: { fontSize: 18, fontWeight: '500', lineHeight: 24 },
    body: { fontSize: 16, fontWeight: '400', lineHeight: 24 },
    caption: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  },
};

/** Default light theme token set. */
export const lightTheme: Theme = {
  type: 'light',
  colors: {
    primary: '#007AFF',
    secondary: '#5856D6',
    background: '#FFFFFF',
    surface: '#F8F9FA',
    text: '#111827',
    textSecondary: '#6B7280',
    border: '#E5E7EB',
    shadow: '#000000',
    success: '#34C759',
    warning: '#FF9500',
    error: '#FF3B30',
    info: '#5AC8FA',
  },
  ...sharedMetrics,
};

/** Default dark theme token set. */
export const darkTheme: Theme = {
  type: 'dark',
  colors: {
    primary: '#0A84FF',
    secondary: '#5E5CE6',
    background: '#000000',
    surface: '#1C1C1E',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    border: '#38383A',
    shadow: '#000000',
    success: '#30D158',
    warning: '#FF9F0A',
    error: '#FF453A',
    info: '#64D2FF',
  },
  ...sharedMetrics,
};

function resolveSystemScheme(): 'light' | 'dark' {
  try {
    return Appearance?.getColorScheme?.() === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * App-wide theme store with zero-allocation subscriptions used by {@link useTheme}.
 *
 * @example
 * ```ts
 * ThemeManager.getInstance().setThemeType('dark', 'purple');
 * ```
 */
export class ThemeManager {
  private static instance: ThemeManager;
  private currentTheme: Theme = lightTheme;
  private listeners = new Set<(theme: Theme) => void>();

  /** Pre-bound subscribe handler for `useSyncExternalStore`. */
  readonly subscribeBound: (listener: (theme: Theme) => void) => () => void;
  /** Pre-bound snapshot getter for `useSyncExternalStore`. */
  readonly getSnapshotBound: () => Theme;

  constructor() {
    this.subscribeBound = (listener) => this.subscribe(listener);
    this.getSnapshotBound = () => this.getTheme();
  }

  /** Returns the shared manager instance. */
  static getInstance(): ThemeManager {
    if (!ThemeManager.instance) ThemeManager.instance = new ThemeManager();
    return ThemeManager.instance;
  }

  /** Reads the active theme token object. */
  getTheme(): Theme {
    return this.currentTheme;
  }

  /** Replaces the active theme with a complete custom token object. */
  setTheme(theme: Theme): void {
    this.currentTheme = theme;
    this.notifyListeners();
  }

  /** Selects a built-in mode (`light`, `dark`, `auto`) and accent palette. */
  setThemeType(type: ThemeType, colorScheme: ColorScheme = 'blue'): void {
    const resolvedMode = type === 'auto' ? resolveSystemScheme() : type;
    const baseTheme = resolvedMode === 'dark' ? darkTheme : lightTheme;
    const schemeColors = colorSchemes[colorScheme];
    this.setTheme({
      ...baseTheme,
      type: resolvedMode === 'dark' ? 'dark' : type === 'auto' ? 'light' : type,
      colors: { ...baseTheme.colors, ...schemeColors },
    });
  }

  /** Merges custom semantic colors into the active theme. */
  setCustomTheme(customColors: Partial<ThemeColors>): void {
    this.setTheme({
      ...this.currentTheme,
      type: 'custom',
      colors: { ...this.currentTheme.colors, ...customColors },
    });
  }

  /** Adds a listener and returns its unsubscribe function. */
  subscribe(listener: (theme: Theme) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.currentTheme));
  }
}

/**
 * React hook that rerenders when the shared theme changes.
 *
 * @example
 * ```tsx
 * const theme = useTheme();
 * return <Text style={{ color: theme.colors.text }}>Hello</Text>;
 * ```
 */
export const useTheme = (): Theme => {
  const manager = ThemeManager.getInstance();
  return useSyncExternalStore(manager.subscribeBound, manager.getSnapshotBound, manager.getSnapshotBound);
};
