import { type AIStreamChunk, type AIStreamSource } from '../utils/aiStream';
export interface ToolCallState {
    id: string;
    name: string;
    status: 'running' | 'complete' | 'error';
    args?: unknown;
    result?: unknown;
}
export interface StreamableMessage {
    id: string;
    role: string;
    text?: string;
    content?: string;
    reasoning?: string;
    toolCalls?: ToolCallState[];
    createdAt?: number | string | Date;
    status?: 'streaming' | 'complete' | 'aborted' | 'error';
}
export interface StreamingMessagesOptions<T extends StreamableMessage> {
    initialMessages?: readonly T[];
    textField?: 'text' | 'content';
    flushIntervalMs?: number;
    maxMessages?: number;
}
export interface StreamFromOptions {
    parseLine?: (line: string) => AIStreamChunk | null;
    signal?: AbortSignal;
}
export interface StreamingMessagesResult<T extends StreamableMessage> {
    messages: T[];
    isStreaming: boolean;
    streamingId: string | null;
    appendMessage: (message: T) => void;
    startStream: (message: T) => void;
    appendToken: (id: string, chunk: string) => void;
    appendReasoning: (id: string, chunk: string) => void;
    upsertToolCall: (id: string, call: ToolCallState) => void;
    streamFrom: (message: T, source: AIStreamSource, options?: StreamFromOptions) => Promise<{
        text: string;
        reasoning: string;
    }>;
    finishStream: (id: string, patch?: Partial<T>) => void;
    abortStream: (id: string, patch?: Partial<T>) => void;
    stop: () => void;
    prependHistory: (olderMessages: readonly T[]) => void;
    updateMessage: (id: string, updater: (message: T) => T) => void;
    removeMessage: (id: string) => void;
    setMessages: (next: readonly T[]) => void;
    flush: () => void;
    clear: () => void;
}
export declare function useStreamingMessages<T extends StreamableMessage>({ initialMessages, textField, flushIntervalMs, maxMessages, }?: StreamingMessagesOptions<T>): StreamingMessagesResult<T>;
//# sourceMappingURL=useStreamingMessages.d.ts.map