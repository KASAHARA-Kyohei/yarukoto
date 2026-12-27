import { useLanguage } from "@/app/LanguageProvider";
import { getShortcutGroups, SHORTCUT_KEYS } from "@/app/shortcutKeys";
import type { ActivePane, CenterView } from "@/app/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ShortcutHelp({
  activePane,
  centerView,
  isDetailDialogOpen,
  isProjectsPaneVisible,
  onClose,
}: {
  activePane: ActivePane;
  centerView: CenterView;
  isDetailDialogOpen: boolean;
  isProjectsPaneVisible: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const groups = getShortcutGroups(activePane, centerView, isDetailDialogOpen, isProjectsPaneVisible);
  const context = isDetailDialogOpen ? t.editDialog : activePane === "projects" ? "Projects" : centerView;
  const hints = new Map([
    ["clipboard", t.shortcutLeaderHint + " " + t.shortcutPasteHint],
    ["datePicker", t.shortcutDateHint],
    ["textInput", t.shortcutTextHint],
  ]);
  if (context === "tree") hints.set("navigation", t.shortcutSequenceHint);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[94vh] w-[min(1060px,calc(100vw-40px))]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {t.shortcuts}
            <span className="text-sm font-normal capitalize text-muted-foreground">{context}</span>
            <kbd className="ml-auto text-xs font-normal text-muted-foreground">
              {SHORTCUT_KEYS.close} / {SHORTCUT_KEYS.help}
            </kbd>
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-3 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/40" tabIndex={0}>
          <div className="gap-8 md:columns-2">
            {groups.map(({ group, items }) => (
              <section key={group} className="break-inside-avoid pb-4">
                <h2 className="mb-1 border-b border-border pb-1.5 text-sm font-semibold">
                  {t[group]}
                </h2>
                {hints.has(group) && (
                  <p className="mb-1 text-xs leading-relaxed text-muted-foreground">{hints.get(group)}</p>
                )}
                <dl className="grid grid-cols-[minmax(0,31%)_1fr] items-center gap-x-3 gap-y-1 pt-1 text-sm">
                  {items.map(({ label, keys }) => (
                    <div className="contents" key={label}>
                      <dt className="flex flex-wrap gap-1">
                        {keys.map((key) => (
                          <kbd key={key} className="whitespace-nowrap rounded border border-border bg-muted px-1.5 py-px font-mono text-xs">
                            {key}
                          </kbd>
                        ))}
                      </dt>
                      <dd>{t[label]}</dd>
                    </div>
                  ))}
                  {context === "kanban" && group === "editing" && (
                    <div className="contents">
                      <dt className="text-xs text-muted-foreground">{t.drag}</dt>
                      <dd>{t.shortcutDropCard}</dd>
                    </div>
                  )}
                </dl>
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
