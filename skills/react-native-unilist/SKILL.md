---
name: react-native-unilist
description: Build zero-dependency AI chat interfaces with universal LLM streaming (OpenAI, Anthropic, Gemini, DeepSeek reasoning, Vercel AI SDK, tool calls, prompt pinning) and smart virtualized lists, grids, masonry, carousels, swipe actions, multi-select, and cursor pagination in React Native & Expo with react-native-unilist v3.
---

# react-native-unilist v3 Skill

Use this skill whenever building React Native or Expo screens with streaming AI chat, LLM reasoning/tool-call UIs, virtualized feeds, paginated catalogs, searchable/selectable lists, or swipeable rows.

## Installation

```sh
npm install react-native-unilist
```

Zero runtime dependencies. Dual CommonJS + ESM. Compatible with React 18 & 19, React Native 0.74+, Expo Go, New Architecture (Fabric), Jest, iOS, Android, and Web.

## Decision Guide

| User Goal | Recommended Import | Key Props / API |
| --- | --- | --- |
| ChatGPT / Claude / DeepSeek streaming chat | `UniChatList`, `useStreamingMessages`, `consumeAIStream` from `react-native-unilist/chat` | `streamFrom(msg, res)`, `stop()`, `appendReasoning`, `upsertToolCall`, `pinUserMessageToTop`, `onStopStreaming`, `groupByDate`, `showScrollToBottom` |
| Standard feed / product grid / masonry / carousel | `UniList` from `react-native-unilist` | `layout="list" \| "grid" \| "masonry" \| "carousel"`, `columns`, `loading`, `error`, `onRetry`, `loadingMore`, `onRefresh` |
| High-volume list needing FlashList / LegendList | `UniList` or `UniChatList` | Pass `listComponent={FlashList}` or `listComponent={LegendList}` |
| Cursor or page pagination + optimistic CRUD | `usePagination` from `react-native-unilist/hooks` | `onLoadCursor` or `onLoadMore`, `keyExtractor` (O(1) dedupe), `retry`, `append`, `prepend`, `updateItem`, `removeItem` |
| Local search + native RN text highlighting | `useSearch` + `HighlightedText` | `matchMode: 'allWords' \| 'fuzzy'`, `<HighlightedText text={...} query={search.query} />` |
| Multi-select / bulk actions | `useSelection` from `react-native-unilist/hooks` | `enterSelectionMode`, `toggle`, `selectAll`, `selectRange`, `<ElevatedCard selected={...} />` |
| Analytics / mark-as-read viewport impressions | `onItemImpression` on `UniList` or `useViewability` | `impressionMinVisiblePercent`, `impressionMinDwellMs` |

## Best Practices
- Never pass `inverted` or reversed arrays to `UniChatList`.
- Use `chat.streamFrom(msg, response)` to ingest OpenAI, Anthropic, Gemini, DeepSeek, or Vercel AI SDK SSE streams automatically with frame-batched updates and built-in `chat.stop()` cancellation.
- Always memoize `renderItem` / `renderMessage` and provide stable `keyExtractor` IDs.
- Use `ref.scrollToMessage(id, { highlight: true })` (chat) or `ref.scrollToId(id, { highlight: true })` (list) for reply jumps and search navigation.
- Prefer subpath imports (`/chat`, `/hooks`, `/cards`, `/layouts`, `/theme`) for optimal tree-shaking.
