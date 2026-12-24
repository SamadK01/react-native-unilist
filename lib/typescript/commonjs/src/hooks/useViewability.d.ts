import type { ViewToken, ViewabilityConfig } from 'react-native';
export interface ViewabilityOptions<T> {
    minVisiblePercent?: number;
    minDwellMs?: number;
    once?: boolean;
    keyExtractor?: (item: T, index: number) => string;
    onImpression?: (item: T, index: number) => void;
    onVisibleChange?: (visibleKeys: string[]) => void;
}
export interface ViewabilityResult<T> {
    viewabilityConfig: ViewabilityConfig;
    onViewableItemsChanged: (info: {
        viewableItems: ViewToken<T>[];
        changed: ViewToken<T>[];
    }) => void;
    resetImpressions: () => void;
    getImpressedKeys: () => ReadonlySet<string>;
}
export declare function useViewability<T>({ minVisiblePercent, minDwellMs, once, keyExtractor, onImpression, onVisibleChange, }?: ViewabilityOptions<T>): ViewabilityResult<T>;
//# sourceMappingURL=useViewability.d.ts.map