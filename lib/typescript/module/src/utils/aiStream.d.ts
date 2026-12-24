export interface AIStreamChunk {
    text?: string;
    reasoning?: string;
    done?: boolean;
}
export type AIStreamSource = ReadableStream<Uint8Array | string> | AsyncIterable<Uint8Array | string> | {
    body?: ReadableStream<Uint8Array | string> | null;
};
export interface ConsumeAIStreamOptions {
    onText?: (token: string) => void;
    onReasoning?: (token: string) => void;
    parseLine?: (line: string) => AIStreamChunk | null;
    signal?: AbortSignal;
}
export declare function parseAIStreamLine(rawLine: string): AIStreamChunk | null;
export declare function consumeAIStream(source: AIStreamSource, { onText, onReasoning, parseLine, signal }?: ConsumeAIStreamOptions): Promise<{
    text: string;
    reasoning: string;
}>;
//# sourceMappingURL=aiStream.d.ts.map