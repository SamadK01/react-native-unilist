import { type HighlightPart } from '../components/HighlightedText';
export type SearchMatchMode = 'contains' | 'allWords' | 'fuzzy';
export interface SearchOptions<T> {
    data: readonly T[];
    searchFields: readonly (keyof T)[];
    debounceMs?: number;
    caseSensitive?: boolean;
    matchMode?: SearchMatchMode;
    filter?: (item: T) => boolean;
    sort?: (a: T, b: T) => number;
    highlightResults?: boolean;
}
export interface SearchState<T> {
    query: string;
    results: T[];
    loading: boolean;
    highlightedResults: T[];
}
export interface SearchActions {
    setQuery: (query: string) => void;
    clearSearch: () => void;
    search: (query: string) => void;
    highlightText: (text: string) => string;
    getHighlightParts: (text: string) => HighlightPart[];
}
export declare function useSearch<T>({ data, searchFields, debounceMs, caseSensitive, matchMode, filter, sort, highlightResults, }: SearchOptions<T>): SearchState<T> & SearchActions;
//# sourceMappingURL=useSearch.d.ts.map