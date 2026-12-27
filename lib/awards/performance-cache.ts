type Entry<T> = {
  until: number;
  promise: Promise<T>;
};

export function createPerformanceCache<T>(
  ttl: number,
  maxEntries = 64,
  cacheWhen: (value: T) => boolean = () => true,
) {
  const entries = new Map<string, Entry<T>>();

  return function read(
    key: string,
    loader: () => Promise<T>,
  ): Promise<T> {
    const now = Date.now();
    const old = entries.get(key);

    if (old && old.until > now) {
      return old.promise;
    }

    entries.delete(key);

    for (const [k, entry] of entries) {
      if (entry.until <= now) entries.delete(k);
    }

    while (entries.size >= Math.max(1, maxEntries)) {
      const first = entries.keys().next().value;
      if (first === undefined) break;
      entries.delete(first);
    }

    const entry: Entry<T> = {
      until: now + 30000,
      promise: Promise.resolve().then(loader),
    };

    entry.promise = entry.promise.then(
      value => {
        if (entries.get(key) === entry) {
          if (cacheWhen(value)) {
            entry.until = Date.now() + ttl;
          } else {
            entries.delete(key);
          }
        }
        return value;
      },
      error => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      },
    );

    entries.set(key, entry);
    return entry.promise;
  };
}
