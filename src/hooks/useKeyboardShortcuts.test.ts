import { describe, expect, it, vi } from "vitest";
import { getVisibleTree } from "@/domain/nodes/tree";
import type { YarukotoNode } from "@/domain/nodes/types";
import {
  createTreeSequence,
  getNextCenterView,
  getNextDetailField,
  getNextRootId,
  getNextPane,
  isEditableTagName,
} from "./useKeyboardShortcuts";
import {
  handleCalendarViewShortcut,
  handleDatePickerShortcut,
  handleDetailDialogShortcut,
  handleDetailSelectShortcut,
  handleKanbanViewShortcut,
  handleProjectsShortcut,
  handleTreeViewShortcut,
} from "./keyboardShortcutHandlers";

function rootNode(id: string, sortOrder = 0): YarukotoNode {
  return {
    id,
    parentId: null,
    title: id,
    type: "Group",
    status: "Inbox",
    priority: "none",
    memo: "",
    startDate: null,
    dueDate: null,
    sortOrder,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("isEditableTagName", () => {
  it("treats form fields as editable targets", () => {
    expect(isEditableTagName("INPUT")).toBe(true);
    expect(isEditableTagName("TEXTAREA")).toBe(true);
    expect(isEditableTagName("SELECT")).toBe(true);
  });

  it("allows shortcuts on ordinary controls", () => {
    expect(isEditableTagName("BUTTON")).toBe(false);
    expect(isEditableTagName("DIV")).toBe(false);
  });

  it("moves between the remaining two app panes", () => {
    expect(getNextPane("projects", 1)).toBe("center");
    expect(getNextPane("center", 1)).toBe("center");
    expect(getNextPane("center", -1)).toBe("projects");
    expect(getNextPane("projects", -1)).toBe("projects");
  });

  it("moves across center tabs", () => {
    expect(getNextCenterView("tree", 1)).toBe("kanban");
    expect(getNextCenterView("kanban", 1)).toBe("calendar");
    expect(getNextCenterView("calendar", 1)).toBe("report");
    expect(getNextCenterView("report", 1)).toBe("tree");
    expect(getNextCenterView("report", -1)).toBe("calendar");
    expect(getNextCenterView("kanban", -1)).toBe("tree");
  });

  it("moves through detail dialog fields", () => {
    expect(getNextDetailField("title", 1)).toBe("type");
    expect(getNextDetailField("status", 1)).toBe("priority");
    expect(getNextDetailField("dueDate", 1)).toBe("memo");
    expect(getNextDetailField("title", -1)).toBe("title");
    expect(getNextDetailField("memo", 1)).toBe("memo");
  });

  it.each([
    ["ArrowLeft", -1],
    ["ArrowRight", 1],
    ["ArrowDown", 7],
    ["ArrowUp", -7],
  ] as const)("routes date picker %s to day movement", (key, amount) => {
    const run = vi.fn((action: () => void) => action());
    const moveCalendarCursorByDays = vi.fn();

    expect(
      handleDatePickerShortcut({
        key,
        run,
        closeDatePicker: vi.fn(),
        commitCalendarDate: vi.fn(),
        moveCalendarCursorByDays,
        moveCalendarCursorByMonths: vi.fn(),
        moveCalendarCursorToToday: vi.fn(),
      }),
    ).toBe(true);

    expect(run).toHaveBeenCalledTimes(1);
    expect(moveCalendarCursorByDays).toHaveBeenCalledWith(amount);
  });

  it.each([
    ["H", -1],
    ["L", 1],
  ] as const)("routes calendar %s to month movement", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveCalendarMonth = vi.fn();

    handleCalendarViewShortcut({
      key,
      run,
      moveCalendarMonth,
      onOpenDetailDialog: vi.fn(),
      resetCalendarMonthToToday: vi.fn(),
    });

    expect(moveCalendarMonth).toHaveBeenCalledWith(direction);
  });

  it("routes project pane root creation through o", () => {
    const run = vi.fn((action: () => void) => action());
    const createRootInProjects = vi.fn();

    expect(
      handleProjectsShortcut({
        key: "o",
        run,
        createRootInProjects,
        moveActiveRootDown: vi.fn(),
        moveActiveRootUp: vi.fn(),
        moveRootSelection: vi.fn(),
        setActivePane: vi.fn(),
      }),
    ).toBe(true);

    expect(run).toHaveBeenCalledTimes(1);
    expect(createRootInProjects).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["ArrowDown", 1],
    ["ArrowUp", -1],
  ] as const)(
    "routes project pane %s to root selection",
    (key, direction) => {
      const run = vi.fn((action: () => void) => action());
      const moveRootSelection = vi.fn();

      handleProjectsShortcut({
        key,
        run,
        createRootInProjects: vi.fn(),
        moveActiveRootDown: vi.fn(),
        moveActiveRootUp: vi.fn(),
        moveRootSelection,
        setActivePane: vi.fn(),
      });

      expect(moveRootSelection).toHaveBeenCalledWith(direction);
    },
  );

  it("routes project pane ArrowRight to center pane", () => {
    const run = vi.fn((action: () => void) => action());
    const setActivePane = vi.fn();

    handleProjectsShortcut({
      key: "ArrowRight",
      run,
      createRootInProjects: vi.fn(),
      moveActiveRootDown: vi.fn(),
      moveActiveRootUp: vi.fn(),
      moveRootSelection: vi.fn(),
      setActivePane,
    });

    expect(setActivePane).toHaveBeenCalledWith("center");
  });

  it.each([
    ["J", "down"],
    ["K", "up"],
  ] as const)("routes project pane %s to root reordering", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveActiveRootDown = vi.fn();
    const moveActiveRootUp = vi.fn();

    handleProjectsShortcut({
      key,
      run,
      createRootInProjects: vi.fn(),
      moveActiveRootDown,
      moveActiveRootUp,
      moveRootSelection: vi.fn(),
      setActivePane: vi.fn(),
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(moveActiveRootDown).toHaveBeenCalledTimes(direction === "down" ? 1 : 0);
    expect(moveActiveRootUp).toHaveBeenCalledTimes(direction === "up" ? 1 : 0);
  });

  it("moves project selection by activeRootId even when selected child differs", () => {
    const roots = [rootNode("root-1"), rootNode("root-2"), rootNode("root-3")];

    expect(getNextRootId(roots, "root-2", 1)).toBe("root-3");
    expect(getNextRootId(roots, "root-2", -1)).toBe("root-1");
  });

  it("keeps project selection within bounds and falls back from missing activeRootId", () => {
    const roots = [rootNode("root-1"), rootNode("root-2")];

    expect(getNextRootId(roots, "root-1", -1)).toBe("root-1");
    expect(getNextRootId(roots, "root-2", 1)).toBe("root-2");
    expect(getNextRootId(roots, "missing", 1)).toBe("root-1");
    expect(getNextRootId(roots, "missing", -1)).toBe("root-2");
    expect(getNextRootId([], "root-1", 1)).toBeNull();
  });

  it.each([
    ["j", "down"],
    ["k", "up"],
    ["h", "left"],
    ["l", "right"],
    ["ArrowDown", "down"],
    ["ArrowUp", "up"],
    ["ArrowLeft", "left"],
    ["ArrowRight", "right"],
  ] as const)("routes kanban %s to %s selection", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveKanbanSelection = vi.fn();

    handleKanbanViewShortcut({
      key,
      run,
      moveKanbanSelection,
      moveKanbanStatus: vi.fn(),
      onOpenDetailDialog: vi.fn(),
    });

    expect(moveKanbanSelection).toHaveBeenCalledWith(direction);
  });

  it.each([
    ["ArrowDown", 1],
    ["ArrowUp", -1],
  ] as const)("routes detail select %s to candidate movement", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveOpenDetailSelect = vi.fn();

    handleDetailSelectShortcut({
      key,
      run,
      closeDetailSelect: vi.fn(),
      commitOpenDetailSelect: vi.fn(),
      moveOpenDetailSelect,
    });

    expect(moveOpenDetailSelect).toHaveBeenCalledWith(direction);
  });

  it.each([
    ["ArrowDown", 1],
    ["ArrowUp", -1],
  ] as const)("routes detail dialog %s to field movement", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveDetailField = vi.fn();

    handleDetailDialogShortcut({
      activeDetailField: "title",
      key,
      run,
      clearActiveDate: vi.fn(),
      cyclePriorityValue: vi.fn(),
      cycleStatusValue: vi.fn(),
      cycleTypeValue: vi.fn(),
      focusActiveDetailField: vi.fn(),
      focusDetailField: vi.fn(),
      moveDetailField,
      onCloseDetailDialog: vi.fn(),
      openDatePicker: vi.fn(),
      openDateTextEdit: vi.fn(),
      openDetailSelect: vi.fn(),
    });

    expect(moveDetailField).toHaveBeenCalledWith(direction);
  });

  it.each([
    ["ArrowLeft", -1],
    ["ArrowRight", 1],
  ] as const)(
    "routes detail dialog %s to status cycling",
    (key, direction) => {
      const run = vi.fn((action: () => void) => action());
      const cycleStatusValue = vi.fn();

      handleDetailDialogShortcut({
        activeDetailField: "status",
        key,
        run,
        clearActiveDate: vi.fn(),
        cyclePriorityValue: vi.fn(),
        cycleStatusValue,
        cycleTypeValue: vi.fn(),
        focusActiveDetailField: vi.fn(),
        focusDetailField: vi.fn(),
        moveDetailField: vi.fn(),
        onCloseDetailDialog: vi.fn(),
        openDatePicker: vi.fn(),
        openDateTextEdit: vi.fn(),
        openDetailSelect: vi.fn(),
      });

      expect(cycleStatusValue).toHaveBeenCalledWith(direction);
    },
  );

  it.each([
    ["ArrowLeft", -1],
    ["ArrowRight", 1],
  ] as const)("routes detail dialog %s to priority cycling", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const cyclePriorityValue = vi.fn();

    handleDetailDialogShortcut({
      activeDetailField: "priority",
      key,
      run,
      clearActiveDate: vi.fn(),
      cyclePriorityValue,
      cycleStatusValue: vi.fn(),
      cycleTypeValue: vi.fn(),
      focusActiveDetailField: vi.fn(),
      focusDetailField: vi.fn(),
      moveDetailField: vi.fn(),
      onCloseDetailDialog: vi.fn(),
      openDatePicker: vi.fn(),
      openDateTextEdit: vi.fn(),
      openDetailSelect: vi.fn(),
    });

    expect(cyclePriorityValue).toHaveBeenCalledWith(direction);
  });

  it.each([
    ["H", -1],
    ["L", 1],
  ] as const)("routes kanban %s to status movement", (key, direction) => {
    const run = vi.fn((action: () => void) => action());
    const moveKanbanStatus = vi.fn();

    handleKanbanViewShortcut({
      key,
      run,
      moveKanbanSelection: vi.fn(),
      moveKanbanStatus,
      onOpenDetailDialog: vi.fn(),
    });

    expect(moveKanbanStatus).toHaveBeenCalledWith(direction);
  });

});

describe("tree keyboard commands", () => {
  const rows = getVisibleTree(
    [
      rootNode("root"),
      { ...rootNode("last"), parentId: "root" },
      { ...rootNode("hidden"), parentId: "last" },
    ],
    "root",
    new Set(["root"]),
  );

  function setup(visibleNodes = rows) {
    const sequence = createTreeSequence();
    const handlers = {
      run: vi.fn((action: () => void) => action()),
      visibleNodes,
      selectNode: vi.fn(),
      onTreeClipboard: vi.fn(),
      collapseCurrentTree: vi.fn(),
      createChild: vi.fn(),
      createSiblingAbove: vi.fn(),
      createSiblingBelow: vi.fn(),
      deleteSelected: vi.fn(),
      handleH: vi.fn(),
      handleL: vi.fn(),
      indentSelected: vi.fn(),
      moveSelectedDown: vi.fn(),
      moveSelectedUp: vi.fn(),
      moveSelection: vi.fn(),
      onCopyLlmReview: vi.fn(),
      onExportToFile: vi.fn(),
      onOpenDetailDialog: vi.fn(),
      onImportFromFile: vi.fn(),
      onOpenLlmImport: vi.fn(),
      outdentSelected: vi.fn(),
    };
    function press(input: string, now = 1000, repeat = false) {
      const key = sequence.press(input, now, repeat);
      if (key !== null) handleTreeViewShortcut({ key, ...handlers });
    }
    return { ...handlers, press, reset: sequence.reset };
  }

  it.each([
    ["j", 1], ["ArrowDown", 1], ["k", -1], ["ArrowUp", -1],
  ] as const)("moves by row with %s", (key, direction) => {
    const tree = setup();
    tree.press(key);
    expect(tree.moveSelection).toHaveBeenCalledWith(direction);
  });

  it.each([
    ["h", "handleH"], ["ArrowLeft", "handleH"], ["l", "handleL"], ["ArrowRight", "handleL"],
    ["a", "createChild"], ["o", "createSiblingBelow"], ["O", "createSiblingAbove"],
    ["J", "moveSelectedDown"], ["K", "moveSelectedUp"],
    [">", "indentSelected"], ["<", "outdentSelected"],
    ["Enter", "onOpenDetailDialog"], ["i", "onOpenDetailDialog"],
    ["y", "onCopyLlmReview"], ["Y", "onExportToFile"],
    ["p", "onOpenLlmImport"], ["P", "onImportFromFile"],
  ] as const)("routes %s to %s", (key, action) => {
    const tree = setup();
    tree.press(key);
    expect(tree.run).toHaveBeenCalledTimes(1);
    expect(tree[action]).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["dd", "deleteSelected"], ["za", "collapseCurrentTree"], ["gg", "selectNode"],
  ] as const)("requires consecutive key presses for %s", (keys, action) => {
    const tree = setup();
    tree.press(keys[0]);
    expect(tree.run).not.toHaveBeenCalled();
    tree.press(keys[1], 1650);
    expect(tree[action]).not.toHaveBeenCalled();
    tree.reset();
    tree.press(keys[0], 2000);
    tree.press(keys[1], 2100);
    expect(tree[action]).toHaveBeenCalledTimes(1);
    if (keys === "gg") expect(tree.selectNode).toHaveBeenCalledWith("root");
  });

  it("jumps to the last visible row and ignores empty trees", () => {
    const tree = setup();
    tree.press("G");
    expect(tree.selectNode).toHaveBeenCalledWith("last");
    const empty = setup([]);
    for (const key of "ggG") empty.press(key);
    expect(empty.selectNode).not.toHaveBeenCalled();
  });

  it.each([
    ["y", "copyBranch"], ["Y", "copyNode"], ["p", "pasteBelow"], ["P", "pasteChild"],
  ])("routes Space then %s without triggering AI or file operations", (key, command) => {
    const tree = setup();
    tree.press(" ");
    if (key === key.toUpperCase()) tree.press("Shift");
    tree.press(key, 2300);
    tree.press(key, 2400, true);
    expect(tree.onTreeClipboard).toHaveBeenCalledWith(command);
    expect(tree.run).toHaveBeenCalledTimes(1);
  });

  it("cancels the leader on Esc, focus change, or timeout", () => {
    const tree = setup();
    tree.press(" ");
    tree.press("Escape");
    tree.press("p");
    tree.press(" ");
    tree.reset();
    tree.press("p");
    tree.press(" ");
    tree.press("p", 2500);
    expect(tree.onOpenLlmImport).toHaveBeenCalledTimes(3);
    expect(tree.onTreeClipboard).not.toHaveBeenCalled();
  });
});
