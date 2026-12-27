import {
  type ActivePane,
  type DateField,
  type DetailField,
  type DetailSelectField,
  isDetailSelectField,
  isDateField,
} from "@/app/types";
import { matchShortcut, shortcuts, type Scope } from "@/app/shortcutKeys";
import type { TreeClipboardCommand } from "@/domain/nodes/treeClipboard";
import type { FlatTreeNode } from "@/domain/nodes/types";

type ShortcutAction = () => void | Promise<unknown>;
export type RunShortcut = (action: ShortcutAction) => void;

// Every binding in a scope must have a handler, including newly added ones.
export function dispatchShortcut<S extends Scope>(
  scope: S, key: string, run: RunShortcut,
  actions: Record<keyof (typeof shortcuts)[S], ShortcutAction>,
) {
  const action = matchShortcut(scope, key);
  if (action === undefined) return false;
  run(actions[action]);
  return true;
}

export function handleDateTextShortcut({
  key,
  run,
  commitDateTextEdit,
  cancelDateTextEdit,
}: {
  key: string;
  run: RunShortcut;
  commitDateTextEdit: () => void;
  cancelDateTextEdit: () => void;
}) {
  return dispatchShortcut("dateText", key, run, {
    confirm: commitDateTextEdit, close: cancelDateTextEdit,
  });
}

export function handleDatePickerShortcut({
  key,
  run,
  closeDatePicker,
  commitCalendarDate,
  moveCalendarCursorByDays,
  moveCalendarCursorByMonths,
  moveCalendarCursorToToday,
}: {
  key: string;
  run: RunShortcut;
  closeDatePicker: () => void;
  commitCalendarDate: () => void;
  moveCalendarCursorByDays: (amount: number) => void;
  moveCalendarCursorByMonths: (amount: number) => void;
  moveCalendarCursorToToday: () => void;
}) {
  return dispatchShortcut("datePicker", key, run, {
    previousDay: () => moveCalendarCursorByDays(-1),
    nextDay: () => moveCalendarCursorByDays(1),
    nextWeek: () => moveCalendarCursorByDays(7),
    previousWeek: () => moveCalendarCursorByDays(-7),
    previousMonth: () => moveCalendarCursorByMonths(-1),
    nextMonth: () => moveCalendarCursorByMonths(1),
    today: moveCalendarCursorToToday,
    confirm: commitCalendarDate,
    close: closeDatePicker,
  });
}

export function handleDetailSelectShortcut({
  key,
  run,
  closeDetailSelect,
  commitOpenDetailSelect,
  moveOpenDetailSelect,
}: {
  key: string;
  run: RunShortcut;
  closeDetailSelect: () => void;
  commitOpenDetailSelect: () => void;
  moveOpenDetailSelect: (direction: 1 | -1) => void;
}) {
  return dispatchShortcut("select", key, run, {
    down: () => moveOpenDetailSelect(1),
    up: () => moveOpenDetailSelect(-1),
    confirm: commitOpenDetailSelect,
    close: closeDetailSelect,
  });
}

export function handleDetailDialogShortcut({
  activeDetailField,
  key,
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
}: {
  activeDetailField: DetailField;
  key: string;
  run: RunShortcut;
  clearActiveDate: () => void;
  cyclePriorityValue: (direction: 1 | -1) => void;
  cycleStatusValue: (direction: 1 | -1) => void;
  cycleTypeValue: (direction: 1 | -1) => void;
  focusActiveDetailField: () => void;
  focusDetailField: (field: DetailField) => void;
  moveDetailField: (direction: 1 | -1) => void;
  onCloseDetailDialog: () => void;
  openDatePicker: (field: DateField) => void;
  openDateTextEdit: (field: DateField) => void;
  openDetailSelect: (field: DetailSelectField) => void;
}) {
  const cycle = (direction: 1 | -1) => {
    if (activeDetailField === "type") cycleTypeValue(direction);
    if (activeDetailField === "status") cycleStatusValue(direction);
    if (activeDetailField === "priority") cyclePriorityValue(direction);
  };
  return dispatchShortcut("dialog", key, run, {
    down: () => moveDetailField(1),
    up: () => moveDetailField(-1),
    previous: () => cycle(-1),
    next: () => cycle(1),
    focus: () => {
      if (isDateField(activeDetailField)) openDateTextEdit(activeDetailField);
      else focusActiveDetailField();
    },
    openField: () => {
      if (isDetailSelectField(activeDetailField)) {
        focusDetailField(activeDetailField);
        openDetailSelect(activeDetailField);
      } else if (isDateField(activeDetailField)) {
        focusDetailField(activeDetailField);
        openDatePicker(activeDetailField);
      } else {
        focusActiveDetailField();
      }
    },
    clearDate: () => {
      if (isDateField(activeDetailField)) clearActiveDate();
    },
    close: onCloseDetailDialog,
  });
}

export function handleProjectsShortcut({
  key,
  run,
  createRootInProjects,
  moveActiveRootDown,
  moveActiveRootUp,
  moveRootSelection,
  setActivePane,
}: {
  key: string;
  run: RunShortcut;
  createRootInProjects: () => Promise<unknown>;
  moveActiveRootDown: () => Promise<void>;
  moveActiveRootUp: () => Promise<void>;
  moveRootSelection: (direction: 1 | -1) => void;
  setActivePane: (pane: ActivePane) => void;
}) {
  return dispatchShortcut("projects", key, run, {
    down: () => moveRootSelection(1),
    up: () => moveRootSelection(-1),
    workspace: () => setActivePane("center"),
    addProject: createRootInProjects,
    moveDown: moveActiveRootDown,
    moveUp: moveActiveRootUp,
  });
}

export function handleCalendarViewShortcut({
  key,
  run,
  moveCalendarMonth,
  onOpenDetailDialog,
  resetCalendarMonthToToday,
}: {
  key: string;
  run: RunShortcut;
  moveCalendarMonth: (direction: 1 | -1) => void;
  onOpenDetailDialog: () => void;
  resetCalendarMonthToToday: () => void;
}) {
  return dispatchShortcut("calendar", key, run, {
    edit: onOpenDetailDialog,
    previousMonth: () => moveCalendarMonth(-1),
    nextMonth: () => moveCalendarMonth(1),
    resetMonth: resetCalendarMonthToToday,
  });
}

export function handleReportViewShortcut({
  key,
  run,
  onOpenDetailDialog,
}: {
  key: string;
  run: RunShortcut;
  onOpenDetailDialog: () => void;
}) {
  return dispatchShortcut("report", key, run, { edit: onOpenDetailDialog });
}

export function handleKanbanViewShortcut({
  key,
  run,
  moveKanbanSelection,
  moveKanbanStatus,
  onOpenDetailDialog,
}: {
  key: string;
  run: RunShortcut;
  moveKanbanSelection: (
    direction: "down" | "left" | "right" | "up",
  ) => void;
  moveKanbanStatus: (direction: 1 | -1) => Promise<unknown>;
  onOpenDetailDialog: () => void;
}) {
  return dispatchShortcut("kanban", key, run, {
    down: () => moveKanbanSelection("down"),
    up: () => moveKanbanSelection("up"),
    left: () => moveKanbanSelection("left"),
    right: () => moveKanbanSelection("right"),
    previous: () => moveKanbanStatus(-1),
    next: () => moveKanbanStatus(1),
    edit: onOpenDetailDialog,
  });
}

export function handleTreeViewShortcut({
  key,
  run,
  collapseCurrentTree,
  createChild,
  createSiblingAbove,
  createSiblingBelow,
  deleteSelected,
  handleH,
  handleL,
  indentSelected,
  moveSelectedDown,
  moveSelectedUp,
  moveSelection,
  onCopyLlmReview,
  onExportToFile,
  onOpenDetailDialog,
  onImportFromFile,
  onOpenLlmImport,
  outdentSelected,
  visibleNodes,
  selectNode,
  onTreeClipboard,
}: {
  key: string;
  run: RunShortcut;
  collapseCurrentTree: () => void;
  createChild: () => Promise<unknown>;
  createSiblingAbove: () => Promise<unknown>;
  createSiblingBelow: () => Promise<unknown>;
  deleteSelected: () => Promise<unknown>;
  handleH: () => void;
  handleL: () => void;
  indentSelected: () => Promise<void>;
  moveSelectedDown: () => Promise<void>;
  moveSelectedUp: () => Promise<void>;
  moveSelection: (direction: 1 | -1) => void;
  onCopyLlmReview: () => Promise<void>;
  onExportToFile: () => Promise<void>;
  onOpenDetailDialog: () => void;
  onImportFromFile: () => Promise<unknown>;
  onOpenLlmImport: () => Promise<void>;
  outdentSelected: () => Promise<void>;
  visibleNodes: FlatTreeNode[];
  selectNode: (id: string) => void;
  onTreeClipboard: (command: TreeClipboardCommand) => Promise<unknown>;
}) {
  const jump = (index: number) => {
    const row = visibleNodes[index];
    if (row) selectNode(row.node.id);
  };
  return dispatchShortcut("tree", key, run, {
    down: () => moveSelection(1),
    up: () => moveSelection(-1),
    first: () => jump(0),
    last: () => jump(visibleNodes.length - 1),
    collapseNode: handleH,
    expandNode: handleL,
    edit: onOpenDetailDialog,
    collapseTree: collapseCurrentTree,
    addChild: createChild,
    addAbove: createSiblingAbove,
    addBelow: createSiblingBelow,
    copyBranch: () => onTreeClipboard("copyBranch"),
    copyNode: () => onTreeClipboard("copyNode"),
    pasteBelow: () => onTreeClipboard("pasteBelow"),
    pasteChild: () => onTreeClipboard("pasteChild"),
    copyReview: onCopyLlmReview,
    importReview: onOpenLlmImport,
    exportJson: onExportToFile,
    importJson: onImportFromFile,
    delete: deleteSelected,
    moveDown: moveSelectedDown,
    moveUp: moveSelectedUp,
    indent: indentSelected,
    outdent: outdentSelected,
  });
}
