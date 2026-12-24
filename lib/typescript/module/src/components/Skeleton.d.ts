import React, { type ReactElement } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import type { SkeletonVariant } from '../UniList';
export type SkeletonPreset = 'card' | 'chat' | 'row' | 'grid';
export interface SkeletonProps {
    variant?: SkeletonVariant;
    preset?: SkeletonPreset;
    index?: number;
    sharedOpacity?: Animated.Value;
    themed?: boolean;
    style?: StyleProp<ViewStyle>;
    className?: string;
}
export declare const Skeleton: React.NamedExoticComponent<SkeletonProps>;
export declare function SkeletonList({ count, variant, preset, themed, }: {
    count: number;
    variant?: SkeletonVariant;
    preset?: SkeletonPreset;
    themed?: boolean;
}): ReactElement;
//# sourceMappingURL=Skeleton.d.ts.map