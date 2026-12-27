import { useLanguage } from "@/app/LanguageProvider";
import { SHORTCUT_KEYS } from "@/app/shortcutKeys";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { CalendarView } from "./components/CalendarView";
import { CenterHeader } from "./components/CenterHeader";
import { FocusHintOverlay } from "./components/FocusHintOverlay";
import { FooterText } from "./components/FooterText";
import { KanbanView } from "./components/KanbanView";
import { NodeDetailDialog } from "./components/NodeDetailDialog";
import { LlmTreeImportDialog } from "./components/LlmTreeImportDialog";
import { ProjectsPane } from "./components/ProjectsPane";
import { ReportView } from "./components/ReportView";
import { ShortcutHelp } from "./components/ShortcutHelp";
import { buildKanbanModel, findKanbanCard } from "./domain/nodes/kanban";
import { buildTaskProgressMap } from "./domain/nodes/progress";
import { getVisibleTree } from "./domain/nodes/tree";
import { filterTreeNodes, type TreeFilters } from "./domain/nodes/treeFilters";
import { Toolbar } from "./components/Toolbar";
import { TreeView, type TreeMode } from "./components/TreeView";
import type {
  ActivePane,
  CenterView,
  DetailField,
} from "@/app/types";
import { Button } from "@/components/ui/button";
import { getNodeDisplayTitle } from "@/domain/nodes/nodeAppearance";
import type { YarukotoNode } from "@/domain/nodes/types";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { getNextCenterView } from "./hooks/useKeyboardShortcuts";
import { useDateEditingState } from "./hooks/useDateEditingState";
import { useDetailSelectState } from "./hooks/useDetailSelectState";
import { useTheme } from "./hooks/useTheme";
import { useLlmTreeExchange } from "./hooks/useLlmTreeExchange";
import { useYarukotoNodes } from "./hooks/useYarukotoNodes";
import { cn } from "./lib/utils";

function App() {
  const { language, t } = useLanguage();
  const { cycleTheme, setThemeId, themeId } = useTheme();
  const [activePane, setActivePane] = useState<ActivePane>("center");
  const [isProjectsPaneVisible, setIsProjectsPaneVisible] = useState(true);
  const [centerView, setCenterView] = useState<CenterView>("tree");
  const [treeMode, setTreeMode] = useState<TreeMode>(() => {
    const stored = localStorage.getItem("yarukoto.treeMode");
    return stored === "detail" || stored === "list" ? stored : "gantt";
  });
  const inline = centerView === "tree" && treeMode === "detail";
  const pastedRow = useRef<string | null>(null);
  const [treeFilters, setTreeFilters] = useState<TreeFilters>({});
  const [collapsedFilterIds, setCollapsedFilterIds] = useState(new Set<string>());
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  // In detail mode the panel stays visible. Only editing captures detail shortcuts.
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [isFocusHintOpen, setIsFocusHintOpen] = useState(false);
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false);
  const [activeDetailField, setActiveDetailField] =
    useState<DetailField>("title");
  const centerPaneRef = useRef<HTMLElement | null>(null);
  const dueDateButtonRef = useRef<HTMLButtonElement | null>(null);
  const memoTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const priorityTriggerRef = useRef<HTMLButtonElement | null>(null);
  const startDateButtonRef = useRef<HTMLButtonElement | null>(null);
  const statusTriggerRef = useRef<HTMLButtonElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const typeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const detailFieldRefs = useMemo(
    () => ({
      dueDate: dueDateButtonRef,
      memo: memoTextareaRef,
      priority: priorityTriggerRef,
      startDate: startDateButtonRef,
      status: statusTriggerRef,
      title: titleInputRef,
      type: typeTriggerRef,
    }),
    [],
  );
  const {
    activeRootId,
    actionError,
    calendarNodes,
    changeNodeStatus,
    collapseCurrentTree,
    clearPendingUndoDelete,
    createChild,
    createRoot,
    createSiblingAbove,
    createSiblingBelow,
    deleteSelected,
    error,
    expandedIds,
    handleTreeClipboard,
    treeClipboardNotice,
    indentSelected,
    importTree,
    isLoading,
    isMutating,
    moveActiveRootDown,
    moveActiveRootUp,
    moveSelectedDown,
    moveSelectedUp,
    nodes,
    outdentSelected,
    pendingUndoDelete,
    restorePendingDelete,
    roots,
    saveError,
    saveStatus,
    scopedNodes,
    selectNode,
    selectedId,
    selectedNode,
    toggleExpanded,
    updateSelected,
    visibleNodes,
  } = useYarukotoNodes();
  const {
    clipboardError,
    copyReview,
    exportToFile,
    importFromFile,
    importText,
    isImportOpen,
    notice: llmExchangeNotice,
    openImport,
    setIsImportOpen,
    submitImport,
    updateImportText,
  } = useLlmTreeExchange({
    activeRootId,
    importTree,
    nodes,
  });
  const taskProgressById = useMemo(
    () => buildTaskProgressMap(scopedNodes),
    [scopedNodes],
  );
  const filteredNodes = useMemo(
    () =>
      Object.values(treeFilters).some((value) => value !== undefined)
        ? filterTreeNodes(scopedNodes, treeFilters, taskProgressById)
        : null,
    [scopedNodes, taskProgressById, treeFilters],
  );
  const treeExpandedIds = useMemo(() => {
    if (!filteredNodes) return expandedIds;
    return new Set(
      filteredNodes.filter(({ id }) => !collapsedFilterIds.has(id)).map(({ id }) => id),
    );
  }, [collapsedFilterIds, expandedIds, filteredNodes]);
  const treeVisibleNodes = useMemo(
    () =>
      filteredNodes
        ? getVisibleTree(filteredNodes, activeRootId, treeExpandedIds)
        : visibleNodes,
    [activeRootId, filteredNodes, treeExpandedIds, visibleNodes],
  );

  const updateTreeFilters = (filters: TreeFilters) => {
    setTreeFilters(filters);
    setCollapsedFilterIds(new Set());
  };

  const toggleTreeExpanded = useCallback((nodeId: string) => {
    if (!filteredNodes) {
      toggleExpanded(nodeId);
      return;
    }
    setCollapsedFilterIds((current) => {
      const next = new Set(current);
      if (!next.delete(nodeId)) next.add(nodeId);
      return next;
    });
  }, [filteredNodes, toggleExpanded]);

  const collapseTree = useCallback(() => {
    if (!filteredNodes) {
      collapseCurrentTree();
      return;
    }
    setCollapsedFilterIds(
      new Set(filteredNodes.filter(({ parentId }) => parentId !== null).map(({ id }) => id)),
    );
    selectNode(treeVisibleNodes[0]?.node.id ?? null);
  }, [collapseCurrentTree, filteredNodes, selectNode, treeVisibleNodes]);

  useEffect(() => {
    if (centerView !== "tree" || isDetailDialogOpen || isMutating) return;
    const revealPaste = selectedId !== null && selectedId === pastedRow.current;
    pastedRow.current = null;
    if (filteredNodes && !treeVisibleNodes.some(({ node }) => node.id === selectedId)) {
      if (revealPaste) {
        const parentId = selectedNode?.parentId;
        if (parentId && collapsedFilterIds.has(parentId) &&
            filteredNodes.some((node) => node.id === selectedId)) {
          toggleTreeExpanded(parentId);
        } else {
          setTreeFilters({});
          setCollapsedFilterIds(new Set());
        }
        return;
      }
      const nextId = treeVisibleNodes[0]?.node.id ?? null;
      if (nextId !== selectedId) selectNode(nextId);
    } else if (!filteredNodes && selectedId === null && activeRootId) {
      selectNode(activeRootId);
    }
  }, [
    activeRootId,
    centerView,
    collapsedFilterIds,
    filteredNodes,
    isDetailDialogOpen,
    isMutating,
    selectNode,
    selectedId,
    selectedNode,
    toggleTreeExpanded,
    treeVisibleNodes,
  ]);

  const kanbanModel = useMemo(
    () => buildKanbanModel(scopedNodes, language),
    [language, scopedNodes],
  );
  const selectedTaskProgress = useMemo(
    () =>
      selectedNode ? (taskProgressById.get(selectedNode.id) ?? null) : null,
    [selectedNode, taskProgressById],
  );
  const {
    activeDateField,
    calendarCursorDate,
    cancelDateTextEdit,
    clearActiveDate,
    clearDateField,
    closeDatePicker,
    commitCalendarDate,
    commitDateTextEdit,
    dateDraftValue,
    dateEditMode,
    dateInputError,
    handleDateOpenChange,
    handleDateSelect,
    moveCalendarCursorByDays,
    moveCalendarCursorByMonths,
    moveCalendarCursorToToday,
    openDatePicker,
    openDateTextEdit,
    resetDateInteraction,
    setDateDraftValue,
  } = useDateEditingState({
    activeDetailField,
    selectedNode,
    updateSelected,
  });
  const {
    closeDetailSelect,
    commitOpenDetailSelect,
    cyclePriorityValue,
    cycleStatusValue,
    cycleTypeValue,
    handlePriorityOpenChange,
    handlePriorityValueChange,
    handleStatusOpenChange,
    handleStatusValueChange,
    handleTypeOpenChange,
    handleTypeValueChange,
    moveOpenDetailSelect,
    openDetailSelect,
    openDetailSelectField,
    priorityValue,
    resetDetailSelectState,
    statusValue,
    typeValue,
  } = useDetailSelectState({
    selectedNode,
    updateSelected,
  });

  const focusTitleFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (inline && isDetailDialogOpen && selectedId && focusTitleFor.current === selectedId) {
      titleInputRef.current?.focus();
      focusTitleFor.current = null;
    }
  }, [inline, isDetailDialogOpen, selectedId]);

  const openDetailEditor = useCallback((node: YarukotoNode | null) => {
    if (!node) {
      return;
    }
    setActivePane("center");
    setIsDetailDialogOpen(true);
    setActiveDetailField("title");
    if (inline) focusTitleFor.current = node.id;
  }, [inline]);

  const closeEditor = () => {
    setIsDetailDialogOpen(false);
    if (inline) centerPaneRef.current?.focus({ preventScroll: true });
  };

  const handleEditNode = useCallback((nodeId: string) => {
    if (isMutating) return;
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (!node) return;

    selectNode(nodeId);
    openDetailEditor(node);
  }, [isMutating, nodes, openDetailEditor, selectNode]);

  const handleCreateRoot = useCallback(async () => {
    openDetailEditor(await createRoot());
  }, [createRoot, openDetailEditor]);

  const handleCreateRootInProjects = useCallback(async () => {
    await createRoot();
    setActivePane("projects");
  }, [createRoot]);

  const handleCreateChild = useCallback(async () => {
    openDetailEditor(await createChild());
  }, [createChild, openDetailEditor]);

  const handleCreateSiblingAbove = useCallback(async () => {
    openDetailEditor(await createSiblingAbove());
  }, [createSiblingAbove, openDetailEditor]);

  const handleCreateSiblingBelow = useCallback(async () => {
    openDetailEditor(await createSiblingBelow());
  }, [createSiblingBelow, openDetailEditor]);

  const handleImportedRoot = useCallback((root: YarukotoNode | null) => {
    if (!root) {
      return;
    }
    setActivePane("center");
    setCenterView("tree");
  }, []);

  useEffect(() => {
    if (!isDetailDialogOpen || !selectedNode) {
      resetDetailSelectState();
      resetDateInteraction();
    }
  }, [
    isDetailDialogOpen,
    resetDateInteraction,
    resetDetailSelectState,
    selectedNode?.id,
  ]);

  const moveCenterView = useCallback((direction: 1 | -1) => {
    setCenterView((current) => getNextCenterView(current, direction));
  }, []);

  const moveCalendarMonth = useCallback((direction: 1 | -1) => {
    setCalendarMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + direction, 1),
    );
  }, []);

  const resetCalendarMonthToToday = useCallback(() => {
    setCalendarMonth(new Date());
  }, []);

  const toggleProjectsPane = useCallback(() => {
    if (isProjectsPaneVisible) {
      setActivePane("center");
      if (!centerPaneRef.current?.contains(document.activeElement)) {
        centerPaneRef.current?.focus();
      }
    }
    setIsProjectsPaneVisible(!isProjectsPaneVisible);
  }, [isProjectsPaneVisible]);

  const handleFocusHintFocused = useCallback((element: HTMLElement) => {
    const pane = element.closest<HTMLElement>("[data-app-pane]")?.dataset
      .appPane as ActivePane | undefined;
    if (pane) {
      setActivePane(pane);
    }
    if (element === titleInputRef.current) {
      setActiveDetailField("title");
    } else if (element === typeTriggerRef.current) {
      setActiveDetailField("type");
    } else if (element === statusTriggerRef.current) {
      setActiveDetailField("status");
    } else if (element === priorityTriggerRef.current) {
      setActiveDetailField("priority");
    } else if (element === startDateButtonRef.current) {
      setActiveDetailField("startDate");
    } else if (element === dueDateButtonRef.current) {
      setActiveDetailField("dueDate");
    } else if (element === memoTextareaRef.current) {
      setActiveDetailField("memo");
    }
  }, []);

  useEffect(() => {
    if (!selectedNode) {
      return;
    }
    document.title = `${getNodeDisplayTitle(selectedNode, language)} - yarukoto`;
  }, [language, selectedNode]);

  useEffect(() => {
    if (
      centerView === "kanban" &&
      kanbanModel.firstCardId &&
      !findKanbanCard(kanbanModel, selectedId)
    ) {
      selectNode(kanbanModel.firstCardId);
    }
  }, [centerView, kanbanModel, selectNode, selectedId]);

  useKeyboardShortcuts({
    activeRootId,
    activeDateField,
    activeDetailField,
    activePane,
    centerView,
    changeNodeStatus,
    collapseCurrentTree: collapseTree,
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
    createChild: handleCreateChild,
    createRootAndEdit: handleCreateRoot,
    createRootInProjects: handleCreateRootInProjects,
    createSiblingAbove: handleCreateSiblingAbove,
    createSiblingBelow: handleCreateSiblingBelow,
    deleteSelected,
    detailFieldRefs,
    expandedIds: treeExpandedIds,
    indentSelected,
    isDetailDialogOpen,
    isDatePickerOpen: dateEditMode === "calendar",
    isDateTextEditing: dateEditMode === "text",
    isFocusHintOpen,
    isLlmImportOpen: isImportOpen,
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
    nodes: filteredNodes ?? nodes,
    openDatePicker,
    openDateTextEdit,
    openDetailSelect,
    openDetailSelectField,
    onCloseDetailDialog: closeEditor,
    onCloseShortcutHelp: () => setIsShortcutHelpOpen(false),
    onOpenDetailDialog: () => openDetailEditor(selectedNode),
    onTreeClipboard: async (command) => {
      const pastedId = await handleTreeClipboard(command);
      if (pastedId) pastedRow.current = pastedId;
    },
    onCopyLlmReview: copyReview,
    onExportToFile: exportToFile,
    onOpenFocusHint: () => setIsFocusHintOpen(true),
    onImportFromFile: async () => {
      handleImportedRoot(await importFromFile());
    },
    onOpenLlmImport: openImport,
    onOpenShortcutHelp: () => setIsShortcutHelpOpen(true),
    onToggleProjectsPane: toggleProjectsPane,
    pendingUndoDelete,
    outdentSelected,
    roots,
    resetCalendarMonthToToday,
    restorePendingDelete,
    selectNode,
    setActiveDetailField,
    setActivePane,
    selectedId,
    selectedNode,
    toggleExpanded: toggleTreeExpanded,
    visibleNodes: treeVisibleNodes,
  });

  if (isLoading) {
    return (
      <main className="grid h-full place-items-center bg-background text-sm text-muted-foreground">
        {t.starting}
      </main>
    );
  }

  if (error) {
    return (
      <main className="grid h-full place-items-center bg-background p-8">
        <section className="max-w-xl rounded-md border border-destructive/30 bg-card p-5 text-sm text-destructive shadow-sm">
          <h1 className="mb-2 text-base font-semibold">{t.startupFailed}</h1>
          <p className="whitespace-pre-wrap">{error}</p>
        </section>
      </main>
    );
  }

  const editor = (
    <NodeDetailDialog
      inline={inline}
      activeField={activeDetailField}
      activeDateField={activeDateField}
      calendarCursorDate={calendarCursorDate}
      dateEditMode={dateEditMode}
      dateInputError={dateInputError}
      dateTextDraft={dateDraftValue}
      detailFieldRefs={detailFieldRefs}
      node={selectedNode}
      onCancelDateTextEdit={cancelDateTextEdit}
      onClearDateField={clearDateField}
      onCommitDateTextEdit={commitDateTextEdit}
      onCloseDetailSelect={closeDetailSelect}
      onCommitOpenDetailSelect={commitOpenDetailSelect}
      onDateDraftValueChange={setDateDraftValue}
      onDateOpenChange={handleDateOpenChange}
      onDateSelect={handleDateSelect}
      openDetailSelectField={openDetailSelectField}
      open={isDetailDialogOpen}
      onMoveOpenDetailSelect={moveOpenDetailSelect}
      priorityValue={priorityValue}
      saveError={saveError}
      saveStatus={saveStatus}
      statusValue={statusValue}
      taskProgress={selectedTaskProgress}
      titleInputRef={titleInputRef}
      typeValue={typeValue}
      onActivateField={setActiveDetailField}
      onOpenChange={(open) => open ? setIsDetailDialogOpen(true) : closeEditor()}
      onPriorityOpenChange={handlePriorityOpenChange}
      onPriorityValueChange={handlePriorityValueChange}
      onStatusOpenChange={handleStatusOpenChange}
      onStatusValueChange={handleStatusValueChange}
      onTypeOpenChange={handleTypeOpenChange}
      onTypeValueChange={handleTypeValueChange}
      onUpdateNode={(patch) => void updateSelected(patch)}
    />
  );

  const leavePanel = (target: EventTarget) => {
    if (inline && isDetailDialogOpen && target instanceof Element &&
        target.closest("main") && !target.closest("[data-detail-panel]")) {
      setIsDetailDialogOpen(false);
    }
  };

  return (
    <main
      className="flex h-full min-h-0 bg-background text-foreground"
      onPointerDownCapture={(event) => leavePanel(event.target)}
      onFocusCapture={(event) => leavePanel(event.target)}
    >
      <ProjectsPane
        activePane={activePane}
        activeRootId={activeRootId}
        isMutating={isMutating}
        isVisible={isProjectsPaneVisible}
        roots={roots}
        themeId={themeId}
        onActivate={() => setActivePane("projects")}
        onChangeTheme={setThemeId}
        onCreateRoot={() => void handleCreateRoot()}
        onMoveDown={() => void moveActiveRootDown()}
        onMoveUp={() => void moveActiveRootUp()}
        onSelectRoot={selectNode}
      />

      <section
        className={cn(
          "relative flex min-w-0 flex-1 flex-col bg-card/60 ring-inset transition-[box-shadow,background-color]",
          activePane === "center"
            ? "bg-card"
            : "after:pointer-events-none after:absolute after:inset-0 after:bg-foreground/7 after:content-['']",
        )}
        data-app-pane="center"
        ref={centerPaneRef}
        tabIndex={-1}
        onMouseDown={() => setActivePane("center")}
      >
        <CenterHeader
          view={centerView}
          onChangeView={(view) => {
            setActivePane("center");
            setCenterView(view);
          }}
        />
        {centerView === "tree" ? (
          <>
            <Toolbar
              canFileExport={activeRootId !== null}
              canExport={activeRootId !== null}
              disabled={!selectedNode || isMutating}
              isLoading={isMutating}
              onEdit={() => openDetailEditor(selectedNode)}
              onAddChild={() => void handleCreateChild()}
              onAddSiblingAbove={() => void handleCreateSiblingAbove()}
              onAddSiblingBelow={() => void handleCreateSiblingBelow()}
              onCollapseTree={collapseTree}
              onDelete={() => void deleteSelected()}
              onIndent={() => void indentSelected()}
              onExportToFile={() => void exportToFile()}
              onImportFromFile={() => {
                void importFromFile().then(handleImportedRoot);
              }}
              onImport={() => void openImport()}
              onMoveDown={() => void moveSelectedDown()}
              onMoveUp={() => void moveSelectedUp()}
              onOutdent={() => void outdentSelected()}
              onExport={() => void copyReview()}
            />
            <TreeView
              mode={treeMode}
              panel={inline ? editor : null}
              onModeChange={(mode) => {
                setTreeMode(mode);
                localStorage.setItem("yarukoto.treeMode", mode);
              }}
              editDisabled={isMutating}
              expandedIds={treeExpandedIds}
              filters={treeFilters}
              isFiltered={filteredNodes !== null}
              selectedId={selectedId}
              taskProgressById={taskProgressById}
              visibleNodes={treeVisibleNodes}
              onEditNode={handleEditNode}
              onChangeFilters={updateTreeFilters}
              onSelectNode={selectNode}
              onToggleExpanded={toggleTreeExpanded}
            />
          </>
        ) : (
          <>
            {centerView === "calendar" ? (
              <CalendarView
                editDisabled={isMutating}
                month={calendarMonth}
                nodes={calendarNodes}
                selectedId={selectedId}
                onChangeMonth={setCalendarMonth}
                onEditNode={handleEditNode}
                onSelectNode={selectNode}
              />
            ) : null}
            {centerView === "kanban" ? (
              <KanbanView
                disabled={isMutating}
                model={kanbanModel}
                selectedId={selectedId}
                onChangeStatus={changeNodeStatus}
                onEditNode={handleEditNode}
                onSelectNode={selectNode}
              />
            ) : null}
            {centerView === "report" ? (
              <ReportView
                editDisabled={isMutating}
                nodes={scopedNodes}
                selectedId={selectedId}
                onEditNode={handleEditNode}
                onSelectNode={selectNode}
              />
            ) : null}
          </>
        )}
        <footer className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          {actionError ? (
            <span className="text-destructive">
              {t.actionFailed(actionError)}
            </span>
          ) : treeClipboardNotice ? (
            <span role="status">{treeClipboardNotice}</span>
          ) : llmExchangeNotice ? (
            <span
              className={
                llmExchangeNotice.kind === "error" ? "text-destructive" : undefined
              }
            >
              {llmExchangeNotice.text}
            </span>
          ) : pendingUndoDelete ? (
            <span className="inline-flex items-center gap-2">
              <span>
                {t.deletedNode(getNodeDisplayTitle(pendingUndoDelete, language))}
              </span>
              <Button
                className="h-6 px-2 text-xs"
                shortcut={SHORTCUT_KEYS.undo}
                size="sm"
                type="button"
                variant="outline"
                onClick={() => void restorePendingDelete()}
              >
                {t.undo}
              </Button>
              <Button
                className="h-6 px-2 text-xs"
                size="sm"
                type="button"
                variant="ghost"
                onClick={clearPendingUndoDelete}
              >
                {t.close}
              </Button>
            </span>
          ) : isMutating ? (
            <span>{t.saving}</span>
          ) : (
            <FooterText activePane={activePane} view={centerView} />
          )}
        </footer>
      </section>
      {!inline && editor}
      <LlmTreeImportDialog
        clipboardError={clipboardError}
        isImporting={isMutating}
        open={isImportOpen}
        text={importText}
        onImport={(document) => {
          void submitImport(document).then(handleImportedRoot);
        }}
        onOpenChange={setIsImportOpen}
        onTextChange={updateImportText}
      />
      {isShortcutHelpOpen ? (
        <ShortcutHelp
          isProjectsPaneVisible={isProjectsPaneVisible}
          activePane={activePane}
          centerView={centerView}
          isDetailDialogOpen={isDetailDialogOpen}
          onClose={() => setIsShortcutHelpOpen(false)}
        />
      ) : null}
      {isFocusHintOpen ? (
        <FocusHintOverlay
          onClose={() => setIsFocusHintOpen(false)}
          onFocused={handleFocusHintFocused}
        />
      ) : null}
    </main>
  );
}

export default App;
