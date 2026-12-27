import { describe, expect, it, jest } from "@jest/globals";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AssetCache, CacheConfig, RemoteCacheProvider } from "../core/AssetCache";

const asset = { code: "USDC", issuer: "GBOUNDARY", network: "testnet" as const };
const ttl = 1_000;
const baseTime = 1_700_000_000_000;

function config(overrides: Partial<CacheConfig> = {}): CacheConfig {
  return {
    memory: { maxSize: 10, ttl },
    persistent: { enabled: false, path: "", ttl },
    ...overrides,
  };
}

describe("AssetCache TTL boundary (#1325)", () => {
  it("keeps a memory entry just before TTL and expires it exactly at TTL", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(baseTime);
    try {
      const cache = new AssetCache(config());
      await cache.set(asset, "general", { lastUpdated: baseTime }, ttl);

      now.mockReturnValue(baseTime + ttl - 1);
      await expect(cache.get(asset, "general")).resolves.toEqual({ lastUpdated: baseTime });

      now.mockReturnValue(baseTime + ttl);
      await expect(cache.get(asset, "general")).resolves.toBeNull();

      now.mockReturnValue(baseTime + ttl + 1);
      await expect(cache.get(asset, "general")).resolves.toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it("applies the same inclusive boundary to persistent entries", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(baseTime);
    const path = mkdtempSync(join(tmpdir(), "chenpilot-cache-boundary-"));
    try {
      const cache = new AssetCache(config({
        persistent: { enabled: true, path, ttl },
      }));
      await cache.set(asset, "general", { lastUpdated: baseTime }, ttl);

      now.mockReturnValue(baseTime + ttl - 1);
      await expect(cache.get(asset, "general")).resolves.toEqual({ lastUpdated: baseTime });

      now.mockReturnValue(baseTime + ttl);
      await expect(cache.get(asset, "general")).resolves.toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it("treats remote entries at the boundary as misses and deletes them", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(baseTime);
    let deleted = false;
    const provider: RemoteCacheProvider = {
      get: async () => ({ data: { lastUpdated: baseTime }, timestamp: baseTime, ttl, hits: 0 }),
      set: async () => undefined,
      delete: async () => { deleted = true; },
      clear: async () => undefined,
    };
    try {
      const cache = new AssetCache(config({
        remote: { enabled: true, host: "localhost", port: 6379, ttl, provider },
      }));

      now.mockReturnValue(baseTime + ttl - 1);
      await expect(cache.get(asset, "general")).resolves.toEqual({ lastUpdated: baseTime });

      await cache.invalidate(asset, "general");
      deleted = false;
      now.mockReturnValue(baseTime + ttl);
      await expect(cache.get(asset, "general")).resolves.toBeNull();
      expect(deleted).toBe(true);
    } finally {
      now.mockRestore();
    }
  });
});
