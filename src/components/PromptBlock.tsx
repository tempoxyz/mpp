import { type ComponentType, lazy } from "react";

// Keep the module importable by the Markdown exporter: Vocs UI imports virtual icons.
const Prompt = lazy(async () => {
  const { Prompt } = await import("vocs");
  return { default: Prompt };
}) as ComponentType<{ value: string }>;

/** Copyable agent prompt with Open in ChatGPT and Open in Claude actions. */
export function PromptBlock({ children }: { children: string }) {
  return <Prompt value={children} />;
}
