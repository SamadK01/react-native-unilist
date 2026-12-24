/** Parsed incremental event emitted by {@link parseAIStreamLine} and {@link consumeAIStream}. */
export interface AIStreamChunk {
  /** Incremental assistant text token(s). */
  text?: string;
  /** Incremental reasoning / thinking token(s) (DeepSeek R1, Claude Extended Thinking, Gemini Thinking). */
  reasoning?: string;
  /** True when the upstream provider signaled stream completion (e.g. `[DONE]`). */
  done?: boolean;
}

/** Supported input stream shapes accepted by {@link consumeAIStream}. */
export type AIStreamSource =
  | ReadableStream<Uint8Array | string>
  | AsyncIterable<Uint8Array | string>
  | { body?: ReadableStream<Uint8Array | string> | null };

/** Options for {@link consumeAIStream}. */
export interface ConsumeAIStreamOptions {
  /** Called with each incremental assistant text delta. */
  onText?: (token: string) => void;
  /** Called with each incremental thinking / reasoning delta. */
  onReasoning?: (token: string) => void;
  /** Optional raw line/chunk transformer for custom backend protocols. */
  parseLine?: (line: string) => AIStreamChunk | null;
  /** Optional AbortSignal to stop reading cleanly. */
  signal?: AbortSignal;
}

function decodeBytes(chunk: Uint8Array | string): string {
  if (typeof chunk === 'string') return chunk;
  if (typeof TextDecoder === 'function') {
    return new TextDecoder().decode(chunk, { stream: true });
  }
  let out = '';
  for (let i = 0; i < chunk.length; i++) {
    out += String.fromCharCode(chunk[i] ?? 0);
  }
  return out;
}

/**
 * Zero-dependency universal line parser for major LLM streaming protocols:
 * - OpenAI / Groq / Together / DeepSeek SSE (`choices[0].delta.content` & `reasoning_content`)
 * - Anthropic Claude SSE (`content_block_delta` text & `thinking_delta`)
 * - Google Gemini SSE (`candidates[0].content.parts[i].text` & `thought`)
 * - Vercel AI SDK Data Stream (`0:"token"`, `g:"reasoning"`)
 * - Plain text / raw NDJSON lines
 */
export function parseAIStreamLine(rawLine: string): AIStreamChunk | null {
  const line = rawLine.trim();
  if (!line || line.startsWith(':') || line.startsWith('event:')) return null;

  // Vercel AI SDK Data Stream Protocol: `0:"text"` or `g:"reasoning"`
  if ((line.startsWith('0:') || line.startsWith('g:')) && line.length > 2) {
    try {
      const value = JSON.parse(line.slice(2));
      if (typeof value === 'string') {
        return line.startsWith('g:') ? { reasoning: value } : { text: value };
      }
    } catch {
      // fall through
    }
  }

  const payload = line.startsWith('data:') ? line.slice(5).trim() : line;
  if (!payload) return null;
  if (payload === '[DONE]') return { done: true };

  if (payload.startsWith('{')) {
    try {
      const json = JSON.parse(payload) as Record<string, any>;

      // OpenAI / DeepSeek / OpenRouter / Groq chat completion delta
      const delta = json.choices?.[0]?.delta;
      if (delta && typeof delta === 'object') {
        const text = typeof delta.content === 'string' ? delta.content : undefined;
        const reasoning =
          typeof delta.reasoning_content === 'string'
            ? delta.reasoning_content
            : typeof delta.reasoning === 'string'
              ? delta.reasoning
              : undefined;
        if (text || reasoning) return { text, reasoning };
        if (json.choices?.[0]?.finish_reason) return { done: true };
        return null;
      }

      // Anthropic Messages SSE (`content_block_delta`)
      if (json.type === 'content_block_delta' && json.delta) {
        if (json.delta.type === 'text_delta' && typeof json.delta.text === 'string') {
          return { text: json.delta.text };
        }
        if (json.delta.type === 'thinking_delta' && typeof json.delta.thinking === 'string') {
          return { reasoning: json.delta.thinking };
        }
        return null;
      }
      if (json.type === 'message_stop') return { done: true };

      // Google Gemini SSE (`candidates[0].content.parts`)
      const parts = json.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        let text = '';
        let reasoning = '';
        for (const part of parts) {
          if (typeof part?.text !== 'string') continue;
          if (part.thought) reasoning += part.text;
          else text += part.text;
        }
        if (text || reasoning) {
          return { text: text || undefined, reasoning: reasoning || undefined };
        }
        return null;
      }

      // Generic JSON `{ text }`, `{ token }`, `{ delta }`, or `{ content }`
      const genericText =
        typeof json.text === 'string'
          ? json.text
          : typeof json.token === 'string'
            ? json.token
            : typeof json.delta === 'string'
              ? json.delta
              : typeof json.content === 'string'
                ? json.content
                : undefined;
      const genericReasoning = typeof json.reasoning === 'string' ? json.reasoning : undefined;
      if (genericText || genericReasoning) return { text: genericText, reasoning: genericReasoning };
      return null;
    } catch {
      return null;
    }
  }

  // Raw non-SSE plain text chunk
  if (!line.startsWith('data:')) return { text: rawLine };
  return null;
}

function isReadableStream(value: unknown): value is ReadableStream<Uint8Array | string> {
  return Boolean(value && typeof (value as ReadableStream).getReader === 'function');
}

function isAsyncIterable(value: unknown): value is AsyncIterable<Uint8Array | string> {
  return Boolean(value && typeof (value as AsyncIterable<unknown>)[Symbol.asyncIterator] === 'function');
}

/**
 * Consumes a `fetch()` Response, `ReadableStream`, or `AsyncIterable` from OpenAI, Anthropic,
 * Gemini, Vercel AI SDK, or plain-text streams with proper chunk-boundary line buffering.
 */
export async function consumeAIStream(
  source: AIStreamSource,
  { onText, onReasoning, parseLine = parseAIStreamLine, signal }: ConsumeAIStreamOptions = {}
): Promise<{ text: string; reasoning: string }> {
  const stream =
    source && typeof source === 'object' && 'body' in source && source.body ? source.body : source;

  let fullText = '';
  let fullReasoning = '';
  let lineBuffer = '';
  let isStructuredStream = false;

  const emit = (chunk: AIStreamChunk | null): boolean => {
    if (!chunk) return false;
    if (chunk.text) {
      fullText += chunk.text;
      onText?.(chunk.text);
    }
    if (chunk.reasoning) {
      fullReasoning += chunk.reasoning;
      onReasoning?.(chunk.reasoning);
    }
    return Boolean(chunk.done);
  };

  const processRaw = (raw: string): boolean => {
    if (!raw) return false;
    if (!isStructuredStream && (raw.includes('data:') || raw.includes('\n') || raw.startsWith('0:') || raw.startsWith('g:') || raw.trimStart().startsWith('{'))) {
      isStructuredStream = true;
    }
    if (!isStructuredStream) {
      return emit({ text: raw });
    }
    lineBuffer += raw;
    const lines = lineBuffer.split(/\r?\n/);
    lineBuffer = lines.pop() ?? '';
    for (const line of lines) {
      if (emit(parseLine(line))) return true;
    }
    return false;
  };

  if (isReadableStream(stream)) {
    const reader = stream.getReader();
    try {
      while (true) {
        if (signal?.aborted) {
          await reader.cancel().catch(() => {});
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value !== undefined && processRaw(decodeBytes(value))) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    } finally {
      reader.releaseLock();
    }
  } else if (isAsyncIterable(stream)) {
    for await (const value of stream) {
      if (signal?.aborted) break;
      if (processRaw(decodeBytes(value))) break;
    }
  }

  if (!signal?.aborted && lineBuffer.trim()) {
    emit(parseLine(lineBuffer));
  }

  return { text: fullText, reasoning: fullReasoning };
}
