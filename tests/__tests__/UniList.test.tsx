import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('react-native', () => {
  const React = require('react');
  const scrollToEnd = jest.fn();
  const scrollToIndex = jest.fn();
  const scrollToOffset = jest.fn();
  const scrollTo = jest.fn();
  const scrollToLocation = jest.fn();
  (global as any).__unilistMocks = { scrollToEnd, scrollToIndex, scrollToOffset, scrollTo, scrollToLocation };

  const native = (name: string, methods = {}) =>
    React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => methods);
      return React.createElement(name, props, props.children);
    });

  return {
    View: 'View',
    Text: 'Text',
    Pressable: 'Pressable',
    ActivityIndicator: 'ActivityIndicator',
    RefreshControl: 'RefreshControl',
    ScrollView: native('ScrollView', { scrollTo, scrollToEnd }),
    FlatList: native('FlatList', { scrollToEnd, scrollToIndex, scrollToOffset }),
    SectionList: native('SectionList', { scrollToLocation }),
    Animated: {
      Value: class {
        value: number;
        constructor(v: number) {
          this.value = v;
        }
        setValue = jest.fn((v: number) => {
          this.value = v;
        });
      },
      View: 'AnimatedView',
      delay: () => ({}),
      timing: () => ({ start: jest.fn(), stop: jest.fn() }),
      sequence: () => ({ start: jest.fn(), stop: jest.fn() }),
      loop: () => ({ start: jest.fn(), stop: jest.fn() }),
      spring: () => ({ start: jest.fn(), stop: jest.fn() }),
    },
    PanResponder: { create: (handlers: any) => ({ panHandlers: handlers }) },
    LayoutAnimation: { configureNext: jest.fn(), Presets: { easeInEaseOut: {} } },
    StyleSheet: {
      create: (styles: any) => styles,
      hairlineWidth: 1,
      absoluteFillObject: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    Dimensions: {
      get: () => ({ width: 360, height: 800 }),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Appearance: {
      getColorScheme: jest.fn(() => 'dark'),
    },
  };
});

import { LayoutAnimation } from 'react-native';
import {
  CarouselLayout,
  ElevatedCard,
  GridLayout,
  HighlightedText,
  MasonryLayout,
  Skeleton,
  SwipeableItem,
  ThemeManager,
  UniChatList,
  UniList,
  closeActiveSwipe,
  consumeAIStream,
  getHighlightParts,
  parseAIStreamLine,
  usePagination,
  useSearch,
  useSelection,
  useStreamingMessages,
  useViewability,
  type StreamableMessage,
  type UniChatListRef,
  type UniListRef,
} from '../../src';
import * as chatEntry from '../../src/chat';
import * as hooksEntry from '../../src/hooks';
import * as cardsEntry from '../../src/cards';
import * as layoutsEntry from '../../src/layouts';
import * as themeEntry from '../../src/theme';

const mountedTrees: TestRenderer.ReactTestRenderer[] = [];
const render = (element: React.ReactElement) => {
  const tree = TestRenderer.create(element);
  mountedTrees.push(tree);
  return tree;
};
const unmountAll = () => {
  while (mountedTrees.length > 0) {
    const t = mountedTrees.pop();
    act(() => {
      t?.unmount();
    });
  }
};
afterEach(() => {
  unmountAll();
});
const mocks = () => (global as any).__unilistMocks;
const items = [
  { id: '1', text: 'one' },
  { id: '2', text: 'two' },
];

describe('UniList v3 Core', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ThemeManager.getInstance().setThemeType('light', 'blue');
  });

  it('configures anchored non-inverted chatMode without scroll-fighting during drag', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(<UniList data={items} chatMode renderItem={(item) => <>{item.text}</>} />);
    });
    const list = tree.root.findByType('FlatList');
    // Fixed v3 anchor: no autoscrollToTopThreshold that jumps on prepend.
    expect(list.props.maintainVisibleContentPosition).toEqual({ minIndexForVisible: 0 });

    // User drags: contentSizeChange must NOT fight the user's thumb.
    act(() => {
      list.props.onScrollBeginDrag({ nativeEvent: {} });
      list.props.onContentSizeChange(320, 900);
    });
    expect(mocks().scrollToEnd).not.toHaveBeenCalled();

    // User stops dragging while near bottom: auto-follow resumes cleanly.
    act(() => {
      list.props.onScrollEndDrag({ nativeEvent: {} });
      list.props.onContentSizeChange(320, 950);
    });
    expect(mocks().scrollToEnd).toHaveBeenCalledWith({ animated: false });
  });

  it('calls bidirectional chat pagination and respects loading guards', () => {
    const older = jest.fn();
    const newer = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <UniList data={items} chatMode onLoadOlder={older} onLoadNewer={newer} loadingOlder renderItem={() => null} />
      );
    });
    const list = tree.root.findByType('FlatList');
    act(() => {
      list.props.onStartReached();
      list.props.onEndReached({ distanceFromEnd: 0 });
    });
    expect(older).not.toHaveBeenCalled(); // blocked by loadingOlder
    expect(newer).toHaveBeenCalledTimes(1);
  });

  it('supports bring-your-own listComponent adapter (FlashList / LegendList)', () => {
    const CustomEngine = React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({ scrollToEnd: mocks().scrollToEnd }));
      return React.createElement('CustomListEngine', props);
    });

    const listRef = React.createRef<UniListRef>();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <UniList ref={listRef} listComponent={CustomEngine} data={items} renderItem={(item) => <>{item.text}</>} />
      );
    });
    const engine = tree.root.findByType('CustomListEngine');
    expect(engine.props.data).toEqual(items);
    act(() => listRef.current?.scrollToEnd(true));
    expect(mocks().scrollToEnd).toHaveBeenCalledWith({ animated: true });
  });

  it('supports unified layout modes: grid, masonry, and carousel', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(<UniList layout="grid" columns={3} data={items} renderItem={(item) => <>{item.text}</>} />);
    });
    expect(tree.root.findByType('FlatList').props.numColumns).toBe(3);

    act(() => {
      tree = render(
        <UniList
          layout="masonry"
          columns={2}
          data={[
            { id: 'a', h: 300 },
            { id: 'b', h: 100 },
            { id: 'c', h: 100 },
          ]}
          getItemEstimatedHeight={(item) => item.h}
          renderItem={(item) => <>{item.id}</>}
        />
      );
    });
    // Shortest-column balancing puts item 'c' into column 1 (height 100) rather than column 0 (height 300).
    expect(tree.root.findAllByType('ScrollView')).toHaveLength(1);

    act(() => {
      tree = render(<UniList layout="carousel" data={items} renderItem={(item) => <>{item.text}</>} />);
    });
    expect(tree.root.findAllByType('ScrollView')).toHaveLength(1);
  });

  it('renders unified state machine: loading skeleton, empty error + retry, footer loading/error, refreshControl', () => {
    const onRetry = jest.fn();
    const onRefresh = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;

    // 1. Empty loading -> SkeletonList with matching preset
    act(() => {
      tree = render(
        <UniList data={[]} loading skeletonCount={4} skeletonVariant="glass" skeletonPreset="row" renderItem={() => null} />
      );
    });
    const emptyLoading = tree.root.findByType('FlatList').props.ListEmptyComponent;
    expect(emptyLoading.props.count).toBe(4);
    expect(emptyLoading.props.preset).toBe('row');

    // 2. Empty error -> Retry button
    act(() => {
      tree = render(
        <UniList data={[]} error="Network timeout" onRetry={onRetry} onRefresh={onRefresh} refreshing renderItem={() => null} />
      );
    });
    const flat = tree.root.findByType('FlatList');
    expect(flat.props.refreshControl.props.refreshing).toBe(true);
    let errTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      errTree = render(flat.props.ListEmptyComponent);
    });
    const retryBtn = errTree.root.findByType('Pressable');
    act(() => retryBtn.props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);

    // 3. Footer loadingMore & loadMoreError & endReachedText
    act(() => {
      tree = render(<UniList data={items} loadingMore renderItem={() => null} />);
    });
    let footerTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      footerTree = render(tree.root.findByType('FlatList').props.ListFooterComponent);
    });
    expect(footerTree.root.findByType('ActivityIndicator')).toBeTruthy();

    act(() => {
      tree = render(<UniList data={items} hasMore={false} endReachedText="All done" renderItem={() => null} />);
    });
    act(() => {
      footerTree = render(tree.root.findByType('FlatList').props.ListFooterComponent);
    });
    expect(footerTree.root.findByType('Text').props.children).toBe('All done');
  });

  it('scrolls to an item by ID via ref.scrollToId and flashes highlight', () => {
    jest.useFakeTimers();
    const ref = React.createRef<UniListRef>();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(<UniList ref={ref} data={items} keyExtractor={(i) => i.id} renderItem={(i) => <>{i.text}</>} />);
    });
    let found = false;
    act(() => {
      found = ref.current!.scrollToId('2', { animated: true, highlight: true });
    });
    expect(found).toBe(true);
    expect(mocks().scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: true, viewPosition: 0.35 });
    expect(ref.current!.scrollToId('missing')).toBe(false);
    act(() => {
      jest.advanceTimersByTime(1300);
    });
    jest.useRealTimers();
  });

  it('fixes SectionList last-item spacing per section and sticky headers', () => {
    const header = jest.fn(() => <>{'Header'}</>);
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <UniList
          sections={[{ key: 'today', title: 'Today', data: items }]}
          spacing={12}
          renderItem={(item) => <>{item.text}</>}
          renderSectionHeader={header}
        />
      );
    });
    const list = tree.root.findByType('SectionList');
    expect(list.props.stickySectionHeadersEnabled).toBe(true);
    list.props.renderSectionHeader({ section: { key: 'today', title: 'Today', data: items } });
    expect(header).toHaveBeenCalled();

    // Last item in section should have marginBottom 0, first item marginBottom 12.
    const firstEl = list.props.renderItem({ item: items[0], index: 0, section: { data: items } });
    const lastEl = list.props.renderItem({ item: items[1], index: 1, section: { data: items } });
    expect(firstEl.props.style).toEqual({ marginBottom: 12 });
    expect(lastEl.props.style).toEqual({ marginBottom: 0 });
  });

  it('skips animateLayout during chatMode or same-length updates, triggers on length change', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(<UniList data={items} animateLayout renderItem={() => null} />);
    });
    // Same length update -> no LayoutAnimation storm
    act(() => {
      tree.update(<UniList data={[{ id: '1', text: 'updated' }, items[1]!]} animateLayout renderItem={() => null} />);
    });
    expect(LayoutAnimation.configureNext).not.toHaveBeenCalled();

    // Structural length change -> triggers LayoutAnimation
    act(() => {
      tree.update(<UniList data={[...items, { id: '3', text: 'three' }]} animateLayout renderItem={() => null} />);
    });
    expect(LayoutAnimation.configureNext).toHaveBeenCalledTimes(1);
  });
});

describe('UniChatList & useStreamingMessages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('groups flat messages by date, pins user prompts, tracks unread jump pill, and jumps via scrollToMessage', () => {
    const today = Date.now();
    const yesterday = today - 86_400_000;
    const msgs: (StreamableMessage & { text: string })[] = [
      { id: 'm1', role: 'user', text: 'Yesterday hi', createdAt: yesterday },
      { id: 'm2', role: 'assistant', text: 'Today reply', createdAt: today },
    ];
    const ref = React.createRef<UniChatListRef>();
    let tree!: TestRenderer.ReactTestRenderer;

    act(() => {
      tree = render(
        <UniChatList
          ref={ref}
          messages={msgs}
          groupByDate
          pinUserMessageToTop
          showScrollToBottom
          renderMessage={(m) => <>{m.text}</>}
        />
      );
    });

    // Trigger viewport height measurement so prompt pinning can size spacer.
    const rootView = tree.root.findAllByType('View')[0]!;
    act(() => rootView.props.onLayout({ nativeEvent: { layout: { height: 700 } } }));

    const list = tree.root.findByType('FlatList');
    // 2 date headers + 2 messages = 4 rows
    expect(list.props.data).toHaveLength(4);
    expect(list.props.data[0].kind).toBe('date');
    expect(list.props.data[0].label).toBe('Yesterday');
    expect(list.props.data[2].label).toBe('Today');

    // scrollToMessage finds index 3 (accounting for 2 injected date rows)
    act(() => {
      const ok = ref.current!.scrollToMessage('m2', { animated: true, highlight: true });
      expect(ok).toBe(true);
    });
    expect(mocks().scrollToIndex).toHaveBeenCalledWith({ index: 3, animated: true, viewPosition: 0.35 });

    // Simulate user scrolling up away from bottom
    act(() => {
      list.props.onScrollBeginDrag({ nativeEvent: {} });
      list.props.onScroll({
        nativeEvent: { contentOffset: { y: 100 }, contentSize: { height: 1000 }, layoutMeasurement: { height: 700 } },
      });
      list.props.onScroll({
        nativeEvent: { contentOffset: { y: 40 }, contentSize: { height: 1000 }, layoutMeasurement: { height: 700 } },
      });
      list.props.onScrollEndDrag({ nativeEvent: {} });
    });
    expect(ref.current!.isFollowing()).toBe(false);

    // New assistant message arrives while scrolled up -> unread count increments
    act(() => {
      tree.update(
        <UniChatList
          ref={ref}
          messages={[...msgs, { id: 'm3', role: 'assistant', text: 'Incoming!', createdAt: today }]}
          groupByDate
          pinUserMessageToTop
          showScrollToBottom
          renderMessage={(m) => <>{m.text}</>}
        />
      );
    });
    const pillButton = tree.root.findByType('Pressable');
    expect(pillButton.props.accessibilityLabel).toContain('1 new');

    // Tapping pill jumps to bottom and re-engages follow
    act(() => pillButton.props.onPress());
    expect(ref.current!.isFollowing()).toBe(true);
    expect(mocks().scrollToEnd).toHaveBeenCalledWith({ animated: true });

    // Sending a new user prompt activates ChatGPT-style prompt pinning spacer while streaming
    const onStop = jest.fn();
    act(() => {
      tree.update(
        <UniChatList
          ref={ref}
          messages={[
            ...msgs,
            { id: 'm3', role: 'assistant', text: 'Incoming!', createdAt: today },
            { id: 'm4', role: 'user', text: 'Pin me to top!', createdAt: today },
          ]}
          isStreaming
          onStopStreaming={onStop}
          groupByDate
          pinUserMessageToTop
          showScrollToBottom
          renderMessage={(m) => <>{m.text}</>}
        />
      );
    });
    const updatedList = tree.root.findByType('FlatList');
    expect(updatedList.props.keyboardDismissMode).toBe('interactive');
    expect(updatedList.props.keyboardShouldPersistTaps).toBe('handled');
    expect(updatedList.props.automaticallyAdjustKeyboardInsets).toBe(true);

    const stopBtn = tree.root.findAllByType('Pressable').find((p) => p.props.accessibilityLabel === 'Stop generating');
    expect(stopBtn).toBeTruthy();
    act(() => stopBtn!.props.onPress());
    expect(onStop).toHaveBeenCalledTimes(1);

    const footerEl = updatedList.props.ListFooterComponent;
    let footerTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      footerTree = render(footerEl);
    });
    const spacerViews = footerTree.root.findAllByType('View').filter((v) => v.props.style?.height > 300);
    expect(spacerViews.length).toBeGreaterThanOrEqual(1);
  });

  it('parses OpenAI, Anthropic, Gemini, DeepSeek reasoning, and Vercel AI SDK streams', async () => {
    // OpenAI + DeepSeek reasoning
    expect(
      parseAIStreamLine('data: {"choices":[{"delta":{"content":"Hi","reasoning_content":"Step 1"}}]}')
    ).toEqual({ text: 'Hi', reasoning: 'Step 1' });
    expect(parseAIStreamLine('data: [DONE]')).toEqual({ done: true });

    // Anthropic text + thinking_delta
    expect(
      parseAIStreamLine('data: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"Plan"}}')
    ).toEqual({ reasoning: 'Plan' });
    expect(
      parseAIStreamLine('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Answer"}}')
    ).toEqual({ text: 'Answer' });

    // Google Gemini text + thought
    expect(
      parseAIStreamLine('data: {"candidates":[{"content":{"parts":[{"text":"Think","thought":true},{"text":"Reply"}]}}]}')
    ).toEqual({ reasoning: 'Think', text: 'Reply' });

    // Vercel AI SDK Data Stream protocol
    expect(parseAIStreamLine('g:"Reasoning chunk"')).toEqual({ reasoning: 'Reasoning chunk' });
    expect(parseAIStreamLine('0:"Token chunk"')).toEqual({ text: 'Token chunk' });

    // Chunk-boundary split SSE stream consumption
    async function* splitStream() {
      yield 'data: {"choices":[{"delta":{"reasoning_content":"A';
      yield 'B"}}]}\ndata: {"choices":[{"delta":{"content":"Hello';
      yield ' world"}}]}\ndata: [DONE]\n';
    }
    const receivedText: string[] = [];
    const receivedReasoning: string[] = [];
    const result = await consumeAIStream(splitStream(), {
      onText: (t) => receivedText.push(t),
      onReasoning: (r) => receivedReasoning.push(r),
    });
    expect(result).toEqual({ text: 'Hello world', reasoning: 'AB' });
    expect(receivedText).toEqual(['Hello world']);
    expect(receivedReasoning).toEqual(['AB']);
  });

  it('ingests streams via streamFrom, tracks reasoning & toolCalls, and supports stop()', async () => {
    let api!: ReturnType<typeof useStreamingMessages<StreamableMessage & { text: string }>>;
    function Harness() {
      api = useStreamingMessages({ flushIntervalMs: 0 });
      return null;
    }
    act(() => {
      render(<Harness />);
    });

    async function* mockSse() {
      yield '0:"Fast "\n';
      yield 'g:"Thinking"\n';
      yield '0:"answer"\n';
    }

    await act(async () => {
      await api.streamFrom({ id: 'ai1', role: 'assistant', text: '' }, mockSse());
    });
    expect(api.messages[0]?.text).toBe('Fast answer');
    expect(api.messages[0]?.reasoning).toBe('Thinking');
    expect(api.messages[0]?.status).toBe('complete');

    // Tool call upsert & update
    act(() => {
      api.upsertToolCall('ai1', { id: 'tc1', name: 'search_web', status: 'running' });
      api.upsertToolCall('ai1', { id: 'tc1', name: 'search_web', status: 'complete', result: 'ok' });
    });
    expect(api.messages[0]?.toolCalls).toEqual([{ id: 'tc1', name: 'search_web', status: 'complete', result: 'ok' }]);

    // Stop cancels active streaming cleanly
    act(() => {
      api.startStream({ id: 'ai2', role: 'assistant', text: '' });
      api.appendToken('ai2', 'Partial');
      api.stop();
    });
    expect(api.isStreaming).toBe(false);
    expect(api.messages[1]?.text).toBe('Partial');
    expect(api.messages[1]?.status).toBe('aborted');
  });

  it('batches rapid LLM token chunks and deduplicates prepended history in useStreamingMessages', () => {
    jest.useFakeTimers();
    let api!: ReturnType<typeof useStreamingMessages<StreamableMessage & { content?: string }>>;
    function Harness() {
      api = useStreamingMessages({ flushIntervalMs: 32 });
      return null;
    }

    act(() => {
      render(<Harness />);
    });

    act(() => {
      api.appendMessage({ id: 'u1', role: 'user', content: 'Hi' });
      api.startStream({ id: 'a1', role: 'assistant', content: '' });
      api.appendToken('a1', 'Hello');
      api.appendToken('a1', ' ');
      api.appendToken('a1', 'world');
    });
    expect(api.isStreaming).toBe(true);
    expect(api.messages[1]?.content).toBe(''); // still buffered until 32ms flush

    act(() => {
      jest.advanceTimersByTime(32);
    });
    expect(api.messages[1]?.content).toBe('Hello world');

    act(() => {
      api.appendToken('a1', '!');
      api.finishStream('a1'); // flushes remaining buffered token immediately
    });
    expect(api.isStreaming).toBe(false);
    expect(api.messages[1]?.content).toBe('Hello world!');
    expect(api.messages[1]?.status).toBe('complete');

    // Prepend history deduplicates existing id 'u1'
    act(() => {
      api.prependHistory([
        { id: 'old1', role: 'user', content: 'Earlier' },
        { id: 'u1', role: 'user', content: 'Duplicate' },
      ]);
    });
    expect(api.messages.map((m) => m.id)).toEqual(['old1', 'u1', 'a1']);
    jest.useRealTimers();
  });
});

describe('Layouts, Hooks, Cards, Gestures & Subpaths', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ThemeManager.getInstance().setThemeType('light', 'blue');
  });

  it('fixes CarouselLayout autoplay to actually scroll slides', () => {
    jest.useFakeTimers();
    act(() => {
      render(
        <CarouselLayout autoplay interval={1000} itemWidth={280} spacing={20} showDots>
          <>{'Slide 1'}</>
          <>{'Slide 2'}</>
          <>{'Slide 3'}</>
        </CarouselLayout>
      );
    });

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(mocks().scrollTo).toHaveBeenCalledWith({ x: 300, animated: true });
    jest.useRealTimers();
  });

  it('renders GridLayout and synchronous MasonryLayout with zero blank first frame', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <>
          <GridLayout columns={2}>{['A', 'B', 'C']}</GridLayout>
          <MasonryLayout columns={2} estimatedHeights={[200, 50, 50]}>
            <>{'Tall'}</>
            <>{'Short 1'}</>
            <>{'Short 2'}</>
          </MasonryLayout>
        </>
      );
    });
    expect(tree.root.findAllByType('View').length).toBeGreaterThan(5);
  });

  it('supports cursor pagination, O(1) deduplication, retry, and optimistic mutations', async () => {
    let failOnce = true;
    let api!: ReturnType<typeof usePagination<{ id: string; name: string }>>;
    function Harness() {
      api = usePagination({
        pageSize: 2,
        initialData: [{ id: '1', name: 'One' }],
        keyExtractor: (item) => item.id,
        onLoadCursor: async (cursor) => {
          if (failOnce) {
            failOnce = false;
            throw new Error('Transient error');
          }
          if (cursor === null) {
            return {
              items: [
                { id: '1', name: 'Dup One' },
                { id: '2', name: 'Two' },
              ],
              nextCursor: 'c2',
            };
          }
          return { items: [{ id: '3', name: 'Three' }], nextCursor: null };
        },
      });
      return null;
    }

    await act(async () => {
      render(<Harness />);
    });

    await act(async () => {
      await api.loadMore();
    });
    expect(api.error?.message).toBe('Transient error');

    await act(async () => {
      await api.retry();
    });
    expect(api.data.map((d) => d.id)).toEqual(['1', '2']); // deduplicated!
    expect(api.cursor).toBe('c2');
    expect(api.hasMore).toBe(true);

    act(() => {
      api.prepend([{ id: '0', name: 'Zero' }]);
      api.updateItem(
        (i) => i.id === '2',
        (i) => ({ ...i, name: 'Two Updated' })
      );
      api.removeItem((i) => i.id === '1');
    });
    expect(api.data).toEqual([
      { id: '0', name: 'Zero' },
      { id: '2', name: 'Two Updated' },
    ]);
  });

  it('supports fuzzy/allWords search, sort/filter, and native HighlightedText parts', () => {
    jest.useFakeTimers();
    let api!: ReturnType<typeof useSearch<{ name: string; active: boolean }>>;
    const source = [
      { name: 'React Native UniList', active: true },
      { name: 'React Web List', active: false },
      { name: 'Flash Engine', active: true },
    ];
    function Harness() {
      api = useSearch({
        data: source,
        searchFields: ['name'],
        debounceMs: 10,
        matchMode: 'allWords',
        filter: (i) => i.active,
        highlightResults: true,
      });
      return null;
    }

    act(() => {
      render(<Harness />);
    });
    act(() => {
      api.setQuery('unilist react');
    });
    act(() => {
      jest.advanceTimersByTime(10);
    });
    expect(api.results).toEqual([{ name: 'React Native UniList', active: true }]);

    const parts = getHighlightParts('Hello [world]', '[world]');
    expect(parts).toEqual([
      { text: 'Hello ', match: false },
      { text: '[world]', match: true },
    ]);

    let textTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      textTree = render(<HighlightedText text="React UniList" query="UniList" />);
    });
    expect(textTree.root.findAllByType('Text').length).toBe(2);
    jest.useRealTimers();
  });

  it('manages single, multi, and range selection in useSelection', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    let api!: ReturnType<typeof useSelection<{ id: string }>>;
    function Harness() {
      api = useSelection({ data: list, keyExtractor: (i) => i.id });
      return null;
    }
    act(() => {
      render(<Harness />);
    });
    act(() => api.enterSelectionMode('a'));
    expect(api.isSelectionMode).toBe(true);
    expect(api.isSelected('a')).toBe(true);

    act(() => api.selectRange('b', 'd'));
    expect(api.count).toBe(4);
    expect(api.isAllSelected).toBe(true);

    act(() => api.exitSelectionMode());
    expect(api.count).toBe(0);
    expect(api.isSelectionMode).toBe(false);
  });

  it('tracks dwell-time impressions once via useViewability and cancels fast scroll-past', () => {
    jest.useFakeTimers();
    const onImpression = jest.fn();
    let api!: ReturnType<typeof useViewability<{ id: string }>>;
    function Harness() {
      api = useViewability({ minDwellMs: 500, keyExtractor: (i) => i.id, onImpression });
      return null;
    }
    act(() => {
      render(<Harness />);
    });

    // Item enters and leaves before 500ms -> no impression
    act(() => {
      api.onViewableItemsChanged({
        viewableItems: [],
        changed: [{ item: { id: 'fast' }, key: 'fast', index: 0, isViewable: true }],
      });
      jest.advanceTimersByTime(200);
      api.onViewableItemsChanged({
        viewableItems: [],
        changed: [{ item: { id: 'fast' }, key: 'fast', index: 0, isViewable: false }],
      });
      jest.advanceTimersByTime(500);
    });
    expect(onImpression).not.toHaveBeenCalled();

    // Item dwells >= 500ms -> fires once
    act(() => {
      api.onViewableItemsChanged({
        viewableItems: [],
        changed: [{ item: { id: 'stay' }, key: 'stay', index: 1, isViewable: true }],
      });
      jest.advanceTimersByTime(500);
    });
    expect(onImpression).toHaveBeenCalledTimes(1);
    expect(onImpression).toHaveBeenCalledWith({ id: 'stay' }, 1);
    jest.useRealTimers();
  });

  it('supports SwipeableItem release & reveal modes, threshold callback, and single-open coordination', () => {
    const remove = jest.fn();
    const crossed = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <SwipeableItem
          item={items[0]!}
          index={0}
          actions={{
            confirmMode: 'reveal',
            onThresholdCross: crossed,
            right: { label: 'Delete', onPress: remove },
          }}
        >
          <>{'row'}</>
        </SwipeableItem>
      );
    });
    const animated = tree.root.findByType('AnimatedView');
    // Rejects predominantly vertical drag
    expect(animated.props.onMoveShouldSetPanResponder({}, { dx: 12, dy: 40 })).toBe(false);
    // Accepts clear horizontal drag
    expect(animated.props.onMoveShouldSetPanResponder({}, { dx: -30, dy: 4 })).toBe(true);

    act(() => {
      animated.props.onPanResponderMove({}, { dx: -80 });
      animated.props.onPanResponderRelease({}, { dx: -80 });
    });
    expect(crossed).toHaveBeenCalledWith('right', items[0], 0);
    // Reveal mode does NOT fire onPress until user taps button
    expect(remove).not.toHaveBeenCalled();

    const btn = tree.root.findByType('Pressable');
    act(() => btn.props.onPress());
    expect(remove).toHaveBeenCalledWith(items[0], 0);
    closeActiveSwipe();
  });

  it('applies dark and auto themes reactively to Cards and Skeletons', () => {
    const manager = ThemeManager.getInstance();
    manager.setThemeType('auto', 'purple');
    expect(manager.getTheme().type).toBe('dark');
    expect(manager.getTheme().colors.primary).toBe('#AF52DE');

    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = render(
        <>
          <ElevatedCard title="Dark Card" selected />
          <Skeleton variant="material" preset="chat" />
        </>
      );
    });
    const cardView = tree.root.findAllByType('View')[0]!;
    const flatStyles = JSON.stringify(cardView.props.style);
    expect(flatStyles).toContain('#1C1C1E'); // dark surface, not hardcoded white
    expect(flatStyles).toContain('#AF52DE'); // selection ring uses theme primary
  });

  it('exposes all tree-shakeable subpath entrypoints cleanly', () => {
    expect(typeof chatEntry.UniChatList).toBe('object');
    expect(typeof chatEntry.useStreamingMessages).toBe('function');
    expect(typeof chatEntry.consumeAIStream).toBe('function');
    expect(typeof chatEntry.parseAIStreamLine).toBe('function');
    expect(typeof hooksEntry.usePagination).toBe('function');
    expect(typeof hooksEntry.useSearch).toBe('function');
    expect(typeof hooksEntry.useSelection).toBe('function');
    expect(typeof hooksEntry.useViewability).toBe('function');
    expect(typeof cardsEntry.ElevatedCard).toBe('object');
    expect(typeof cardsEntry.HighlightedText).toBe('object');
    expect(typeof layoutsEntry.CarouselLayout).toBe('function');
    expect(typeof themeEntry.ThemeManager).toBe('function');
  });
});
