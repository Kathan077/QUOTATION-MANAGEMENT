const DEFAULT_MAX_ENTRIES = 500;

/**
 * Lightweight bounded LRU + TTL cache with namespace invalidation and stampede coalescing.
 * Designed for single-process hot caching with clean drop-in compatibility for Redis.
 */
class CacheService {
  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
    this.store = new Map();
    this.inFlight = new Map();
    this.namespaces = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      invalidations: 0,
    };
  }

  getNamespaceVersion(namespace) {
    return this.namespaces.get(namespace) || 1;
  }

  bumpNamespace(namespace) {
    const next = this.getNamespaceVersion(namespace) + 1;
    this.namespaces.set(namespace, next);
    this.stats.invalidations += 1;
    return next;
  }

  buildNamespacedKey(namespace, key) {
    return `${namespace}:v${this.getNamespaceVersion(namespace)}:${key}`;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return undefined;
    }

    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      this.stats.misses += 1;
      return undefined;
    }

    // Refresh insertion order for LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = 60000) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: ttlMs > 0 ? Date.now() + ttlMs : null,
    });
    this.stats.sets += 1;
  }

  del(key) {
    if (this.store.delete(key)) {
      this.stats.invalidations += 1;
    }
  }

  delPrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        this.stats.invalidations += 1;
      }
    }
  }

  clearAll() {
    this.store.clear();
    this.inFlight.clear();
    this.namespaces.clear();
  }

  /**
   * Fetches from cache or computes via loaderFn, coalescing concurrent misses for the same key.
   */
  async getOrSet(key, ttlMs, loaderFn) {
    const cached = this.get(key);
    if (cached !== undefined) {
      return cached;
    }

    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = (async () => {
      try {
        const result = await loaderFn();
        if (result !== undefined && result !== null) {
          this.set(key, result, ttlMs);
        }
        return result;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  getStats() {
    return {
      ...this.stats,
      entries: this.store.size,
      maxEntries: this.maxEntries,
    };
  }
}

const cacheService = new CacheService();
cacheService.CacheService = CacheService;

module.exports = cacheService;
