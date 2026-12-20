import { describe, expect, it, jest } from "@Jest/globals";
import { AssetCache, CacheConfig } from "./AssetCache";
import { Asset, AssetData } from "./types";

function makeConfig(overrides: Partial<CacheConfig> = {}): CacheConfig {
  return {
    memory: { maxSize: 100, ttl: 60_000 },
    persistent: { enabled: false, path: "", ttl: 60_000 },
    ...overrides,
  };
}

function makeAsset(code = "XLM"): Asset {
  return { code, network: "testnet" };
}

function makeData(): AssetData {
  return { lastUpdated: Date.now() };
}

describe("AssetCache remote cache statistics (#1322)", () => {
  it("reports stable zero values for every remote counter when remote caching is not configured", async () => {
    const cache = new AssetCache(makeConfig());

    await cache.get(makeAsset(), "general");
    await cache.set(makeAsset(), "general", makeData());
    await cache.get(makeAsset(), "general");

    const stats = cache.getStats();
    expect(stats.remote).toEqual({ size: 0, hits: 0, misses: 0, errors: 0 });
  });

  it("reports stable zero values for every remote counter when remote caching is explicitly disabled", async () => {
    const cache = new AssetCache(
      makeConfig({ remote: { enabled: false, host: "localhost", port: 1234, ttl: 60_000 } })
    );

    await cache.get(makeAsset(), "general");

    const stats = cache.getStats();
    expect(stats.remote).toEqual({ size: 0, hits: 0, misses: 0, errors: 0 });
  });

  it("includes the remote tier in getStats()'s shape even when disabled", () => {
    const cache = new AssetCache(makeConfig());
    const stats = cache.getStats();

    expect(stats).toHaveProperty("remote");
    expect(stats.remote).toHaveProperty("size");
    expect(stats.remote).toHaveProperty("hits");
    expect(stats.remote).toHaveProperty("misses");
    expect(stats.remote).toHaveProperty("errors");
  });

  it("does not increment remote counters on a memory-cache hit", async () => {
    const cache = new AssetCache(
      makeConfig({ remote: { enabled: true, host: "localhost", port: 1234, ttl: 60_000 } })
    );
    const asset = makeAsset();

    await cache.set(asset, "general", makeData());
    await cache.get(asset, "general"); // served from memory, never reaches the remote tier

    const stats = cache.getStats();
    expect(stats.memory.hits).toBe(1);
    expect(stats.remote.misses).toBe(0);
    expect(stats.remote.hits).toBe(0);
  });

  it("increments exactly one remote-miss counter per lookup that misses every tier, when remote is enabled", async () => {
    const cache = new AssetCache(
      makeConfig({ remote: { enabled: true, host: "localhost", port: 1234, ttl: 60_000 } })
    );

    await cache.get(makeAsset("UNKNOWN1"), "general");
    const afterFirst = cache.getStats();
    expect(afterFirst.remote.misses).toBe(1);

    await cache.get(makeAsset("UNKNOWN2"), "general");
    const afterSecond = cache.getStats();
    expect(afterSecond.remote.misses).toBe(2);

    expect(afterSecond.remote.hits).toBe(0);
    expect(afterSecond.remote.errors).toBe(0);
  });

  it("never increments the remote-miss counter when remote caching is disabled, even on a full miss", async () => {
    const cache = new AssetCache(makeConfig());

    await cache.get(makeAsset("UNKNOWN"), "general");

    expect(cache.getStats().remote.misses).toBe(0);
  });
});

describe("AssetCache TTL boundary expiration", () => {
  const TTL = 10_000;

  function withClock(fn: (clock: { now: number }) => Promise<void>): Promise<void> {
    const clock = { now: 1000 };
    const spy = jest.spyOn(Date, "now").mockImplementation(() => clock.now);
    return Promise.resolve()
      .then(() => fn(clock))
      .finally(() => spy.mockRestore());
  }

  it("memory tier: serves entries just-before TTL, expires exactly-at TTL, and stays expired just-after TTL", async () => {
    await withClock(async (clock) => {
      const cache = new AssetCache(makeConfig({ memory: { maxSize: 100, ttl: TTL } }));
      const asset = makeAsset();

      await cache.set(asset, "general", makeData());

      clock.now += TTL - 1;
      expect(await cache.get(asset, "general")).notToBeNull();

      clock.now += 1; // exactly at TTL
      expect(await cache.get(asset, "general")).toBeNull();

      clock.now += 1; // just after TTL
      expect(await cache.get(asset, "general")).toBeNull();
    });
  });

  it("memory tier: successfully returns a fresh entry and misses an expired entry", async () => {
    await withClock(async (clock) => {
      const cache = new AssetCache(makeConfig({ memory: { maxSize: 100, ttl: TTL } }));
      const asset = makeAsset();
      const data = makeData();

      await cache.set(asset, "general", data);
      expect(await cache.get(asset, "general")).toEqual(data);

      clock.now += TTL;
      expect(await cache.get(asset, "general")).toBeNull();
    });
  });

  it("persistent tier: expires at age equal to TTL", async () => {
    await withClock(async (clock) => {
      const cache = new AssetCache(
        makeConfig({
          memory: { maxSize: 0, ttl: TTL },
          persistent: { enabled: true, path: "", ttl: TTL },
        })
      );
      const asset = makeAsset();

      await cache.set(asset, "general", makeData());

      clock.now += TTL - 1;
      expect(await cache.get(asset, "general")).notToBeNull();

      clock.now += 1;
      expect(await cache.get(asset, "general")).toBeNull();
    });
  });

  it("remote tier: expires at age equal to TTL", async () => {
    await withClock(async (clock) => {
      const cache = new AssetCache(
        makeConfig({
          memory: { maxSize: 0, ttl: TTL },
          remote: { enabled: true, host: "localhost", port: 1234, ttl: TTL },
        })
      );
      const asset = makeAsset();

      await cache.set(asset, "general", makeData());

      clock.now += TTL - 1;
      expect(await cache.get(asset, "general")).notToBeNull();

      clock.now += 1;
      expect(await cache.get(asset, "general")).toBeNull();
    });
  });
});
