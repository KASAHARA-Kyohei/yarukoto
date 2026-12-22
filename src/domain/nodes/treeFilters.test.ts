import { describe, expect, it } from "vitest";
import { buildTaskProgressMap } from "./progress";
import { filterTreeNodes } from "./treeFilters";
import type { YarukotoNode } from "./types";

function node(
  id: string,
  parentId: string | null,
  values: Partial<Pick<YarukotoNode, "type" | "status" | "priority">> = {},
): YarukotoNode {
  return {
    id,
    parentId,
    title: id,
    type: "Task",
    status: "Inbox",
    priority: "none",
    memo: "",
    startDate: null,
    dueDate: null,
    sortOrder: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...values,
  };
}

describe("tree filters", () => {
  const nodes = [
    node("root", null, { type: "Group" }),
    node("parent", "root", { status: "Done", priority: "high" }),
    node("doing", "parent", { status: "Doing", priority: "high" }),
    node("next", "parent", { status: "Next", priority: "low" }),
    node("done", "root", { status: "Done", priority: "high" }),
    node("note", "root", { type: "Note", status: "Doing", priority: "high" }),
  ];
  const progress = buildTaskProgressMap(nodes);

  it("combines column filters and keeps all ancestors of matching rows", () => {
    const result = filterTreeNodes(nodes, {
      type: "Task",
      status: "Doing",
      priority: "high",
      progress: "partial",
    }, progress);

    expect(result.map(({ id }) => id)).toEqual(["root", "parent", "doing"]);
  });

  it("matches calculated progress independently of a parent task's status", () => {
    expect(progress.get("parent")?.value).toBe(25);
    expect(filterTreeNodes(nodes, { status: "Done", progress: "partial" }, progress)
      .map(({ id }) => id)).toEqual(["root", "parent"]);
  });

  it("distinguishes zero, full, and missing progress", () => {
    expect(filterTreeNodes(nodes, { progress: "zero" }, progress).map(({ id }) => id))
      .toEqual(["root", "parent", "next"]);
    expect(filterTreeNodes(nodes, { progress: "complete" }, progress).map(({ id }) => id))
      .toEqual(["root", "done"]);
    expect(filterTreeNodes(nodes, { progress: "none" }, progress).map(({ id }) => id))
      .toEqual(["root", "note"]);
  });

  it("returns an empty tree when no rows match", () => {
    expect(filterTreeNodes(nodes, { type: "Task", progress: "none" }, progress))
      .toEqual([]);
  });
});
