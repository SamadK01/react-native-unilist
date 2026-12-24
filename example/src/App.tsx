import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ElevatedCard,
  HighlightedText,
  ThemeManager,
  UniChatList,
  UniList,
  useSearch,
  useSelection,
  useStreamingMessages,
  useTheme,
  type StreamableMessage,
  type UniChatListRef,
  type UniListLayout,
} from 'react-native-unilist';

type Mode = UniListLayout | 'chat';
type Row = { id: string; title: string; body: string; height: number };
type Message = StreamableMessage & { role: 'user' | 'assistant'; text: string };

const tenThousandRows: Row[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: String(index),
  title: `Fast row ${index + 1}`,
  body: 'Virtualized with stable keys, built-in state machine, and zero dependencies.',
  height: 110 + (index % 4) * 32,
}));

const initialChat: Message[] = [
  { id: '1', role: 'user', text: 'What is new in UniList v3?', createdAt: Date.now() - 86_400_000 },
  {
    id: '2',
    role: 'assistant',
    text: 'v3 adds UniChatList with prompt pinning, frame-batched streaming, BYO FlashList/LegendList adapter, and production hooks.',
    createdAt: Date.now() - 86_400_000,
  },
];

export default function App() {
  const [mode, setMode] = useState<Mode>('chat');
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);
  const chatRef = useRef<UniChatListRef>(null);
  const theme = useTheme();

  const chat = useStreamingMessages<Message>({ initialMessages: initialChat, flushIntervalMs: 32 });
  const search = useSearch<Row>({ data: tenThousandRows, searchFields: ['title', 'body'], matchMode: 'allWords', debounceMs: 150 });
  const selection = useSelection<Row>({ data: search.results, keyExtractor: (r) => r.id });

  const streamReply = useCallback(() => {
    const now = Date.now();
    chat.appendMessage({ id: `u-${now}`, role: 'user', text: 'Stream a super smooth AI response!', createdAt: now });
    const aiId = `a-${now + 1}`;
    chat.startStream({ id: aiId, role: 'assistant', text: '', createdAt: now + 1 });
    const tokens = ['Streaming', ' smoothly', ' at', ' 60fps', ' with', ' frame-batched', ' tokens', ' and', ' zero', ' scroll-fighting.'];
    tokens.forEach((token, idx) => {
      setTimeout(() => {
        chat.appendToken(aiId, token);
        if (idx === tokens.length - 1) chat.finishStream(aiId);
      }, (idx + 1) * 140);
    });
  }, [chat]);

  const renderRow = useCallback(
    (row: Row) => (
      <ElevatedCard
        cardStyle="material"
        selected={selection.isSelected(row.id)}
        onLongPress={() => selection.enterSelectionMode(row.id)}
        onPress={() => (selection.isSelectionMode ? selection.toggle(row.id) : undefined)}
        style={styles.card}
      >
        <HighlightedText text={row.title} query={search.query} style={[styles.cardTitle, { color: theme.colors.text }]} />
        <Text style={{ color: theme.colors.textSecondary }}>{row.body}</Text>
      </ElevatedCard>
    ),
    [search.query, selection, theme.colors.text, theme.colors.textSecondary]
  );

  const controls = useMemo<Mode[]>(() => ['chat', 'list', 'grid', 'masonry', 'carousel'], []);
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    ThemeManager.getInstance().setThemeType(next ? 'dark' : 'light', 'blue');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.colors.text }]}>UniList v3 Playground</Text>
          <Text style={{ color: theme.colors.textSecondary }}>
            {selection.count > 0 ? `${selection.count} selected` : 'AI chat · 10k lists · zero deps'}
          </Text>
        </View>
        <Pressable style={[styles.button, { backgroundColor: theme.colors.surface }]} onPress={toggleTheme}>
          <Text style={{ color: theme.colors.text }}>{dark ? 'Light' : 'Dark'}</Text>
        </Pressable>
      </View>

      <View style={styles.controls}>
        {controls.map((value) => (
          <Pressable
            key={value}
            onPress={() => setMode(value)}
            style={[styles.pill, { backgroundColor: mode === value ? theme.colors.primary : theme.colors.surface }]}
          >
            <Text style={{ color: mode === value ? '#fff' : theme.colors.text }}>{value}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setLoading((v) => !v)} style={[styles.pill, { backgroundColor: theme.colors.surface }]}>
          <Text style={{ color: theme.colors.text }}>{loading ? 'Hide skeleton' : 'Skeleton'}</Text>
        </Pressable>
      </View>

      {mode !== 'chat' ? (
        <TextInput
          value={search.query}
          onChangeText={search.setQuery}
          placeholder="Search 10,000 rows..."
          placeholderTextColor={theme.colors.textSecondary}
          style={[styles.searchInput, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
        />
      ) : null}

      {mode === 'chat' ? (
        <UniChatList<Message>
          ref={chatRef}
          messages={loading ? [] : chat.messages}
          loading={loading}
          isStreaming={chat.isStreaming}
          pinUserMessageToTop
          groupByDate
          showScrollToBottom
          renderMessage={(msg) => (
            <ElevatedCard
              title={msg.role === 'user' ? 'You' : 'AI'}
              cardStyle={msg.role === 'assistant' ? 'material' : 'modern'}
              style={styles.message}
            >
              <Text style={{ color: theme.colors.text }}>{msg.text}</Text>
            </ElevatedCard>
          )}
          ListFooterComponent={
            <Pressable onPress={streamReply} style={[styles.stream, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.streamText}>Stream AI reply</Text>
            </Pressable>
          }
        />
      ) : (
        <UniList<Row>
          layout={mode}
          columns={2}
          spacing={10}
          data={loading ? [] : mode === 'masonry' || mode === 'carousel' ? search.results.slice(0, 24) : search.results}
          keyExtractor={(row) => row.id}
          getItemEstimatedHeight={(row) => row.height}
          carouselAutoplay={mode === 'carousel'}
          renderItem={renderRow}
          recycleItems
          loading={loading}
          skeletonCount={6}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  title: { fontSize: 22, fontWeight: '700' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
  pill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  button: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { borderRadius: 10, borderWidth: 1, marginBottom: 10, marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 8 },
  card: { marginHorizontal: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  message: { marginHorizontal: 12 },
  stream: { alignItems: 'center', borderRadius: 12, margin: 16, padding: 12 },
  streamText: { color: '#fff', fontWeight: '700' },
});
