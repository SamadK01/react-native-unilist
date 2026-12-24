# Changelog

All notable changes to this project are documented in this file.

## 3.0.0 - 2026-12-24

### Added

- **`UniChatList` AI Chat Engine (`react-native-unilist/chat`):** Non-inverted chat list with ChatGPT/Claude-style `pinUserMessageToTop`, drag-safe RAF-coalesced streaming auto-follow, animated `"↓ N new"` jump-to-latest pill, built-in `"■ Stop generating"` floating bar (`onStopStreaming`), keyboard-aware defaults (`keyboardDismissMode="interactive"`, `automaticallyAdjustKeyboardInsets`), automatic `Today`/`Yesterday` date separators (`groupByDate`), built-in typing indicator, and `ref.scrollToMessage(id, { highlight: true })`.
- **Universal LLM Stream Consumer (`consumeAIStream` & `parseAIStreamLine`) + `useStreamingMessages<T>`:** Zero-dependency SSE & `ReadableStream` ingestion (`streamFrom`) supporting **OpenAI, Anthropic Claude (text + `thinking_delta`), Google Gemini (`parts` + `thought`), DeepSeek (`reasoning_content`), and Vercel AI SDK (`0:` / `g:`)**, plus frame-batched `appendToken`, `appendReasoning`, `upsertToolCall`, `stop()` AbortController cancellation, and deduplicated `prependHistory`.
- **Bring-Your-Own-Engine Adapter (`listComponent`):** Plug in `FlashList`, `LegendList`, or `Animated.FlatList` on both `UniList` and `UniChatList` while keeping zero runtime dependencies by default.
- **Unified `layout` Prop on `UniList`:** Switch between `'list'`, `'grid'`, `'masonry'`, and `'carousel'` in one prop.
- **Built-in Production State Machine on `UniList`:** Automatic theme-aware skeletons (`card | chat | row | grid`), error + retry view, pull-to-refresh (`onRefresh`), pagination footer spinner, `loadMoreError` retry pill, and `endReachedText`.
- **New Production Hooks & UI:** `useSelection<T>` (single/multi/range selection), `useViewability<T>` (dwell-time impressions with referentially stable callbacks), `<HighlightedText />` & `getHighlightParts`, `scrollToId(id, { highlight: true })`, and `SwipeableItem` reveal-mode + single-open-row coordination.
- **Upgraded `usePagination` & `useSearch`:** Cursor pagination (`onLoadCursor`), O(1) ID deduplication, optimistic mutations (`append`, `prepend`, `updateItem`, `removeItem`, `retry`), plus `allWords` / `fuzzy` search, `filter`, and `sort`.
- **Dual CommonJS + ESM Build & Tree-Shakeable Subpath Exports:** Added `/chat`, `/hooks`, `/cards`, `/layouts`, `/theme` exports with dual CJS+ESM TypeScript declarations for zero-crash Jest, Metro, Expo, and Web compatibility.
- **Interactive Docs Site & AI Discovery Pack:** Added `docs/` interactive site (with live browser AI Chat simulator & GitHub Pages workflow), upgraded `llms.txt` / `llms-full.txt`, and added `AGENTS.md` + `skills/react-native-unilist/SKILL.md`.

### Fixed

- Fixed `peerDependencies` to support both **React 18 (`>=18.2.0`) and React 19** on **React Native `>=0.74.0`** (previously blocked RN 0.76/0.77 and Expo SDK 52 users).
- Fixed `CarouselLayout` autoplay (previously updated dot index without scrolling slides) and upgraded snapping with drag-pause and tappable dots.
- Fixed `UniList` `chatMode` scroll-fighting during upward drag, removed faulty `autoscrollToTopThreshold` anchor jump, and stopped `animateLayout` from firing on every streamed token.
- Fixed `SectionList` spacing bug where the last item in a section always received trailing margin.
- Fixed `MasonryLayout` blank first-frame flash (synchronous `useMemo` with shortest-column height balancing) and `GridLayout` orientation/resize handling.
- Fixed `Card` and `Skeleton` ignoring dark mode from `useTheme()`, fixed `ThemeManager` `'auto'` system scheme resolution and zero-allocation `useSyncExternalStore` bindings.
- Minified published JS and stripped `.map` files from builds for a lean 37.6 kB gzipped dual CJS+ESM tarball.

## 2.0.0 - 2026-11-19

### Added

- Fabric-ready UniList v2 API with tuned virtualized windowing, skeleton loading, swipe actions, and layout transitions.
- Non-inverted AI chat mode with bottom alignment, streaming-aware auto-follow, and bidirectional pagination callbacks.
- Typed `sections` mode powered by `SectionList` with configurable sticky headers.
- NativeWind `className` forwarding and headless card composition.
- Strict generic pagination and search hooks, reactive theming, AI discovery files, Jest coverage, and GitHub Actions CI.
