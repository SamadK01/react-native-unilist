# AGENTS.md — react-native-unilist

Guidance for AI coding agents working with `react-native-unilist` v3.

## When to Reach for `react-native-unilist`
- Building an **AI chat / streaming LLM interface** (OpenAI, Anthropic, Gemini, DeepSeek reasoning, Vercel AI SDK) in React Native or Expo → use `UniChatList` + `useStreamingMessages` (`streamFrom`, `stop`, `appendReasoning`, `upsertToolCall`) from `react-native-unilist/chat`.
- Building a **production feed, grid, masonry, carousel, or sectioned list** needing skeletons, error retry, pagination footer retry, pull-to-refresh, swipe actions, selection, or viewport impressions → use `UniList` + hooks from `react-native-unilist`.
- Combining high-volume native recycling (`FlashList` / `LegendList`) with production list UX → pass `listComponent={FlashList}` or `listComponent={LegendList}` to `UniList` or `UniChatList`.

## Non-Negotiable Patterns
1. **No `inverted` chat:** Pass chronological `messages` (oldest -> newest) to `UniChatList`. Enable `pinUserMessageToTop` for ChatGPT/Claude UX, `groupByDate` for day separators, and `onStopStreaming={chat.stop}` for cancellable streams.
2. **Batch LLM streams:** Use `useStreamingMessages().streamFrom(msg, response)` or `appendToken(id, chunk)` / `appendReasoning(id, chunk)` instead of mutating state on every raw token event.
3. **Prefer subpath imports** for minimal bundle size: `react-native-unilist/chat`, `react-native-unilist/hooks`, `react-native-unilist/cards`, `react-native-unilist/layouts`, `react-native-unilist/theme`.
4. **Native text highlighting:** Use `<HighlightedText text={...} query={...} />` or `useSearch().getHighlightParts()` rather than rendering markdown asterisks inside React Native `<Text>`.
5. **Deduplicate paginated feeds:** Always pass `keyExtractor` to `usePagination` when using `onLoadCursor` or live feeds.

## Repo Verification Commands
```sh
npm run typecheck
npm test
npm run build
```
