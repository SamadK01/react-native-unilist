import React, { type ComponentType, type ReactElement, type ReactNode } from 'react';
import { type FlatListProps, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { type SkeletonPreset } from './components/Skeleton';
import { type SwipeActions } from './components/SwipeableItem';
export type SkeletonVariant = 'modern' | 'classic' | 'glass' | 'material' | 'minimal' | 'neumorphic';
export type UniListLayout = 'list' | 'grid' | 'masonry' | 'carousel';
export interface UniListSection<ItemT> {
    key?: string;
    title?: string;
    data: readonly ItemT[];
}
export interface UniListProps<ItemT> extends Omit<FlatListProps<ItemT>, 'data' | 'renderItem' | 'horizontal' | 'contentContainerStyle' | 'ListEmptyComponent'>, Omit<ScrollViewProps, 'children' | 'horizontal' | 'contentContainerStyle'> {
    data?: readonly ItemT[];
    sections?: readonly UniListSection<ItemT>[];
    renderItem?: (item: ItemT, index: number) => ReactElement | null;
    renderSectionHeader?: (section: UniListSection<ItemT>) => ReactElement | null;
    stickySectionHeadersEnabled?: boolean;
    children?: ReactNode;
    listComponent?: ComponentType<any>;
    layout?: UniListLayout;
    columns?: number;
    getItemEstimatedHeight?: (item: ItemT, index: number) => number;
    carouselItemWidth?: number;
    carouselAutoplay?: boolean;
    carouselInterval?: number;
    carouselShowDots?: boolean;
    spacing?: number;
    horizontal?: boolean;
    ListEmptyComponent?: FlatListProps<ItemT>['ListEmptyComponent'];
    loading?: boolean;
    skeletonCount?: number;
    skeletonVariant?: SkeletonVariant;
    skeletonPreset?: SkeletonPreset;
    error?: Error | string | null;
    onRetry?: () => void;
    renderError?: (error: Error, retry?: () => void) => ReactElement | null;
    refreshing?: boolean;
    onRefresh?: () => void;
    loadingMore?: boolean;
    loadMoreError?: Error | string | null;
    onRetryLoadMore?: () => void;
    hasMore?: boolean;
    endReachedText?: string;
    contentContainerStyle?: StyleProp<ViewStyle>;
    className?: string;
    recycleItems?: boolean;
    animateLayout?: boolean;
    chatMode?: boolean;
    bottomThreshold?: number;
    onLoadOlder?: () => void;
    onLoadNewer?: () => void;
    loadingOlder?: boolean;
    loadingNewer?: boolean;
    swipeActions?: SwipeActions<ItemT>;
    onItemImpression?: (item: ItemT, index: number) => void;
    impressionMinVisiblePercent?: number;
    impressionMinDwellMs?: number;
    highlightColor?: string;
    highlightDurationMs?: number;
}
export interface UniListRef {
    scrollToIndex: (opts: {
        index: number;
        animated?: boolean;
        viewPosition?: number;
    }) => void;
    scrollToId: (id: string, opts?: {
        animated?: boolean;
        viewPosition?: number;
        highlight?: boolean;
    }) => boolean;
    scrollToTop: (animated?: boolean) => void;
    scrollToEnd: (animated?: boolean) => void;
    isAtBottom: () => boolean;
    getScrollOffset: () => number;
}
export declare const UniList: <ItemT>(props: UniListProps<ItemT> & {
    ref?: React.Ref<UniListRef>;
}) => ReactElement;
//# sourceMappingURL=UniList.d.ts.map