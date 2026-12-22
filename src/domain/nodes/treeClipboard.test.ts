import { describe, expect, it } from "vitest";
import { buildPastedNodes, copyTreeNodes } from "./treeClipboard";
import type { YarukotoNode } from "./types";

function node(id: string, parentId: string | null, sortOrder = 0): YarukotoNode {
  return {
    id, parentId, sortOrder, title: id, type: "Task", priority: "high",
    status: "Done", memo: "memo", startDate: "2026-01-01", dueDate: "2026-01-02",
    createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z",
  };
}

describe("tree clipboard", () => {
  const source = { ...node("group", "project"), type: "Group" as const };
  const target = node("target", "other", 2);
  const nodes = [
    node("grandchild", "first"), source, node("second", source.id, 1),
    node("first", source.id), target, node("existing", target.id),
  ];

  it("rebuilds nested parents across projects and preserves sibling order", () => {
    const snapshot = copyTreeNodes(nodes, source, true);
    const pasted = buildPastedNodes(snapshot, target, "pasteBelow", nodes);
    const [root, grandchild, second, first] = pasted;
    expect(pasted).toHaveLength(4);
    expect(root).toMatchObject({ parentId: "other", sortOrder: 3, type: "Group" });
    expect(first).toMatchObject({ parentId: root.id, sortOrder: 0 });
    expect(second).toMatchObject({ parentId: root.id, sortOrder: 1 });
    expect(grandchild.parentId).toBe(first.id);
    for (const item of pasted) {
      expect(item).toMatchObject({
        startDate: null, dueDate: null, memo: "memo", priority: "high", status: "Done",
      });
    }
    expect(source.startDate).toBe("2026-01-01");
  });

  it("copies only the chosen node and appends it after existing children", () => {
    const original = { ...source };
    const snapshot = copyTreeNodes(nodes, original, false);
    original.title = "edited";
    const pasted = buildPastedNodes(snapshot, target, "pasteChild", nodes);
    expect(pasted).toHaveLength(1);
    expect(pasted[0]).toMatchObject({ title: "group", parentId: target.id, sortOrder: 1 });
  });

  it("allocates independent IDs even when pasting into the source subtree", () => {
    const snapshot = copyTreeNodes(nodes, source, true);
    const first = buildPastedNodes(snapshot, nodes[0], "pasteChild", nodes);
    const second = buildPastedNodes(snapshot, nodes[0], "pasteChild", nodes);
    const all = [...snapshot, ...first, ...second];
    expect(new Set(all.map((item) => item.id)).size).toBe(all.length);
    expect(second[0].parentId).toBe(nodes[0].id);
  });

  it("can paste a sibling of a project after the source has been deleted", () => {
    const snapshot = copyTreeNodes(nodes, source, true);
    const project = node("other", null);
    const pasted = buildPastedNodes(snapshot, project, "pasteBelow", [project]);
    expect(pasted[0]).toMatchObject({ parentId: null, sortOrder: 1 });
  });
});
