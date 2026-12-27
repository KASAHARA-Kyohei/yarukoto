import { describe, expect, it } from "vitest";
import { messages } from "./messages";
import {
  formatKeys, getShortcutGroups, matchShortcut, shortcutToken, shortcuts, type Scope,
} from "./shortcutKeys";

describe("shortcut help coverage", () => {
  const contexts = [
    ["center", "tree", false, ["tree", "center", "workspace", "panes"]],
    ["center", "calendar", false, ["calendar", "center", "workspace", "panes"]],
    ["center", "report", false, ["report", "center", "workspace", "panes"]],
    ["center", "kanban", false, ["kanban", "center", "workspace", "panes"]],
    ["projects", "tree", false, ["projects", "workspace", "panes"]],
    ["center", "tree", true, ["dialog", "datePicker", "select", "dateText", "title", "memo"]],
  ] as const;

  it.each(contexts)("matches executable keys for %s / %s / editor=%s", (pane, view, editing, scopes) => {
    const groups = getShortcutGroups(pane, view, editing, true);
    const rendered = groups.flatMap(({ group, items }) =>
      items.flatMap(({ keys, label }) => keys.map((key) => [group, label, key])),
    );
    const expected = [];
    const seen = new Set<string>();
    for (const scope of [...scopes, "common", "help"] as const) {
      for (const [action, binding] of Object.entries(shortcuts[scope])) {
        for (const key of binding.keys) {
          const contextKey = (editing || scope === "help" ? scope : "workspace") + ":" + key;
          expect(seen.has(contextKey), contextKey).toBe(false);
          seen.add(contextKey);
          expect(matchShortcut(scope, key)).toBe(action);
          expected.push([binding.group, binding.label, formatKeys({ ...binding, keys: [key] })]);
        }
      }
    }
    expect(rendered.sort()).toEqual(expected.sort());
    for (const t of Object.values(messages)) {
      for (const { group, items } of groups) {
        expect(t[group]).toBeTruthy();
        for (const { label } of items) expect(t[label].trim()).not.toBe("");
      }
    }
  });

  it("covers every scope and keeps the six tree sections in order", () => {
    const scopes = new Set<Scope>(["common", "help"]);
    for (const context of contexts) context[3].forEach((scope) => scopes.add(scope));
    expect([...scopes].sort()).toEqual(Object.keys(shortcuts).sort());
    expect(getShortcutGroups("center", "tree", false, true).map(({ group }) => group))
      .toEqual(["navigation", "editing", "hierarchy", "clipboard", "exchange", "commonShortcuts"]);
  });

  it("hides pane navigation with the sidebar closed but retains the toggle", () => {
    const labels = getShortcutGroups("center", "tree", false, false)
      .flatMap(({ items }) => items.map(({ label }) => label));
    expect(labels).not.toContain("shortcutPreviousPane");
    expect(labels).not.toContain("shortcutNextPane");
    expect(labels).toContain("shortcutToggleProjectsPane");
  });

  it("distinguishes modifiers and uppercase commands", () => {
    const tab = { key: "Tab", ctrlKey: true, shiftKey: true, altKey: false, metaKey: false };
    expect(matchShortcut("workspace", shortcutToken(tab))).toBe("previousTab");
    expect(matchShortcut("panes", shortcutToken({ ...tab, ctrlKey: false }))).toBe("previous");
    expect(matchShortcut("tree", shortcutToken({ ...tab, key: "P", ctrlKey: false }))).toBe("importJson");
    expect(matchShortcut("tree", shortcutToken({ ...tab, key: "p", metaKey: true }))).toBeUndefined();
  });
});
