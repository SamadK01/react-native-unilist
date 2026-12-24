import React from 'react';
export interface SwipeAction<ItemT> {
    label: string;
    color?: string;
    onPress: (item: ItemT, index: number) => void;
}
export interface SwipeActions<ItemT> {
    left?: SwipeAction<ItemT>;
    right?: SwipeAction<ItemT>;
    threshold?: number;
    confirmMode?: 'release' | 'reveal';
    onThresholdCross?: (side: 'left' | 'right', item: ItemT, index: number) => void;
    disabled?: boolean;
}
export declare function closeActiveSwipe(): void;
declare function SwipeableItemInner<ItemT>({ item, index, actions, children, }: {
    item: ItemT;
    index: number;
    actions: SwipeActions<ItemT>;
    children: React.ReactNode;
}): import("react/jsx-runtime").JSX.Element;
export declare const SwipeableItem: typeof SwipeableItemInner;
export {};
//# sourceMappingURL=SwipeableItem.d.ts.map