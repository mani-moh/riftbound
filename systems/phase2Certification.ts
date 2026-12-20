import { createDefaultSave } from '../storage';
import type { LootDrop, ResourceNode } from '../types';
import {
  computeArmorStats,
  craftArmorPiece,
  equipArmorPiece,
} from './armorEngine';
import {
  advanceBrewingState,
  applyPotionBuff,
  claimReadyBrewOutputs,
  createEmptyBrewingState,
  enqueueBrewJob,
  getCombinedPotionMods,
  getPotionDef,
} from './brewingEngine';
import {
  type ActiveCollectorDrone,
  consumeTechItem,
  craftTechItem,
  createDroneTickScratchBuffers,
  deployCollectorDrone,
  tickCollectorDrones,
} from './droneEngine';
import {
  applyRepair,
  applyTemper,
  applyWeaponWear,
  createDefaultWeaponDurability,
  getWearPerUse,
} from './durabilityEngine';
import {
  getEnchantModifiers,
  upgradeWeaponEnchant,
} from './enchantingEngine';
import { resolveHarvestHit } from './harvestingEngine';
import {
  type SalvagePropEntity,
  resolveSalvageHit,
} from './salvageEngine';
import { createSaveEnvelope, migrateSave } from './saveSchema';
import {
  autofillGrid,
  matchGridRecipe,
  SHAPED_GRID_RECIPES,
} from './shapedCrafting';
import {
  addFuelToFurnace,
  advanceSmeltingState,
  claimReadySmeltOutputs,
  createEmptySmeltingState,
  enqueueSmeltJob,
  getSmeltRecipe,
} from './smeltingEngine';
import { SpatialHashGrid } from './spatialGrid';

/**
 * End-to-End Phase 2 Certification Test:
 * Chains every single Phase 2 system deterministically in one clean pipeline:
 *   1. Harvest Tier gating (T1 blocked on Iron, T2 succeeds)
 *   2. Shaped 2×2 / 3×3 Crafting (autofill + match)
 *   3. Blast Furnace Smelting (Uranium high-temp fuel -> live tick -> claim ingot)
 *   4. Anvil +1 Temper & Unbreaking wear reduction + full repair
 *   5. Brewing Lab Concentrated (Tier II) potion + multi-buff modifier check
 *   6. Arcane Enchanting Table Lv I -> Lv II upgrade
 *   7. Loom Tailor 3-piece Exo-Armor Set crafting & bonus activation
 *   8. Destructible Salvage Prop 3-stage break
 *   9. Electronics Bench Drone craft, deploy, spatial tick & battery depletion
 *  10. Lossless v2 Save Schema envelope round-trip
 */
export function runPhase2IntegrationSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  let save = createDefaultSave();
  save = {
    ...save,
    credits: 6000,
    essence: 80,
    stash: {
      ...save.stash,
      Wood: 40, Stone: 40, Coal: 20, Copper: 30, Iron: 30, Gold: 15,
      Silicon: 20, Sulfur: 20, Quartz: 15, Obsidian: 10, Cobalt: 15,
      Titanium: 15, Uranium: 6, Mithril: 10, 'Aether Shard': 8, 'Rift Core': 2,
    },
  };

  // 1. Harvest Tier gating
  const hBlock = resolveHarvestHit(1, 'Iron', 50, false, false, false, 10);
  const hOk = resolveHarvestHit(2, 'Iron', 50, false, false, false, 100);
  assert(!hBlock.canHarvest && hOk.canHarvest, 'Step 1 Harvest Tier gating failed');

  // 2. Shaped 2×2 / 3×3 Crafting round-trip
  const chassis = SHAPED_GRID_RECIPES.find((r) => r.id === 'wb_titanium_chassis')!;
  const af = autofillGrid(chassis, save.stash, 3);
  const matched = matchGridRecipe(af.grid, 3, save.stash);
  assert(af.ok && matched?.recipe.id === 'wb_titanium_chassis', 'Step 2 Shaped 3x3 craft check failed');

  // 3. Blast Furnace Smelting (Steel Alloy + Uranium fuel)
  const t0 = 5_000_000;
  let smelt = createEmptySmeltingState(t0);
  smelt = addFuelToFurnace(smelt, 'Uranium', t0).state;
  const steelRec = getSmeltRecipe('smelt_steel_alloy')!;
  smelt = enqueueSmeltJob(smelt, steelRec, 1, t0).state;
  smelt = advanceSmeltingState(smelt, t0 + 10_000).state;
  const sClaim = claimReadySmeltOutputs(smelt);
  assert(sClaim.ingots.tempered_steel_alloy === 1, 'Step 3 Blast Furnace smelt/claim failed');
  save = {
    ...save,
    consumables: { ...save.consumables, ...sClaim.ingots },
    smelting: sClaim.state,
  };

  // 4. Anvil +1 Temper & Unbreaking repair
  let wDur = createDefaultWeaponDurability('Common', 0);
  wDur = applyTemper(wDur, 'Common');
  assert(wDur.temper === 1 && wDur.max === 145, 'Step 4 Anvil +1 temper failed');
  const wearUnb = getWearPerUse({ cls: 'Rifle', isMelee: false }, true, 2);
  wDur = applyWeaponWear(wDur, 'Common', wearUnb * 20);
  assert(wDur.cur < wDur.max && wDur.cur > 0, 'Step 4 Durability wear failed');
  wDur = applyRepair(wDur, 'Common');
  assert(wDur.cur === wDur.max, 'Step 4 Anvil repair failed');
  save = { ...save, weaponDurability: { ...save.weaponDurability, ar_vanguard: wDur } };

  // 5. Brewing Concentrated (Tier II) potion + multi-buff stacking
  let brew = createEmptyBrewingState(t0);
  const spdDef = getPotionDef('potion_kinetic_speed')!;
  brew = enqueueBrewJob(brew, spdDef, 1, true, t0).state;
  brew = advanceBrewingState(brew, t0 + 20_000).state;
  const bClaim = claimReadyBrewOutputs(brew);
  assert(bClaim.items.potion_kinetic_speed__conc === 1, 'Step 5 Brewing Concentrated vial failed');
  const buffs = applyPotionBuff([], 'potion_kinetic_speed', true).buffs;
  const pMods = getCombinedPotionMods(buffs);
  assert(buffs[0]?.remainingSec === 42 && pMods.moveSpeedMult > 1.3, 'Step 5 Concentrated potion buff failed');
  save = { ...save, consumables: { ...save.consumables, ...bClaim.items }, brewing: bClaim.state };

  // 6. Arcane Enchanting Table Lv I -> Lv II upgrade
  save = {
    ...save,
    weaponInfusions: { ...save.weaponInfusions, ar_vanguard: ['Unbreaking'] },
    weaponEnchantLevels: { ...(save.weaponEnchantLevels ?? {}), ar_vanguard: { Unbreaking: 1 } },
  };
  const upEnch = upgradeWeaponEnchant(save, { id: 'ar_vanguard', infusions: [] }, 'Unbreaking');
  assert(upEnch.ok && upEnch.appliedLevel === 2, 'Step 6 Arcane Lv I -> II upgrade failed');
  save = upEnch.save;
  const eMods = getEnchantModifiers('ar_vanguard', save);
  assert(eMods.unbreakingLevel === 2 && Math.abs(eMods.unbreakingWearMult - 0.25) < 0.005, 'Step 6 Enchant modifier check failed');

  // 7. Loom Tailor 3-piece Vanguard Composite set crafting & bonus
  const vanIds = ['vanguard_composite_helm', 'vanguard_composite_chest', 'vanguard_composite_boots'];
  for (const id of vanIds) {
    const cr = craftArmorPiece(save, id);
    assert(cr.ok, `Step 7 Craft ${id} failed`);
    save = cr.save;
    const eq = equipArmorPiece(save, id);
    assert(eq.ok, `Step 7 Equip ${id} failed`);
    save = eq.save;
  }
  const aStats = computeArmorStats(save.equippedArmor);
  assert(aStats.activeSetId === 'vanguard_composite' && aStats.reloadSpeedMult === 1.15, 'Step 7 Armor 3pc bonus failed');

  // 8. Destructible Salvage 3-stage break
  const prop: SalvagePropEntity = {
    id: 'cert_crate', archetype: 'supply_crate', x: 0, y: 0, z: 0, rotY: 0, scale: 1,
    hp: 90, maxHp: 90, stage: 0, stage1Dropped: false, alive: true, biomeIndex: 1,
  };
  const sh1 = resolveSalvageHit(prop, 35, { isHarvestTool: false, rollFn: () => 0.99 });
  const sh2 = resolveSalvageHit(prop, 35, { isHarvestTool: false, rollFn: () => 0.99 });
  const sh3 = resolveSalvageHit(prop, 35, { isHarvestTool: false, rollFn: () => 0.99 });
  assert(sh1.nextStage === 1 && sh2.enteredCritical && sh3.destroyed, 'Step 8 Salvage 3-stage break failed');

  // 9. Electronics Bench Drone craft, deploy, spatial tick & battery depletion
  const drCraft = craftTechItem(save, 'drone_mk1');
  assert(drCraft.ok, 'Step 9 Drone craft failed');
  save = consumeTechItem(drCraft.save, 'drone_mk1').save;
  const activeDrones: ActiveCollectorDrone[] = [];
  const dep = deployCollectorDrone(activeDrones, 'drone_mk1', 0, 0, 0, 'cert_d1');
  const nGrid = new SpatialHashGrid<ResourceNode>(24);
  const sGrid = new SpatialHashGrid<SalvagePropEntity>(24);
  const lGrid = new SpatialHashGrid<LootDrop>(24);
  nGrid.insert({ id: 'cn1', material: 'Copper', x: 8, y: 0, z: 0, hp: 50, maxHp: 50, scale: 1, kind: 'ore', alive: true }, 8, 0, 1.5);
  const scratch = createDroneTickScratchBuffers();
  tickCollectorDrones(activeDrones, 0.5, 1, 0, 0, 0, nGrid, sGrid, lGrid, scratch);
  const hitNode = scratch.events.some((e) => e.kind === 'node_hit');
  tickCollectorDrones(activeDrones, 100, 2, 0, 0, 0, nGrid, sGrid, lGrid, scratch);
  assert(dep.ok && hitNode && !activeDrones[0].alive, 'Step 9 Drone deploy/mine/expire failed');

  // 10. Lossless v2 Save Schema round-trip (preserving smelting/brewing/durability/enchants/armor/drones)
  const queuedSmelt = enqueueSmeltJob(createEmptySmeltingState(t0), steelRec, 1, t0).state;
  const env = createSaveEnvelope({ ...save, smelting: queuedSmelt });
  const jsonRoundTrip = JSON.parse(JSON.stringify(env)) as unknown;
  const migrated = migrateSave(jsonRoundTrip, createDefaultSave).envelope;
  assert(
    migrated.schemaVersion === 2 &&
      migrated.data.smelting?.jobs.length === 1 &&
      migrated.data.weaponDurability?.ar_vanguard?.temper === 1 &&
      migrated.data.weaponEnchantLevels?.ar_vanguard?.Unbreaking === 2 &&
      migrated.data.equippedArmor?.chest === 'vanguard_composite_chest' &&
      (migrated.data.craftedArmor?.length ?? 0) >= 6,
    'Step 10 Lossless v2 save round-trip failed',
  );

  return { ok: errors.length === 0, errors };
}
