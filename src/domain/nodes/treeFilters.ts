import type { TaskProgressInfo } from "./progress";
import type { NodePriority, NodeStatus, NodeType, YarukotoNode } from "./types";

export const TREE_PROGRESS_FILTERS = ["zero", "partial", "complete", "none"] as const;

type TreeProgressFilter = (typeof TREE_PROGRESS_FILTERS)[number];

export type TreeFilters = {
  type?: NodeType;
  status?: NodeStatus;
  priority?: NodePriority;
  progress?: TreeProgressFilter;
};

function getProgressFilter(value: number | undefined): TreeProgressFilter {
  if (value === undefined) return "none";
  if (value === 0) return "zero";
  if (value === 100) return "complete";
  return "partial";
}

export function filterTreeNodes(
  nodes: YarukotoNode[],
  filters: TreeFilters,
  progressById: ReadonlyMap<string, TaskProgressInfo>,
) {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const includedIds = new Set<string>();
  const { type, status, priority, progress } = filters;

  for (const node of nodes) {
    if (
      (type && type !== node.type) ||
      (status && status !== node.status) ||
      (priority && priority !== node.priority) ||
      (progress && progress !== getProgressFilter(progressById.get(node.id)?.value))
    ) {
      continue;
    }

    let current: YarukotoNode | undefined = node;
    while (current && !includedIds.has(current.id)) {
      includedIds.add(current.id);
      current = current.parentId ? nodesById.get(current.parentId) : undefined;
    }
  }

  return nodes.filter((node) => includedIds.has(node.id));
}
