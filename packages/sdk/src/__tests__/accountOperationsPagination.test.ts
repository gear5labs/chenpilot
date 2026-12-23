import { describe, expect, it } from "@jest/globals";
import {
  getPaginatedAccountOperations,
  encodeAccountOperationCursor,
  decodeAccountOperationCursor,
  AccountOperationsPaginationError,
  type AccountOperationRecord,
} from "../accountOperationsPagination";

describe("Account Operations Stable Cursor Pagination (#870)", () => {
  const sampleOps: AccountOperationRecord[] = [
    { id: "op-1", createdAt: "2026-01-01T10:00:00.000Z", type: "payment", details: {} },
    { id: "op-2", createdAt: "2026-01-01T10:00:00.000Z", type: "payment", details: {} },
    { id: "op-3", createdAt: "2026-01-01T09:00:00.000Z", type: "create_account", details: {} },
    { id: "op-4", createdAt: "2026-01-01T08:00:00.000Z", type: "payment", details: {} },
  ];

  it("returns default limit 20 and sorts stably (descending time, ascending id)", () => {
    const result = getPaginatedAccountOperations(sampleOps);
    expect(result.items).toHaveLength(4);
    // op-1 and op-2 have same timestamp, so op-1 comes before op-2 (ascending id)
    expect(result.items[0].id).toBe("op-1");
    expect(result.items[1].id).toBe("op-2");
    expect(result.items[2].id).toBe("op-3");
    expect(result.items[3].id).toBe("op-4");
    expect(result.hasMore).toBe(false);
  });

  it("respects custom limit and provides nextCursor", () => {
    const page1 = getPaginatedAccountOperations(sampleOps, { limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.items[0].id).toBe("op-1");
    expect(page1.items[1].id).toBe("op-2");
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeDefined();

    const page2 = getPaginatedAccountOperations(sampleOps, { limit: 2, cursor: page1.nextCursor });
    expect(page2.items).toHaveLength(2);
    expect(page2.items[0].id).toBe("op-3");
    expect(page2.items[1].id).toBe("op-4");
    expect(page2.hasMore).toBe(false);
    expect(page2.nextCursor).toBeUndefined();
  });

  it("rejects limit exceeding 100 with explicit error", () => {
    expect(() => getPaginatedAccountOperations(sampleOps, { limit: 101 })).toThrow(
      /Limit cannot exceed 100/
    );
  });

  it("rejects malformed or invalid cursors", () => {
    expect(() => getPaginatedAccountOperations(sampleOps, { cursor: "invalid-base64-!!!" })).toThrow(
      /Invalid cursor/
    );
  });

  it("encodes and decodes cursors correctly", () => {
    const cursor = encodeAccountOperationCursor({ createdAt: "2026-01-01T00:00:00.000Z", id: "op-99" });
    const decoded = decodeAccountOperationCursor(cursor);
    expect(decoded).toEqual({ createdAt: "2026-01-01T00:00:00.000Z", id: "op-99" });
  });
});
