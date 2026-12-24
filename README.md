# react-native-unilist v3

**Zero-dependency AI chat, universal LLM streaming & smart virtualized list engine for React Native & Expo.**  
Works out of the box with `FlatList` (zero native setup, Expo Go ready) — or plug in `FlashList` / `LegendList` via `listComponent` without rewriting a single screen.

[![npm version](https://img.shields.io/npm/v/react-native-unilist?color=2563eb&label=npm)](https://www.npmjs.com/package/react-native-unilist)
[![npm downloads](https://img.shields.io/npm/dm/react-native-unilist?color=16a34a)](https://www.npmjs.com/package/react-native-unilist)
[![license](https://img.shields.io/npm/l/react-native-unilist)](./LICENSE)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](#install)
[![new architecture](https://img.shields.io/badge/New%20Architecture-Fabric%20Ready-7c3aed)](#compatibility)

**[Live Interactive Docs & Playground](https://samadk01.github.io/react-native-unilist/)** · **[`llms.txt`](./llms.txt)** · **[`llms-full.txt`](./llms-full.txt)** · **[Agent Skill](./skills/react-native-unilist/SKILL.md)**

---

## Why react-native-unilist v3?

You don't have to choose between `UniList` and `FlashList` / `LegendList`. `react-native-unilist` is the **production AI-chat & feed UX engine** every React Native app ends up rewriting from scratch:

| Capability | `react-native-unilist` v3 | Plain `FlatList` | `FlashList` / `LegendList` |
| --- | --- | --- | --- |
| AI Chat streaming (no `inverted`) | `UniChatList`: ChatGPT prompt pinning, drag-safe RAF auto-follow, unread `"↓ N new"` pill, `"■ Stop generating"` bar, keyboard-aware, auto date headers | Manual | Partial / Manual |
| Universal LLM SSE & Reasoning | `useStreamingMessages().streamFrom(msg, res)`: OpenAI, Anthropic, Gemini, DeepSeek R1 thinking tokens, Vercel AI SDK, tool calls, `stop()`, 32ms frame batching | Manual | Manual |
| Bring-your-own list engine | `listComponent={FlashList}` or `LegendList` or built-in `FlatList` | `FlatList` only | Locked to engine |
| Feed state machine | Built-in `loading` skeletons (`card \| chat \| row \| grid`), `error` + retry, `loadingMore`, `loadMoreError` retry, `onRefresh` | Manual | Manual |
| Layouts in one prop | `layout="list" \| "grid" \| "masonry" \| "carousel"` | Grid only | Grid / Masonry |
| Production hooks | `usePagination` (page + cursor + O(1) dedupe), `useSearch` (fuzzy + `<HighlightedText />`), `useSelection`, `useViewability` | Manual | Manual |
| Footprint & Compatibility | **0 runtime deps**, Dual CJS + ESM, React 18 & 19, Expo Go ready | Built-in | Native / JS dep |

## Install

```sh
npm install react-native-unilist
```

No pods, no native rebuilds, no config plugins required. Dual CommonJS + ESM build works seamlessly with Expo Go, Expo Dev Clients, bare React Native, Jest, and React Native Web.

---

## 1. ChatGPT / Claude AI Chat in 20 Lines (Zero Dependencies)

`UniChatList` + `useStreamingMessages` handles every painful edge case of AI apps in React Native:

- **No `inverted` hacks** — short threads bottom-align naturally, text selection works, accessibility stays top-to-bottom.
- **1-line universal LLM streaming (`streamFrom`)** — ingests `fetch()` responses from **OpenAI, Anthropic Claude, Google Gemini, DeepSeek R1 (including `reasoning` / thinking tokens), and Vercel AI SDK** with 32ms frame batching and chunk-boundary SSE buffering.
- **ChatGPT-style prompt pinning (`pinUserMessageToTop`)** — pins newly sent user prompts near the top while the assistant streams below.
- **Zero scroll-fighting** — dragging upward immediately pauses auto-follow; scrolling back near bottom or sending a prompt resumes it.
- **Built-in `"■ Stop generating"` bar, `"↓ N new"` jump pill, automatic `"Today"` / `"Yesterday"` date separators, keyboard-aware defaults, tool-call state (`upsertToolCall`), and `ref.scrollToMessage(id, { highlight: true })`.**

```tsx
import { useRef } from 'react';
import { Text, View } from 'react-native';
import {
  UniChatList,
  useStreamingMessages,
  type StreamableMessage,
  type UniChatListRef,
} from 'react-native-unilist/chat';

type Message = StreamableMessage & { role: 'user' | 'assistant'; text: string };

export function AIChatScreen() {
  const listRef = useRef<UniChatListRef>(null);
  const chat = useStreamingMessages<Message>({ flushIntervalMs: 32 });

  async function sendPrompt(prompt: string) {
    chat.appendMessage({ id: `u-${Date.now()}`, role: 'user', text: prompt, createdAt: Date.now() });

    const response = await fetch('https://your-api.com/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });

    // Auto-parses OpenAI, Anthropic, Gemini, DeepSeek reasoning, or Vercel AI SDK streams!
    await chat.streamFrom(
      { id: `a-${Date.now()}`, role: 'assistant', text: '', createdAt: Date.now() },
      response
    );
  }

  return (
    <UniChatList<Message>
      ref={listRef}
      messages={chat.messages}
      isStreaming={chat.isStreaming}
      onStopStreaming={chat.stop}
      pinUserMessageToTop
      groupByDate
      showScrollToBottom
      onLoadOlder={loadOlderHistory}
      renderMessage={(msg) => (
        <View style={{ padding: 12 }}>
          {msg.reasoning ? <Text style={{ opacity: 0.6 }}>{msg.reasoning}</Text> : null}
          <Text>{msg.text}</Text>
        </View>
      )}
    />
  );
}
```

---

## 2. Smart Production Feeds + Plug-in FlashList / LegendList

One component covers skeletons, error retry, pull-to-refresh, footer pagination retry, swipe actions, dwell-time viewport impressions, and `scrollToId(id, { highlight: true })`:

```tsx
import { FlashList } from '@shopify/flash-list'; // optional!
import { UniList, ElevatedCard, usePagination } from 'react-native-unilist';

const pager = usePagination<Product>({
  pageSize: 20,
  keyExtractor: (p) => p.id, // O(1) deduplication across live pages
  onLoadCursor: (cursor) => api.fetchProducts({ cursor }),
});

<UniList<Product>
  listComponent={FlashList} // omit to use zero-dep built-in FlatList
  layout="grid"             // 'list' | 'grid' | 'masonry' | 'carousel'
  columns={2}
  spacing={12}
  data={pager.data}
  keyExtractor={(p) => p.id}
  loading={pager.loading && pager.data.length === 0}
  error={pager.data.length === 0 ? pager.error : null}
  onRetry={pager.retry}
  refreshing={pager.refreshing}
  onRefresh={pager.refresh}
  loadingMore={pager.loadingMore}
  loadMoreError={pager.data.length > 0 ? pager.error : null}
  onRetryLoadMore={pager.retry}
  hasMore={pager.hasMore}
  endReachedText="You're all caught up"
  onEndReached={pager.loadMore}
  onItemImpression={(product) => analytics.track('viewed', { id: product.id })}
  renderItem={(product) => <ElevatedCard title={product.name} subtitle={product.price} />}
/>
```

---

## 3. Production Hooks & Native UI Primitives

- **`useStreamingMessages<T>` + `consumeAIStream`** — Universal OpenAI / Anthropic / Gemini / DeepSeek / Vercel AI SDK streaming, `reasoning` tokens, `toolCalls` tracking, `stop()`, frame-batched `appendToken`, deduplicated `prependHistory`.
- **`usePagination<T>`** — Page **and** cursor APIs, O(1) ID deduplication, `refreshing` vs `loadingMore`, `retry()`, and optimistic `append` / `prepend` / `updateItem` / `removeItem`.
- **`useSearch<T>` + `<HighlightedText />`** — Debounced search with `'contains' | 'allWords' | 'fuzzy'`, custom `filter` & `sort`, and real native `<Text>` highlights.
- **`useSelection<T>`** — WhatsApp/Gmail-style single, multi, and range selection (`enterSelectionMode`, `toggle`, `selectAll`, `selectRange`).
- **`useViewability<T>`** — Referentially stable dwell-time impression tracking (safe for FlatList without invariance errors).
- **Theme-aware Cards, Skeletons (`card | chat | row | grid`), & `SwipeableItem`** — Full dark/light/`auto` support via `ThemeManager` & `useTheme()`, plus `headless` & NativeWind `className` forwarding.

## Tree-Shakeable Subpath Imports

```ts
import { UniChatList, useStreamingMessages, consumeAIStream } from 'react-native-unilist/chat';
import { usePagination, useSearch, useSelection, useViewability } from 'react-native-unilist/hooks';
import { ElevatedCard, Skeleton, SwipeableItem, HighlightedText } from 'react-native-unilist/cards';
import { GridLayout, MasonryLayout, CarouselLayout } from 'react-native-unilist/layouts';
import { ThemeManager, useTheme } from 'react-native-unilist/theme';
```

## AI Coding Assistant Ready

Shipped with native instructions for **Cursor, Claude Code, Antigravity, Codex, and Context7**:

- **[`llms.txt`](./llms.txt)** — compact API reference (included in the npm package).
- **[`llms-full.txt`](./llms-full.txt)** — complete copy-paste recipes for Expo, OpenAI, Anthropic, Gemini, Vercel AI SDK, and FlashList/LegendList.
- **[`AGENTS.md`](./AGENTS.md)** & **[`skills/react-native-unilist/SKILL.md`](./skills/react-native-unilist/SKILL.md)** — installable agent skill rules.

## Compatibility

- React **18.2+** and **19+**
- React Native **0.74+** (New Architecture / Fabric & Legacy Architecture)
- Expo Go, Expo Dev Clients, bare React Native, iOS, Android, and React Native Web
- Dual **CommonJS + ESM** + full strict TypeScript declarations

## License

MIT
