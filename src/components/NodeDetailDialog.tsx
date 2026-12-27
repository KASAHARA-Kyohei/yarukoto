import { matchShortcut } from "@/app/shortcutKeys";
import { handleDetailSelectShortcut } from "@/hooks/keyboardShortcutHandlers";
import { useLanguage } from "@/app/LanguageProvider";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  DetailFieldShell,
  NodeDateField,
  NodePrioritySelectField,
  NodeStatusSelectField,
  NodeTypeSelectField,
  SaveStatusCard,
} from "./NodeDetailDialogFields";
import { TaskProgressDetail } from "./TaskProgress";
import {
  type DateEditMode,
  type DateField,
  type DetailSelectField,
  type DetailField,
  type SaveStatus,
} from "@/app/types";
import { getNodeDisplayTitle } from "@/domain/nodes/nodeAppearance";
import { isInvalidDateRange } from "@/domain/nodes/period";
import type { TaskProgressInfo } from "@/domain/nodes/progress";
import type {
  NodePriority,
  NodeStatus,
  NodeType,
  UpdateNodeInput,
  YarukotoNode,
} from "@/domain/nodes/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  blurEditableOnEnter,
  blurEditableOnEscape,
  isImeCompositionEnter,
  resolveTitleEnterKey,
} from "./nodeDetailDialogUtils";

export function NodeDetailDialog({
  inline = false,
  activeDateField,
  activeField,
  calendarCursorDate,
  dateEditMode,
  dateInputError,
  dateTextDraft,
  detailFieldRefs,
  node,
  onCancelDateTextEdit,
  onClearDateField,
  onCommitDateTextEdit,
  onCloseDetailSelect,
  onCommitOpenDetailSelect,
  onDateDraftValueChange,
  onDateOpenChange,
  onDateSelect,
  onActivateField,
  onMoveOpenDetailSelect,
  onOpenChange,
  onPriorityOpenChange,
  onPriorityValueChange,
  onStatusOpenChange,
  onStatusValueChange,
  onTypeOpenChange,
  onTypeValueChange,
  onUpdateNode,
  openDetailSelectField,
  open,
  priorityValue,
  saveError,
  saveStatus,
  statusValue,
  taskProgress,
  titleInputRef,
  typeValue,
}: {
  inline?: boolean;
  activeDateField: DateField | null;
  activeField: DetailField;
  calendarCursorDate: string | null;
  dateEditMode: DateEditMode | null;
  dateInputError: string | null;
  dateTextDraft: string;
  detailFieldRefs: {
    dueDate: RefObject<HTMLButtonElement | null>;
    memo: RefObject<HTMLTextAreaElement | null>;
    priority: RefObject<HTMLButtonElement | null>;
    startDate: RefObject<HTMLButtonElement | null>;
    status: RefObject<HTMLButtonElement | null>;
    type: RefObject<HTMLButtonElement | null>;
  };
  node: YarukotoNode | null;
  onCancelDateTextEdit: () => void;
  onClearDateField: (field: DateField) => void;
  onCommitDateTextEdit: () => void;
  onCloseDetailSelect: () => void;
  onCommitOpenDetailSelect: () => void;
  onDateDraftValueChange: (value: string) => void;
  onDateOpenChange: (field: DateField, open: boolean) => void;
  onDateSelect: (field: DateField, dateKey: string) => void;
  onActivateField: (field: DetailField) => void;
  onMoveOpenDetailSelect: (direction: 1 | -1) => void;
  onOpenChange: (open: boolean) => void;
  onPriorityOpenChange: (open: boolean) => void;
  onPriorityValueChange: (value: NodePriority) => void;
  onStatusOpenChange: (open: boolean) => void;
  onStatusValueChange: (value: NodeStatus) => void;
  onTypeOpenChange: (open: boolean) => void;
  onTypeValueChange: (value: NodeType) => void;
  onUpdateNode: (patch: UpdateNodeInput) => void;
  openDetailSelectField: DetailSelectField | null;
  open: boolean;
  priorityValue: NodePriority;
  saveError: string | null;
  saveStatus: SaveStatus;
  statusValue: NodeStatus;
  taskProgress: TaskProgressInfo | null;
  titleInputRef: RefObject<HTMLInputElement | null>;
  typeValue: NodeType;
}) {
  const [isAwaitingSecondTitleEnter, setIsAwaitingSecondTitleEnter] =
    useState(false);
  const { language, t } = useLanguage();
  const isTitleComposingRef = useRef(false);
  const pendingTitleCompositionEnterRef = useRef(false);
  const preserveTitleEnterOnNextChangeRef = useRef(false);

  const resetTitleEnterState = () => {
    pendingTitleCompositionEnterRef.current = false;
    preserveTitleEnterOnNextChangeRef.current = false;
    setIsAwaitingSecondTitleEnter(false);
  };

  useEffect(() => {
    isTitleComposingRef.current = false;
    resetTitleEnterState();
  }, [node?.id, open]);

  const handleTitleEnter = (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    if (!matchShortcut("title", event.key)) {
      return;
    }
    event.preventDefault();
    const isImeEnter =
      isTitleComposingRef.current || isImeCompositionEnter(event.nativeEvent);
    const next = resolveTitleEnterKey({
      isAwaitingSecondEnter: isAwaitingSecondTitleEnter,
      isImeEnter,
    });
    pendingTitleCompositionEnterRef.current = isImeEnter;
    preserveTitleEnterOnNextChangeRef.current =
      next.shouldPreserveOnNextChange;
    setIsAwaitingSecondTitleEnter(next.isAwaitingSecondEnter);
    if (next.shouldBlur) {
      event.currentTarget.blur();
    }
  };

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (preserveTitleEnterOnNextChangeRef.current) {
      preserveTitleEnterOnNextChangeRef.current = false;
      setIsAwaitingSecondTitleEnter(true);
    } else {
      setIsAwaitingSecondTitleEnter(false);
    }
    onUpdateNode({ title: event.currentTarget.value });
  };

  const handleTitleCompositionEnd = () => {
    isTitleComposingRef.current = false;
    if (!pendingTitleCompositionEnterRef.current) {
      return;
    }
    pendingTitleCompositionEnterRef.current = false;
    preserveTitleEnterOnNextChangeRef.current = true;
    setIsAwaitingSecondTitleEnter(true);
  };

  const handleSelectContentKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    handleDetailSelectShortcut({
      key: event.key,
      run: (action) => {
        event.preventDefault();
        event.stopPropagation();
        void action();
      },
      moveOpenDetailSelect: onMoveOpenDetailSelect,
      commitOpenDetailSelect: onCommitOpenDetailSelect,
      closeDetailSelect: onCloseDetailSelect,
    });
  };

  const form = node ? (
    <form
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
      onSubmit={(event) => event.preventDefault()}
    >
      <DetailFieldShell
        activeField={activeField}
        field="title"
        label="title"
        onActivateField={onActivateField}
      >
        <Input
          onChange={handleTitleChange}
          onBlur={resetTitleEnterState}
          onCompositionEnd={handleTitleCompositionEnd}
          onCompositionStart={() => {
            isTitleComposingRef.current = true;
            resetTitleEnterState();
          }}
          onFocus={resetTitleEnterState}
          onKeyDown={handleTitleEnter}
          placeholder={t.titlePlaceholder}
          ref={titleInputRef}
          value={node.title}
        />
      </DetailFieldShell>
      <div className="grid gap-3">
        <NodeTypeSelectField
          activeField={activeField}
          openDetailSelectField={openDetailSelectField}
          triggerRef={detailFieldRefs.type}
          typeValue={typeValue}
          onActivateField={onActivateField}
          onContentKeyDown={handleSelectContentKeyDown}
          onOpenChange={onTypeOpenChange}
          onValueChange={onTypeValueChange}
        />
        <TaskProgressDetail progress={taskProgress} />
        <NodeStatusSelectField
          activeField={activeField}
          openDetailSelectField={openDetailSelectField}
          statusValue={statusValue}
          triggerRef={detailFieldRefs.status}
          onActivateField={onActivateField}
          onContentKeyDown={handleSelectContentKeyDown}
          onOpenChange={onStatusOpenChange}
          onValueChange={onStatusValueChange}
        />
        <NodePrioritySelectField
          activeField={activeField}
          openDetailSelectField={openDetailSelectField}
          priorityValue={priorityValue}
          triggerRef={detailFieldRefs.priority}
          onActivateField={onActivateField}
          onContentKeyDown={handleSelectContentKeyDown}
          onOpenChange={onPriorityOpenChange}
          onValueChange={onPriorityValueChange}
        />
        <NodeDateField
          activeDateField={activeDateField}
          activeField={activeField}
          calendarCursorDate={calendarCursorDate}
          clearLabel={t.clearStartDate}
          dateEditMode={dateEditMode}
          dateInputError={dateInputError}
          dateTextDraft={dateTextDraft}
          field="startDate"
          label={t.startDate}
          node={node}
          placeholder={t.noStartDate}
          triggerRef={detailFieldRefs.startDate}
          onActivateField={onActivateField}
          onCancelDateTextEdit={onCancelDateTextEdit}
          onClearDateField={onClearDateField}
          onCommitDateTextEdit={onCommitDateTextEdit}
          onDateDraftValueChange={onDateDraftValueChange}
          onDateOpenChange={onDateOpenChange}
          onDateSelect={onDateSelect}
        />
        <NodeDateField
          activeDateField={activeDateField}
          activeField={activeField}
          calendarCursorDate={calendarCursorDate}
          clearLabel={t.clearDueDate}
          dateEditMode={dateEditMode}
          dateInputError={dateInputError}
          dateTextDraft={dateTextDraft}
          field="dueDate"
          label={t.dueDate}
          node={node}
          placeholder={t.noDueDate}
          triggerRef={detailFieldRefs.dueDate}
          onActivateField={onActivateField}
          onCancelDateTextEdit={onCancelDateTextEdit}
          onClearDateField={onClearDateField}
          onCommitDateTextEdit={onCommitDateTextEdit}
          onDateDraftValueChange={onDateDraftValueChange}
          onDateOpenChange={onDateOpenChange}
          onDateSelect={onDateSelect}
        />
      </div>
      {isInvalidDateRange(node) ? (
        <div className="rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {t.reversedDatesWarning}
        </div>
      ) : null}
      <DetailFieldShell
        activeField={activeField}
        field="memo"
        label="memo"
        onActivateField={onActivateField}
      >
        <Textarea
          className="min-h-48 resize-y leading-6"
          onChange={(event) =>
            onUpdateNode({ memo: event.currentTarget.value })
          }
          onKeyDown={blurEditableOnEnter}
          ref={detailFieldRefs.memo}
          value={node.memo}
        />
      </DetailFieldShell>
      <SaveStatusCard saveError={saveError} saveStatus={saveStatus} />
    </form>
  ) : null;

  if (inline) {
    return (
      <aside
        aria-label={t.editNode}
        data-detail-panel
        className="flex min-h-0 w-[clamp(280px,32%,420px)] max-w-[52%] shrink-0 flex-col border-l border-border bg-background"
        onFocusCapture={(event) => {
          if (!node) return;
          onOpenChange(true);
          if (event.target === titleInputRef.current) onActivateField("title");
          if (event.target === detailFieldRefs.memo.current) onActivateField("memo");
        }}
        onPointerDownCapture={(event) => {
          if (node && (event.target as Element).closest("label, button, input, textarea")) {
            onOpenChange(true);
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing || event.keyCode === 229 ||
              activeDateField || openDetailSelectField || event.defaultPrevented) return;
          event.preventDefault();
          event.stopPropagation();
          onOpenChange(false);
        }}
      >
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">{t.editNode}</h2>
        {form ?? <p className="p-4 text-sm text-muted-foreground">{t.selectNodeToEdit}</p>}
      </aside>
    );
  }

  return (
    <Dialog open={open && Boolean(node)} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[min(500px,calc(100vw-32px))]"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={blurEditableOnEscape}
      >
        <DialogHeader>
          <DialogTitle>{t.editNode}</DialogTitle>
          <DialogDescription>
            {node ? getNodeDisplayTitle(node, language) : t.selectNodeToEdit}
          </DialogDescription>
        </DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  );
}
