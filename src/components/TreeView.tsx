import { getTreePath, isPathSegment } from "@/domain/nodes/treePath";
import { useLanguage } from "@/app/LanguageProvider";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { ChartGantt, PanelRight, List, ChevronDown, ChevronRight } from "lucide-react";
import { getSelectionScrollTop } from "@/app/selectionScroll";
import { SHORTCUT_KEYS } from "@/app/shortcutKeys";
import { TreePeriodCell, TreePeriodHeader } from "./TreePeriod";
import { TreeProgressLine } from "./TreeProgressLine";
import { TaskProgressInline } from "./TaskProgress";
import { NodeEditButton } from "./NodeEditButton";
import { TreeFilterHeader } from "./TreeFilterHeader";
import {
  getNodeDisplayTitle,
  nodeTitleClass,
  priorityBadgeClass,
  priorityLabel,
  statusBadgeClass,
  typeBadgeClass,
} from "@/domain/nodes/nodeAppearance";
import type { TaskProgressInfo } from "@/domain/nodes/progress";
import { buildProgressLinePoints, hasProgressLinePeriod } from "@/domain/nodes/progressLine";
import { toDateKey } from "@/utils/date";
import {
  getTimelineMarkers,
  getNodePeriodDates,
  getTimelineBoundsFromRanges,
  getTimelineModeFromRanges,
  getTimelinePeriodColumnMinWidth,
  getTodayLineStyle,
} from "@/domain/nodes/period";
import { TREE_PROGRESS_FILTERS, type TreeFilters } from "@/domain/nodes/treeFilters";
import { NODE_PRIORITIES, NODE_STATUSES, NODE_TYPES, type FlatTreeNode } from "@/domain/nodes/types";
import { Badge } from "@/components/ui/badge";
import { ShortcutTooltip } from "@/components/ui/shortcut-tooltip";
import { cn } from "@/lib/utils";

const INDENT_STEP = 22;
const TOGGLE_CENTER = 22; // 8px title padding + half of the 28px toggle.
const TREE_ROW_GAP = 6; // 4px between rows plus the two 1px borders.
const GUIDE_COLOR = "bg-muted-foreground/45";

export type TreeMode = "gantt" | "detail" | "list";

const modes = [
  { id: "gantt", icon: ChartGantt, ja: "ガント", en: "Gantt" },
  { id: "detail", icon: PanelRight, ja: "詳細", en: "Details" },
  { id: "list", icon: List, ja: "一覧", en: "List" },
] as const;

function getTreeColumns(periodColumnMinWidth: number, gantt: boolean) {
  const fields = "120px 68px 74px 82px 92px";
  return gantt
    ? `minmax(320px, 520px) ${fields} minmax(${periodColumnMinWidth}px, 1fr)`
    : `minmax(320px, 1fr) ${fields}`;
}

function IndentGuides({
  path,
  row,
  depth,
  guideColumns,
  hasExpandedChildren,
  isLastSibling,
}: {
  path: number[];
  row: number;
  depth: number;
  guideColumns: boolean[];
  hasExpandedChildren: boolean;
  isLastSibling: boolean;
}) {
  const nodeLeft = TOGGLE_CENTER + depth * INDENT_STEP;
  const branchLeft = nodeLeft - INDENT_STEP;
  const onPath = path[depth] === row;
  const vertical = (column: number) => (isPathSegment(path, row, column) ? "bg-primary/80" : GUIDE_COLOR);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0" data-tree-guides>
      {guideColumns.slice(0, -1).map((shouldContinue, index) =>
        shouldContinue ? (
          <span
            className={cn("absolute bottom-0 w-px", vertical(index))}
            key={index}
            style={{
              left: TOGGLE_CENTER + index * INDENT_STEP,
              top: -TREE_ROW_GAP,
            }}
          />
        ) : null,
      )}
      {depth > 0 ? (
        <>
          <span
            className={cn(
              "absolute w-px",
              vertical(depth - 1),
              isLastSibling || onPath ? "bottom-1/2" : "bottom-0",
            )}
            style={{ left: branchLeft, top: -TREE_ROW_GAP }}
          />
          {onPath && !isLastSibling && (
            <span
              className={cn("absolute top-1/2 bottom-0 w-px", GUIDE_COLOR)}
              style={{ left: branchLeft }}
            />
          )}
          <span
            className={cn("absolute top-1/2 h-px -translate-y-1/2", onPath ? "bg-primary/80" : GUIDE_COLOR)}
            style={{ left: branchLeft, width: INDENT_STEP }}
          />
        </>
      ) : null}
      {hasExpandedChildren ? (
        <span
          className={cn(
            "absolute bottom-0 w-px",
            onPath && depth + 1 < path.length ? "bg-primary/80" : GUIDE_COLOR,
          )}
          style={{ left: nodeLeft, top: "calc(50% + 14px)" }}
        />
      ) : null}
    </div>
  );
}

export function TreeView({
  mode,
  onModeChange,
  panel,
  editDisabled,
  expandedIds,
  filters,
  isFiltered,
  onChangeFilters,
  onEditNode,
  onSelectNode,
  onToggleExpanded,
  selectedId,
  taskProgressById,
  visibleNodes,
}: {
  mode: TreeMode;
  onModeChange: (mode: TreeMode) => void;
  panel: React.ReactNode;
  editDisabled: boolean;
  expandedIds: Set<string>;
  filters: TreeFilters;
  isFiltered: boolean;
  onChangeFilters: (filters: TreeFilters) => void;
  onEditNode: (nodeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onToggleExpanded: (nodeId: string) => void;
  selectedId: string | null;
  taskProgressById: Map<string, TaskProgressInfo>;
  visibleNodes: FlatTreeNode[];
}) {
  const { language, t } = useLanguage();
  const path = useMemo(() => getTreePath(visibleNodes, selectedId), [visibleNodes, selectedId]);
  const progressFilterLabels = {
    zero: "0%",
    partial: "1–99%",
    complete: "100%",
    none: t.treeFilterNoProgress,
  };
  const todayKey = toDateKey(new Date());
  const gantt = mode === "gantt";
  const periodRanges = useMemo(
    () =>
      !gantt
        ? []
        : [
            ...visibleNodes.map(({ node }) => getNodePeriodDates(node)),
            ...visibleNodes.map(({ descendantPeriod }) => descendantPeriod),
            ...(visibleNodes.some(({ node }) => hasProgressLinePeriod(node, taskProgressById.get(node.id)))
              ? [{ start: todayKey, end: todayKey }]
              : []),
          ],
    [gantt, taskProgressById, todayKey, visibleNodes],
  );
  const timelineMode = useMemo(() => getTimelineModeFromRanges(periodRanges), [periodRanges]);
  const timelineBounds = useMemo(
    () => getTimelineBoundsFromRanges(periodRanges, todayKey),
    [periodRanges, todayKey],
  );
  const markers = useMemo(
    () => getTimelineMarkers(timelineBounds, timelineMode, language),
    [language, timelineBounds, timelineMode],
  );
  const todayLineStyle = useMemo(
    () => getTodayLineStyle(timelineBounds, todayKey),
    [timelineBounds, todayKey],
  );
  const progressLinePoints = useMemo(
    () => (!gantt ? [] : buildProgressLinePoints(visibleNodes, taskProgressById, timelineBounds, todayKey)),
    [gantt, taskProgressById, timelineBounds, todayKey, visibleNodes],
  );
  const periodColumnMinWidth = useMemo(() => getTimelinePeriodColumnMinWidth(timelineMode), [timelineMode]);
  const treeColumns = getTreeColumns(periodColumnMinWidth, gantt);
  const treeMinWidth = 320 + 120 + 68 + 74 + 82 + 92 + 2 + (gantt ? periodColumnMinWidth : 0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const rowElementsRef = useRef(new Map<string, HTMLDivElement>());

  const registerRowElement = useCallback((nodeId: string, element: HTMLDivElement | null) => {
    if (element) {
      rowElementsRef.current.set(nodeId, element);
    } else {
      rowElementsRef.current.delete(nodeId);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      return;
    }

    const container = scrollContainerRef.current;
    const selectedRow = rowElementsRef.current.get(selectedId);
    if (!container || !selectedRow) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const rowRect = selectedRow.getBoundingClientRect();
    const nextScrollTop = getSelectionScrollTop({
      containerHeight: container.clientHeight,
      containerTop: containerRect.top,
      itemBottom: rowRect.bottom,
      itemHeight: rowRect.height,
      itemTop: rowRect.top,
      scrollTop: container.scrollTop,
    });

    if (nextScrollTop !== null) {
      container.scrollTo({ top: nextScrollTop, behavior: "auto" });
    }
  }, [selectedId, visibleNodes]);

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b border-border px-3 py-2">
        <nav className="flex min-w-0 flex-1 items-center gap-1 text-xs" aria-label={t.hierarchy}>
          {path.map((index, depth) => {
            const { node } = visibleNodes[index];
            const title = getNodeDisplayTitle(node, language);
            const current = depth === path.length - 1;
            return (
              <div className="flex min-w-0 items-center gap-1" key={node.id}>
                {depth > 0 && <ChevronRight className="size-3 shrink-0 text-muted-foreground" />}
                {current ? (
                  <span aria-current="location" className="truncate font-semibold" title={title}>
                    {title}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="truncate rounded px-1 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title={title}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.stopPropagation();
                    }}
                    onClick={() => onSelectNode(node.id)}
                  >
                    {title}
                  </button>
                )}
              </div>
            );
          })}
        </nav>
        <div className="flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5">
          {modes.map(({ id, icon: Icon, ...labels }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                mode === id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.stopPropagation();
              }}
              onClick={() => onModeChange(id)}
            >
              <Icon className="size-3.5" aria-hidden />
              {labels[language]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="min-h-0 min-w-0 flex-1 overflow-auto px-2 py-3" ref={scrollContainerRef}>
          {!isFiltered && visibleNodes.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t.treeEmpty}</div>
          ) : (
            <div style={{ minWidth: `${treeMinWidth}px` }}>
              <div
                className="mb-2 grid items-end gap-y-1 text-[11px] font-medium uppercase text-muted-foreground/90"
                style={{ gridTemplateColumns: treeColumns }}
              >
                <div className="flex items-center gap-3 pl-4">
                  Title
                  {isFiltered ? (
                    <button
                      className="rounded px-1 py-0.5 font-medium text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => onChangeFilters({})}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === "Tab") event.stopPropagation();
                      }}
                      type="button"
                    >
                      {t.treeFilterClear}
                    </button>
                  ) : null}
                </div>
                <span>{language === "ja" ? "期間" : "Period"}</span>
                <TreeFilterHeader
                  label="Type"
                  options={NODE_TYPES}
                  value={filters.type}
                  onChange={(type) => onChangeFilters({ ...filters, type })}
                />
                <TreeFilterHeader
                  label="Status"
                  options={NODE_STATUSES}
                  value={filters.status}
                  onChange={(status) => onChangeFilters({ ...filters, status })}
                />
                <TreeFilterHeader
                  getOptionLabel={priorityLabel}
                  label="Priority"
                  options={NODE_PRIORITIES}
                  value={filters.priority}
                  onChange={(priority) => onChangeFilters({ ...filters, priority })}
                />
                <TreeFilterHeader
                  getOptionLabel={(option) => progressFilterLabels[option]}
                  label="Progress"
                  options={TREE_PROGRESS_FILTERS}
                  value={filters.progress}
                  onChange={(progress) => onChangeFilters({ ...filters, progress })}
                />
                {gantt && (
                  <TreePeriodHeader
                    markers={markers}
                    timelineBounds={timelineBounds}
                    timelineMode={timelineMode}
                    todayLineStyle={todayLineStyle}
                  />
                )}
              </div>
              {visibleNodes.length === 0 ? (
                <div className="p-8 text-sm text-muted-foreground" role="status">
                  {t.treeFilterEmpty}
                </div>
              ) : null}
              <div className="relative flow-root">
                {visibleNodes.map(
                  (
                    { childCount, descendantPeriod, guideColumns, isLastSibling, node, depth, hasChildren },
                    row,
                  ) => {
                    const isSelected = node.id === selectedId;
                    const isExpanded = expandedIds.has(node.id);
                    const taskProgress = taskProgressById.get(node.id) ?? null;
                    return (
                      <div
                        className={cn(
                          "group mb-1 grid h-11 items-center rounded-md border text-sm",
                          depth === 0 && hasChildren && "bg-muted/50",
                          isSelected
                            ? "border-primary/80 bg-primary/10"
                            : "border-transparent hover:bg-muted",
                        )}
                        key={node.id}
                        onClick={() => onSelectNode(node.id)}
                        ref={(element) => registerRowElement(node.id, element)}
                        style={{ gridTemplateColumns: treeColumns }}
                      >
                        <div className="relative flex min-w-0 items-center gap-1 self-stretch pr-1 pl-2">
                          <IndentGuides
                            path={path}
                            row={row}
                            depth={depth}
                            guideColumns={guideColumns}
                            hasExpandedChildren={hasChildren && isExpanded}
                            isLastSibling={isLastSibling}
                          />
                          <div
                            className="relative flex min-w-0 flex-1 items-center"
                            style={{ marginLeft: depth * INDENT_STEP }}
                          >
                            <div className="mr-2 flex size-7 shrink-0 items-center justify-center">
                              {hasChildren ? (
                                <ShortcutTooltip
                                  keys={isExpanded ? SHORTCUT_KEYS.collapseNode : SHORTCUT_KEYS.expandNode}
                                  label={isExpanded ? t.collapse : t.expand}
                                >
                                  <button
                                    aria-label={isExpanded ? t.collapse : t.expand}
                                    className="grid h-7 w-7 place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      onToggleExpanded(node.id);
                                    }}
                                    type="button"
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="h-4 w-4" />
                                    ) : (
                                      <ChevronRight className="h-4 w-4" />
                                    )}
                                  </button>
                                </ShortcutTooltip>
                              ) : depth > 0 ? (
                                <span aria-hidden="true" className={cn("size-1 rounded-full", GUIDE_COLOR)} />
                              ) : null}
                            </div>
                            <button
                              className={cn(
                                "min-w-0 truncate rounded-md px-2 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                isSelected && "bg-accent",
                              )}
                              title={getNodeDisplayTitle(node, language)}
                              data-node-focus-id={node.id}
                              type="button"
                            >
                              <span
                                className={cn(
                                  hasChildren ? "font-semibold" : "font-medium",
                                  nodeTitleClass(node.status),
                                )}
                              >
                                {getNodeDisplayTitle(node, language)}
                              </span>
                              {hasChildren ? (
                                <span className="ml-2 rounded-full border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {childCount}
                                </span>
                              ) : null}
                            </button>
                          </div>
                          <NodeEditButton disabled={editDisabled} node={node} onEditNode={onEditNode} />
                        </div>
                        <TreePeriodCell
                          gantt={gantt}
                          descendantPeriod={descendantPeriod}
                          markers={markers}
                          node={node}
                          timelineBounds={timelineBounds}
                          todayLineStyle={todayLineStyle}
                        />
                        <Badge
                          variant="outline"
                          className={cn(
                            "justify-self-start px-1.5 py-0 text-[11px]",
                            typeBadgeClass(node.type),
                          )}
                        >
                          {node.type}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "justify-self-start px-1.5 py-0 text-[11px]",
                            statusBadgeClass(node.status),
                          )}
                        >
                          {node.status}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "justify-self-start px-1.5 py-0 text-[11px]",
                            priorityBadgeClass(node.priority),
                          )}
                        >
                          {priorityLabel(node.priority)}
                        </Badge>
                        <div className="min-w-0 pr-2">
                          <TaskProgressInline progress={taskProgress} />
                        </div>
                      </div>
                    );
                  },
                )}
                {gantt && (
                  <TreeProgressLine
                    points={progressLinePoints}
                    rowCount={visibleNodes.length}
                    todayLineStyle={todayLineStyle}
                    treeColumns={treeColumns}
                  />
                )}
              </div>
            </div>
          )}
        </div>
        {panel}
      </div>
    </>
  );
}
