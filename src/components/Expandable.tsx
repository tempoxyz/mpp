import type { ReactNode } from "react";
import type { MarkdownRenderer } from "vocs";

/** A collapsed block that opens in place. Markdown output always shows the content. */
export function Expandable({
  children,
  summary,
}: {
  children: ReactNode;
  summary: string;
}) {
  return (
    <details className="mpp-expandable">
      <summary>{summary}</summary>
      <div className="mpp-expandable-body">{children}</div>
    </details>
  );
}

export const markdown = {
  Expandable: ((props, context) => {
    if (typeof props.summary !== "string")
      throw new TypeError("Expandable requires a static summary.");
    return [
      {
        type: "paragraph",
        children: [
          {
            type: "strong",
            children: [{ type: "text", value: props.summary }],
          },
        ],
      },
      ...context.renderChildren(),
    ];
  }) satisfies MarkdownRenderer,
};
