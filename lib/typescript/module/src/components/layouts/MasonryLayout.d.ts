import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
export interface MasonryLayoutProps<ItemT = unknown> {
    children?: React.ReactNode;
    data?: readonly ItemT[];
    renderItem?: (item: ItemT, index: number) => React.ReactNode;
    keyExtractor?: (item: ItemT, index: number) => string;
    getItemHeight?: (item: ItemT, index: number) => number;
    estimatedHeights?: readonly number[];
    columns?: number;
    spacing?: number;
    style?: StyleProp<ViewStyle>;
    className?: string;
}
export declare function MasonryLayout<ItemT = unknown>({ children, data, renderItem, keyExtractor, getItemHeight, estimatedHeights, columns, spacing, style, className, }: MasonryLayoutProps<ItemT>): React.ReactElement;
//# sourceMappingURL=MasonryLayout.d.ts.map