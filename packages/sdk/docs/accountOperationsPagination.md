# Stable Cursor Pagination for Account Operations

## Overview
Account operations pagination uses stable cursor pagination to prevent missing or repeating records across pages, even when new operations are appended or timestamps match.

## Behavior & Sorting
- **Sorting**: Operations are sorted primarily by `createdAt` in descending order, and secondarily by `id` in ascending order.
- **Cursors**: Cursors are opaque base64-encoded strings containing timestamp and identifier markers.
- **Limits**: Maximum page size is 100 items.

## Failure Cases
- **INVALID_CURSOR**: Thrown when a provided cursor string is malformed or invalid base64 data.
- **LIMIT_EXCEEDED**: Thrown when the requested limit is less than 1 or greater than 100.
