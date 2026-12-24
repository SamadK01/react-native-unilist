import { useCallback, useEffect, useRef, useState } from 'react';
import { consumeAIStream, type AIStreamChunk, type AIStreamSource } from '../utils/aiStream';

/** Status of a structured AI tool / function call attached to a message. */
export interface ToolCallState {
  /** Unique tool call ID. */
  id: string;
  /** Tool or function name (e.g. `'search_web'`, `'get_weather'`). */
  name: string;
  /** Current execution status. */
  status: 'running' | 'complete' | 'error';
  /** Optional input arguments preview. */
  args?: unknown;
  /** Optional tool output or summary. */
  result?: unknown;
}

/** Minimum shape for a streamable AI chat message (compatible with custom schemas and Vercel AI SDK). */
export interface StreamableMessage {
  /** Stable unique message ID. */
  id: string;
  /** Sender role, e.g. `'user' | 'assistant' | 'system'`. */
  role: string;
  /** Message text body (or use `content` for OpenAI/Vercel AI SDK schemas). */
  text?: string;
  /** Alternative body field for OpenAI / Anthropic / Vercel AI SDK compatibility. */
  content?: string;
  /** Optional streaming reasoning / thinking channel (DeepSeek R1, Claude, Gemini Thinking). */
  reasoning?: string;
  /** Optional structured tool-call progress badges rendered inside the assistant message. */
  toolCalls?: ToolCallState[];
  /** Optional creation timestamp used for automatic date grouping. */
  createdAt?: number | string | Date;
  /** Optional lifecycle state managed automatically during streaming. */
  status?: 'streaming' | 'complete' | 'aborted' | 'error';
}

/** Options for {@link useStreamingMessages}. */
export interface StreamingMessagesOptions<T extends StreamableMessage> {
  /** Initial chronological messages (oldest -> newest). */
  initialMessages?: readonly T[];
  /** Field updated by `appendToken`. Defaults to `'text'` unless messages use `'content'`. */
  textField?: 'text' | 'content';
  /** Minimum interval in ms between React state flushes while tokens arrive (default 32ms). Set 0 for synchronous flushes. */
  flushIntervalMs?: number;
  /** Optional cap on stored messages in memory (drops oldest messages past this limit). */
  maxMessages?: number;
}

/** Options for {@link StreamingMessagesResult.streamFrom}. */
export interface StreamFromOptions {
  /** Optional custom line parser overriding auto-detection (OpenAI/Anthropic/Gemini/Vercel AI SDK). */
  parseLine?: (line: string) => AIStreamChunk | null;
  /** Optional external AbortSignal chained with built-in `stop()`. */
  signal?: AbortSignal;
}

/** State and imperative actions returned by {@link useStreamingMessages}. */
export interface StreamingMessagesResult<T extends StreamableMessage> {
  /** Current chronological message list. */
  messages: T[];
  /** True while an assistant stream is active. */
  isStreaming: boolean;
  /** ID of the currently streaming message, or null. */
  streamingId: string | null;
  /** Appends a complete message (e.g. a newly sent user prompt). */
  appendMessage: (message: T) => void;
  /** Appends a placeholder message and marks it as actively streaming. */
  startStream: (message: T) => void;
  /** Buffers a token chunk and flushes to state at frame cadence to avoid 60Hz re-render storms. */
  appendToken: (id: string, chunk: string) => void;
  /** Buffers a thinking / reasoning chunk (DeepSeek R1, Claude, Gemini) at frame cadence. */
  appendReasoning: (id: string, chunk: string) => void;
  /** Inserts or updates a tool-call badge on an assistant message. */
  upsertToolCall: (id: string, call: ToolCallState) => void;
  /**
   * Consumes any `fetch()` Response, `ReadableStream`, or `AsyncIterable` from OpenAI, Anthropic,
   * Gemini, Vercel AI SDK, or plain text directly into `message`, with built-in `stop()` support.
   */
  streamFrom: (message: T, source: AIStreamSource, options?: StreamFromOptions) => Promise<{ text: string; reasoning: string }>;
  /** Immediately flushes pending tokens and marks the message complete. */
  finishStream: (id: string, patch?: Partial<T>) => void;
  /** Immediately flushes pending tokens and marks the stream aborted. */
  abortStream: (id: string, patch?: Partial<T>) => void;
  /** Cancels the currently active `streamFrom` request (if any) and marks the active message aborted. */
  stop: () => void;
  /** Prepends older paginated history while deduplicating by `id`. */
  prependHistory: (olderMessages: readonly T[]) => void;
  /** Immutably updates a single message by ID. */
  updateMessage: (id: string, updater: (message: T) => T) => void;
  /** Removes a message by ID. */
  removeMessage: (id: string) => void;
  /** Replaces the entire message array. */
  setMessages: (next: readonly T[]) => void;
  /** Forces an immediate flush of any buffered tokens. */
  flush: () => void;
  /** Resets messages and cancels any pending stream buffers. */
  clear: () => void;
}

/**
 * High-throughput, frame-batched AI message state hook for streaming LLM responses
 * (OpenAI, Anthropic, Gemini, Vercel AI SDK) with reasoning tokens, tool-call tracking,
 * universal SSE ingestion, and instant `stop()`.
 *
 * @example
 * ```tsx
 * const chat = useStreamingMessages<ChatMessage>();
 * await chat.streamFrom({ id: 'a1', role: 'assistant', text: '' }, await fetch('/api/chat', ...));
 * ```
 */
export function useStreamingMessages<T extends StreamableMessage>({
  initialMessages = [],
  textField,
  flushIntervalMs = 32,
  maxMessages,
}: StreamingMessagesOptions<T> = {}): StreamingMessagesResult<T> {
  const [messages, setMessagesState] = useState<T[]>(() => [...initialMessages]);
  const [streamingId, setStreamingId] = useState<string | null>(null);

  const streamingIdRef = useRef<string | null>(null);
  streamingIdRef.current = streamingId;

  const textBuffersRef = useRef<Map<string, string>>(new Map());
  const reasoningBuffersRef = useRef<Map<string, string>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textFieldRef = useRef(textField);
  textFieldRef.current = textField;
  const maxRef = useRef(maxMessages);
  maxRef.current = maxMessages;

  const trim = useCallback((list: T[]): T[] => {
    const cap = maxRef.current;
    return cap && cap > 0 && list.length > cap ? list.slice(list.length - cap) : list;
  }, []);

  const applyPendingBuffers = useCallback(
    (current: T[], textBuffers: Map<string, string>, reasoningBuffers: Map<string, string>): T[] => {
      if (textBuffers.size === 0 && reasoningBuffers.size === 0) return current;
      let changed = false;
      const next = current.map((msg) => {
        const pendingText = textBuffers.get(msg.id);
        const pendingReasoning = reasoningBuffers.get(msg.id);
        if (!pendingText && !pendingReasoning) return msg;
        changed = true;
        const patch: Record<string, unknown> = {};
        if (pendingText) {
          const field = textFieldRef.current ?? (msg.content !== undefined && msg.text === undefined ? 'content' : 'text');
          const existing = typeof msg[field] === 'string' ? (msg[field] as string) : '';
          patch[field] = existing + pendingText;
        }
        if (pendingReasoning) {
          patch.reasoning = (msg.reasoning ?? '') + pendingReasoning;
        }
        return { ...msg, ...patch };
      });
      return changed ? next : current;
    },
    []
  );

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (textBuffersRef.current.size === 0 && reasoningBuffersRef.current.size === 0) return;
    const textSnap = new Map(textBuffersRef.current);
    const reasoningSnap = new Map(reasoningBuffersRef.current);
    textBuffersRef.current.clear();
    reasoningBuffersRef.current.clear();
    setMessagesState((current) => applyPendingBuffers(current, textSnap, reasoningSnap));
  }, [applyPendingBuffers]);

  const scheduleFlush = useCallback(() => {
    if (flushIntervalMs <= 0) {
      flush();
      return;
    }
    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flush();
      }, flushIntervalMs);
    }
  }, [flush, flushIntervalMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      abortControllerRef.current?.abort();
    };
  }, []);

  const appendMessage = useCallback(
    (message: T) => {
      flush();
      setMessagesState((current) => {
        if (current.some((m) => m.id === message.id)) {
          return current.map((m) => (m.id === message.id ? message : m));
        }
        return trim([...current, message]);
      });
    },
    [flush, trim]
  );

  const startStream = useCallback(
    (message: T) => {
      flush();
      const streamingMessage: T = { ...message, status: 'streaming' };
      streamingIdRef.current = message.id;
      setStreamingId(message.id);
      setMessagesState((current) => trim([...current, streamingMessage]));
    },
    [flush, trim]
  );

  const appendToken = useCallback(
    (id: string, chunk: string) => {
      if (!chunk) return;
      textBuffersRef.current.set(id, (textBuffersRef.current.get(id) ?? '') + chunk);
      scheduleFlush();
    },
    [scheduleFlush]
  );

  const appendReasoning = useCallback(
    (id: string, chunk: string) => {
      if (!chunk) return;
      reasoningBuffersRef.current.set(id, (reasoningBuffersRef.current.get(id) ?? '') + chunk);
      scheduleFlush();
    },
    [scheduleFlush]
  );

  const upsertToolCall = useCallback(
    (id: string, call: ToolCallState) => {
      flush();
      setMessagesState((current) =>
        current.map((msg) => {
          if (msg.id !== id) return msg;
          const existing = msg.toolCalls ?? [];
          const idx = existing.findIndex((t) => t.id === call.id);
          const nextTools =
            idx >= 0 ? existing.map((t, i) => (i === idx ? { ...t, ...call } : t)) : [...existing, call];
          return { ...msg, toolCalls: nextTools };
        })
      );
    },
    [flush]
  );

  const completeStream = useCallback(
    (id: string, status: 'complete' | 'aborted' | 'error', patch?: Partial<T>) => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const textSnap = new Map(textBuffersRef.current);
      const reasoningSnap = new Map(reasoningBuffersRef.current);
      textBuffersRef.current.clear();
      reasoningBuffersRef.current.clear();
      if (streamingIdRef.current === id) streamingIdRef.current = null;
      setStreamingId((prev) => (prev === id ? null : prev));
      setMessagesState((current) => {
        const flushed = applyPendingBuffers(current, textSnap, reasoningSnap);
        return flushed.map((msg) => (msg.id === id ? { ...msg, ...patch, status } : msg));
      });
    },
    [applyPendingBuffers]
  );

  const finishStream = useCallback((id: string, patch?: Partial<T>) => completeStream(id, 'complete', patch), [completeStream]);
  const abortStream = useCallback((id: string, patch?: Partial<T>) => completeStream(id, 'aborted', patch), [completeStream]);

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    const activeId = streamingIdRef.current;
    if (activeId) abortStream(activeId);
  }, [abortStream]);

  const streamFrom = useCallback(
    async (message: T, source: AIStreamSource, options?: StreamFromOptions) => {
      abortControllerRef.current?.abort();
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      abortControllerRef.current = controller;

      const onExternalAbort = () => controller?.abort();
      options?.signal?.addEventListener?.('abort', onExternalAbort);

      startStream(message);
      try {
        const result = await consumeAIStream(source, {
          parseLine: options?.parseLine,
          signal: controller?.signal ?? options?.signal,
          onText: (chunk) => appendToken(message.id, chunk),
          onReasoning: (chunk) => appendReasoning(message.id, chunk),
        });
        if (controller?.signal.aborted || options?.signal?.aborted) {
          abortStream(message.id);
        } else {
          finishStream(message.id);
        }
        return result;
      } catch (err) {
        if (controller?.signal.aborted || options?.signal?.aborted) {
          abortStream(message.id);
          return { text: '', reasoning: '' };
        }
        completeStream(message.id, 'error');
        throw err;
      } finally {
        options?.signal?.removeEventListener?.('abort', onExternalAbort);
        if (abortControllerRef.current === controller) abortControllerRef.current = null;
      }
    },
    [abortStream, appendReasoning, appendToken, completeStream, finishStream, startStream]
  );

  const prependHistory = useCallback(
    (olderMessages: readonly T[]) => {
      if (!olderMessages.length) return;
      setMessagesState((current) => {
        const existingIds = new Set(current.map((m) => m.id));
        const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m.id));
        if (!uniqueOlder.length) return current;
        return trim([...uniqueOlder, ...current]);
      });
    },
    [trim]
  );

  const updateMessage = useCallback((id: string, updater: (message: T) => T) => {
    setMessagesState((current) => current.map((m) => (m.id === id ? updater(m) : m)));
  }, []);

  const removeMessage = useCallback((id: string) => {
    textBuffersRef.current.delete(id);
    reasoningBuffersRef.current.delete(id);
    if (streamingIdRef.current === id) streamingIdRef.current = null;
    setStreamingId((prev) => (prev === id ? null : prev));
    setMessagesState((current) => current.filter((m) => m.id !== id));
  }, []);

  const setMessages = useCallback(
    (next: readonly T[]) => {
      textBuffersRef.current.clear();
      reasoningBuffersRef.current.clear();
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setMessagesState(trim([...next]));
    },
    [trim]
  );

  const clear = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    textBuffersRef.current.clear();
    reasoningBuffersRef.current.clear();
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamingIdRef.current = null;
    setStreamingId(null);
    setMessagesState([]);
  }, []);

  return {
    messages,
    isStreaming: streamingId !== null,
    streamingId,
    appendMessage,
    startStream,
    appendToken,
    appendReasoning,
    upsertToolCall,
    streamFrom,
    finishStream,
    abortStream,
    stop,
    prependHistory,
    updateMessage,
    removeMessage,
    setMessages,
    flush,
    clear,
  };
}
