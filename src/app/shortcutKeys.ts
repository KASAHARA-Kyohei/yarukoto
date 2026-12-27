import type { ActivePane, CenterView } from "./types";

export const DELETE_UNDO_MS = 8_000;
export const LEADER_MS = 1_500;
export const SEQUENCE_MS = 650;
export const LEADER = " ";

export const groupOrder = [
  "navigation", "editing", "hierarchy", "clipboard", "exchange",
  "fields", "options", "datePicker", "textInput", "commonShortcuts",
] as const;

type Group = typeof groupOrder[number];
type Binding = { group: Group; label: string; keys: string[] };

function bind<T extends string>(group: Group, label: T, ...keys: [string, ...string[]]) {
  return { group, label, keys };
}

const down = ["j", "ArrowDown"] as const;
const up = ["k", "ArrowUp"] as const;
const left = ["h", "ArrowLeft"] as const;
const right = ["l", "ArrowRight"] as const;
const confirm = "Enter";
const edit = [confirm, "i"] as const;
const previousMonth = "H";
const nextMonth = "L";
const today = "t";
const close = "Escape";
const moveDown = "J";
const moveUp = "K";

// Each scope owns its executable bindings and their help entries.
// Matching labels combine related directions into one row, in declaration order.
export const shortcuts = {
  tree: {
    down: bind("navigation", "shortcutSelectNode", ...down),
    up: bind("navigation", "shortcutSelectNode", ...up),
    first: bind("navigation", "shortcutJumpToEdge", "gg"),
    last: bind("navigation", "shortcutJumpToEdge", "G"),
    collapseNode: bind("navigation", "shortcutCollapseNode", ...left),
    expandNode: bind("navigation", "shortcutExpandNode", ...right),
    addChild: bind("editing", "shortcutAddChildAndEdit", "a"),
    addAbove: bind("editing", "shortcutAddAboveAndEdit", "O"),
    addBelow: bind("editing", "shortcutAddBelowAndEdit", "o"),
    edit: bind("editing", "shortcutOpenEditor", ...edit),
    delete: bind("editing", "shortcutDeleteNode", "dd"),
    moveDown: bind("hierarchy", "shortcutMoveNode", moveDown),
    moveUp: bind("hierarchy", "shortcutMoveNode", moveUp),
    indent: bind("hierarchy", "shortcutChangeNesting", ">"),
    outdent: bind("hierarchy", "shortcutChangeNesting", "<"),
    collapseTree: bind("hierarchy", "shortcutCollapseTree", "za"),
    copyBranch: bind("clipboard", "copyBranch", LEADER + "y"),
    copyNode: bind("clipboard", "copyNode", LEADER + "Y"),
    pasteBelow: bind("clipboard", "pasteBelow", LEADER + "p"),
    pasteChild: bind("clipboard", "pasteChild", LEADER + "P"),
    copyReview: bind("exchange", "shortcutCopyReview", "y"),
    importReview: bind("exchange", "shortcutImportReview", "p"),
    exportJson: bind("exchange", "shortcutExportProject", "Y"),
    importJson: bind("exchange", "shortcutImportProject", "P"),
  },
  projects: {
    down: bind("navigation", "shortcutSelectProject", ...down),
    up: bind("navigation", "shortcutSelectProject", ...up),
    workspace: bind("navigation", "shortcutOpenWorkspace", ...right, confirm, close),
    addProject: bind("editing", "shortcutAddProjectInPane", "o"),
    moveDown: bind("hierarchy", "shortcutReorderProjects", moveDown),
    moveUp: bind("hierarchy", "shortcutReorderProjects", moveUp),
  },
  calendar: {
    previousMonth: bind("navigation", "shortcutChangeMonth", previousMonth),
    nextMonth: bind("navigation", "shortcutChangeMonth", nextMonth),
    resetMonth: bind("navigation", "shortcutGoToThisMonth", today),
    edit: bind("editing", "shortcutEditSelectedNode", ...edit),
  },
  kanban: {
    down: bind("navigation", "shortcutSelectCard", ...down),
    up: bind("navigation", "shortcutSelectCard", ...up),
    left: bind("navigation", "shortcutSelectColumn", ...left),
    right: bind("navigation", "shortcutSelectColumn", ...right),
    previous: bind("editing", "shortcutMoveCard", "H"),
    next: bind("editing", "shortcutMoveCard", "L"),
    edit: bind("editing", "shortcutEditSelectedTask", ...edit),
  },
  report: { edit: bind("editing", "shortcutEditSelectedNode", ...edit) },
  center: { addRoot: bind("editing", "shortcutAddRootAndEdit", "R") },
  panes: {
    previous: bind("commonShortcuts", "shortcutPreviousPane", "Shift+Tab", "Ctrl+h"),
    next: bind("commonShortcuts", "shortcutNextPane", "Tab", "Ctrl+l"),
  },
  workspace: {
    toggleProjectsPane: bind("commonShortcuts", "shortcutToggleProjectsPane", "Ctrl+b"),
    nextTab: bind("commonShortcuts", "shortcutSwitchTabs", "Ctrl+Tab"),
    previousTab: bind("commonShortcuts", "shortcutSwitchTabs", "Ctrl+Shift+Tab"),
  },
  common: {
    changeTheme: bind("commonShortcuts", "shortcutCycleTheme", "Ctrl+t"),
    undo: bind("commonShortcuts", "shortcutUndoDelete", "u"),
    hints: bind("commonShortcuts", "shortcutFocusHint", "f"),
    help: bind("commonShortcuts", "shortcutToggleHelp", "?"),
  },
  dialog: {
    down: bind("fields", "shortcutSelectField", ...down),
    up: bind("fields", "shortcutSelectField", ...up),
    previous: bind("fields", "shortcutChangeField", ...left),
    next: bind("fields", "shortcutChangeField", ...right),
    focus: bind("fields", "shortcutFocusField", "i"),
    openField: bind("fields", "shortcutOpenField", confirm),
    clearDate: bind("fields", "shortcutClearDate", "x"),
    close: bind("fields", "shortcutCloseEditor", close),
  },
  select: {
    down: bind("options", "shortcutSelectOption", ...down),
    up: bind("options", "shortcutSelectOption", ...up),
    confirm: bind("options", "shortcutConfirmOption", confirm),
    close: bind("options", "shortcutCancelOption", close),
  },
  datePicker: {
    previousDay: bind("datePicker", "shortcutMoveDay", ...left),
    nextDay: bind("datePicker", "shortcutMoveDay", ...right),
    nextWeek: bind("datePicker", "shortcutMoveWeek", ...down),
    previousWeek: bind("datePicker", "shortcutMoveWeek", ...up),
    previousMonth: bind("datePicker", "shortcutChangeMonth", previousMonth),
    nextMonth: bind("datePicker", "shortcutChangeMonth", nextMonth),
    today: bind("datePicker", "shortcutToday", today),
    confirm: bind("datePicker", "shortcutConfirmDate", confirm),
    close: bind("datePicker", "shortcutCancelDate", close),
  },
  dateText: {
    confirm: bind("textInput", "shortcutConfirmDateText", confirm),
    close: bind("textInput", "shortcutCancelDateText", close),
  },
  title: { confirm: bind("textInput", "shortcutConfirmTitle", confirm) },
  memo: { confirm: bind("textInput", "shortcutConfirmMemo", confirm) },
  help: { close: bind("commonShortcuts", "shortcutDismiss", close) },
};

export type Scope = keyof typeof shortcuts;
type Values<T> = T[keyof T];
type Entry = { [S in Scope]: Values<typeof shortcuts[S]> }[Scope];
type TextKey = Entry["label"];

export function matchShortcut<S extends Scope>(scope: S, key: string) {
  const definitions = shortcuts[scope];
  return (Object.keys(definitions) as Array<keyof typeof definitions>).find(
    (action) => (definitions[action] as Binding).keys.includes(key),
  );
}

export function shortcutToken(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "metaKey" | "altKey">) {
  if (event.metaKey || event.altKey) return "";
  const shift = event.key === "Tab" && event.shiftKey ? "Shift+" : "";
  return (event.ctrlKey ? "Ctrl+" : "") + shift + event.key;
}

const symbols = new Map([
  ["ArrowDown", "↓"], ["ArrowUp", "↑"], ["ArrowLeft", "←"], ["ArrowRight", "→"],
  ["Escape", "Esc"], ["Ctrl+b", "Ctrl+B"],
]);

function formatKey(key: string) {
  return key.startsWith(LEADER) ? "Space → " + key.slice(1) : symbols.get(key) ?? key;
}

export function formatKeys(...bindings: Binding[]) {
  return bindings.flatMap(({ keys }) => keys.map(formatKey)).join(" / ");
}

function labels<T extends Record<string, Binding>>(scope: T) {
  return Object.fromEntries(Object.entries(scope).map(([id, binding]) =>
    [id, formatKeys(binding)],
  )) as Record<keyof T, string>;
}

export const SHORTCUT_KEYS = {
  ...labels(shortcuts.tree),
  previousMonth: formatKeys(shortcuts.calendar.previousMonth),
  nextMonth: formatKeys(shortcuts.calendar.nextMonth),
  resetMonth: formatKeys(shortcuts.calendar.resetMonth),
  ...labels(shortcuts.common),
  addProject: formatKeys(shortcuts.projects.addProject),
  openField: formatKeys(shortcuts.dialog.openField),
  clearDate: formatKeys(shortcuts.dialog.clearDate),
  close: formatKeys(shortcuts.help.close),
  toggleProjectsPane: formatKeys(shortcuts.workspace.toggleProjectsPane),
  changeTab: formatKeys(shortcuts.workspace.nextTab, shortcuts.workspace.previousTab),
};

export function getShortcutGroups(
  pane: ActivePane, view: CenterView, editing: boolean, sidebarVisible: boolean,
) {
  const scopes: Scope[] = editing
    ? ["dialog", "select", "datePicker", "title", "memo", "dateText"]
    : pane === "projects" ? ["projects"] : [view, "center"];
  if (!editing) {
    if (sidebarVisible) scopes.push("panes");
    scopes.push("workspace");
  }
  scopes.push("common", "help");
  const bindings = scopes.flatMap((scope) => Object.values(shortcuts[scope]) as Entry[]);
  return groupOrder.flatMap((group) => {
    const rows = new Map<TextKey, Binding[]>();
    for (const binding of bindings) {
      if (binding.group !== group) continue;
      const row = rows.get(binding.label) ?? [];
      row.push(binding);
      rows.set(binding.label, row);
    }
    const items = Array.from(rows, ([label, entries]) => ({
      label,
      keys: entries.flatMap(({ keys }) => keys.map(formatKey)),
    }));
    return items.length ? [{ group, items }] : [];
  });
}
