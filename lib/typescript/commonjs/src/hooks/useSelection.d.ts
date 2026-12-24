export type SelectionMode = 'single' | 'multiple';
export interface SelectionOptions<T> {
    data?: readonly T[];
    keyExtractor?: (item: T, index: number) => string;
    mode?: SelectionMode;
    initialSelectedIds?: readonly string[];
    onChange?: (selectedIds: string[], selectedItems: T[]) => void;
}
export interface SelectionResult<T> {
    selectedIds: ReadonlySet<string>;
    selectedIdList: string[];
    selectedItems: T[];
    count: number;
    isSelectionMode: boolean;
    isAllSelected: boolean;
    isSelected: (id: string) => boolean;
    toggle: (id: string) => void;
    select: (id: string) => void;
    deselect: (id: string) => void;
    selectAll: () => void;
    selectRange: (fromId: string, toId: string) => void;
    clear: () => void;
    enterSelectionMode: (initialId?: string) => void;
    exitSelectionMode: () => void;
}
export declare function useSelection<T = unknown>({ data, keyExtractor, mode, initialSelectedIds, onChange, }?: SelectionOptions<T>): SelectionResult<T>;
//# sourceMappingURL=useSelection.d.ts.map