import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
export interface GridLayoutProps<ItemT = unknown> {
    children?: React.ReactNode;
    data?: readonly ItemT[];
    renderItem?: (item: ItemT, index: number) => React.ReactNode;
    keyExtractor?: (item: ItemT, index: number) => string;
    columns?: number;
    spacing?: number;
    aspectRatio?: number;
    style?: StyleProp<ViewStyle>;
    className?: string;
}
export declare function GridLayout<ItemT = unknown>({ children, data, renderItem, keyExtractor, columns, spacing, aspectRatio, style, className, }: GridLayoutProps<ItemT>): React.ReactElement;
//# sourceMappingURL=GridLayout.d.ts.map