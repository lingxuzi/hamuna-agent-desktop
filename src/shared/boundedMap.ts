/**
 * Map that keeps its size bounded by evicting the oldest inserted key (FIFO)
 * once the capacity is exceeded. For long-lived process/renderer caches keyed
 * by ids that never get an explicit removal signal (session ids, tool ids,
 * attachment paths) plain Map grows without bound for the whole app lifetime.
 */
export class BoundedMap<K, V> extends Map<K, V> {
  constructor(private readonly maxSize: number) {
    super();
    if (!Number.isInteger(maxSize) || maxSize < 1) {
      throw new RangeError(`BoundedMap maxSize must be a positive integer, got ${maxSize}`);
    }
  }

  override set(key: K, value: V): this {
    // Re-setting an existing key keeps its original position, but size does not grow.
    super.set(key, value);
    while (this.size > this.maxSize) {
      const oldest = this.keys().next().value;
      if (oldest === undefined) break;
      this.delete(oldest);
    }
    return this;
  }
}
