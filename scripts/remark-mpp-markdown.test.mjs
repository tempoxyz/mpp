import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import remarkMppMarkdown, { resolveIncludes } from "./remark-mpp-markdown.ts";

const BLOG_POSTS = [
  {
    date: "June 17, 2026",
    description: "Install mppx",
    publishedAt: "2026-06-17",
    title: "Sessions",
    to: "/blog/sessions",
  },
];

function attribute(name, value) {
  return { name, type: "mdxJsxAttribute", value };
}

function expression(expression) {
  return {
    data: { estree: { body: [{ expression }] } },
    type: "mdxJsxAttributeValueExpression",
    value: "",
  };
}

function literal(value) {
  return { type: "Literal", value };
}

function flow(name, attributes = [], children = []) {
  return { attributes, children, name, type: "mdxJsxFlowElement" };
}

function textComponent(name, attributes = [], children = []) {
  return { attributes, children, name, type: "mdxJsxTextElement" };
}

function names(nodes) {
  return nodes.flatMap((node) => [
    ...(node.name ? [node.name] : []),
    ...(node.children ? names(node.children) : []),
  ]);
}

function transform(children) {
  const tree = { children, type: "root" };
  remarkMppMarkdown({ blogPosts: BLOG_POSTS })(tree);
  return tree;
}

function paragraph(children) {
  return { children, type: "paragraph" };
}

describe("remarkMppMarkdown", () => {
  it("renders the configured blog posts", () => {
    const [list] = transform([flow("BlogPostList")]).children;

    expect(list.type).toBe("list");
    expect(list.children).toHaveLength(BLOG_POSTS.length);
  });

  it("replaces every audited component with semantic Markdown", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            textComponent("Badge", [], [{ type: "text", value: "New" }]),
          ],
        },
        flow("BlogPostList"),
        flow("BlogIndexPage"),
        flow("LandingPage"),
        flow("ServicesPage"),
        flow(
          "Cards",
          [],
          [
            flow("Card", [
              attribute("description", "Use the API"),
              attribute("title", "Quickstart"),
              attribute("to", "/quickstart"),
            ]),
            flow("MppxCreateReferenceCard", [
              attribute("to", "/sdk/Mppx.create"),
            ]),
          ],
        ),
        flow("DownloadSvgButton", [
          attribute(
            "files",
            expression({
              elements: [literal("/logo-dark.svg"), literal("/logo-light.svg")],
              type: "ArrayExpression",
            }),
          ),
        ]),
        flow("MermaidDiagram", [
          attribute(
            "chart",
            expression({
              expressions: [],
              quasis: [{ value: { cooked: "sequenceDiagram\\nA->>B: Pay" } }],
              type: "TemplateLiteral",
            }),
          ),
        ]),
        flow(
          "PromptBlock",
          [],
          [
            {
              data: {
                estree: { body: [{ expression: literal("Build a paid API") }] },
              },
              type: "mdxFlowExpression",
              value: '"Build a paid API"',
            },
          ],
        ),
        {
          type: "paragraph",
          children: [
            textComponent("SdkBadge.GitHub", [
              attribute("repo", "tempoxyz/mpp"),
            ]),
            textComponent("SdkBadge.Maintainer", [
              attribute("href", "https://github.com/tempoxyz"),
              attribute("name", "Tempo"),
            ]),
          ],
        },
        flow(
          "Tabs",
          [],
          [
            flow(
              "Tab",
              [attribute("title", "Accounts SDK")],
              [
                {
                  type: "paragraph",
                  children: [{ type: "text", value: "Accounts example" }],
                },
              ],
            ),
            flow(
              "Tab",
              [attribute("title", "viem")],
              [
                {
                  type: "paragraph",
                  children: [{ type: "text", value: "viem example" }],
                },
              ],
            ),
          ],
        ),
      ],
    };

    remarkMppMarkdown({ blogPosts: BLOG_POSTS })(tree);

    expect(names(tree.children)).not.toEqual(
      expect.arrayContaining([
        "Badge",
        "BlogPostList",
        "Card",
        "Cards",
        "DownloadSvgButton",
        "LandingPage",
        "MermaidDiagram",
        "MppxCreateReferenceCard",
        "PromptBlock",
        "SdkBadge.GitHub",
        "SdkBadge.Maintainer",
        "Tab",
        "Tabs",
      ]),
    );
    expect(tree.children).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ lang: "mermaid", type: "code" }),
        expect.objectContaining({
          lang: "text",
          type: "code",
          value: "Build a paid API",
        }),
        expect.objectContaining({ depth: 2, type: "heading" }),
      ]),
    );
  });

  it("renders homepage navigation and generated blog metadata", () => {
    const tree = transform([flow("LandingPage")]);

    expect(tree.children).toEqual([
      {
        children: [{ type: "text", value: "Start building" }],
        depth: 2,
        type: "heading",
      },
      paragraph([
        {
          children: [{ type: "text", value: "Quickstart" }],
          type: "link",
          url: "/quickstart",
        },
        { type: "text", value: " — Accept your first payment with MPP" },
      ]),
      {
        children: [{ type: "text", value: "Latest from the blog" }],
        depth: 2,
        type: "heading",
      },
      expect.objectContaining({
        children: expect.arrayContaining([
          expect.objectContaining({ type: "listItem" }),
        ]),
        type: "list",
      }),
    ]);
  });

  it("converts cards to titled Markdown links with their descriptions", () => {
    const tree = transform([
      flow("Card", [
        attribute("description", "Start accepting payments"),
        attribute("title", "Quickstart"),
        attribute("to", "/quickstart"),
      ]),
      flow("MppxCreateReferenceCard", [attribute("to", "/sdk/Mppx.create")]),
    ]);

    expect(tree.children).toEqual([
      paragraph([
        {
          children: [{ type: "text", value: "Quickstart" }],
          type: "link",
          url: "/quickstart",
        },
        { type: "text", value: " — Start accepting payments" },
      ]),
      paragraph([
        {
          children: [{ type: "text", value: "Mppx.create reference" }],
          type: "link",
          url: "/sdk/Mppx.create",
        },
        { type: "text", value: " — Full API documentation" },
      ]),
    ]);
  });

  it("preserves every tab as a sequential subsection at the active heading level", () => {
    const tree = transform([
      {
        children: [{ type: "text", value: "Examples" }],
        depth: 2,
        type: "heading",
      },
      flow(
        "Tabs",
        [],
        [
          flow(
            "Tab",
            [attribute("title", "Accounts SDK")],
            [
              paragraph([
                textComponent(
                  "Badge",
                  [],
                  [{ type: "text", value: "Recommended" }],
                ),
              ]),
            ],
          ),
          flow(
            "Tab",
            [attribute("title", "viem")],
            [paragraph([{ type: "text", value: "Use viem." }])],
          ),
        ],
      ),
    ]);

    expect(tree.children).toEqual([
      {
        children: [{ type: "text", value: "Examples" }],
        depth: 2,
        type: "heading",
      },
      {
        children: [{ type: "text", value: "Accounts SDK" }],
        depth: 3,
        type: "heading",
      },
      paragraph([{ type: "text", value: "Recommended" }]),
      {
        children: [{ type: "text", value: "viem" }],
        depth: 3,
        type: "heading",
      },
      paragraph([{ type: "text", value: "Use viem." }]),
    ]);
  });

  it("serializes blog metadata, inline code, downloads, diagrams, and prompts", () => {
    const tree = transform([
      flow("BlogPostList"),
      flow("DownloadSvgButton", [
        attribute(
          "files",
          expression({
            elements: [literal("/logo-dark.svg"), literal("/logo-light.svg")],
            type: "ArrayExpression",
          }),
        ),
      ]),
      flow("MermaidDiagram", [
        attribute(
          "chart",
          expression({
            expressions: [],
            quasis: [{ value: { cooked: "sequenceDiagram\nA->>B: Pay" } }],
            type: "TemplateLiteral",
          }),
        ),
      ]),
      flow(
        "PromptBlock",
        [],
        [
          {
            data: {
              estree: { body: [{ expression: literal("Build a paid API") }] },
            },
            type: "mdxFlowExpression",
            value: '"Build a paid API"',
          },
        ],
      ),
    ]);

    expect(tree.children[0].children[0].children[0].children).toEqual([
      {
        children: [{ type: "text", value: "Sessions" }],
        type: "link",
        url: "/blog/sessions",
      },
    ]);
    expect(tree.children[0].children[0].children[1].children).toEqual([
      { type: "text", value: "June 17, 2026 — Install mppx" },
    ]);
    expect(tree.children[1].children).toHaveLength(2);
    expect(tree.children[2]).toMatchObject({
      lang: "mermaid",
      type: "code",
      value: "sequenceDiagram\nA->>B: Pay",
    });
    expect(tree.children[3]).toMatchObject({
      lang: "text",
      type: "code",
      value: "Build a paid API",
    });
  });

  it("renders SDK badges in text and flow contexts", () => {
    const tree = transform([
      paragraph([
        textComponent("SdkBadge.GitHub", [attribute("repo", "tempoxyz/mpp")]),
        textComponent("SdkBadge.Maintainer", [
          attribute("href", "https://github.com/tempoxyz"),
          attribute("name", "Tempo"),
        ]),
      ]),
      flow("SdkBadge.GitHub", [attribute("repo", "wevm/mppx")]),
    ]);

    expect(tree.children[0].children).toEqual([
      {
        children: [{ type: "text", value: "GitHub: tempoxyz/mpp" }],
        type: "link",
        url: "https://github.com/tempoxyz/mpp",
      },
      { type: "text", value: "Maintained by " },
      {
        children: [{ type: "text", value: "Tempo" }],
        type: "link",
        url: "https://github.com/tempoxyz",
      },
    ]);
    expect(tree.children[1]).toEqual(
      paragraph([
        {
          children: [{ type: "text", value: "GitHub: wevm/mppx" }],
          type: "link",
          url: "https://github.com/wevm/mppx",
        },
      ]),
    );
  });

  it("leaves unknown components unchanged after transforming their children", () => {
    const tree = transform([
      flow(
        "CustomWrapper",
        [],
        [flow("Tab", [], [paragraph([{ type: "text", value: "Child" }])])],
      ),
    ]);

    expect(tree.children).toEqual([
      flow(
        "CustomWrapper",
        [],
        [paragraph([{ type: "text", value: "Child" }])],
      ),
    ]);
  });

  it.each([
    [
      flow("Card", [
        attribute("title", "Quickstart"),
        attribute("to", "/quickstart"),
      ]),
    ],
    [
      flow("DownloadSvgButton", [
        attribute("files", expression({ type: "Identifier" })),
      ]),
    ],
    [
      flow("MermaidDiagram", [
        attribute("chart", expression({ type: "Identifier" })),
      ]),
    ],
    [flow("Tabs", [], [flow("Tab")])],
  ])("rejects incomplete static component data", (children) => {
    expect(() => transform(children)).toThrow(TypeError);
  });

  it("drops native layout attributes while preserving images and unknown expressions", () => {
    const src = attribute("src", "/logo.svg");
    const alt = attribute("alt", "MPP logo");
    const dynamic = attribute(
      "width",
      expression({ type: "Identifier", name: "width" }),
    );
    const tree = transform([
      flow("img", [
        src,
        alt,
        dynamic,
        attribute("className", "logo"),
        attribute(
          "style",
          expression({ type: "ObjectExpression", properties: [] }),
        ),
      ]),
    ]);
    expect(tree.children[0].attributes).toEqual([src, alt, dynamic]);
  });

  it("unwraps layout divs without flattening nested section headings", () => {
    const section = {
      children: [{ type: "text", value: "Framework mode" }],
      depth: 2,
      type: "heading",
    };
    const tree = transform([
      section,
      flow(
        "div",
        [attribute("className", "space-y-4")],
        [
          flow(
            "Tabs",
            [],
            [
              flow(
                "Tab",
                [attribute("title", "npm")],
                [paragraph([{ type: "text", value: "Install with npm." }])],
              ),
            ],
          ),
        ],
      ),
      flow("div", [attribute("className", "h-2")]),
    ]);

    expect(tree.children).toEqual([
      section,
      {
        children: [{ type: "text", value: "npm" }],
        depth: 3,
        type: "heading",
      },
      paragraph([{ type: "text", value: "Install with npm." }]),
    ]);
  });

  it("inlines included snippet files in code blocks, including inside tabs", () => {
    const code = {
      lang: "go",
      meta: "[main.go]",
      type: "code",
      value: "// [!include ~/snippets/quickstart/go/client.go]",
    };
    const [, block] = transform([
      flow("Tabs", [], [flow("Tab", [attribute("title", "Go")], [code])]),
    ]).children;

    expect(block.type).toBe("code");
    expect(block.lang).toBe("go");
    expect(block.value).toMatch(/^package main\n/);
    expect(block.value).not.toContain("[!include");
  });

  it("includes named regions and keeps markers for missing files", () => {
    const dir = mkdtempSync(join(tmpdir(), "remark-mpp-markdown-"));
    writeFileSync(
      join(dir, "example.ts"),
      "const a = 1\n// [!region b]\nconst b = 2\n// [!endregion b]\nconst c = 3\n",
    );
    const code = (value) => ({ lang: "ts", type: "code", value });

    expect(resolveIncludes(code("// [!include ~/example.ts]"), dir).value).toBe(
      "const a = 1\nconst b = 2\nconst c = 3",
    );
    expect(
      resolveIncludes(code("// [!include ~/example.ts:b]"), dir).value,
    ).toBe("const b = 2");
    expect(resolveIncludes(code("// [!include ~/missing.ts]"), dir).value).toBe(
      "// [!include ~/missing.ts]",
    );
    expect(
      resolveIncludes(code("// [!include ~/../outside.ts]"), dir).value,
    ).toBe("// [!include ~/../outside.ts]");
  });

  it("rejects missing or incomplete blog metadata", () => {
    const missing = { children: [flow("BlogPostList")], type: "root" };
    expect(() => remarkMppMarkdown()(missing)).toThrow(TypeError);

    const incomplete = { children: [flow("BlogPostList")], type: "root" };
    expect(() =>
      remarkMppMarkdown({ blogPosts: [{ title: "Missing fields" }] })(
        incomplete,
      ),
    ).toThrow(TypeError);
  });
});
