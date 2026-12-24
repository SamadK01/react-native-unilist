import { useCallback, useRef, useState } from 'react';

/** Result shape returned by cursor-based pagination loaders. */
export interface CursorPageResult<T> {
  /** Newly fetched items for the current cursor page. */
  items: readonly T[];
  /** Cursor token to request the next page, or null when finished. */
  nextCursor: string | null;
  /** Optional explicit override for `hasMore`; defaults to `nextCursor !== null`. */
  hasMore?: boolean;
}

/** Options for {@link usePagination}. Supports both page-number and cursor pagination. */
export interface PaginationOptions<T> {
  /** Expected server page size; values below one are clamped to one (default 20). */
  pageSize?: number;
  /** Already-loaded first-page items. */
  initialData?: readonly T[];
  /** Initial cursor when using cursor-based pagination. */
  initialCursor?: string | null;
  /** Optional ID extractor enabling automatic O(1) deduplication across pages and live updates. */
  keyExtractor?: (item: T) => string;
  /** Page-based loader: receives 1-based page number and returns typed items. */
  onLoadMore?: (page: number) => Promise<readonly T[]>;
  /** Cursor-based loader: receives current cursor (`null` on first/refresh page) and returns `{ items, nextCursor }`. */
  onLoadCursor?: (cursor: string | null) => Promise<CursorPageResult<T>>;
  /** Receives normalized errors from load or refresh operations. */
  onError?: (error: Error) => void;
}

/** Typed state returned by {@link usePagination}. */
export interface PaginationState<T> {
  /** Loaded items in display order. */
  data: T[];
  /** True while any load or refresh request is in flight. */
  loading: boolean;
  /** True specifically while loading the next page. */
  loadingMore: boolean;
  /** True specifically while pull-to-refresh is in flight. */
  refreshing: boolean;
  /** Most recent normalized error, if any. */
  error: Error | null;
  /** False after a short/empty page or null nextCursor is received. */
  hasMore: boolean;
  /** Latest cursor token when using cursor pagination. */
  cursor: string | null;
  /** Last successfully loaded 1-based page. */
  currentPage: number;
  /** Number of locally loaded pages. */
  totalPages: number;
  /** Number of locally loaded items. */
  totalItems: number;
}

/** Operations returned by {@link usePagination}. */
export interface PaginationActions<T> {
  /** Loads the next page or cursor; overlapping calls are ignored. */
  loadMore: () => Promise<void>;
  /** Reloads from page 1 / null cursor and replaces current data. */
  refresh: () => Promise<void>;
  /** Retries the last failed operation (refresh if empty, else loadMore). */
  retry: () => Promise<void>;
  /** Restores current `initialData` and cancels in-flight requests. */
  reset: () => void;
  /** Replaces data while preserving the generic item type. */
  setData: (data: readonly T[]) => void;
  /** Optimistically appends items (deduplicated when `keyExtractor` is supplied). */
  append: (items: readonly T[]) => void;
  /** Optimistically prepends items (deduplicated when `keyExtractor` is supplied). */
  prepend: (items: readonly T[]) => void;
  /** Optimistically updates items matching `predicate`. */
  updateItem: (predicate: (item: T) => boolean, updater: (item: T) => T) => void;
  /** Optimistically removes items matching `predicate`. */
  removeItem: (predicate: (item: T) => boolean) => void;
}

const errorFrom = (error: unknown) => (error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unknown error'));

function mergeUnique<T>(base: readonly T[], incoming: readonly T[], keyExtractor?: (item: T) => string, position: 'append' | 'prepend' = 'append'): T[] {
  if (!keyExtractor) return position === 'prepend' ? [...incoming, ...base] : [...base, ...incoming];
  const seen = new Set(base.map(keyExtractor));
  const unique: T[] = [];
  for (const item of incoming) {
    const key = keyExtractor(item);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return position === 'prepend' ? [...unique, ...base] : [...base, ...unique];
}

/**
 * Production pagination hook supporting page & cursor APIs, O(1) ID deduplication,
 * optimistic mutations, and request serialization.
 *
 * @example
 * ```tsx
 * const pager = usePagination<Product>({
 *   pageSize: 20,
 *   keyExtractor: p => p.id,
 *   onLoadCursor: cursor => api.products({ cursor }),
 * });
 * ```
 */
export function usePagination<T>({
  pageSize = 20,
  initialData = [],
  initialCursor = null,
  keyExtractor,
  onLoadMore,
  onLoadCursor,
  onError,
}: PaginationOptions<T>): PaginationState<T> & PaginationActions<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const initialDataRef = useRef(initialData);
  initialDataRef.current = initialData;
  const initialCursorRef = useRef(initialCursor);
  initialCursorRef.current = initialCursor;
  const keyExtractorRef = useRef(keyExtractor);
  keyExtractorRef.current = keyExtractor;

  const inFlight = useRef(false);
  const requestId = useRef(0);
  const lastFailedOp = useRef<'loadMore' | 'refresh'>('loadMore');

  const [state, setState] = useState<PaginationState<T>>(() => ({
    data: [...initialData],
    loading: false,
    loadingMore: false,
    refreshing: false,
    error: null,
    hasMore: true,
    cursor: initialCursor,
    currentPage: 1,
    totalPages: Math.ceil(initialData.length / safePageSize),
    totalItems: initialData.length,
  }));
  const stateRef = useRef(state);

  const commit = useCallback((next: PaginationState<T>) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const loadMore = useCallback(async () => {
    if (inFlight.current || (!onLoadMore && !onLoadCursor)) return;
    const current = stateRef.current;
    if (!current.hasMore) return;

    inFlight.current = true;
    lastFailedOp.current = 'loadMore';
    const operation = ++requestId.current;
    commit({ ...current, loading: true, loadingMore: true, error: null });

    try {
      if (onLoadCursor) {
        const result = await onLoadCursor(current.cursor);
        if (operation !== requestId.current) return;
        const previous = stateRef.current;
        const merged = mergeUnique(previous.data, result.items, keyExtractorRef.current, 'append');
        const hasMore = result.hasMore ?? result.nextCursor !== null;
        commit({
          ...previous,
          data: merged,
          loading: false,
          loadingMore: false,
          cursor: result.nextCursor,
          currentPage: result.items.length ? previous.currentPage + 1 : previous.currentPage,
          totalPages: Math.ceil(merged.length / safePageSize),
          totalItems: merged.length,
          hasMore,
        });
      } else if (onLoadMore) {
        const nextPage = current.currentPage + 1;
        const received = [...(await onLoadMore(nextPage))];
        if (operation !== requestId.current) return;
        const previous = stateRef.current;
        const merged = received.length
          ? mergeUnique(previous.data, received, keyExtractorRef.current, 'append')
          : previous.data;
        commit({
          ...previous,
          data: merged,
          loading: false,
          loadingMore: false,
          currentPage: received.length ? nextPage : previous.currentPage,
          totalPages: Math.ceil(merged.length / safePageSize),
          totalItems: merged.length,
          hasMore: received.length === safePageSize,
        });
      }
    } catch (error) {
      if (operation !== requestId.current) return;
      const normalized = errorFrom(error);
      commit({ ...stateRef.current, loading: false, loadingMore: false, error: normalized });
      onError?.(normalized);
    } finally {
      if (operation === requestId.current) inFlight.current = false;
    }
  }, [commit, onError, onLoadCursor, onLoadMore, safePageSize]);

  const refresh = useCallback(async () => {
    if (inFlight.current || (!onLoadMore && !onLoadCursor)) return;
    inFlight.current = true;
    lastFailedOp.current = 'refresh';
    const operation = ++requestId.current;
    commit({ ...stateRef.current, loading: true, refreshing: true, error: null });

    try {
      if (onLoadCursor) {
        const result = await onLoadCursor(null);
        if (operation !== requestId.current) return;
        const received = [...result.items];
        commit({
          ...stateRef.current,
          data: received,
          loading: false,
          refreshing: false,
          cursor: result.nextCursor,
          currentPage: 1,
          totalPages: Math.ceil(received.length / safePageSize),
          totalItems: received.length,
          hasMore: result.hasMore ?? result.nextCursor !== null,
        });
      } else if (onLoadMore) {
        const received = [...(await onLoadMore(1))];
        if (operation !== requestId.current) return;
        commit({
          ...stateRef.current,
          data: received,
          loading: false,
          refreshing: false,
          currentPage: 1,
          totalPages: Math.ceil(received.length / safePageSize),
          totalItems: received.length,
          hasMore: received.length === safePageSize,
        });
      }
    } catch (error) {
      if (operation !== requestId.current) return;
      const normalized = errorFrom(error);
      commit({ ...stateRef.current, loading: false, refreshing: false, error: normalized });
      onError?.(normalized);
    } finally {
      if (operation === requestId.current) inFlight.current = false;
    }
  }, [commit, onError, onLoadCursor, onLoadMore, safePageSize]);

  const retry = useCallback(async () => {
    if (lastFailedOp.current === 'refresh' || stateRef.current.data.length === 0) {
      await refresh();
    } else {
      await loadMore();
    }
  }, [loadMore, refresh]);

  const reset = useCallback(() => {
    requestId.current += 1;
    inFlight.current = false;
    const nextData = [...initialDataRef.current];
    commit({
      data: nextData,
      loading: false,
      loadingMore: false,
      refreshing: false,
      error: null,
      hasMore: true,
      cursor: initialCursorRef.current,
      currentPage: 1,
      totalPages: Math.ceil(nextData.length / safePageSize),
      totalItems: nextData.length,
    });
  }, [commit, safePageSize]);

  const setData = useCallback(
    (nextData: readonly T[]) => {
      const copy = [...nextData];
      commit({
        ...stateRef.current,
        data: copy,
        totalPages: Math.ceil(copy.length / safePageSize),
        totalItems: copy.length,
        hasMore: copy.length >= safePageSize,
      });
    },
    [commit, safePageSize]
  );

  const append = useCallback(
    (items: readonly T[]) => {
      const merged = mergeUnique(stateRef.current.data, items, keyExtractorRef.current, 'append');
      commit({
        ...stateRef.current,
        data: merged,
        totalPages: Math.ceil(merged.length / safePageSize),
        totalItems: merged.length,
      });
    },
    [commit, safePageSize]
  );

  const prepend = useCallback(
    (items: readonly T[]) => {
      const merged = mergeUnique(stateRef.current.data, items, keyExtractorRef.current, 'prepend');
      commit({
        ...stateRef.current,
        data: merged,
        totalPages: Math.ceil(merged.length / safePageSize),
        totalItems: merged.length,
      });
    },
    [commit, safePageSize]
  );

  const updateItem = useCallback(
    (predicate: (item: T) => boolean, updater: (item: T) => T) => {
      const next = stateRef.current.data.map((item) => (predicate(item) ? updater(item) : item));
      commit({ ...stateRef.current, data: next });
    },
    [commit]
  );

  const removeItem = useCallback(
    (predicate: (item: T) => boolean) => {
      const next = stateRef.current.data.filter((item) => !predicate(item));
      commit({
        ...stateRef.current,
        data: next,
        totalPages: Math.ceil(next.length / safePageSize),
        totalItems: next.length,
      });
    },
    [commit, safePageSize]
  );

  return { ...state, loadMore, refresh, retry, reset, setData, append, prepend, updateItem, removeItem };
}
