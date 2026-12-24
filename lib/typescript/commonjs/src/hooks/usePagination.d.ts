export interface CursorPageResult<T> {
    items: readonly T[];
    nextCursor: string | null;
    hasMore?: boolean;
}
export interface PaginationOptions<T> {
    pageSize?: number;
    initialData?: readonly T[];
    initialCursor?: string | null;
    keyExtractor?: (item: T) => string;
    onLoadMore?: (page: number) => Promise<readonly T[]>;
    onLoadCursor?: (cursor: string | null) => Promise<CursorPageResult<T>>;
    onError?: (error: Error) => void;
}
export interface PaginationState<T> {
    data: T[];
    loading: boolean;
    loadingMore: boolean;
    refreshing: boolean;
    error: Error | null;
    hasMore: boolean;
    cursor: string | null;
    currentPage: number;
    totalPages: number;
    totalItems: number;
}
export interface PaginationActions<T> {
    loadMore: () => Promise<void>;
    refresh: () => Promise<void>;
    retry: () => Promise<void>;
    reset: () => void;
    setData: (data: readonly T[]) => void;
    append: (items: readonly T[]) => void;
    prepend: (items: readonly T[]) => void;
    updateItem: (predicate: (item: T) => boolean, updater: (item: T) => T) => void;
    removeItem: (predicate: (item: T) => boolean) => void;
}
export declare function usePagination<T>({ pageSize, initialData, initialCursor, keyExtractor, onLoadMore, onLoadCursor, onError, }: PaginationOptions<T>): PaginationState<T> & PaginationActions<T>;
//# sourceMappingURL=usePagination.d.ts.map