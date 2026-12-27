import type { FlatTreeNode } from "./types";

// Visible rows are in preorder. Walking backwards to each shallower depth
// skips earlier siblings, including their expanded subtrees.
export function getTreePath(rows: FlatTreeNode[], selectedId: string | null) {
  const path: number[] = [];
  let index = rows.findIndex(({ node }) => node.id === selectedId);
  if (index < 0) return path;
  let depth = rows[index].depth;
  for (; index >= 0 && depth >= 0; index--) {
    if (rows[index].depth === depth) path[depth--] = index;
  }
  return path;
}

export function isPathSegment(path: number[], row: number, column: number) {
  return path[column] < row && row <= path[column + 1];
}
