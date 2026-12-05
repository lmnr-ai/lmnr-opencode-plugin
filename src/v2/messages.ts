// LLM spans carry OpenCode V2's own message shape (`@opencode/ai`) as is.
import type { SessionContextHook } from "./types";

export type Message = SessionContextHook["messages"][number];
type Part = Message["content"][number];
export type ToolCall = Extract<Part, { type: "tool-call" }>;

// The system prompt rides as V2's own `system` message.
export const requestMessages = (
  system: SessionContextHook["system"],
  messages: readonly Message[],
): Message[] => [
  ...(system.length > 0 ? [{ role: "system" as const, content: system }] : []),
  ...messages,
];

// Provider metadata OpenCode attaches to a part (e.g. OpenAI item ids and
// encrypted reasoning). OpenCode replays it in the next request's history,
// so the response carries it too to keep both sides identical.
export interface PartState {
  text: string;
  state?: Record<string, unknown> | undefined;
}

const withMetadata = <P extends object>(part: P, state: PartState["state"]) =>
  state ? { ...part, providerMetadata: state } : part;

export const responseMessages = (
  text: readonly PartState[],
  reasoning: readonly PartState[],
  toolCalls: readonly ToolCall[],
): Message[] => {
  // OpenAI streams reasoning with empty text; the part still matters for replay.
  const content = [
    ...reasoning
      .filter((r) => r.text.length > 0 || r.state)
      .map((r) => withMetadata({ type: "reasoning" as const, text: r.text }, r.state)),
    ...text
      .filter((t) => t.text.length > 0)
      .map((t) => withMetadata({ type: "text" as const, text: t.text }, t.state)),
    ...toolCalls,
  ] as Part[];
  return content.length > 0 ? [{ role: "assistant", content }] : [];
};
