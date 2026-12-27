# AssetCache

## Caching Layers & Clear Behavior

`AssetCache.clear()` clears local layers and restricts remote cache clearing to the SDK-owned namespace and tracked keys, avoiding the deletion of unrelated keys from a shared remote cache. It returns a `CacheInvalidationResult` detailing success per layer.

An entry is fresh while `now - timestamp < ttl` and expires when its age is
exactly equal to, or greater than, its TTL. This inclusive boundary is applied
consistently to memory, persistent, and remote reads; an entry at the boundary
is a miss and is removed from the tier that returned it.
