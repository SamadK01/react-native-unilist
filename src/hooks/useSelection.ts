import { useCallback, useMemo, useRef, useState } from 'react';

/** Selection cardinality supported by {@link useSelection}. */
export type SelectionMode = 'single' | 'multiple';

/** Options for {@link useSelection}. */
export interface SelectionOptions<T> {
  /** Source dataset used for `selectAll`, `selectRange`, and resolving `selectedItems`. */
  data?: readonly T[];
  /** Extracts a stable ID from an item; defaults to `(item as { id?: string }).id ?? String(index)`. */
  keyExtractor?: (item: T, index: number) => string;
  /** `'multiple'` (default) or `'single'`. */
  mode?: SelectionMode;
  /** Optional pre-selected IDs. */
  initialSelectedIds?: readonly string[];
  /** Notified whenever the selection changes. */
  onChange?: (selectedIds: string[], selectedItems: T[]) => void;
}

/** State and imperative actions returned by {@link useSelection}. */
export interface SelectionResult<T> {
  /** O(1) lookup set of selected item IDs. */
  selectedIds: ReadonlySet<string>;
  /** Stable array of currently selected IDs. */
  selectedIdList: string[];
  /** Resolved selected items from `data`. */
  selectedItems: T[];
  /** Number of selected items. */
  count: number;
  /** True while selection mode is active (e.g. after long-press or when count > 0). */
  isSelectionMode: boolean;
  /** True when every item in `data` is selected. */
  isAllSelected: boolean;
  /** Checks whether `id` is currently selected. */
  isSelected: (id: string) => boolean;
  /** Toggles selection of `id`. */
  toggle: (id: string) => void;
  /** Selects `id`. */
  select: (id: string) => void;
  /** Deselects `id`. */
  deselect: (id: string) => void;
  /** Selects every item in `data` (in `'multiple'` mode). */
  selectAll: () => void;
  /** Selects all items inclusively between `fromId` and `toId` in `data`. */
  selectRange: (fromId: string, toId: string) => void;
  /** Clears all selected items. */
  clear: () => void;
  /** Enters selection mode and optionally selects an initial item (ideal for `onLongPress`). */
  enterSelectionMode: (initialId?: string) => void;
  /** Clears selection and exits selection mode. */
  exitSelectionMode: () => void;
}

function defaultKey<T>(item: T, index: number): string {
  if (item && typeof item === 'object' && 'id' in item) {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' || typeof id === 'number') return String(id);
  }
  return String(index);
}

/**
 * Single-, multi-, and range-selection hook for bulk actions in React Native lists.
 *
 * @example
 * ```tsx
 * const selection = useSelection<Email>({ data: emails, keyExtractor: e => e.id });
 * <ElevatedCard selected={selection.isSelected(email.id)}
 *   onLongPress={() => selection.enterSelectionMode(email.id)}
 *   onPress={() => selection.isSelectionMode ? selection.toggle(email.id) : open(email)} />
 * ```
 */
export function useSelection<T = unknown>({
  data = [],
  keyExtractor = defaultKey,
  mode = 'multiple',
  initialSelectedIds = [],
  onChange,
}: SelectionOptions<T> = {}): SelectionResult<T> {
  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set(initialSelectedIds));
  const [explicitMode, setExplicitMode] = useState(initialSelectedIds.length > 0);

  const dataRef = useRef(data);
  dataRef.current = data;
  const keyExtractorRef = useRef(keyExtractor);
  keyExtractorRef.current = keyExtractor;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commit = useCallback((next: Set<string>) => {
    setSelectedSet(next);
    if (onChangeRef.current) {
      const ids = Array.from(next);
      const items = dataRef.current.filter((item, idx) => next.has(keyExtractorRef.current(item, idx)));
      onChangeRef.current(ids, items);
    }
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setSelectedSet((prev) => {
        const next = new Set(mode === 'single' ? [] : prev);
        if (prev.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        if (onChangeRef.current) {
          const ids = Array.from(next);
          const items = dataRef.current.filter((item, idx) => next.has(keyExtractorRef.current(item, idx)));
          onChangeRef.current(ids, items);
        }
        return next;
      });
    },
    [mode]
  );

  const select = useCallback(
    (id: string) => {
      setSelectedSet((prev) => {
        if (prev.has(id) && (mode === 'multiple' || prev.size === 1)) return prev;
        const next = mode === 'single' ? new Set([id]) : new Set(prev).add(id);
        if (onChangeRef.current) {
          const ids = Array.from(next);
          const items = dataRef.current.filter((item, idx) => next.has(keyExtractorRef.current(item, idx)));
          onChangeRef.current(ids, items);
        }
        return next;
      });
    },
    [mode]
  );

  const deselect = useCallback((id: string) => {
    setSelectedSet((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      if (onChangeRef.current) {
        const ids = Array.from(next);
        const items = dataRef.current.filter((item, idx) => next.has(keyExtractorRef.current(item, idx)));
        onChangeRef.current(ids, items);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    if (mode === 'single') return;
    const all = new Set(dataRef.current.map((item, idx) => keyExtractorRef.current(item, idx)));
    setExplicitMode(all.size > 0);
    commit(all);
  }, [commit, mode]);

  const selectRange = useCallback(
    (fromId: string, toId: string) => {
      if (mode === 'single') {
        select(toId);
        return;
      }
      const keys = dataRef.current.map((item, idx) => keyExtractorRef.current(item, idx));
      const a = keys.indexOf(fromId);
      const b = keys.indexOf(toId);
      if (a === -1 || b === -1) return;
      const [start, end] = a <= b ? [a, b] : [b, a];
      setSelectedSet((prev) => {
        const next = new Set(prev);
        for (let i = start; i <= end; i++) {
          const k = keys[i];
          if (k !== undefined) next.add(k);
        }
        if (onChangeRef.current) {
          const ids = Array.from(next);
          const items = dataRef.current.filter((item, idx) => next.has(keyExtractorRef.current(item, idx)));
          onChangeRef.current(ids, items);
        }
        return next;
      });
    },
    [mode, select]
  );

  const clear = useCallback(() => {
    commit(new Set());
  }, [commit]);

  const enterSelectionMode = useCallback(
    (initialId?: string) => {
      setExplicitMode(true);
      if (initialId !== undefined) select(initialId);
    },
    [select]
  );

  const exitSelectionMode = useCallback(() => {
    setExplicitMode(false);
    commit(new Set());
  }, [commit]);

  const selectedIdList = useMemo(() => Array.from(selectedSet), [selectedSet]);
  const selectedItems = useMemo(
    () => data.filter((item, idx) => selectedSet.has(keyExtractor(item, idx))),
    [data, keyExtractor, selectedSet]
  );
  const isSelected = useCallback((id: string) => selectedSet.has(id), [selectedSet]);

  return {
    selectedIds: selectedSet,
    selectedIdList,
    selectedItems,
    count: selectedSet.size,
    isSelectionMode: explicitMode || selectedSet.size > 0,
    isAllSelected: data.length > 0 && selectedSet.size >= data.length,
    isSelected,
    toggle,
    select,
    deselect,
    selectAll,
    selectRange,
    clear,
    enterSelectionMode,
    exitSelectionMode,
  };
}
