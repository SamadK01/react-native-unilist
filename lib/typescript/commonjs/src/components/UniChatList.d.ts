import React, { type ComponentType, type ReactElement } from 'react';
import { type FlatListProps, type StyleProp, type ViewStyle } from 'react-native';
import type { SkeletonVariant } from '../UniList';
export interface ScrollToBottomRenderProps {
    unreadCount: number;
    onPress: () => void;
}
export interface UniChatListRef {
    scrollToBottom: (animated?: boolean) => void;
    scrollToMessage: (id: string, opts?: {
        animated?: boolean;
        viewPosition?: number;
        highlight?: boolean;
    }) => boolean;
    isFollowing: () => boolean;
}
export interface UniChatListProps<ItemT> extends Omit<FlatListProps<ItemT>, 'data' | 'renderItem' | 'inverted' | 'ListEmptyComponent' | 'contentContainerStyle'> {
    messages: readonly ItemT[];
    renderMessage: (message: ItemT, index: number) => ReactElement | null;
    keyExtractor?: (message: ItemT, index: number) => string;
    listComponent?: ComponentType<any>;
    alignToBottom?: boolean;
    pinUserMessageToTop?: boolean;
    isUserMessage?: (message: ItemT) => boolean;
    pinSpacerRatio?: number;
    isStreaming?: boolean;
    onStopStreaming?: () => void;
    renderStreamingBar?: (onStop?: () => void) => ReactElement | null;
    renderTypingIndicator?: () => ReactElement | null;
    showScrollToBottom?: boolean;
    renderScrollToBottom?: (props: ScrollToBottomRenderProps) => ReactElement | null;
    bottomThreshold?: number;
    groupByDate?: boolean;
    getMessageDate?: (message: ItemT) => number | string | Date | undefined;
    formatDateLabel?: (date: Date) => string;
    renderDateSeparator?: (label: string, date: Date) => ReactElement | null;
    onLoadOlder?: () => void;
    onLoadNewer?: () => void;
    loadingOlder?: boolean;
    loadingNewer?: boolean;
    loading?: boolean;
    skeletonCount?: number;
    skeletonVariant?: SkeletonVariant;
    spacing?: number;
    highlightColor?: string;
    ListEmptyComponent?: FlatListProps<ItemT>['ListEmptyComponent'];
    style?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
    className?: string;
}
export declare function defaultFormatChatDate(date: Date): string;
export declare const UniChatList: <ItemT>(props: UniChatListProps<ItemT> & {
    ref?: React.Ref<UniChatListRef>;
}) => ReactElement;
//# sourceMappingURL=UniChatList.d.ts.map