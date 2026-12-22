import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  DETAIL_FIELDS,
  type ActivePane,
  type CenterView,
  type DateField,
  type DetailField,
  type DetailSelectField,
} from "@/app/types";
import {
  getAdjacentKanbanStatus,
  getNextKanbanCardId,
  type KanbanModel,
  type KanbanSelectionDirection,
} from "@/domain/nodes/kanban";
import type { TreeClipboardCommand } from "@/domain/nodes/treeClipboard";
import { getChildren } from "@/domain/nodes/tree";
import {
  type FlatTreeNode,
  type NodeStatus,
  type YarukotoNode,
} from "@/domain/nodes/types";
import {
  getTreeJumpTarget,
  handleCalendarViewShortcut,
  handleDatePickerShortcut,
  handleDateTextShortcut,
  handleDetailDialogShortcut,
  handleDetailSelectShortcut,
  handleKanbanViewShortcut,
  handleProjectsShortcut,
  handleReportViewShortcut,
  handleTreeViewShortcut,
} from "./keyboardShortcutHandlers";

const leaderCommands = new Map<string, TreeClipboardCommand>([
  ["y", "copyBranch"],
  ["Y", "copyNode"],
  ["p", "pasteBelow"],
  ["P", "pasteChild"],
]);

export function createTreeLeader() {
  let deadline = 0;
  const reset = () => {
    deadline = 0;
  };

  function press(
    event: Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "isComposing">,
    now: number,
  ) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
      reset();
      return;
    }
    if (event.key === "Shift") return;
    if (event.key === " ") {
      if (!event.repeat) deadline = now + 1500;
      return "handled";
    }
    const command = leaderCommands.get(event.key);
    const pending = now < deadline;
    reset();
    // Holding the second key must never trigger the standalone AI/file command.
    if (command && event.repeat) return "handled";
    return pending ? command ?? "handled" : undefined;
  }

  return { press, reset };
}

export function isEditableTagName(tagName: string) {
  return ["INPUT", "TEXTAREA", "SELECT"].includes(tagName);
}

export function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.closest("[data-keyboard-editing='true']")) {
    return true;
  }
  return isEditableTagName(target.tagName);
}

export function getNextPane(activePane: ActivePane, direction: 1 | -1) {
  const panes: ActivePane[] = ["projects", "center"];
  const index = panes.indexOf(activePane);
  const nextIndex = Math.min(panes.length - 1, Math.max(0, index + direction));
  return panes[nextIndex];
}

export function getNextCenterView(activeView: CenterView, direction: 1 | -1) {
  const views: CenterView[] = ["tree", "kanban", "calendar", "report"];
  const index = views.indexOf(activeView);
  const nextIndex = (index + direction + views.length) % views.length;
  return views[nextIndex];
}

export function getNextDetailField(
  activeDetailField: DetailField,
  direction: 1 | -1,
) {
  const index = DETAIL_FIELDS.indexOf(activeDetailField);
  const nextIndex = Math.min(
    DETAIL_FIELDS.length - 1,
    Math.max(0, index + direction),
  );
  return DETAIL_FIELDS[nextIndex];
}

export function getNextRootId(
  roots: YarukotoNode[],
  activeRootId: string | null,
  direction: 1 | -1,
) {
  if (roots.length === 0) {
    return null;
  }
  const currentIndex = roots.findIndex((root) => root.id === activeRootId);
  const fallbackIndex = direction > 0 ? 0 : roots.length - 1;
  const nextIndex =
    currentIndex === -1
      ? fallbackIndex
      : Math.min(roots.length - 1, Math.max(0, currentIndex + direction));
  return roots[nextIndex]?.id ?? null;
}

export function useKeyboardShortcuts({
  activeRootId,
  activeDateField,
  activeDetailField,
  activePane,
  centerView,
  changeNodeStatus,
  cancelDateTextEdit,
  clearActiveDate,
  closeDatePicker,
  closeDetailSelect,
  commitCalendarDate,
  commitDateTextEdit,
  commitOpenDetailSelect,
  cycleTheme,
  cyclePriorityValue,
  cycleStatusValue,
  cycleTypeValue,
  collapseCurrentTree,
  createChild,
  createRootAndEdit,
  createRootInProjects,
  createSiblingAbove,
  createSiblingBelow,
  deleteSelected,
  detailFieldRefs,
  expandedIds,
  indentSelected,
  isDetailDialogOpen,
  isDatePickerOpen,
  isDateTextEditing,
  isFocusHintOpen,
  isLlmImportOpen,
  isMutating,
  isProjectsPaneVisible,
  isShortcutHelpOpen,
  kanbanModel,
  moveCalendarCursorByDays,
  moveCalendarCursorByMonths,
  moveCalendarCursorToToday,
  moveCalendarMonth,
  moveCenterView,
  moveActiveRootDown,
  moveActiveRootUp,
  moveOpenDetailSelect,
  moveSelectedDown,
  moveSelectedUp,
  nodes,
  openDatePicker,
  openDateTextEdit,
  openDetailSelect,
  openDetailSelectField,
  outdentSelected,
  onCloseDetailDialog,
  onCloseShortcutHelp,
  onOpenDetailDialog,
  onCopyLlmReview,
  onExportToFile,
  onOpenFocusHint,
  onImportFromFile,
  onOpenLlmImport,
  onOpenShortcutHelp,
  onToggleProjectsPane,
  onTreeClipboard,
  pendingUndoDelete,
  restorePendingDelete,
  roots,
  resetCalendarMonthToToday,
  selectNode,
  setActiveDetailField,
  setActivePane,
  selectedId,
  selectedNode,
  toggleExpanded,
  visibleNodes,
}: {
  activeRootId: string | null;
  activeDateField: DateField | null;
  activeDetailField: DetailField;
  activePane: ActivePane;
  centerView: CenterView;
  changeNodeStatus: (nodeId: string, status: NodeStatus) => Promise<unknown>;
  cancelDateTextEdit: () => void;
  clearActiveDate: () => void;
  closeDatePicker: () => void;
  closeDetailSelect: () => void;
  commitCalendarDate: () => void;
  commitDateTextEdit: () => void;
  commitOpenDetailSelect: () => void;
  cycleTheme: () => void;
  cyclePriorityValue: (direction: 1 | -1) => void;
  cycleStatusValue: (direction: 1 | -1) => void;
  cycleTypeValue: (direction: 1 | -1) => void;
  collapseCurrentTree: () => void;
  createChild: () => Promise<unknown>;
  createRootAndEdit: () => Promise<unknown>;
  createRootInProjects: () => Promise<unknown>;
  createSiblingAbove: () => Promise<unknown>;
  createSiblingBelow: () => Promise<unknown>;
  deleteSelected: (rows: FlatTreeNode[]) => Promise<unknown>;
  detailFieldRefs: {
    dueDate: RefObject<HTMLButtonElement | null>;
    memo: RefObject<HTMLTextAreaElement | null>;
    priority: RefObject<HTMLButtonElement | null>;
    startDate: RefObject<HTMLButtonElement | null>;
    status: RefObject<HTMLButtonElement | null>;
    title: RefObject<HTMLInputElement | null>;
    type: RefObject<HTMLButtonElement | null>;
  };
  expandedIds: Set<string>;
  indentSelected: () => Promise<void>;
  isDetailDialogOpen: boolean;
  isDatePickerOpen: boolean;
  isDateTextEditing: boolean;
  isFocusHintOpen: boolean;
  isLlmImportOpen: boolean;
  isMutating: boolean;
  isProjectsPaneVisible: boolean;
  isShortcutHelpOpen: boolean;
  kanbanModel: KanbanModel;
  moveCalendarCursorByDays: (amount: number) => void;
  moveCalendarCursorByMonths: (amount: number) => void;
  moveCalendarCursorToToday: () => void;
  moveCalendarMonth: (direction: 1 | -1) => void;
  moveCenterView: (direction: 1 | -1) => void;
  moveActiveRootDown: () => Promise<void>;
  moveActiveRootUp: () => Promise<void>;
  moveOpenDetailSelect: (direction: 1 | -1) => void;
  moveSelectedDown: () => Promise<void>;
  moveSelectedUp: () => Promise<void>;
  nodes: YarukotoNode[];
  openDatePicker: (field: DateField) => void;
  openDateTextEdit: (field: DateField) => void;
  openDetailSelect: (field: DetailSelectField) => void;
  openDetailSelectField: DetailSelectField | null;
  onCloseDetailDialog: () => void;
  onCloseShortcutHelp: () => void;
  onOpenDetailDialog: () => void;
  onCopyLlmReview: () => Promise<void>;
  onExportToFile: () => Promise<void>;
  onOpenFocusHint: () => void;
  onImportFromFile: () => Promise<unknown>;
  onOpenLlmImport: () => Promise<void>;
  onOpenShortcutHelp: () => void;
  onToggleProjectsPane: () => void;
  onTreeClipboard: (command: TreeClipboardCommand) => Promise<unknown>;
  pendingUndoDelete: { title: string } | null;
  restorePendingDelete: () => Promise<unknown>;
  outdentSelected: () => Promise<void>;
  roots: YarukotoNode[];
  resetCalendarMonthToToday: () => void;
  selectNode: (nodeId: string) => void;
  setActiveDetailField: (field: DetailField) => void;
  setActivePane: (pane: ActivePane) => void;
  selectedId: string | null;
  selectedNode: YarukotoNode | null;
  toggleExpanded: (nodeId: string) => void;
  visibleNodes: FlatTreeNode[];
}) {
  const [leader] = useState(createTreeLeader);
  const lastGRef = useRef<number | null>(null);
  const lastDRef = useRef(0);
  const lastZRef = useRef(0);

  const blurActiveDialogElement = useCallback(() => {
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      activeElement.closest("[data-slot='dialog-content']")
    ) {
      activeElement.blur();
    }
  }, []);

  const movePane = useCallback(
    (direction: 1 | -1) => {
      if (isProjectsPaneVisible) {
        setActivePane(getNextPane(activePane, direction));
      }
    },
    [activePane, isProjectsPaneVisible, setActivePane],
  );

  const moveRootSelection = useCallback(
    (direction: 1 | -1) => {
      const nextRootId = getNextRootId(roots, activeRootId, direction);
      if (nextRootId) {
        selectNode(nextRootId);
      }
    },
    [activeRootId, roots, selectNode],
  );

  const moveDetailField = useCallback(
    (direction: 1 | -1) => {
      blurActiveDialogElement();
      setActiveDetailField(getNextDetailField(activeDetailField, direction));
    },
    [activeDetailField, blurActiveDialogElement, setActiveDetailField],
  );

  const focusActiveDetailField = useCallback(() => {
    const nextField = detailFieldRefs[activeDetailField].current;
    const activeElement = document.activeElement;

    if (
      activeElement instanceof HTMLElement &&
      activeElement !== nextField &&
      activeElement.closest("[data-slot='dialog-content']")
    ) {
      activeElement.blur();
    }

    nextField?.focus();
  }, [activeDetailField, detailFieldRefs]);

  const focusDetailField = useCallback(
    (field: DetailField) => {
      const nextField = detailFieldRefs[field].current;
      const activeElement = document.activeElement;

      if (
        activeElement instanceof HTMLElement &&
        activeElement !== nextField &&
        activeElement.closest("[data-slot='dialog-content']")
      ) {
        activeElement.blur();
      }

      nextField?.focus();
    },
    [detailFieldRefs],
  );

  const moveSelection = useCallback(
    (direction: 1 | -1) => {
      if (!selectedId || visibleNodes.length === 0) {
        return;
      }
      const index = visibleNodes.findIndex(({ node }) => node.id === selectedId);
      const nextIndex = Math.min(
        visibleNodes.length - 1,
        Math.max(0, index + direction),
      );
      const nextNode = visibleNodes[nextIndex]?.node;
      if (nextNode) {
        selectNode(nextNode.id);
      }
    },
    [selectNode, selectedId, visibleNodes],
  );

  const moveKanbanSelection = useCallback(
    (direction: KanbanSelectionDirection) => {
      const nextId = getNextKanbanCardId(kanbanModel, selectedId, direction);
      if (nextId) {
        selectNode(nextId);
      }
    },
    [kanbanModel, selectNode, selectedId],
  );

  const moveKanbanStatus = useCallback(
    async (direction: 1 | -1) => {
      if (!selectedNode || selectedNode.type !== "Task") {
        return;
      }
      const status = getAdjacentKanbanStatus(selectedNode.status, direction);
      if (status) {
        await changeNodeStatus(selectedNode.id, status);
      }
    },
    [changeNodeStatus, selectedNode],
  );

  const handleH = useCallback(() => {
    if (!selectedNode) {
      return;
    }
    const children = getChildren(nodes, selectedNode.id);
    if (children.length > 0 && expandedIds.has(selectedNode.id)) {
      toggleExpanded(selectedNode.id);
      return;
    }
    if (selectedNode.parentId) {
      selectNode(selectedNode.parentId);
    }
  }, [expandedIds, nodes, selectNode, selectedNode, toggleExpanded]);

  const handleL = useCallback(() => {
    if (!selectedNode) {
      return;
    }
    const children = getChildren(nodes, selectedNode.id);
    if (children.length === 0) {
      return;
    }
    if (!expandedIds.has(selectedNode.id)) {
      toggleExpanded(selectedNode.id);
      return;
    }
    selectNode(children[0].id);
  }, [expandedIds, nodes, selectNode, selectedNode, toggleExpanded]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const previousG = lastGRef.current;
      lastGRef.current = null;
      if (isShortcutHelpOpen) {
        leader.reset();
        if (event.key === "Escape" || event.key === "?") {
          event.preventDefault();
          onCloseShortcutHelp();
        }
        return;
      }
      if (isFocusHintOpen || isLlmImportOpen) {
        leader.reset();
        return;
      }
      if (isEditableTarget(event.target)) {
        leader.reset();
        if (event.key === "Escape") {
          (event.target as HTMLElement).blur();
        }
        return;
      }
      if (isMutating) {
        leader.reset();
        return;
      }

      const run = (action: () => void | Promise<unknown>) => {
        event.preventDefault();
        void action();
      };

      if (activePane === "center" && centerView === "tree" && !isDetailDialogOpen) {
        const command = leader.press(event, Date.now());
        if (command) {
          event.preventDefault();
          lastDRef.current = 0;
          lastZRef.current = 0;
          if (command !== "handled") void onTreeClipboard(command);
          return;
        }
      } else {
        leader.reset();
      }

      if (event.ctrlKey && event.key === "t") {
        run(cycleTheme);
        return;
      }
      if (event.key === "?") {
        run(onOpenShortcutHelp);
        return;
      }
      if (event.key === "f") {
        run(onOpenFocusHint);
        return;
      }
      if (event.key === "u" && pendingUndoDelete) {
        run(restorePendingDelete);
        return;
      }
      if (isDetailDialogOpen && isDateTextEditing) {
        handleDateTextShortcut({
          key: event.key,
          run,
          cancelDateTextEdit,
          commitDateTextEdit,
        });
        return;
      }
      if (isDetailDialogOpen && isDatePickerOpen) {
        handleDatePickerShortcut({
          key: event.key,
          run,
          closeDatePicker,
          commitCalendarDate,
          moveCalendarCursorByDays,
          moveCalendarCursorByMonths,
          moveCalendarCursorToToday,
        });
        return;
      }
      if (isDetailDialogOpen && openDetailSelectField) {
        handleDetailSelectShortcut({
          key: event.key,
          run,
          closeDetailSelect,
          commitOpenDetailSelect,
          moveOpenDetailSelect,
        });
        return;
      }
      if (isDetailDialogOpen) {
        handleDetailDialogShortcut({
          activeDetailField,
          key: event.key,
          run,
          clearActiveDate,
          cyclePriorityValue,
          cycleStatusValue,
          cycleTypeValue,
          focusActiveDetailField,
          focusDetailField,
          moveDetailField,
          onCloseDetailDialog,
          openDatePicker,
          openDateTextEdit,
          openDetailSelect,
        });
        return;
      }
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.key === "b") {
        event.preventDefault();
        if (!event.repeat) {
          onToggleProjectsPane();
        }
        return;
      }
      if (event.ctrlKey && event.key === "h") {
        run(() => movePane(-1));
        return;
      }
      if (event.ctrlKey && event.key === "l") {
        run(() => movePane(1));
        return;
      }
      if (event.ctrlKey && event.key === "Tab") {
        run(() => moveCenterView(event.shiftKey ? -1 : 1));
        return;
      }
      if (event.key === "Tab" && isProjectsPaneVisible) {
        run(() => movePane(event.shiftKey ? -1 : 1));
        return;
      }
      if (event.key === "R" && activePane !== "projects") {
        run(createRootAndEdit);
        return;
      }

      if (event.key !== "d") {
        lastDRef.current = 0;
      }
      if (event.key !== "z" && event.key !== "a") {
        lastZRef.current = 0;
      }

      if (activePane === "projects") {
        handleProjectsShortcut({
          key: event.key,
          run,
          createRootInProjects,
          moveActiveRootDown,
          moveActiveRootUp,
          moveRootSelection,
          setActivePane,
        });
        return;
      }

      if (centerView === "calendar") {
        handleCalendarViewShortcut({
          key: event.key,
          run,
          moveCalendarMonth,
          onOpenDetailDialog,
          resetCalendarMonthToToday,
        });
        return;
      }

      if (centerView === "kanban") {
        handleKanbanViewShortcut({
          key: event.key,
          run,
          moveKanbanSelection,
          moveKanbanStatus,
          onOpenDetailDialog,
        });
        return;
      }

      if (centerView === "report") {
        handleReportViewShortcut({
          key: event.key,
          run,
          onOpenDetailDialog,
        });
        return;
      }

      if (event.key === "g" || event.key === "G") {
        if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing) {
          return;
        }
        const now = Date.now();
        const target = getTreeJumpTarget(event.key, previousG, now, visibleNodes);
        if (target) {
          run(() => selectNode(target));
        } else if (event.key === "g") {
          lastGRef.current = now;
        }
        return;
      }

      handleTreeViewShortcut({
        key: event.key,
        run,
        collapseCurrentTree,
        createChild,
        createSiblingAbove,
        createSiblingBelow,
        deleteSelected: () => deleteSelected(visibleNodes),
        handleH,
        handleL,
        indentSelected,
        moveSelectedDown,
        moveSelectedUp,
        moveSelection,
        onCopyLlmReview,
        onExportToFile,
        onCloseDetailDialog,
        onOpenDetailDialog,
        onImportFromFile,
        onOpenLlmImport,
        outdentSelected,
        consumeCollapseKey: () => {
          const currentTime = Date.now();
          const isCollapseKey = currentTime - lastZRef.current < 650;
          lastZRef.current = 0;
          return isCollapseKey;
        },
        registerDeleteKey: () => {
          const currentTime = Date.now();
          if (currentTime - lastDRef.current < 650) {
            lastDRef.current = 0;
            return true;
          }
          lastDRef.current = currentTime;
          return false;
        },
        registerCollapseKey: () => {
          lastZRef.current = Date.now();
        },
      });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", leader.reset);
    window.addEventListener("pointerdown", leader.reset);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", leader.reset);
      window.removeEventListener("pointerdown", leader.reset);
    };
  }, [
    activeRootId,
    activeDateField,
    activeDetailField,
    activePane,
    centerView,
    changeNodeStatus,
    cancelDateTextEdit,
    clearActiveDate,
    blurActiveDialogElement,
    closeDatePicker,
    closeDetailSelect,
    commitCalendarDate,
    commitDateTextEdit,
    commitOpenDetailSelect,
    cycleTheme,
    cyclePriorityValue,
    cycleStatusValue,
    cycleTypeValue,
    collapseCurrentTree,
    createChild,
    createRootAndEdit,
    createRootInProjects,
    createSiblingAbove,
    createSiblingBelow,
    deleteSelected,
    focusDetailField,
    focusActiveDetailField,
    handleH,
    handleL,
    indentSelected,
    isDetailDialogOpen,
    isDatePickerOpen,
    isDateTextEditing,
    isFocusHintOpen,
    isLlmImportOpen,
    isMutating,
    isProjectsPaneVisible,
    isShortcutHelpOpen,
    leader,
    moveCalendarCursorByDays,
    moveCalendarCursorByMonths,
    moveCalendarCursorToToday,
    moveCalendarMonth,
    moveCenterView,
    moveActiveRootDown,
    moveActiveRootUp,
    moveKanbanSelection,
    moveKanbanStatus,
    moveOpenDetailSelect,
    moveDetailField,
    moveSelectedDown,
    moveSelectedUp,
    movePane,
    moveRootSelection,
    moveSelection,
    openDatePicker,
    openDateTextEdit,
    openDetailSelect,
    openDetailSelectField,
    onCloseDetailDialog,
    onCloseShortcutHelp,
    onOpenDetailDialog,
    onCopyLlmReview,
    onExportToFile,
    onOpenFocusHint,
    onImportFromFile,
    onOpenLlmImport,
    onOpenShortcutHelp,
    onToggleProjectsPane,
    onTreeClipboard,
    pendingUndoDelete,
    outdentSelected,
    resetCalendarMonthToToday,
    restorePendingDelete,
    selectNode,
    setActivePane,
    visibleNodes,
  ]);
}
