import { getDescendantIds } from "./tree";
import type { YarukotoNode } from "./types";

export type TreeClipboardCommand = "copyBranch" | "copyNode" | "pasteBelow" | "pasteChild";

export function copyTreeNodes(
  nodes: YarukotoNode[],
  source: YarukotoNode,
  includeChildren: boolean,
) {
  const snapshot = [{ ...source }];
  if (includeChildren) {
    const descendants = new Set(getDescendantIds(nodes, source.id));
    for (const node of nodes) {
      if (descendants.has(node.id)) snapshot.push({ ...node });
    }
  }
  return snapshot;
}

export function buildPastedNodes(
  snapshot: readonly YarukotoNode[],
  target: YarukotoNode,
  placement: "pasteBelow" | "pasteChild",
  nodes: YarukotoNode[],
): YarukotoNode[] {
  const asChild = placement === "pasteChild";
  const parentId = asChild ? target.id : target.parentId;
  const sortOrder = asChild
    ? nodes.filter((node) => node.parentId === target.id).length
    : target.sortOrder + 1;
  const ids = new Map(snapshot.map((node) => [node.id, crypto.randomUUID()]));
  const now = new Date().toISOString();
  return snapshot.map((node, index) => ({
    ...node,
    id: ids.get(node.id)!,
    parentId: index === 0 ? parentId : ids.get(node.parentId!)!,
    sortOrder: index === 0 ? sortOrder : node.sortOrder,
    startDate: null,
    dueDate: null,
    createdAt: now,
    updatedAt: now,
  }));
}
