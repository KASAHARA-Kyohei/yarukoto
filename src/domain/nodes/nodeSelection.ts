import { getDescendantIds } from "./tree";
import type { FlatTreeNode, YarukotoNode } from "./types";

export function getDeleteSelectionFallback({
  deletedNodeId,
  nodes,
  oldParentId,
  visibleNodes,
}: {
  deletedNodeId: string;
  nodes: YarukotoNode[];
  oldParentId: string | null;
  visibleNodes: FlatTreeNode[];
}) {
  const deletedIds = new Set([
    deletedNodeId,
    ...getDescendantIds(nodes, deletedNodeId),
  ]);
  const index = visibleNodes.findIndex(({ node }) => node.id === deletedNodeId);
  if (index >= 0) {
    for (let i = index + 1; i < visibleNodes.length; i++) {
      const id = visibleNodes[i].node.id;
      if (!deletedIds.has(id)) return id;
    }
    if (index > 0) return visibleNodes[index - 1].node.id;
  }

  return (
    (oldParentId && !deletedIds.has(oldParentId) ? oldParentId : null) ??
    nodes.find((node) => !deletedIds.has(node.id))?.id ??
    null
  );
}
