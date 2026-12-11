import { describe, expect, it } from "vitest";

import { STORAGE_KEYS } from "@/constants/storage";
import { requireDefined } from "@/test/requireDefined";

import { deleteLeaf, jobTreeStore, listChildren, listTrash, restoreLeaf, searchTree } from "./jobTree";

describe("mock definition soft deletion", () => {
  it("keeps a deleted task only in trash until restored", () => {
    const node = requireDefined(
      [...jobTreeStore.values()].find((item) => item.kind === "task" && item.lifecycleStatus !== "DELETE"),
    );
    const previousStatus = node.lifecycleStatus;
    try {
      expect(deleteLeaf(node.id)).toBe(true);
      expect(listChildren(node.pid).some((item) => item.id === node.id)).toBe(false);
      expect(searchTree({ keyword: node.id }).flatMap((group) => group.children ?? [])).toEqual([]);
      expect(listTrash().some((item) => item.id === node.id)).toBe(true);
      expect(localStorage.getItem(STORAGE_KEYS.mockDeletedDefinitions)).toContain(node.id);
      expect(restoreLeaf(node.id)?.lifecycleStatus).toBe("OFFLINE");
      expect(listChildren(node.pid).some((item) => item.id === node.id)).toBe(true);
      expect(localStorage.getItem(STORAGE_KEYS.mockDeletedDefinitions)).not.toContain(node.id);
    } finally {
      node.lifecycleStatus = previousStatus;
    }
  });
});
