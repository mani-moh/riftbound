import { registerExtension } from '../data/registry';
import type { MaterialId, Rarity } from '../types';
import type { ItemCategory, RegistryEntry } from '../types/omni';

/**
 * Pure, deterministic Minecraft-inspired 2×2 Field & 3×3 Workbench shaped & shapeless
 * crafting grid engine. Zero React dependency.
 *
 * Features:
 * - `normalizePattern` trims empty outer rows/columns so smaller shapes match anywhere in a 3×3 grid.
 * - Optional horizontal mirror matching for asymmetric shapes.
 * - Exact multiset matching for shapeless recipes.
 * - `matchGridRecipe` returns the matched recipe + max craftable count from available materials.
 * - `autofillGrid` populates a target grid from a recipe book entry with exact missing-material feedback.
 */

export type GridSize = 2 | 3;
export type GridCell = MaterialId | null;
export type GridCategory = 'consumable' | 'material' | 'tactical' | 'component' | 'utility';

export interface ShapedGridRecipe {
  id: string;
  name: string;
  gridSize: GridSize;
  category: GridCategory;
  rarity: Rarity;
  shapeless?: boolean;
  /** Compact bounding-box pattern for shaped recipes (rows × cols). */
  pattern?: readonly (readonly GridCell[])[];
  /** Explicit multiset for shapeless recipes. */
  ingredients?: Partial<Record<MaterialId, number>>;
  /** Allow horizontal mirror flip when matching asymmetric shapes. Defaults to true. */
  allowMirror?: boolean;
  outputItemId: string;
  outputLabel: string;
  outputQty: number;
  outputKind: 'consumable' | 'material' | 'item';
  /** If set, grants directly to `save.consumables` for quick-use [H] / Rig overlay. */
  consumableId?: string;
  /** If set, grants material units directly into active pool (Stash or Raid Bag). */
  materialGain?: Partial<Record<MaterialId, number>>;
  /** Optional bonus credits/essence awarded on craft (e.g. refining/relic packaging). */
  bonusCredits?: number;
  bonusEssence?: number;
  desc: string;
  color: string;
  xp: number;
}

export const SHAPED_GRID_RECIPES: readonly ShapedGridRecipe[] = Object.freeze([
  // =========================================================================
  // 2×2 FIELD RECIPES (usable in BOTH 2×2 Field Grid and 3×3 Workbench Grid)
  // =========================================================================
  {
    id: 'grid_medkit',
    name: 'Field Medkit',
    gridSize: 2,
    category: 'consumable',
    rarity: 'Common',
    pattern: [
      ['Wood', 'Sulfur'],
      [null, 'Wood'],
    ],
    allowMirror: true,
    outputItemId: 'medkit',
    outputLabel: '+60 HP Medkit',
    outputQty: 1,
    outputKind: 'consumable',
    consumableId: 'medkit',
    desc: 'Quick field trauma pack restores +60 HP.',
    color: '#4ade80',
    xp: 35,
  },
  {
    id: 'grid_nano_shield',
    name: 'Nano-Shield Cell',
    gridSize: 2,
    category: 'consumable',
    rarity: 'Uncommon',
    pattern: [
      ['Copper', 'Silicon'],
      ['Silicon', 'Copper'],
    ],
    outputItemId: 'shield_cell',
    outputLabel: '+55 Shield Cell',
    outputQty: 1,
    outputKind: 'consumable',
    consumableId: 'shield_cell',
    desc: 'Compact capacitor restores +55 Shield charge.',
    color: '#38bdf8',
    xp: 40,
  },
  {
    id: 'grid_reinforced_plank',
    name: 'Reinforced Timber Plank',
    gridSize: 2,
    category: 'material',
    rarity: 'Common',
    pattern: [
      ['Wood', 'Wood'],
      ['Stone', null],
    ],
    allowMirror: true,
    outputItemId: 'reinforced_plank',
    outputLabel: 'Reinforced Plank ×2',
    outputQty: 2,
    outputKind: 'material',
    materialGain: { Wood: 3, Stone: 1 },
    desc: 'Compressed timber & stone brace yielding extra build stock.',
    color: '#c29258',
    xp: 28,
  },
  {
    id: 'grid_flare_beacon',
    name: 'Flare Beacon',
    gridSize: 2,
    category: 'tactical',
    rarity: 'Uncommon',
    pattern: [['Sulfur'], ['Coal']],
    outputItemId: 'flare_beacon',
    outputLabel: 'Flare Beacon ×1',
    outputQty: 1,
    outputKind: 'consumable',
    consumableId: 'flare_beacon',
    desc: 'Bright signal charge (+Speed surge when popped via [H]).',
    color: '#fb923c',
    xp: 32,
  },
  {
    id: 'grid_light_pylon',
    name: 'Light Pylon Kit',
    gridSize: 2,
    category: 'utility',
    rarity: 'Common',
    pattern: [['Coal'], ['Wood']],
    outputItemId: 'light_pylon',
    outputLabel: 'Light Pylon ×2',
    outputQty: 2,
    outputKind: 'item',
    consumableId: 'light_pylon',
    desc: 'Portable chemical glow-stick / perimeter pylon kit.',
    color: '#fde047',
    xp: 24,
  },
  {
    id: 'grid_bandage_roll',
    name: 'Bandage Roll',
    gridSize: 2,
    category: 'consumable',
    rarity: 'Common',
    shapeless: true,
    ingredients: { Wood: 2 },
    outputItemId: 'bandage_roll',
    outputLabel: 'Bandage Roll ×1',
    outputQty: 1,
    outputKind: 'consumable',
    consumableId: 'bandage_roll',
    desc: 'Shapeless emergency fiber wrap (+35 HP).',
    color: '#86efac',
    xp: 20,
  },
  {
    id: 'grid_scrap_ammo',
    name: 'Scrap Ammo Pack',
    gridSize: 2,
    category: 'tactical',
    rarity: 'Common',
    shapeless: true,
    ingredients: { Iron: 1, Sulfur: 1 },
    outputItemId: 'scrap_ammo',
    outputLabel: 'Scrap Ammo ×2',
    outputQty: 2,
    outputKind: 'item',
    consumableId: 'scrap_ammo',
    desc: 'Shapeless emergency magazine pack brewed from raw metal.',
    color: '#fbbf24',
    xp: 26,
  },
  {
    id: 'grid_lockpick_pin',
    name: 'Quick Lockpick Pin',
    gridSize: 2,
    category: 'utility',
    rarity: 'Uncommon',
    pattern: [
      ['Copper', null],
      ['Iron', 'Copper'],
    ],
    allowMirror: true,
    outputItemId: 'lockpick_pin',
    outputLabel: 'Lockpick Pin ×2',
    outputQty: 2,
    outputKind: 'item',
    consumableId: 'lockpick_pin',
    desc: 'Precision shim pins for cracking sealed vaults & crates.',
    color: '#f59e0b',
    xp: 30,
  },

  // =========================================================================
  // 3×3 WORKBENCH RECIPES (requires Citadel or placed Workbench)
  // =========================================================================
  {
    id: 'wb_steel_alloy',
    name: 'Steel Alloy Plate',
    gridSize: 3,
    category: 'material',
    rarity: 'Uncommon',
    pattern: [
      ['Iron', 'Coal', 'Iron'],
      ['Coal', 'Iron', 'Coal'],
      ['Iron', 'Coal', 'Iron'],
    ],
    outputItemId: 'steel_alloy_plate',
    outputLabel: '+4 Refined Iron',
    outputQty: 4,
    outputKind: 'material',
    materialGain: { Iron: 4 },
    desc: 'High-carbon laminated steel yielding refined Iron stock.',
    color: '#cbd5e1',
    xp: 65,
  },
  {
    id: 'wb_titanium_chassis',
    name: 'Titanium Chassis',
    gridSize: 3,
    category: 'component',
    rarity: 'Epic',
    pattern: [
      ['Titanium', 'Iron', 'Titanium'],
      ['Iron', null, 'Iron'],
      ['Titanium', 'Iron', 'Titanium'],
    ],
    outputItemId: 'titanium_chassis',
    outputLabel: 'Titanium Chassis ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'titanium_chassis',
    desc: 'Heavy armored frame for skiffs, rigs, and exo-builds.',
    color: '#38bdf8',
    xp: 95,
  },
  {
    id: 'wb_optical_scope',
    name: 'Optical Scope Core',
    gridSize: 3,
    category: 'component',
    rarity: 'Rare',
    pattern: [['Quartz', 'Silicon', 'Quartz']],
    outputItemId: 'optical_scope_core',
    outputLabel: 'Scope Core ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'optical_scope_core',
    desc: 'Precision-ground prism lens core for optics & rangefinders.',
    color: '#7dd3fc',
    xp: 70,
  },
  {
    id: 'wb_plasma_capacitor',
    name: 'Plasma Capacitor',
    gridSize: 3,
    category: 'component',
    rarity: 'Epic',
    pattern: [
      ['Copper', 'Quartz', 'Copper'],
      ['Silicon', 'Cobalt', 'Silicon'],
      ['Copper', 'Quartz', 'Copper'],
    ],
    outputItemId: 'plasma_capacitor',
    outputLabel: 'Plasma Capacitor ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'plasma_capacitor',
    desc: 'High-density pulse storage bank for energy weaponry.',
    color: '#a855f7',
    xp: 105,
  },
  {
    id: 'wb_heavy_shield',
    name: 'Heavy Shield Battery',
    gridSize: 3,
    category: 'consumable',
    rarity: 'Rare',
    pattern: [
      ['Cobalt', 'Silicon', 'Cobalt'],
      ['Silicon', 'Quartz', 'Silicon'],
      ['Cobalt', 'Silicon', 'Cobalt'],
    ],
    outputItemId: 'shield_cell',
    outputLabel: 'Shield Cell ×3',
    outputQty: 3,
    outputKind: 'consumable',
    consumableId: 'shield_cell',
    desc: 'Bulk-packed triple shield battery cluster.',
    color: '#22d3ee',
    xp: 85,
  },
  {
    id: 'wb_turret_kit',
    name: 'Tactical Turret Kit',
    gridSize: 3,
    category: 'tactical',
    rarity: 'Rare',
    pattern: [
      ['Iron', 'Silicon', 'Iron'],
      ['Copper', 'Iron', 'Copper'],
      [null, 'Iron', null],
    ],
    outputItemId: 'turret_kit',
    outputLabel: 'Turret Kit ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'turret_kit',
    desc: 'Pre-assembled tripod defense kit for rapid outpost drops.',
    color: '#f59e0b',
    xp: 90,
  },
  {
    id: 'wb_cryo_grenade',
    name: 'Cryo Grenade Pack',
    gridSize: 3,
    category: 'tactical',
    rarity: 'Rare',
    pattern: [
      [null, 'Quartz', null],
      ['Iron', 'Cobalt', 'Iron'],
      [null, 'Sulfur', null],
    ],
    outputItemId: 'cryo_grenade_pack',
    outputLabel: 'Cryo Grenades ×2',
    outputQty: 2,
    outputKind: 'item',
    consumableId: 'cryo_grenade_pack',
    desc: 'Flash-freeze canister pair primed for Thermal Shatter.',
    color: '#38bdf8',
    xp: 82,
  },
  {
    id: 'wb_emp_core',
    name: 'EMP Core',
    gridSize: 3,
    category: 'tactical',
    rarity: 'Epic',
    pattern: [
      ['Copper', 'Silicon', 'Copper'],
      ['Sulfur', 'Gold', 'Sulfur'],
      ['Copper', 'Silicon', 'Copper'],
    ],
    outputItemId: 'emp_core',
    outputLabel: 'EMP Core ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'emp_core',
    desc: 'Overcharged magnetic pulse sphere for stripping automata shields.',
    color: '#facc15',
    xp: 110,
  },
  {
    id: 'wb_void_stabilizer',
    name: 'Void Stabilizer',
    gridSize: 3,
    category: 'component',
    rarity: 'Legendary',
    pattern: [
      ['Obsidian', 'Quartz', 'Obsidian'],
      ['Gold', 'Aether Shard', 'Gold'],
      ['Obsidian', 'Quartz', 'Obsidian'],
    ],
    outputItemId: 'void_stabilizer',
    outputLabel: 'Void Stabilizer ×1',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'void_stabilizer',
    bonusEssence: 6,
    desc: 'Containment gyro harmonizing unstable rift energy (+6 Essence).',
    color: '#c084fc',
    xp: 140,
  },
  {
    id: 'wb_mythic_relic_case',
    name: 'Mythic Relic Case',
    gridSize: 3,
    category: 'component',
    rarity: 'Rift-Mythic',
    pattern: [
      ['Gold', 'Titanium', 'Gold'],
      ['Mithril', 'Rift Core', 'Mithril'],
      ['Gold', 'Aether Shard', 'Gold'],
    ],
    outputItemId: 'mythic_relic_case',
    outputLabel: 'Relic Case (+1800 CR)',
    outputQty: 1,
    outputKind: 'item',
    consumableId: 'mythic_relic_case',
    bonusCredits: 1800,
    bonusEssence: 14,
    desc: 'Vault-grade artifact housing yielding huge Citadel payout.',
    color: '#fb7185',
    xp: 220,
  },
]);

// Register newly crafted item metadata cleanly into central data/registry.ts
const CRAFTED_ITEM_EXTENSIONS: RegistryEntry[] = [
  { id: 'reinforced_plank', name: 'Reinforced Plank', category: 'material' as ItemCategory, rarity: 'Common', value: 42, color: '#c29258' },
  { id: 'flare_beacon', name: 'Flare Beacon', category: 'consumable' as ItemCategory, rarity: 'Uncommon', value: 90, color: '#fb923c' },
  { id: 'light_pylon', name: 'Light Pylon', category: 'consumable' as ItemCategory, rarity: 'Common', value: 35, color: '#fde047' },
  { id: 'bandage_roll', name: 'Bandage Roll', category: 'consumable' as ItemCategory, rarity: 'Common', value: 32, color: '#86efac' },
  { id: 'scrap_ammo', name: 'Scrap Ammo', category: 'consumable' as ItemCategory, rarity: 'Common', value: 55, color: '#fbbf24' },
  { id: 'lockpick_pin', name: 'Lockpick Pin', category: 'consumable' as ItemCategory, rarity: 'Uncommon', value: 78, color: '#f59e0b' },
  { id: 'steel_alloy_plate', name: 'Steel Alloy Plate', category: 'material' as ItemCategory, rarity: 'Uncommon', value: 210, color: '#cbd5e1' },
  { id: 'titanium_chassis', name: 'Titanium Chassis', category: 'contraption_part' as ItemCategory, rarity: 'Epic', value: 640, color: '#38bdf8' },
  { id: 'optical_scope_core', name: 'Optical Scope Core', category: 'mod' as ItemCategory, rarity: 'Rare', value: 340, color: '#7dd3fc' },
  { id: 'plasma_capacitor', name: 'Plasma Capacitor', category: 'contraption_part' as ItemCategory, rarity: 'Epic', value: 590, color: '#a855f7' },
  { id: 'turret_kit', name: 'Turret Kit', category: 'contraption_part' as ItemCategory, rarity: 'Rare', value: 420, color: '#f59e0b' },
  { id: 'cryo_grenade_pack', name: 'Cryo Grenades', category: 'consumable' as ItemCategory, rarity: 'Rare', value: 280, color: '#38bdf8' },
  { id: 'emp_core', name: 'EMP Core', category: 'consumable' as ItemCategory, rarity: 'Epic', value: 510, color: '#facc15' },
  { id: 'void_stabilizer', name: 'Void Stabilizer', category: 'relic' as ItemCategory, rarity: 'Legendary', value: 980, color: '#c084fc' },
  { id: 'mythic_relic_case', name: 'Mythic Relic Case', category: 'relic' as ItemCategory, rarity: 'Rift-Mythic', value: 1850, color: '#fb7185' },
];
registerExtension('items', CRAFTED_ITEM_EXTENSIONS);

/** Extra consumable use effects for field-crafted consumables triggered via `[H]` or Rig menu. */
export const GRID_CONSUMABLE_EFFECTS: Readonly<Record<string, { label: string; healHp?: number; healShield?: number; buffType?: 'speed' | 'damage' | 'shield'; buffDuration?: number }>> = Object.freeze({
  bandage_roll: { label: '+35 HP', healHp: 35 },
  flare_beacon: { label: '+35% Speed (18s)', buffType: 'speed', buffDuration: 18 },
  cryo_grenade_pack: { label: '+45 Shield & Frost Surge', healShield: 45, buffType: 'shield', buffDuration: 15 },
  emp_core: { label: '+65 Shield & +40% DMG', healShield: 65, buffType: 'damage', buffDuration: 18 },
});

export interface NormalizedPattern {
  rows: GridCell[][];
  width: number;
  height: number;
}

/** Trim empty outer rows & columns from a flat `size × size` crafting grid. */
export function normalizePattern(grid: readonly GridCell[], size: GridSize): NormalizedPattern {
  let minR: number = size;
  let maxR = -1;
  let minC: number = size;
  let maxC = -1;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = grid[r * size + c] ?? null;
      if (cell !== null) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }

  if (maxR < minR || maxC < minC) {
    return { rows: [], width: 0, height: 0 };
  }

  const rows: GridCell[][] = [];
  for (let r = minR; r <= maxR; r++) {
    const row: GridCell[] = [];
    for (let c = minC; c <= maxC; c++) {
      row.push(grid[r * size + c] ?? null);
    }
    rows.push(row);
  }

  return { rows, width: maxC - minC + 1, height: maxR - minR + 1 };
}

/** Return horizontally mirrored copy of a 2D pattern. */
export function mirrorPatternHorizontal(rows: readonly (readonly GridCell[])[]): GridCell[][] {
  return rows.map((row) => [...row].reverse());
}

function patternsEqual(a: readonly (readonly GridCell[])[], b: readonly (readonly GridCell[])[]): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;
    for (let c = 0; c < a[r].length; c++) {
      if ((a[r][c] ?? null) !== (b[r][c] ?? null)) return false;
    }
  }
  return true;
}

/** Count material requirements for a single craft of any shaped or shapeless recipe. */
export function getRecipeIngredients(recipe: ShapedGridRecipe): Partial<Record<MaterialId, number>> {
  if (recipe.shapeless && recipe.ingredients) {
    return { ...recipe.ingredients };
  }
  const req: Partial<Record<MaterialId, number>> = {};
  if (recipe.pattern) {
    for (let r = 0; r < recipe.pattern.length; r++) {
      for (let c = 0; c < recipe.pattern[r].length; c++) {
        const m = recipe.pattern[r][c];
        if (m) req[m] = (req[m] ?? 0) + 1;
      }
    }
  }
  return req;
}

/** Count materials currently placed inside a flat grid array. */
export function countGridIngredients(grid: readonly GridCell[]): Partial<Record<MaterialId, number>> {
  const counts: Partial<Record<MaterialId, number>> = {};
  for (let i = 0; i < grid.length; i++) {
    const m = grid[i];
    if (m) counts[m] = (counts[m] ?? 0) + 1;
  }
  return counts;
}

function multisetsEqual(
  a: Partial<Record<MaterialId, number>>,
  b: Partial<Record<MaterialId, number>>,
): boolean {
  const aKeys = Object.keys(a) as MaterialId[];
  const bKeys = Object.keys(b) as MaterialId[];
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i];
    if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  }
  return true;
}

/** Compute the maximum number of crafts affordable from `availableMaterials`. */
export function getMaxCraftableCount(
  recipe: ShapedGridRecipe,
  availableMaterials: Partial<Record<MaterialId, number>>,
): number {
  const req = getRecipeIngredients(recipe);
  const entries = Object.entries(req) as Array<[MaterialId, number]>;
  if (entries.length === 0) return 0;

  let maxCount = Infinity;
  for (let i = 0; i < entries.length; i++) {
    const [mat, need] = entries[i];
    if (!need || need <= 0) continue;
    const have = Math.max(0, Math.floor(availableMaterials[mat] ?? 0));
    const count = Math.floor(have / need);
    if (count < maxCount) maxCount = count;
  }
  return Number.isFinite(maxCount) ? Math.max(0, maxCount) : 0;
}

export interface GridMatchResult {
  recipe: ShapedGridRecipe;
  mirrored: boolean;
  maxCraftableCount: number;
  requiredPerCraft: Partial<Record<MaterialId, number>>;
}

/**
 * Match a flat `gridSize × gridSize` crafting grid against all eligible recipes.
 * - A 2×2 recipe matches ANY offset inside a 2×2 OR 3×3 grid.
 * - Supports horizontal mirror matching when `recipe.allowMirror !== false`.
 * - Returns `maxCraftableCount` bounded by `availableMaterials` (if provided).
 */
export function matchGridRecipe(
  grid: readonly GridCell[],
  gridSize: GridSize,
  availableMaterials?: Partial<Record<MaterialId, number>>,
): GridMatchResult | null {
  const norm = normalizePattern(grid, gridSize);
  if (norm.width === 0 || norm.height === 0) return null;

  const gridCounts = countGridIngredients(grid);

  for (let i = 0; i < SHAPED_GRID_RECIPES.length; i++) {
    const recipe = SHAPED_GRID_RECIPES[i];
    if (recipe.gridSize > gridSize) continue;

    if (recipe.shapeless && recipe.ingredients) {
      if (multisetsEqual(gridCounts, recipe.ingredients)) {
        const req = getRecipeIngredients(recipe);
        const maxCraftableCount = availableMaterials
          ? getMaxCraftableCount(recipe, availableMaterials)
          : 1;
        return { recipe, mirrored: false, maxCraftableCount, requiredPerCraft: req };
      }
      continue;
    }

    if (recipe.pattern) {
      const targetFlat: GridCell[] = [];
      const pH = recipe.pattern.length;
      const pW = recipe.pattern[0]?.length ?? 0;
      const tempSize: GridSize = pH > 2 || pW > 2 ? 3 : 2;
      for (let r = 0; r < tempSize; r++) {
        for (let c = 0; c < tempSize; c++) {
          targetFlat.push(recipe.pattern[r]?.[c] ?? null);
        }
      }
      const targetNorm = normalizePattern(targetFlat, tempSize);

      if (targetNorm.width === norm.width && targetNorm.height === norm.height) {
        if (patternsEqual(norm.rows, targetNorm.rows)) {
          const req = getRecipeIngredients(recipe);
          const maxCraftableCount = availableMaterials
            ? getMaxCraftableCount(recipe, availableMaterials)
            : 1;
          return { recipe, mirrored: false, maxCraftableCount, requiredPerCraft: req };
        }
        if (recipe.allowMirror !== false) {
          const mirroredRows = mirrorPatternHorizontal(targetNorm.rows);
          if (patternsEqual(norm.rows, mirroredRows)) {
            const req = getRecipeIngredients(recipe);
            const maxCraftableCount = availableMaterials
              ? getMaxCraftableCount(recipe, availableMaterials)
              : 1;
            return { recipe, mirrored: true, maxCraftableCount, requiredPerCraft: req };
          }
        }
      }
    }
  }

  return null;
}

export interface AutofillResult {
  grid: GridCell[];
  ok: boolean;
  missing: Partial<Record<MaterialId, number>>;
}

/**
 * Automatically populate a `gridSize × gridSize` crafting grid from a recipe.
 * Consumes from a local copy of `availableMaterials` so owned items fill in cleanly
 * while any missing ingredients are reported accurately.
 */
export function autofillGrid(
  recipe: ShapedGridRecipe,
  availableMaterials: Partial<Record<MaterialId, number>>,
  gridSize: GridSize,
): AutofillResult {
  const grid: GridCell[] = new Array(gridSize * gridSize).fill(null);
  const pool: Partial<Record<MaterialId, number>> = { ...availableMaterials };
  const missing: Partial<Record<MaterialId, number>> = {};

  if (recipe.gridSize > gridSize) {
    return { grid, ok: false, missing: getRecipeIngredients(recipe) };
  }

  if (recipe.shapeless && recipe.ingredients) {
    let slot = 0;
    const entries = Object.entries(recipe.ingredients) as Array<[MaterialId, number]>;
    for (let i = 0; i < entries.length; i++) {
      const [mat, need] = entries[i];
      for (let q = 0; q < (need ?? 0); q++) {
        const have = pool[mat] ?? 0;
        if (have > 0 && slot < grid.length) {
          grid[slot++] = mat;
          pool[mat] = have - 1;
        } else {
          missing[mat] = (missing[mat] ?? 0) + 1;
        }
      }
    }
    return { grid, ok: Object.keys(missing).length === 0, missing };
  }

  if (recipe.pattern) {
    const pH = recipe.pattern.length;
    const pW = recipe.pattern[0]?.length ?? 0;
    const offR = Math.floor((gridSize - pH) / 2);
    const offC = Math.floor((gridSize - pW) / 2);

    for (let r = 0; r < pH; r++) {
      for (let c = 0; c < pW; c++) {
        const mat = recipe.pattern[r]?.[c] ?? null;
        if (!mat) continue;
        const have = pool[mat] ?? 0;
        const targetIdx = (r + offR) * gridSize + (c + offC);
        if (have > 0 && targetIdx >= 0 && targetIdx < grid.length) {
          grid[targetIdx] = mat;
          pool[mat] = have - 1;
        } else {
          missing[mat] = (missing[mat] ?? 0) + 1;
        }
      }
    }
  }

  return { grid, ok: Object.keys(missing).length === 0, missing };
}

/**
 * Deterministic sanity check covering corner-offset matching, horizontal mirror matching,
 * shapeless matching, insufficient-material blocking, and autofill accuracy.
 */
export function runShapedCraftingSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Corner-offset 2×2 recipe placed in bottom-right of a 3×3 Workbench grid
  const corner3x3: GridCell[] = [
    null, null, null,
    null, 'Wood', 'Sulfur',
    null, null, 'Wood',
  ];
  const mCorner = matchGridRecipe(corner3x3, 3, { Wood: 6, Sulfur: 3 });
  assert(
    mCorner !== null && mCorner.recipe.id === 'grid_medkit' && !mCorner.mirrored && mCorner.maxCraftableCount === 3,
    `Expected bottom-right Field Medkit match x3, got ${JSON.stringify(mCorner?.recipe.id)}/${mCorner?.maxCraftableCount}`,
  );

  // 2. Horizontal mirror matching on asymmetric shape (Reinforced Timber Plank)
  const mirroredPlank: GridCell[] = [
    'Wood', 'Wood',
    null, 'Stone',
  ];
  const mMirror = matchGridRecipe(mirroredPlank, 2, { Wood: 4, Stone: 2 });
  assert(
    mMirror !== null && mMirror.recipe.id === 'grid_reinforced_plank' && mMirror.mirrored && mMirror.maxCraftableCount === 2,
    `Expected mirrored Reinforced Timber Plank match, got ${JSON.stringify(mMirror)}`,
  );

  // 3. Shapeless matching in arbitrary positions + extra wrong material rejection
  const shapelessOk: GridCell[] = [null, 'Sulfur', 'Iron', null];
  const mShape = matchGridRecipe(shapelessOk, 2, { Iron: 5, Sulfur: 5 });
  assert(mShape !== null && mShape.recipe.id === 'grid_scrap_ammo', `Expected shapeless Scrap Ammo match, got ${mShape?.recipe.id}`);
  const shapelessBad: GridCell[] = ['Wood', 'Sulfur', 'Iron', null];
  assert(matchGridRecipe(shapelessBad, 2) === null, 'Expected extra wrong material to fail shapeless match');

  // 4. Insufficient-material blocking + exact missing list on autofill
  const mBroke = matchGridRecipe(corner3x3, 3, { Wood: 1, Sulfur: 0 });
  assert(mBroke !== null && mBroke.maxCraftableCount === 0, 'Expected maxCraftableCount=0 when insufficient materials');

  const medkitRecipe = SHAPED_GRID_RECIPES.find((r) => r.id === 'grid_medkit')!;
  const afMiss = autofillGrid(medkitRecipe, { Wood: 1 }, 2);
  assert(!afMiss.ok && afMiss.missing.Wood === 1 && afMiss.missing.Sulfur === 1, `Expected missing Wood:1 Sulfur:1, got ${JSON.stringify(afMiss.missing)}`);

  // 5. Autofill accuracy round-trip (3×3 Titanium Chassis + 2×2 inside 3×3)
  const chassisRecipe = SHAPED_GRID_RECIPES.find((r) => r.id === 'wb_titanium_chassis')!;
  const invRich: Partial<Record<MaterialId, number>> = { Titanium: 8, Iron: 8 };
  const afOk = autofillGrid(chassisRecipe, invRich, 3);
  const reMatch = matchGridRecipe(afOk.grid, 3, invRich);
  assert(
    afOk.ok && reMatch !== null && reMatch.recipe.id === 'wb_titanium_chassis' && reMatch.maxCraftableCount === 2,
    `Expected autofilled Titanium Chassis match x2, got ${reMatch?.recipe.id}/${reMatch?.maxCraftableCount}`,
  );

  // 6. 3×3 recipe rejected inside 2×2 Field grid
  const afTooBig = autofillGrid(chassisRecipe, invRich, 2);
  assert(!afTooBig.ok, 'Expected 3x3 recipe blocked from 2x2 Field grid');

  return { ok: errors.length === 0, errors };
}
