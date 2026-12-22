import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nodeRepository } from "../repositories/nodeRepository";
import type { PendingUndoDelete, SaveStatus } from "@/app/types";
import {
  findRootId,
  getRootNodes,
  getScopedNodes,
  getVisibleTree,
} from "@/domain/nodes/tree";
import type { YarukotoNode } from "@/domain/nodes/types";
import {
  getExpandedIdsForLoadedTree,
  getExpandedIdsForSelection,
  resolveCollapsedTreeState,
  resolveLoadedTreeState,
} from "./yarukotoNodeState";
import { usePendingUndoDeleteExpiry } from "./usePendingUndoDeleteExpiry";
import { useTreeClipboard } from "./useTreeClipboard";
import { useYarukotoNodeMutations } from "./useYarukotoNodeMutations";

export function useYarukotoNodes() {
  const [nodes, setNodes] = useState<YarukotoNode[]>([]);
  const [activeRootId, setActiveRootId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [pendingUndoDelete, setPendingUndoDelete] =
    useState<PendingUndoDelete | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const activeRootIdRef = useRef<string | null>(null);

  const roots = useMemo(() => getRootNodes(nodes), [nodes]);
  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedId) ?? null,
    [nodes, selectedId],
  );
  const visibleNodes = useMemo(
    () => getVisibleTree(nodes, activeRootId, expandedIds),
    [activeRootId, expandedIds, nodes],
  );
  const scopedNodes = useMemo(
    () => getScopedNodes(nodes, activeRootId),
    [activeRootId, nodes],
  );
  const calendarNodes = useMemo(
    () => scopedNodes.filter((node) => node.startDate || node.dueDate),
    [scopedNodes],
  );

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    activeRootIdRef.current = activeRootId;
  }, [activeRootId]);

  const loadNodes = useCallback(async (preferredSelectedId?: string | null) => {
    const nextNodes = await nodeRepository.listNodes();
    const { activeRootId, nextRoots, selectedId } = resolveLoadedTreeState({
      currentActiveRootId: activeRootIdRef.current,
      currentSelectedId: selectedIdRef.current,
      nextNodes,
      preferredSelectedId,
    });

    setNodes(nextNodes);
    setActiveRootId(activeRootId);
    setSelectedId(selectedId);
    setExpandedIds((current) => {
      return getExpandedIdsForLoadedTree({
        activeRootId,
        currentExpandedIds: current,
        nextNodes,
        nextRoots,
      });
    });
  }, []);

  useEffect(() => {
    const boot = async () => {
      try {
        setIsLoading(true);
        await nodeRepository.init();
        await loadNodes();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught));
      } finally {
        setIsLoading(false);
      }
    };

    void boot();
  }, [loadNodes]);

  const selectNode = useCallback(
    (nodeId: string | null) => {
      setSelectedId(nodeId);
      if (nodeId === null) return;

      const rootId = findRootId(nodes, nodeId);
      if (rootId) {
        setActiveRootId(rootId);
        setExpandedIds((current) =>
          getExpandedIdsForSelection(current, nodes, nodeId),
        );
      }
    },
    [nodes],
  );

  const toggleExpanded = useCallback((nodeId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const collapseCurrentTree = useCallback(() => {
    const { expandedIds, selectedId } = resolveCollapsedTreeState({
      activeRootId,
      nextRoots: roots,
    });
    setExpandedIds(expandedIds);
    setSelectedId(selectedId);
  }, [activeRootId, roots]);

  usePendingUndoDeleteExpiry(pendingUndoDelete, setPendingUndoDelete);

  const runAction = useCallback(async <T,>(action: () => Promise<T>) => {
    setActionError(null);
    setIsMutating(true);
    try {
      return await action();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : String(caught));
      return null;
    } finally {
      setIsMutating(false);
    }
  }, []);

  const { handleTreeClipboard, treeClipboardNotice } = useTreeClipboard({
    nodes,
    selectedNode,
    runAction,
    loadNodes,
    setExpandedIds,
  });

  const moveActiveRootUp = useCallback(async () => {
    if (!activeRootId) {
      return;
    }
    const currentIndex = roots.findIndex((root) => root.id === activeRootId);
    if (currentIndex <= 0) {
      return;
    }
    await runAction(async () => {
      await nodeRepository.moveUp(activeRootId);
      await loadNodes(activeRootId);
    });
  }, [activeRootId, loadNodes, roots, runAction]);

  const moveActiveRootDown = useCallback(async () => {
    if (!activeRootId) {
      return;
    }
    const currentIndex = roots.findIndex((root) => root.id === activeRootId);
    if (currentIndex === -1 || currentIndex >= roots.length - 1) {
      return;
    }
    await runAction(async () => {
      await nodeRepository.moveDown(activeRootId);
      await loadNodes(activeRootId);
    });
  }, [activeRootId, loadNodes, roots, runAction]);

  const {
    changeNodeStatus,
    clearPendingUndoDelete,
    createChild,
    createRoot,
    createSiblingAbove,
    createSiblingBelow,
    deleteSelected,
    indentSelected,
    importTree,
    moveSelectedDown,
    moveSelectedUp,
    outdentSelected,
    restorePendingDelete,
    updateSelected,
  } = useYarukotoNodeMutations({
    loadNodes,
    nodes,
    pendingUndoDelete,
    runAction,
    selectedNode,
    setExpandedIds,
    setNodes,
    setPendingUndoDelete,
    setSaveError,
    setSaveStatus,
    visibleNodes,
  });

  return {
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
    moveSelectedDown,
    moveSelectedUp,
    moveActiveRootDown,
    moveActiveRootUp,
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
  };
}
