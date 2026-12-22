import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useLanguage } from "@/app/LanguageProvider";
import {
  buildPastedNodes,
  copyTreeNodes,
  type TreeClipboardCommand,
} from "@/domain/nodes/treeClipboard";
import { getAncestorIds } from "@/domain/nodes/tree";
import type { YarukotoNode } from "@/domain/nodes/types";
import { nodeRepository } from "@/repositories/nodeRepository";

export function useTreeClipboard({
  nodes,
  selectedNode,
  runAction,
  loadNodes,
  setExpandedIds,
}: {
  nodes: YarukotoNode[];
  selectedNode: YarukotoNode | null;
  runAction: <T>(action: () => Promise<T>) => Promise<T | null>;
  loadNodes: (selectedId: string) => Promise<void>;
  setExpandedIds: Dispatch<SetStateAction<Set<string>>>;
}) {
  const { t } = useLanguage();
  const clipboard = useRef<YarukotoNode[]>([]);
  const [notice, setNotice] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleTreeClipboard = useCallback(async (command: TreeClipboardCommand) => {
    if (!selectedNode) return;
    if (command === "copyBranch" || command === "copyNode") {
      clipboard.current = copyTreeNodes(nodes, selectedNode, command === "copyBranch");
      setNotice({ text: t.nodesCopied(clipboard.current.length) });
      return;
    }
    if (!clipboard.current.length) {
      setNotice({ text: t.emptyTreeClipboard });
      return;
    }

    setNotice(null);
    return runAction(async () => {
      const pasted = buildPastedNodes(clipboard.current, selectedNode, command, nodes);
      await nodeRepository.pasteNodes(pasted);
      await loadNodes(pasted[0].id);
      setExpandedIds((current) => {
        const next = new Set(current);
        for (const id of getAncestorIds(nodes, selectedNode.id)) next.add(id);
        for (const node of pasted) {
          if (node.parentId) next.add(node.parentId);
        }
        return next;
      });
      setNotice({ text: t.nodesPasted(pasted.length) });
      return pasted[0].id;
    });
  }, [loadNodes, nodes, runAction, selectedNode, setExpandedIds, t]);

  return { handleTreeClipboard, treeClipboardNotice: notice?.text };
}
