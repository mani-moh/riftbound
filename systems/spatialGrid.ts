/**
 * Zero-GC-pressure 2D XZ Spatial Hash Grid tuned for our 1,520m × 1,520m world (MAP_HALF = 760).
 *
 * Uses compact integer cell-key packing (no `${ix},${iz}` string allocations inside hot loops),
 * pooled entry wrappers, reused bucket arrays, and monotonic query stamps for O(1) deduplication.
 */

export interface SpatialGridStats {
  cellCount: number;
  itemCount: number;
  maxBucketSize: number;
  avgBucketSize: number;
}

interface GridEntry<T> {
  item: T;
  x: number;
  z: number;
  r: number;
  stamp: number;
}

// 16-bit signed coordinate offset: covers ix, iz in [-32768, 32767] without collisions.
const COORD_OFFSET = 32768;
const COORD_MIN = -32768;
const COORD_MAX = 32767;

/** Pack two integer cell coordinates into a single collision-free 32-bit unsigned integer key. */
function packCellKey(ix: number, iz: number): number {
  const cx = ix < COORD_MIN ? COORD_MIN : ix > COORD_MAX ? COORD_MAX : ix;
  const cz = iz < COORD_MIN ? COORD_MIN : iz > COORD_MAX ? COORD_MAX : iz;
  return (((cx + COORD_OFFSET) << 16) | ((cz + COORD_OFFSET) & 0xffff)) >>> 0;
}

export class SpatialHashGrid<T> {
  readonly cellSize: number;
  private readonly invCellSize: number;

  // Map from packed 32-bit integer cell key -> reusable bucket array of entry indices.
  private readonly buckets = new Map<number, number[]>();
  // Tracks which bucket arrays were touched since last clear() so we reset lengths without deleting maps.
  private readonly activeKeys: number[] = [];
  private readonly entries: GridEntry<T>[] = [];
  private entryCount = 0;
  private queryStamp = 0;

  constructor(cellSize = 24) {
    this.cellSize = cellSize > 0 && Number.isFinite(cellSize) ? cellSize : 24;
    this.invCellSize = 1 / this.cellSize;
  }

  /** Reset all active buckets and entry cursor while keeping allocated arrays for zero-GC reuse. */
  clear(): void {
    for (let i = 0; i < this.activeKeys.length; i++) {
      const bucket = this.buckets.get(this.activeKeys[i]);
      if (bucket) bucket.length = 0;
    }
    this.activeKeys.length = 0;
    this.entryCount = 0;
  }

  /**
   * Insert an item at (x, z) with optional footprint radius (handles multi-cell buildings/bosses).
   * Non-finite coordinates are safely ignored so NaN keys can never enter the grid.
   */
  insert(item: T, x: number, z: number, radius = 0): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const r = radius > 0 && Number.isFinite(radius) ? radius : 0;

    let entryIdx = this.entryCount++;
    let entry = this.entries[entryIdx];
    if (!entry) {
      entry = { item, x, z, r, stamp: 0 };
      this.entries.push(entry);
    } else {
      entry.item = item;
      entry.x = x;
      entry.z = z;
      entry.r = r;
      entry.stamp = 0;
    }

    const minIx = Math.floor((x - r) * this.invCellSize);
    const maxIx = Math.floor((x + r) * this.invCellSize);
    const minIz = Math.floor((z - r) * this.invCellSize);
    const maxIz = Math.floor((z + r) * this.invCellSize);

    for (let ix = minIx; ix <= maxIx; ix++) {
      for (let iz = minIz; iz <= maxIz; iz++) {
        const key = packCellKey(ix, iz);
        let bucket = this.buckets.get(key);
        if (!bucket) {
          bucket = [entryIdx];
          this.buckets.set(key, bucket);
          this.activeKeys.push(key);
        } else {
          if (bucket.length === 0) {
            this.activeKeys.push(key);
          }
          bucket.push(entryIdx);
        }
      }
    }
  }

  /** Clear and repopulate the grid from an item list. */
  rebuild(
    items: readonly T[],
    getX: (item: T) => number,
    getZ: (item: T) => number,
    getRadius?: (item: T) => number,
  ): void {
    this.clear();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const r = getRadius ? getRadius(item) : 0;
      this.insert(item, getX(item), getZ(item), r);
    }
  }

  private nextStamp(): number {
    this.queryStamp += 1;
    // Wrap safely long before 2^31 to avoid precision issues.
    if (this.queryStamp >= 1_000_000_000) {
      this.queryStamp = 1;
      for (let i = 0; i < this.entryCount; i++) {
        this.entries[i].stamp = 0;
      }
    }
    return this.queryStamp;
  }

  /**
   * Find deduplicated items whose circle footprint intersects circle (x, z, radius).
   * Writes into caller-provided `outArray` (cleared first) to avoid per-call allocations.
   */
  queryRadius(x: number, z: number, radius: number, outArray?: T[]): T[] {
    const out = outArray ?? [];
    out.length = 0;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
      return out;
    }

    const stamp = this.nextStamp();
    const minIx = Math.floor((x - radius) * this.invCellSize);
    const maxIx = Math.floor((x + radius) * this.invCellSize);
    const minIz = Math.floor((z - radius) * this.invCellSize);
    const maxIz = Math.floor((z + radius) * this.invCellSize);

    for (let ix = minIx; ix <= maxIx; ix++) {
      for (let iz = minIz; iz <= maxIz; iz++) {
        const bucket = this.buckets.get(packCellKey(ix, iz));
        if (!bucket || bucket.length === 0) continue;
        for (let b = 0; b < bucket.length; b++) {
          const entry = this.entries[bucket[b]];
          if (entry.stamp === stamp) continue;
          entry.stamp = stamp;
          const dx = entry.x - x;
          const dz = entry.z - z;
          const reach = radius + entry.r;
          if (dx * dx + dz * dz <= reach * reach) {
            out.push(entry.item);
          }
        }
      }
    }

    return out;
  }

  /**
   * Find deduplicated items whose footprint intersects axis-aligned box [minX..maxX, minZ..maxZ].
   * Writes into caller-provided `outArray` (cleared first) to avoid per-call allocations.
   */
  queryAABB(minX: number, minZ: number, maxX: number, maxZ: number, outArray?: T[]): T[] {
    const out = outArray ?? [];
    out.length = 0;
    if (
      !Number.isFinite(minX) ||
      !Number.isFinite(minZ) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(maxZ)
    ) {
      return out;
    }

    const loX = minX <= maxX ? minX : maxX;
    const hiX = minX <= maxX ? maxX : minX;
    const loZ = minZ <= maxZ ? minZ : maxZ;
    const hiZ = minZ <= maxZ ? maxZ : minZ;

    const stamp = this.nextStamp();
    const minIx = Math.floor(loX * this.invCellSize);
    const maxIx = Math.floor(hiX * this.invCellSize);
    const minIz = Math.floor(loZ * this.invCellSize);
    const maxIz = Math.floor(hiZ * this.invCellSize);

    for (let ix = minIx; ix <= maxIx; ix++) {
      for (let iz = minIz; iz <= maxIz; iz++) {
        const bucket = this.buckets.get(packCellKey(ix, iz));
        if (!bucket || bucket.length === 0) continue;
        for (let b = 0; b < bucket.length; b++) {
          const entry = this.entries[bucket[b]];
          if (entry.stamp === stamp) continue;
          entry.stamp = stamp;
          if (
            entry.x + entry.r >= loX &&
            entry.x - entry.r <= hiX &&
            entry.z + entry.r >= loZ &&
            entry.z - entry.r <= hiZ
          ) {
            out.push(entry.item);
          }
        }
      }
    }

    return out;
  }

  /**
   * Expanding-ring search returning the nearest item matching optional `predicate` within `maxRadius`.
   * Zero allocations.
   */
  queryNearest(
    x: number,
    z: number,
    maxRadius: number,
    predicate?: (item: T) => boolean,
  ): T | null {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(maxRadius) || maxRadius < 0) {
      return null;
    }

    const stamp = this.nextStamp();
    const centerIx = Math.floor(x * this.invCellSize);
    const centerIz = Math.floor(z * this.invCellSize);
    const maxRings = Math.ceil(maxRadius * this.invCellSize) + 1;

    let bestItem: T | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (let ring = 0; ring <= maxRings; ring++) {
      // Early-out once the closest point on the next ring is strictly farther than our best match.
      if (ring >= 2 && bestItem !== null) {
        const minRingDist = (ring - 1) * this.cellSize;
        if (minRingDist * minRingDist > bestDistSq) break;
      }

      const minIx = centerIx - ring;
      const maxIx = centerIx + ring;
      const minIz = centerIz - ring;
      const maxIz = centerIz + ring;

      for (let ix = minIx; ix <= maxIx; ix++) {
        for (let iz = minIz; iz <= maxIz; iz++) {
          // Only inspect the perimeter of each ring (interior already checked in earlier rings).
          if (ring > 0 && ix > minIx && ix < maxIx && iz > minIz && iz < maxIz) continue;
          const bucket = this.buckets.get(packCellKey(ix, iz));
          if (!bucket || bucket.length === 0) continue;
          for (let b = 0; b < bucket.length; b++) {
            const entry = this.entries[bucket[b]];
            if (entry.stamp === stamp) continue;
            entry.stamp = stamp;
            const dx = entry.x - x;
            const dz = entry.z - z;
            const dSq = dx * dx + dz * dz;
            if (dSq <= bestDistSq && (!predicate || predicate(entry.item))) {
              bestDistSq = dSq;
              bestItem = entry.item;
            }
          }
        }
      }
    }

    return bestItem;
  }

  /** Lightweight bucket distribution stats for diagnostics (F9 overlay). */
  getStats(): SpatialGridStats {
    const cellCount = this.activeKeys.length;
    let maxBucketSize = 0;
    let totalRefs = 0;
    for (let i = 0; i < cellCount; i++) {
      const bucket = this.buckets.get(this.activeKeys[i]);
      if (!bucket) continue;
      const len = bucket.length;
      if (len > maxBucketSize) maxBucketSize = len;
      totalRefs += len;
    }
    return {
      cellCount,
      itemCount: this.entryCount,
      maxBucketSize,
      avgBucketSize: cellCount > 0 ? Number((totalRefs / cellCount).toFixed(2)) : 0,
    };
  }
}

/**
 * Deterministic sanity test verifying multi-cell insertion, deduplication, exact radius/AABB
 * boundary recall, queryNearest accuracy, and zero NaN/negative-coordinate hash collisions across [-760, +760].
 */
export function runSpatialGridSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  interface Probe {
    id: string;
    x: number;
    z: number;
    r: number;
  }

  const grid = new SpatialHashGrid<Probe>(24);

  // 1. Multi-cell large building footprint + corner coordinates across [-760, 760]
  const probes: Probe[] = [
    { id: 'center_boss', x: 0, z: 0, r: 30 },
    { id: 'nw_corner', x: -760, z: -760, r: 2 },
    { id: 'ne_corner', x: 760, z: -760, r: 2 },
    { id: 'sw_corner', x: -760, z: 760, r: 2 },
    { id: 'se_corner', x: 760, z: 760, r: 2 },
    { id: 'exact_edge', x: 10, z: 0, r: 0 },
    { id: 'just_outside', x: 10.01, z: 0, r: 0 },
    { id: 'neg_close', x: -3.5, z: -4.2, r: 0.5 },
  ];

  grid.rebuild(probes, (p) => p.x, (p) => p.z, (p) => p.r);

  // Non-finite insert must be ignored safely
  grid.insert({ id: 'nan_bad', x: Number.NaN, z: 0, r: 1 }, Number.NaN, 0, 1);
  grid.insert({ id: 'inf_bad', x: 0, z: Number.POSITIVE_INFINITY, r: 1 }, 0, Number.POSITIVE_INFINITY, 1);

  const stats = grid.getStats();
  assert(stats.itemCount === probes.length, `Expected ${probes.length} valid items, got ${stats.itemCount}`);
  assert(stats.cellCount > probes.length, 'Expected multi-cell expansion for large footprint');

  // 2. Deduplication on wide radius overlapping multiple cells
  const buf: Probe[] = [];
  grid.queryRadius(0, 0, 10, buf);
  const centerHits = buf.filter((p) => p.id === 'center_boss').length;
  assert(centerHits === 1, `Expected center_boss deduplicated to 1 hit, got ${centerHits}`);
  assert(buf.some((p) => p.id === 'exact_edge'), 'Expected exact boundary item inside radius');
  assert(!buf.some((p) => p.id === 'just_outside'), 'Expected item outside radius excluded');

  // 3. Negative-coordinate & world-corner recall with zero hash collisions
  const cornerChecks: Array<[string, number, number]> = [
    ['nw_corner', -760, -760],
    ['ne_corner', 760, -760],
    ['sw_corner', -760, 760],
    ['se_corner', 760, 760],
  ];
  for (const [id, cx, cz] of cornerChecks) {
    grid.queryRadius(cx, cz, 4, buf);
    assert(buf.length === 1 && buf[0].id === id, `Expected isolated corner hit for ${id}, got ${buf.map((p) => p.id).join(',')}`);
  }

  // 4. Exact AABB recall
  grid.queryAABB(-5, -5, -1, -1, buf);
  assert(buf.some((p) => p.id === 'neg_close'), 'Expected neg_close inside AABB');
  assert(buf.some((p) => p.id === 'center_boss'), 'Expected multi-cell center_boss intersecting AABB');
  assert(!buf.some((p) => p.id === 'nw_corner'), 'Expected nw_corner outside AABB');

  // 5. queryNearest accuracy with predicate
  const nearestAny = grid.queryNearest(-3, -4, 40);
  assert(nearestAny?.id === 'neg_close', `Expected nearest neg_close, got ${nearestAny?.id}`);
  const nearestCorner = grid.queryNearest(-740, -740, 50, (p) => p.id !== 'center_boss');
  assert(nearestCorner?.id === 'nw_corner', `Expected nearest nw_corner, got ${nearestCorner?.id}`);
  const nearestNone = grid.queryNearest(400, 400, 20);
  assert(nearestNone === null, 'Expected null when no item is within maxRadius');

  // 6. clear() reuse check
  grid.clear();
  const clearedStats = grid.getStats();
  assert(clearedStats.itemCount === 0 && clearedStats.cellCount === 0, 'Expected zero counts after clear()');

  return { ok: errors.length === 0, errors };
}
