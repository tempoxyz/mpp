/**
 * Compares two versions of `schemas/services.ts` without running either.
 *
 * The service pull request fast lane (`scripts/service-prs.ts`) runs with a
 * write token and reads contributors' files, so it parses them and never
 * imports them.
 */
import ts from "typescript";

/** What changed between two versions of the service registry. */
export interface ServiceDiff {
  /** IDs only in the new version. */
  added: string[];
  /** IDs in both versions whose entries differ, ignoring formatting and comments. */
  changed: string[];
  /**
   * IDs in the new version whose entries hold more than literal data: calls,
   * templates with expressions, spreads, computed keys, or names other than
   * the file's top-level constants.
   */
  nonLiteral: string[];
  /** Whether anything outside the service entries changed, or either file is not a readable registry. */
  other: boolean;
  /** IDs only in the old version. */
  removed: string[];
}

interface Registry {
  /** Names of the file's top-level constants. */
  constants: Set<string>;
  /** Printed entry by service ID. */
  entries: Map<string, string>;
  /** Entry nodes by service ID. */
  nodes: Map<string, ts.ObjectLiteralExpression>;
  /** The printed file with every service entry left out. */
  outside: string;
  /** Whether the file has a `services` array with unique IDs. */
  valid: boolean;
}

const printer = ts.createPrinter({ removeComments: true });

/** The viem token helpers that `schemas/services.ts` imports. */
const TOKENS = new Set(["ousd", "pathusd", "usdc", "usdce"]);

function serviceId(node: ts.Expression): string | undefined {
  if (!ts.isObjectLiteralExpression(node)) return undefined;
  for (const property of node.properties)
    if (
      ts.isPropertyAssignment(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === "id" &&
      ts.isStringLiteral(property.initializer)
    )
      return property.initializer.text;
  return undefined;
}

/** Prints a node without its layout, so reformatting an entry changes nothing. */
function canonical(
  node: ts.Node,
  file: ts.SourceFile,
  ignore: readonly string[] = [],
): string {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    return JSON.stringify(node.text);
  if (ts.isArrayLiteralExpression(node))
    return `[${node.elements.map((element) => canonical(element, file)).join(",")}]`;
  if (ts.isObjectLiteralExpression(node))
    return `{${node.properties
      .filter(
        (property) =>
          !(property.name && ignore.includes(property.name.getText(file))),
      )
      .map((property) =>
        ts.isPropertyAssignment(property)
          ? `${JSON.stringify(property.name.getText(file).replace(/^["']|["']$/g, ""))}:${canonical(property.initializer, file)}`
          : canonical(property, file),
      )
      .join(",")}}`;
  return printer
    .printNode(ts.EmitHint.Unspecified, node, file)
    .replace(/\s+/g, " ");
}

function read(text: string, ignore: readonly string[]): Registry {
  const file = ts.createSourceFile(
    "services.ts",
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const constants = new Set<string>();
  let array: ts.ArrayLiteralExpression | undefined;
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      if (declaration.name.text === "services") {
        if (
          declaration.initializer &&
          ts.isArrayLiteralExpression(declaration.initializer)
        )
          array = declaration.initializer;
      } else if (statement.declarationList.flags & ts.NodeFlags.Const)
        constants.add(declaration.name.text);
    }
  }
  const entries = new Map<string, string>();
  const nodes = new Map<string, ts.ObjectLiteralExpression>();
  // A file that doesn't parse cleanly can't be compared reliably.
  const { parseDiagnostics } = file as unknown as {
    parseDiagnostics: readonly unknown[];
  };
  let valid = Boolean(array) && parseDiagnostics.length === 0;
  for (const element of array?.elements ?? []) {
    const id = serviceId(element);
    if (id === undefined || !ts.isObjectLiteralExpression(element)) continue;
    if (entries.has(id)) valid = false;
    entries.set(id, canonical(element, file, ignore));
    nodes.set(id, element);
  }
  // Print the file with the entries left out, so any other change shows.
  const { transformed } = ts.transform(file, [
    (context) => (root) => {
      const visit = (node: ts.Node): ts.Node =>
        node === array
          ? ts.factory.updateArrayLiteralExpression(
              array,
              array.elements.filter(
                (element) => serviceId(element) === undefined,
              ),
            )
          : ts.visitEachChild(node, visit, context);
      return ts.visitNode(root, visit) as ts.SourceFile;
    },
  ]);
  const outside = printer.printFile(transformed[0]);
  return { constants, entries, nodes, outside, valid };
}

/** Whether a node is literal data or a reference to a top-level constant. */
function literal(node: ts.Node, constants: Set<string>): boolean {
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isNumericLiteral(node) ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword
  )
    return true;
  if (ts.isIdentifier(node)) return constants.has(node.text);
  // viem token helpers, such as `ousd(4217).address`.
  if (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === "address" &&
    ts.isCallExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    TOKENS.has(node.expression.expression.text) &&
    node.expression.arguments.length === 1 &&
    ts.isNumericLiteral(node.expression.arguments[0])
  )
    return true;
  if (ts.isPrefixUnaryExpression(node))
    return (
      node.operator === ts.SyntaxKind.MinusToken &&
      ts.isNumericLiteral(node.operand)
    );
  if (ts.isArrayLiteralExpression(node))
    return node.elements.every((element) => literal(element, constants));
  if (ts.isObjectLiteralExpression(node))
    return node.properties.every(
      (property) =>
        ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
        literal(property.initializer, constants),
    );
  return false;
}

/**
 * Diffs the service entries of two versions of `schemas/services.ts`.
 * `ignore` lists top-level entry properties whose changes don't count.
 */
export function diffServices(
  before: string,
  after: string,
  ignore: readonly string[] = [],
): ServiceDiff {
  const base = read(before, ignore);
  const head = read(after, ignore);
  const added: string[] = [];
  const changed: string[] = [];
  for (const [id, entry] of head.entries) {
    const previous = base.entries.get(id);
    if (previous === undefined) added.push(id);
    else if (previous !== entry) changed.push(id);
  }
  return {
    added: added.sort(),
    changed: changed.sort(),
    nonLiteral: [...head.nodes]
      .filter(([, node]) => !literal(node, head.constants))
      .map(([id]) => id)
      .sort(),
    other: !base.valid || !head.valid || base.outside !== head.outside,
    removed: [...base.entries.keys()]
      .filter((id) => !head.entries.has(id))
      .sort(),
  };
}

/** Allow owners to delete a listing's icon only alongside its registry entry. */
export function onlyListingFiles(
  files: { filename: string; status: string }[],
  removed: string[],
): boolean {
  // GitHub's compare endpoint truncates the file list at 300.
  if (files.length >= 300) return false;
  const icons = new Set(removed.map((id) => `schemas/icons/${id}.png`));
  return (
    files.some(
      ({ filename, status }) =>
        filename === "schemas/services.ts" && status === "modified",
    ) &&
    files.every(
      ({ filename, status }) =>
        filename === "schemas/services.ts" ||
        (status === "removed" && icons.has(filename)),
    )
  );
}
