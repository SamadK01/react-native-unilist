import React from 'react';
import { type StyleProp, type TextProps, type TextStyle } from 'react-native';
export interface HighlightPart {
    text: string;
    match: boolean;
}
export declare function getHighlightParts(text: string, query: string, caseSensitive?: boolean): HighlightPart[];
export interface HighlightedTextProps extends Omit<TextProps, 'children'> {
    text: string;
    query: string;
    caseSensitive?: boolean;
    highlightStyle?: StyleProp<TextStyle>;
}
export declare const HighlightedText: React.FC<HighlightedTextProps>;
//# sourceMappingURL=HighlightedText.d.ts.map