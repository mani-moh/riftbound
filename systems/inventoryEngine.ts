import { getItemMeta, getMaxStackForCategory } from '../data/registry';
import type {
  MaterialId,
  PersistentSaveData,
  RaidBagState,
  Rarity,
  SafePocketItem,
} from '../types';
import type { InventoryContainer, ItemCategory, ItemStack } from '../types/omni';

export type InventorySortMode = 'rarity' | 'category' | 'value' | 'name' | 'qty';

const RARITY_RANK: Record<Rarity, number> = {
  'Rift-Mythic': 6,
  Legendary: 5,
  Epic: 4,
  Rare: 3,
  Uncommon: 2,
  Common: 1,
};

const CATEGORY_RANK: Record<ItemCategory, number> = {
  relic: 1,
  trophy: 2,
  keycard: 3,
  weapon: 4,
  armor: 5,
  mod: 6,
  blueprint: 7,
  fish: 8,
  meal: 9,
  consumable: 10,
  crop: 11,
  contraption_part: 12,
  material: 13,
};

/** Canonical stack-limit lookup by item category. */
export function getMaxStack(category: ItemCategory): number {
  return getMaxStackForCategory(category);
}

function resolveCategory(stack: ItemStack): ItemCategory {
  return stack.category ?? getItemMeta(stack.id).category;
}

function resolveMaxStack(stack: ItemStack): number {
  if (stack.id === 'credits') return 999999;
  const cat = resolveCategory(stack);
  return getMaxStack(cat);
}

function metaSignature(meta?: Record<string, string | number | boolean>): string {
  if (!meta) return '';
  const keys = Object.keys(meta).sort();
  let sig = '';
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    sig += `${k}=${String(meta[k])};`;
  }
  return sig;
}

function canMergeStacks(a: ItemStack, b: ItemStack): boolean {
  if (a.id !== b.id || a.rarity !== b.rarity) return false;
  if (resolveCategory(a) !== resolveCategory(b)) return false;
  if (a.durability !== undefined || b.durability !== undefined) return false;
  if (a.maxDurability !== undefined || b.maxDurability !== undefined) return false;
  return metaSignature(a.meta) === metaSignature(b.meta);
}

function cloneStack(s: ItemStack): ItemStack {
  return {
    ...s,
    meta: s.meta ? { ...s.meta } : undefined,
  };
}

/** Create an empty, immutable-safe inventory container. */
export function createContainer(
  id: string,
  maxSlots: number,
  opts?: { label?: string; atRisk?: boolean },
): InventoryContainer {
  return {
    id,
    label: opts?.label ?? id,
    capacity: Math.max(0, Math.floor(maxSlots)),
    atRisk: Boolean(opts?.atRisk),
    items: [],
  };
}

/**
 * Pure add operation respecting category stack limits and container slot capacity.
 * Merges into existing compatible stacks first, then opens new stacks up to `capacity`.
 */
export function addItem(
  container: InventoryContainer,
  stack: ItemStack,
): { container: InventoryContainer; added: number; overflow: number } {
  const incomingQty = Number.isFinite(stack.qty) ? Math.floor(stack.qty) : 0;
  if (incomingQty <= 0) {
    return { container, added: 0, overflow: 0 };
  }

  const maxStack = resolveMaxStack(stack);
  const category = resolveCategory(stack);
  const nextItems = container.items.map(cloneStack);
  let remaining = incomingQty;

  // 1. Fill existing compatible stacks up to maxStack
  for (let i = 0; i < nextItems.length && remaining > 0; i++) {
    const slot = nextItems[i];
    if (!canMergeStacks(slot, stack)) continue;
    const space = Math.max(0, maxStack - slot.qty);
    if (space <= 0) continue;
    const take = Math.min(space, remaining);
    slot.qty += take;
    remaining -= take;
  }

  // 2. Allocate new stacks while container capacity permits
  while (remaining > 0 && nextItems.length < container.capacity) {
    const take = Math.min(maxStack, remaining);
    const created: ItemStack = {
      ...cloneStack(stack),
      qty: take,
      category,
    };
    nextItems.push(created);
    remaining -= take;
  }

  const added = incomingQty - remaining;
  return {
    container: { ...container, items: nextItems },
    added,
    overflow: remaining,
  };
}

/**
 * Pure remove operation draining across matching stacks (from smallest/tail stacks first).
 */
export function removeItem(
  container: InventoryContainer,
  itemId: string,
  qty: number,
): { container: InventoryContainer; removed: number } {
  const need = Number.isFinite(qty) ? Math.floor(qty) : 0;
  if (need <= 0) {
    return { container, removed: 0 };
  }

  const nextItems = container.items.map(cloneStack);
  let remaining = need;

  for (let i = nextItems.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = nextItems[i];
    if (slot.id !== itemId) continue;
    const take = Math.min(slot.qty, remaining);
    slot.qty -= take;
    remaining -= take;
    if (slot.qty <= 0) {
      nextItems.splice(i, 1);
    }
  }

  return {
    container: { ...container, items: nextItems },
    removed: need - remaining,
  };
}

/** Count total quantity of `itemId` across all stacks in a container. */
export function countItem(container: InventoryContainer, itemId: string): number {
  let total = 0;
  for (let i = 0; i < container.items.length; i++) {
    if (container.items[i].id === itemId) total += container.items[i].qty;
  }
  return total;
}

/** Check if container satisfies every required item quantity. */
export function hasItems(
  container: InventoryContainer,
  reqs: Record<string, number>,
): boolean {
  for (const [id, need] of Object.entries(reqs)) {
    if (need > 0 && countItem(container, id) < need) return false;
  }
  return true;
}

/**
 * Safely transfer up to `qty` (or full slot) from `src[slotIndex]` into `dst`.
 * Any overflow stays intact in `src` so items can never be silently deleted.
 */
export function moveItemBetween(
  src: InventoryContainer,
  dst: InventoryContainer,
  slotIndex: number,
  qty?: number,
): { src: InventoryContainer; dst: InventoryContainer; moved: number; overflow: number } {
  if (slotIndex < 0 || slotIndex >= src.items.length) {
    return { src, dst, moved: 0, overflow: 0 };
  }

  const target = src.items[slotIndex];
  const reqQty = qty === undefined ? target.qty : Math.max(0, Math.min(target.qty, Math.floor(qty)));
  if (reqQty <= 0) {
    return { src, dst, moved: 0, overflow: 0 };
  }

  const addRes = addItem(dst, { ...cloneStack(target), qty: reqQty });
  if (addRes.added <= 0) {
    return { src, dst, moved: 0, overflow: reqQty };
  }

  const nextSrcItems = src.items.map(cloneStack);
  nextSrcItems[slotIndex].qty -= addRes.added;
  if (nextSrcItems[slotIndex].qty <= 0) {
    nextSrcItems.splice(slotIndex, 1);
  }

  return {
    src: { ...src, items: nextSrcItems },
    dst: addRes.container,
    moved: addRes.added,
    overflow: addRes.overflow,
  };
}

/**
 * Split a stack at `slotIndex` into two stacks of `target.qty - qty` and `qty`
 * if there is a free slot in the container.
 */
export function splitStack(
  container: InventoryContainer,
  slotIndex: number,
  qty: number,
): { container: InventoryContainer; split: boolean } {
  if (slotIndex < 0 || slotIndex >= container.items.length) {
    return { container, split: false };
  }
  if (container.items.length >= container.capacity) {
    return { container, split: false };
  }
  const srcStack = container.items[slotIndex];
  const moveQty = Math.floor(qty);
  if (!Number.isFinite(moveQty) || moveQty <= 0 || moveQty >= srcStack.qty) {
    return { container, split: false };
  }

  const nextItems = container.items.map(cloneStack);
  nextItems[slotIndex].qty -= moveQty;
  nextItems.splice(slotIndex + 1, 0, { ...cloneStack(srcStack), qty: moveQty });
  return {
    container: { ...container, items: nextItems },
    split: true,
  };
}

/** Return a new container with its items sorted deterministically. */
export function sortContainer(
  container: InventoryContainer,
  mode: InventorySortMode,
): InventoryContainer {
  const nextItems = container.items.map(cloneStack);
  nextItems.sort((a, b) => {
    const ma = getItemMeta(a.id);
    const mb = getItemMeta(b.id);
    if (mode === 'rarity') {
      const dr = (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
      if (dr !== 0) return dr;
      return ma.name.localeCompare(mb.name);
    }
    if (mode === 'category') {
      const dc = (CATEGORY_RANK[resolveCategory(a)] ?? 99) - (CATEGORY_RANK[resolveCategory(b)] ?? 99);
      if (dc !== 0) return dc;
      const dr = (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
      if (dr !== 0) return dr;
      return ma.name.localeCompare(mb.name);
    }
    if (mode === 'value') {
      const dv = mb.value * b.qty - ma.value * a.qty;
      if (dv !== 0) return dv;
      return ma.name.localeCompare(mb.name);
    }
    if (mode === 'qty') {
      const dq = b.qty - a.qty;
      if (dq !== 0) return dq;
      return ma.name.localeCompare(mb.name);
    }
    return ma.name.localeCompare(mb.name);
  });
  return { ...container, items: nextItems };
}

/** Return items matching `category` (or all items if omitted / `'all'`). */
export function filterContainer(
  container: InventoryContainer,
  category?: ItemCategory | 'all',
): ItemStack[] {
  if (!category || category === 'all') return container.items;
  return container.items.filter((it) => resolveCategory(it) === category);
}

/** Compute total credit value of every stack inside the container. */
export function getContainerValue(
  container: InventoryContainer,
  priceLookup?: (itemId: string) => number,
): number {
  let sum = 0;
  for (let i = 0; i < container.items.length; i++) {
    const it = container.items[i];
    const unit = priceLookup ? priceLookup(it.id) : getItemMeta(it.id).value;
    sum += unit * it.qty;
  }
  return Math.round(sum);
}

// === Non-destructive Adapters Bridging Existing PersistentSaveData & Raid Structures ===

/** Adapt permanent Citadel Stash (`save.stash`) into a unified `InventoryContainer`. */
export function stashToContainer(
  save: PersistentSaveData,
  maxSlots = 128,
): InventoryContainer {
  let container = createContainer('citadel_stash', maxSlots, {
    label: 'Citadel Stash',
    atRisk: false,
  });

  // Materials
  for (const [mat, qty] of Object.entries(save.stash)) {
    if (!qty || qty <= 0) continue;
    const meta = getItemMeta(mat);
    container = addItem(container, {
      id: mat,
      qty,
      rarity: meta.rarity,
      category: 'material',
    }).container;
  }

  // Consumables & Cooked Meals
  for (const [id, qty] of Object.entries(save.consumables ?? {})) {
    if (!qty || qty <= 0) continue;
    const meta = getItemMeta(id);
    container = addItem(container, {
      id,
      qty,
      rarity: meta.rarity,
      category: meta.category,
    }).container;
  }

  // Unlocked Trophies
  for (let i = 0; i < (save.trophies?.length ?? 0); i++) {
    const tName = save.trophies[i];
    const meta = getItemMeta(tName);
    container = addItem(container, {
      id: tName,
      qty: 1,
      rarity: meta.rarity,
      category: 'trophy',
    }).container;
  }

  return container;
}

/**
 * Write material stacks from `container` back onto a shallow copy of `save.stash`
 * without wiping weapons, skills, trophies, or any other PersistentSaveData field.
 */
export function applyContainerToStash(
  save: PersistentSaveData,
  container: InventoryContainer,
): PersistentSaveData {
  const nextStash: Record<MaterialId, number> = { ...save.stash };
  for (const key of Object.keys(nextStash) as MaterialId[]) {
    nextStash[key] = 0;
  }
  for (let i = 0; i < container.items.length; i++) {
    const it = container.items[i];
    if (resolveCategory(it) !== 'material') continue;
    if (it.id in nextStash) {
      const mId = it.id as MaterialId;
      nextStash[mId] = (nextStash[mId] ?? 0) + it.qty;
    }
  }
  return { ...save, stash: nextStash };
}

/** Adapt at-risk `RaidBagState` into an `InventoryContainer`. */
export function raidBagToContainer(
  bag: RaidBagState,
  maxSlots: number,
): InventoryContainer {
  let container = createContainer('raid_bag', maxSlots, {
    label: 'Raid Bag',
    atRisk: true,
  });

  for (const relic of bag.relics) {
    const cat: ItemCategory = relic.kind === 'fish_trophy' ? 'trophy' : 'relic';
    container = addItem(container, {
      id: relic.name,
      qty: 1,
      rarity: relic.rarity,
      category: cat,
      meta: { relicId: relic.id, value: relic.value },
    }).container;
  }

  for (const [mat, qty] of Object.entries(bag.materials)) {
    if (!qty || qty <= 0) continue;
    const meta = getItemMeta(mat);
    container = addItem(container, {
      id: mat,
      qty,
      rarity: meta.rarity,
      category: 'material',
    }).container;
  }

  if (bag.credits > 0) {
    container = addItem(container, {
      id: 'credits',
      qty: bag.credits,
      rarity: 'Uncommon',
      category: 'relic',
    }).container;
  }

  return container;
}

/** Adapt death-protected `SafePocketItem[]` into an `InventoryContainer`. */
export function safePocketToContainer(
  pocket: SafePocketItem[],
  maxSlots: number,
): InventoryContainer {
  let container = createContainer('safe_pocket', maxSlots, {
    label: 'Safe Pocket',
    atRisk: false,
  });

  for (const pk of pocket) {
    if (pk.kind === 'material' && pk.material) {
      container = addItem(container, {
        id: pk.material,
        qty: pk.amount,
        rarity: pk.rarity,
        category: 'material',
      }).container;
    } else if (pk.kind === 'relic') {
      const cat: ItemCategory = pk.relic?.kind === 'fish_trophy' ? 'trophy' : 'relic';
      container = addItem(container, {
        id: pk.label,
        qty: 1,
        rarity: pk.rarity,
        category: cat,
        meta: { value: pk.value },
      }).container;
    } else if (pk.kind === 'credits') {
      container = addItem(container, {
        id: 'credits',
        qty: pk.amount,
        rarity: 'Uncommon',
        category: 'relic',
      }).container;
    }
  }

  return container;
}

/**
 * Deterministic sanity check covering stack overflow, split/merge, full-bag Safe Pocket
 * transfer, cross-container move, sorting/filtering, and value calculation.
 */
export function runInventoryEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Stack overflow across 2 material slots (maxStack = 99)
  let bag = createContainer('test_bag', 2, { atRisk: true });
  const r1 = addItem(bag, { id: 'Iron', qty: 120, rarity: 'Uncommon', category: 'material' });
  bag = r1.container;
  assert(r1.added === 120 && r1.overflow === 0, 'Expected 120 Iron to fit across 2x99 slots');
  assert(bag.items.length === 2 && bag.items[0].qty === 99 && bag.items[1].qty === 21, 'Expected 99 + 21 split');

  const r2 = addItem(bag, { id: 'Iron', qty: 100, rarity: 'Uncommon', category: 'material' });
  bag = r2.container;
  assert(r2.added === 78 && r2.overflow === 22, `Expected 78 added & 22 overflow, got ${r2.added}/${r2.overflow}`);

  // 2. Full-bag Safe Pocket protection (cross-container transfer)
  let pocket = createContainer('test_pocket', 1, { atRisk: false });
  const mv = moveItemBetween(bag, pocket, 0, 50);
  assert(mv.moved === 50 && mv.overflow === 0, 'Expected 50 Iron moved to Safe Pocket');
  assert(countItem(mv.src, 'Iron') === 148 && countItem(mv.dst, 'Iron') === 50, 'Expected conservation of Iron across transfer');

  // Overflow when Safe Pocket already holds another item (full-bag protection)
  const mvMerge = moveItemBetween(mv.src, mv.dst, 1, 20);
  assert(mvMerge.moved === 20 && countItem(mvMerge.dst, 'Iron') === 70, 'Expected merge into existing Safe Pocket stack');

  let blockedBag = createContainer('test_blocked_bag', 1, { atRisk: true });
  blockedBag = addItem(blockedBag, { id: 'Gold', qty: 5, rarity: 'Rare', category: 'material' }).container;
  const mvBlocked = moveItemBetween(blockedBag, mvMerge.dst, 0, 5);
  assert(mvBlocked.moved === 0 && mvBlocked.overflow === 5 && countItem(mvBlocked.src, 'Gold') === 5, 'Expected full Safe Pocket to reject different item without losing it');

  // 3. Split & merge
  let box = createContainer('test_box', 3);
  box = addItem(box, { id: 'Gold', qty: 10, rarity: 'Rare', category: 'material' }).container;
  const sp = splitStack(box, 0, 4);
  assert(sp.split && sp.container.items.length === 2 && sp.container.items[0].qty === 6 && sp.container.items[1].qty === 4, 'Expected 6/4 stack split');

  // 4. Remove across stacks
  const rm = removeItem(sp.container, 'Gold', 7);
  assert(rm.removed === 7 && countItem(rm.container, 'Gold') === 3, 'Expected 7 Gold removed, 3 remaining');

  // 5. Sort & filter
  let mix = createContainer('test_mix', 10);
  mix = addItem(mix, { id: 'Wood', qty: 5, rarity: 'Common', category: 'material' }).container;
  mix = addItem(mix, { id: 'Vault Data Core', qty: 1, rarity: 'Legendary', category: 'relic' }).container;
  mix = addItem(mix, { id: 'meal_rift_stew', qty: 2, rarity: 'Uncommon', category: 'meal' }).container;
  const sortedRarity = sortContainer(mix, 'rarity');
  assert(sortedRarity.items[0].id === 'Vault Data Core', 'Expected Legendary relic first on rarity sort');
  const sortedValue = sortContainer(mix, 'value');
  assert(sortedValue.items[0].id === 'Vault Data Core', 'Expected highest value item first on value sort');
  assert(filterContainer(mix, 'meal').length === 1, 'Expected 1 meal after category filter');
  assert(hasItems(mix, { Wood: 5, 'Vault Data Core': 1 }), 'Expected hasItems to return true');
  assert(getContainerValue(mix) > 520, 'Expected positive container value');

  // 6. Non-destructive save adapter round-trip check
  const mockSave = {
    credits: 500,
    essence: 12,
    stash: { Wood: 12, Stone: 4, Coal: 0, Copper: 0, Iron: 150, Gold: 0, Silicon: 0, Sulfur: 0, Quartz: 0, Obsidian: 0, Cobalt: 0, Titanium: 0, Uranium: 0, Mithril: 0, 'Aether Shard': 0, 'Rift Core': 0 },
    consumables: { medkit: 3, meal_rift_stew: 2 },
    unlockedAbilities: ['phase_blink'],
    equippedAbilities: { movement: 'phase_blink', tactical: 'void_vortex', utility: 'recon_pulse', ultimate: 'orbital_strike' },
    unlockedWeapons: ['ar_vanguard'],
    equippedWeaponId: 'ar_vanguard',
    insuredWeaponId: 'ar_vanguard',
    weaponMods: {},
    weaponInfusions: {},
    skills: { Combat: { level: 2, xp: 10 }, Survival: { level: 1, xp: 0 }, Crafting: { level: 1, xp: 0 }, Engineering: { level: 1, xp: 0 }, Tech: { level: 1, xp: 0 }, Exploration: { level: 1, xp: 0 } },
    factionRep: { Vanguard: 0, 'Synth-Guild': 0, Wildkeepers: 0, 'Black Market': 0, 'Chrono-Order': 0 },
    npcs: [],
    companion: 'Robo-Dog',
    trophies: ['Bioluminescent Koi'],
    blueprints: [],
    citadelBuilds: [],
    bestExtractValue: 0,
    totalExtractions: 1,
    totalKills: 5,
    bossKills: 0,
    backpackTier: 1,
    safePocketTier: 1,
    toolTier: 1,
    safePocket: [],
    pinnedGoalId: null,
  } as PersistentSaveData;
  const stashBox = stashToContainer(mockSave);
  assert(countItem(stashBox, 'Iron') === 150, 'Expected 150 Iron adapted across 2 stacks');
  assert(countItem(stashBox, 'Bioluminescent Koi') === 1, 'Expected trophy in adapted container');
  const roundTrip = applyContainerToStash(mockSave, stashBox);
  assert(roundTrip.stash.Iron === 150 && roundTrip.stash.Wood === 12 && roundTrip.trophies.length === 1 && roundTrip.credits === 500, 'Expected lossless stash round-trip');

  return { ok: errors.length === 0, errors };
}
