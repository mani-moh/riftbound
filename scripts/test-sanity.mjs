import assert from 'node:assert/strict';
import { createServer } from 'vite';

const expected = [
  ['inventoryEngine','systems/inventoryEngine.ts','runInventoryEngineSanityCheck'],
  ['spatialGrid','systems/spatialGrid.ts','runSpatialGridSanityCheck'],
  ['vfxPool','systems/vfxPool.ts','runVfxPoolSanityCheck'],
  ['progressionEngine','systems/progressionEngine.ts','runProgressionEngineSanityCheck'],
  ['interactionEngine','systems/interactionEngine.ts','runInteractionEngineSanityCheck'],
  ['lodDirector','systems/lodDirector.ts','runLodDirectorSanityCheck'],
  ['combatPipeline','systems/combatPipeline.ts','runCombatPipelineSanityCheck'],
  ['harvestingEngine','systems/harvestingEngine.ts','runHarvestingEngineSanityCheck'],
  ['shapedCrafting','systems/shapedCrafting.ts','runShapedCraftingSanityCheck'],
  ['smeltingEngine','systems/smeltingEngine.ts','runSmeltingEngineSanityCheck'],
  ['durabilityEngine','systems/durabilityEngine.ts','runDurabilityEngineSanityCheck'],
  ['brewingEngine','systems/brewingEngine.ts','runBrewingEngineSanityCheck'],
  ['enchantingEngine','systems/enchantingEngine.ts','runEnchantingEngineSanityCheck'],
  ['armorEngine','systems/armorEngine.ts','runArmorEngineSanityCheck'],
  ['salvageEngine','systems/salvageEngine.ts','runSalvageEngineSanityCheck'],
  ['droneEngine','systems/droneEngine.ts','runDroneEngineSanityCheck'],
  ['phase2Cert','systems/phase2Certification.ts','runPhase2IntegrationSanityCheck'],
  ['buildingEngine','systems/buildingEngine.ts','runBuildingEngineSanityCheck'],
  ['powerGrid','systems/powerGridEngine.ts','runPowerGridSanityCheck'],
  ['blueprintEngine','systems/blueprintEngine.ts','runBlueprintEngineSanityCheck'],
  ['contraptionEngine','systems/contraptionEngine.ts','runContraptionEngineSanityCheck'],
  ['phase3Cert','systems/phase3Certification.ts','runPhase3Certification'],
];

// Mirror every named runtime F9 diagnostic; this stays pure and works without WebGL.
const server = await createServer({ configFile: false, server: { middlewareMode: true } });
try {
  for (const [label, filename, exportName] of expected) {
    const mod = await server.ssrLoadModule(`/${filename}`);
    assert.equal(typeof mod[exportName], 'function', `${label}: missing ${exportName}`);
    const result = mod[exportName]();
    assert.deepEqual(Object.keys(result).sort(), ['errors','ok'], `${label}: invalid result`);
    assert.ok(result.ok, `${label} FAILED: ${result.errors.join('; ')}`);
    assert.deepEqual(result.errors, [], `${label}: errors on PASS`);
    console.log(`${label}: PASS`);
  }
  console.log(`${expected.length}/${expected.length} PASS`);
} finally {
  await server.close();
}
