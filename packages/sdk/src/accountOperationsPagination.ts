/**
 * Stable cursor pagination for account operations (#870).
 */

import { SdkError, ErrorCategory } from "./errors";

export interface AccountOperationRecord {
  id: string;
  createdAt: string;
  type: string;
  details: Record<string, unknown>;
}

export interface AccountOperationPageOptions {
  limit?: number;
  cursor?: string;
  order?: "asc" | "desc";
}

export interface AccountOperationPageResult {
  items: AccountOperationRecord[];
  nextCursor?: string;
  hasMore: boolean;
}

export class AccountOperationsPaginationError extends SdkError {
  constructor(message: string, code = "INVALID_PAGINATION") {
    super({
      category: ErrorCategory.VALIDATION,
      code,
      message,
      recoverable: false,
    });
    this.name = "AccountOperationsPaginationError";
  }
}

/**
 * Encode an opaque cursor from an operation record.
 */
export function encodeAccountOperationCursor(record: { createdAt: string; id: string }): string {
  const payload = `${record.createdAt}|${record.id}`;
  return Buffer.from(payload, "utf8").toString("base64");
}

/**
 * Decode an opaque cursor into timestamp and operation ID.
 */
export function decodeAccountOperationCursor(cursor: string): { createdAt: string; id: string } {
  try {
    const decoded = Buffer.from(cursor, "base64").toString("utf8");
    const parts = decoded.split("|");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error("Malformed cursor structure");
    }
    return { createdAt: parts[0], id: parts[1] };
  } catch {
    throw new AccountOperationsPaginationError("Invalid cursor format", "INVALID_CURSOR");
  }
}

/**
 * Paginate a list of account operations stably using cursors.
 */
export function getPaginatedAccountOperations(
  operations: AccountOperationRecord[],
  options: AccountOperationPageOptions = {}
): AccountOperationPageResult {
  const limit = options.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AccountOperationsPaginationError("Limit cannot exceed 100", "LIMIT_EXCEEDED");
  }

  // Sort stably: createdAt descending, then id ascending
  const sorted = [...operations].sort((a, b) => {
    const timeComp = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (timeComp !== 0) return timeComp;
    return a.id.localeCompare(b.id);
  });

  let filtered = sorted;
  if (options.cursor) {
    const decoded = decodeAccountOperationCursor(options.cursor);
    const cursorTime = new Date(decoded.createdAt).getTime();
    filtered = sorted.filter((op) => {
      const opTime = new Date(op.createdAt).getTime();
      if (opTime < cursorTime) return true;
      if (opTime === cursorTime) {
        return op.id.localeCompare(decoded.id) > 0;
      }
      return false;
    });
  }

  const items = filtered.slice(0, limit);
  const hasMore = filtered.length > limit;
  let nextCursor: string | undefined;
  if (hasMore && items.length > 0) {
    const lastItem = items[items.length - 1];
    nextCursor = encodeAccountOperationCursor(lastItem);
  }

  return {
    items,
    nextCursor,
    hasMore,
  };
}
