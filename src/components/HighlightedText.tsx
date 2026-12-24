import React, { useMemo } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

/** One text segment returned by {@link getHighlightParts}. */
export interface HighlightPart {
  /** Substring slice of the original text. */
  text: string;
  /** True when this segment matches the active search query. */
  match: boolean;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Splits `text` into typed match/non-match segments for native React Native `<Text>` highlighting.
 * Regex-safe for arbitrary user queries.
 */
export function getHighlightParts(text: string, query: string, caseSensitive = false): HighlightPart[] {
  const trimmed = query.trim();
  if (!trimmed || !text) return [{ text, match: false }];
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, caseSensitive ? 'g' : 'gi');
  const rawParts = text.split(regex);
  const parts: HighlightPart[] = [];
  for (let i = 0; i < rawParts.length; i++) {
    const segment = rawParts[i];
    if (!segment) continue;
    parts.push({ text: segment, match: i % 2 === 1 });
  }
  return parts.length ? parts : [{ text, match: false }];
}

/** Props for {@link HighlightedText}. */
export interface HighlightedTextProps extends Omit<TextProps, 'children'> {
  /** Source text to render. */
  text: string;
  /** Query string to highlight within `text`. */
  query: string;
  /** Matches case-sensitively when true. */
  caseSensitive?: boolean;
  /** Style applied to matched text segments. */
  highlightStyle?: StyleProp<TextStyle>;
}

const defaultHighlightStyle: TextStyle = {
  backgroundColor: 'rgba(250, 204, 21, 0.35)',
  fontWeight: '700',
};

/**
 * Dependency-free React Native text highlighter that renders native nested `<Text>` spans.
 *
 * @example
 * ```tsx
 * <HighlightedText text={item.name} query={search.query} />
 * ```
 */
export const HighlightedText: React.FC<HighlightedTextProps> = React.memo(
  ({ text, query, caseSensitive = false, highlightStyle, style, ...rest }) => {
    const parts = useMemo(() => getHighlightParts(text, query, caseSensitive), [text, query, caseSensitive]);
    return (
      <Text style={style} {...rest}>
        {parts.map((part, index) =>
          part.match ? (
            <Text key={index} style={[defaultHighlightStyle, highlightStyle]}>
              {part.text}
            </Text>
          ) : (
            part.text
          )
        )}
      </Text>
    );
  }
);
