import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
export interface CarouselLayoutProps<ItemT = unknown> {
    children?: React.ReactNode;
    data?: readonly ItemT[];
    renderItem?: (item: ItemT, index: number) => React.ReactNode;
    keyExtractor?: (item: ItemT, index: number) => string;
    autoplay?: boolean;
    loop?: boolean;
    interval?: number;
    showDots?: boolean;
    dotColor?: string;
    activeDotColor?: string;
    itemWidth?: number;
    spacing?: number;
    onIndexChange?: (index: number) => void;
    style?: StyleProp<ViewStyle>;
    className?: string;
}
export declare function CarouselLayout<ItemT = unknown>({ children, data, renderItem, keyExtractor, autoplay, loop, interval, showDots, dotColor, activeDotColor, itemWidth, spacing, onIndexChange, style, className, }: CarouselLayoutProps<ItemT>): React.ReactElement;
//# sourceMappingURL=CarouselLayout.d.ts.map