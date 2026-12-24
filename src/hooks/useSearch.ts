import { useCallback, useEffect, useMemo, useState } from 'react';
import { getHighlightParts, type HighlightPart } from '../components/HighlightedText';

/** Matching strategy used by {@link useSearch}. */
export type SearchMatchMode = 'contains' | 'allWords' | 'fuzzy';

/** Options for {@link useSearch}. @example `useSearch<Product>({ data: products, searchFields: ['name'] })` */
export interface SearchOptions<T> {
  /** Source items; results recompute when this identity changes. */
  data: readonly T[];
  /** Typed item properties included in text matching. */
  searchFields: readonly (keyof T)[];
  /** Delay before applying a new query; defaults to 300 ms. */
  debounceMs?: number;
  /** Preserves letter case while matching. */
  caseSensitive?: boolean;
  /** Text matching mode: `'contains'` (default), `'allWords'`, or `'fuzzy'` subsequence. */
  matchMode?: SearchMatchMode;
  /** Optional secondary predicate applied alongside text search. */
  filter?: (item: T) => boolean;
  /** Optional comparator applied to matched results. */
  sort?: (a: T, b: T) => number;
  /** Retained for v1/v2 compatibility. Prefer `getHighlightParts` or `<HighlightedText />` in React Native. */
  highlightResults?: boolean;
}

/** Current typed search state returned by {@link useSearch}. */
export interface SearchState<T> {
  /** The immediately entered query. */
  query: string;
  /** Filtered (and optionally sorted) items after debounce completes. */
  results: T[];
  /** True while `query` is waiting for its debounce interval. */
  loading: boolean;
  /** Compatibility alias for unmodified `results`. */
  highlightedResults: T[];
}

/** Imperative operations returned by {@link useSearch}. */
export interface SearchActions {
  /** Sets a debounced query. */
  setQuery: (query: string) => void;
  /** Clears query and synchronously restores source items. */
  clearSearch: () => void;
  /** Alias for `setQuery`. */
  search: (query: string) => void;
  /** Returns markdown-marked text when `highlightResults` is enabled (v2 compatibility). */
  highlightText: (text: string) => string;
  /** Returns structured match/non-match segments for native React Native `<Text>` rendering. */
  getHighlightParts: (text: string) => HighlightPart[];
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function fuzzyMatch(haystack: string, needle: string): boolean {
  let h = 0;
  for (let n = 0; n < needle.length; n++) {
    const ch = needle[n]!;
    h = haystack.indexOf(ch, h);
    if (h === -1) return false;
    h += 1;
  }
  return true;
}

function matchesField(candidate: string, query: string, mode: SearchMatchMode): boolean {
  if (mode === 'fuzzy') return fuzzyMatch(candidate, query);
  if (mode === 'allWords') {
    const words = query.split(/\s+/).filter(Boolean);
    return words.every((word) => candidate.includes(word));
  }
  return candidate.includes(query);
}

/**
 * Type-safe debounced local search with multi-word/fuzzy matching, filtering, sorting,
 * and structured React Native text highlight parts.
 *
 * @example
 * ```tsx
 * const search = useSearch<User>({ data: users, searchFields: ['name', 'email'], matchMode: 'allWords' });
 * ```
 */
export function useSearch<T>({
  data,
  searchFields,
  debounceMs = 300,
  caseSensitive = false,
  matchMode = 'contains',
  filter,
  sort,
  highlightResults = false,
}: SearchOptions<T>): SearchState<T> & SearchActions {
  const [query, setQueryState] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    if (debounceMs <= 0) {
      setDebouncedQuery(query);
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(query), debounceMs);
    return () => clearTimeout(timer);
  }, [debounceMs, query]);

  const results = useMemo(() => {
    const base = filter ? data.filter(filter) : [...data];
    const term = debouncedQuery.trim();
    const matched = !term
      ? base
      : (() => {
          const normalizedTerm = caseSensitive ? term : term.toLocaleLowerCase();
          return base.filter((item) =>
            searchFields.some((field) => {
              const value = item[field];
              if (value == null) return false;
              const text = String(value);
              const candidate = caseSensitive ? text : text.toLocaleLowerCase();
              return matchesField(candidate, normalizedTerm, matchMode);
            })
          );
        })();
    return sort ? [...matched].sort(sort) : matched;
  }, [caseSensitive, data, debouncedQuery, filter, matchMode, searchFields, sort]);

  const setQuery = useCallback((nextQuery: string) => setQueryState(nextQuery), []);
  const clearSearch = useCallback(() => {
    setQueryState('');
    setDebouncedQuery('');
  }, []);

  const highlightText = useCallback(
    (text: string) => {
      if (!highlightResults || !debouncedQuery.trim()) return text;
      return text.replace(new RegExp(`(${escapeRegExp(debouncedQuery)})`, caseSensitive ? 'g' : 'gi'), '**$1**');
    },
    [caseSensitive, debouncedQuery, highlightResults]
  );

  const highlightParts = useCallback(
    (text: string) => getHighlightParts(text, debouncedQuery, caseSensitive),
    [caseSensitive, debouncedQuery]
  );

  return {
    query,
    results,
    loading: query !== debouncedQuery,
    highlightedResults: results,
    setQuery,
    clearSearch,
    search: setQuery,
    highlightText,
    getHighlightParts: highlightParts,
  };
}
