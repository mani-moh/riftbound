import type {
  BuildPieceDef,
  BuildTheme,
  FishCatchDef,
  MaterialDef,
  MaterialId,
  RecipeDef,
} from '../types';

export const BUILD_GRID = 4;

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  Wood: { id: 'Wood', color: '#9c6644', value: 15, tier: 1, rarity: 'Common' },
  Stone: { id: 'Stone', color: '#94a3b8', value: 20, tier: 1, rarity: 'Common' },
  Coal: { id: 'Coal', color: '#475569', value: 28, tier: 1, rarity: 'Common' },
  Copper: { id: 'Copper', color: '#d97706', value: 40, tier: 2, rarity: 'Uncommon' },
  Iron: { id: 'Iron', color: '#cbd5e1', value: 55, tier: 2, rarity: 'Uncommon' },
  Gold: { id: 'Gold', color: '#facc15', emissive: '#ca8a04', value: 95, tier: 3, rarity: 'Rare' },
  Silicon: { id: 'Silicon', color: '#60a5fa', value: 75, tier: 3, rarity: 'Rare' },
  Sulfur: { id: 'Sulfur', color: '#eab308', value: 65, tier: 2, rarity: 'Uncommon' },
  Quartz: { id: 'Quartz', color: '#e2e8f0', emissive: '#94a3b8', value: 90, tier: 3, rarity: 'Rare' },
  Obsidian: { id: 'Obsidian', color: '#581c87', emissive: '#7e22ce', value: 130, tier: 4, rarity: 'Epic' },
  Cobalt: { id: 'Cobalt', color: '#2563eb', emissive: '#1d4ed8', value: 120, tier: 4, rarity: 'Epic' },
  Titanium: { id: 'Titanium', color: '#94a3b8', emissive: '#38bdf8', value: 150, tier: 4, rarity: 'Epic' },
  Uranium: { id: 'Uranium', color: '#84cc16', emissive: '#4d7c0f', value: 185, tier: 5, rarity: 'Legendary' },
  Mithril: { id: 'Mithril', color: '#22d3ee', emissive: '#06b6d4', value: 240, tier: 5, rarity: 'Legendary' },
  'Aether Shard': { id: 'Aether Shard', color: '#c084fc', emissive: '#9333ea', value: 320, tier: 6, rarity: 'Rift-Mythic' },
  'Rift Core': { id: 'Rift Core', color: '#fb7185', emissive: '#e11d48', value: 480, tier: 6, rarity: 'Rift-Mythic' },
};

export const MATERIAL_LIST = Object.values(MATERIALS);

export const BUILD_THEMES: Record<BuildTheme, { color: string; accent: string; rough: number; metal: number }> = {
  Timber: { color: '#8b5a2b', accent: '#c29258', rough: 0.85, metal: 0.05 },
  Concrete: { color: '#64748b', accent: '#94a3b8', rough: 0.9, metal: 0.1 },
  Neon: { color: '#1e293b', accent: '#22d3ee', rough: 0.3, metal: 0.7 },
  Obsidian: { color: '#1f162e', accent: '#a855f7', rough: 0.25, metal: 0.6 },
  Sandstone: { color: '#c89b5e', accent: '#fde68a', rough: 0.92, metal: 0.0 },
  Clockwork: { color: '#78502d', accent: '#fbbf24', rough: 0.4, metal: 0.8 },
  Crystal: { color: '#67e8f9', accent: '#c084fc', rough: 0.15, metal: 0.35 },
};

export const BUILD_PIECES: BuildPieceDef[] = [
  { id: 'foundation', name: 'Foundation', size: [4, 0.5, 4], cost: { Wood: 2, Stone: 2 }, category: 'structure' },
  { id: 'wall', name: 'Solid Wall', size: [4, 3.2, 0.45], cost: { Wood: 2, Stone: 1 }, category: 'structure' },
  { id: 'window', name: 'Window Wall', size: [4, 3.2, 0.45], cost: { Wood: 1, Quartz: 1 }, category: 'structure' },
  { id: 'doorway', name: 'Doorway', size: [4, 3.2, 0.45], cost: { Wood: 2 }, category: 'structure' },
  { id: 'ramp', name: 'Ramp / Stairs', size: [4, 2.6, 4], cost: { Wood: 3 }, category: 'structure' },
  { id: 'roof', name: 'Roof Slab', size: [4, 0.4, 4], cost: { Wood: 2 }, category: 'structure' },
  { id: 'pillar', name: 'Pillar', size: [0.6, 3.2, 0.6], cost: { Stone: 2 }, category: 'structure' },
  { id: 'turret', name: 'Auto-Turret', size: [1.4, 1.8, 1.4], cost: { Iron: 2, Copper: 2 }, category: 'defense' },
  { id: 'shield_gen', name: 'Shield Gen', size: [1.6, 2.0, 1.6], cost: { Cobalt: 1, Silicon: 2 }, category: 'defense' },
  { id: 'workbench', name: 'Workbench', size: [2.2, 1.1, 1.2], cost: { Wood: 3, Iron: 1 }, category: 'station' },
  { id: 'campfire', name: 'Campfire', size: [1.4, 0.6, 1.4], cost: { Wood: 2, Coal: 1 }, category: 'station' },
  { id: 'teleporter', name: 'Teleporter', size: [2.4, 0.4, 2.4], cost: { Copper: 2, Silicon: 1 }, category: 'defense' },
  { id: 'hover_skiff', name: 'Hover-Skiff', size: [2.6, 1.2, 4.4], cost: { Iron: 3, Copper: 2 }, category: 'vehicle' },
  { id: 'solar_panel', name: 'Solar Panel', size: [2.6, 1.8, 2.2], cost: { Silicon: 2, Copper: 2 }, category: 'station' },
  { id: 'healing_beacon', name: 'Healing Beacon', size: [1.4, 2.2, 1.4], cost: { Quartz: 2, Cobalt: 1 }, category: 'defense' },
  { id: 'loot_crate_storage', name: 'Stash Terminal', size: [2.0, 1.3, 1.2], cost: { Iron: 3, Silicon: 1 }, category: 'station' },
  { id: 'laser_tripwire', name: 'Laser Tripwire', size: [3.6, 1.2, 0.35], cost: { Copper: 2, Sulfur: 2 }, category: 'defense' },
  { id: 'blast_furnace', name: 'Blast Furnace', size: [2.4, 3.0, 2.2], cost: { Stone: 6, Iron: 4, Coal: 2 }, category: 'station' },
  { id: 'anvil_reforger', name: 'Anvil Reforger', size: [2.2, 1.4, 1.6], cost: { Iron: 6, Stone: 4, Coal: 2 }, category: 'station' },
  { id: 'brewing_lab', name: 'Brewing Lab', size: [2.4, 1.9, 1.4], cost: { Quartz: 3, Copper: 4, Silicon: 2 }, category: 'station' },
  { id: 'arcane_table', name: 'Arcane Table', size: [2.0, 1.8, 2.0], cost: { Obsidian: 3, Quartz: 3, Gold: 2 }, category: 'station' },
  { id: 'loom_tailor', name: 'Loom Tailor', size: [2.2, 2.0, 1.4], cost: { Wood: 4, Iron: 3, Copper: 2 }, category: 'station' },
  { id: 'electronics_bench', name: 'Electronics Bench', size: [2.4, 1.9, 1.4], cost: { Silicon: 4, Copper: 4, Iron: 3 }, category: 'station' },
  // === 8 Expanded Architectural Pieces (Phase 3 Pass 22: 23 -> 31 build pieces) ===
  { id: 'half_wall', name: 'Half Wall', size: [4, 1.35, 0.45], cost: { Wood: 1, Stone: 1 }, category: 'structure' },
  { id: 'glass_dome', name: 'Glass Dome', size: [4, 2.2, 4], cost: { Quartz: 2, Iron: 2 }, category: 'structure' },
  { id: 'fence', name: 'Perimeter Fence', size: [4, 1.15, 0.28], cost: { Wood: 1, Iron: 1 }, category: 'structure' },
  { id: 'stairs', name: 'Tactical Stairs', size: [4, 3.2, 4], cost: { Wood: 3, Stone: 1 }, category: 'access' },
  { id: 'catwalk', name: 'Catwalk Bridge', size: [4, 0.35, 2.4], cost: { Iron: 2, Wood: 1 }, category: 'access' },
  { id: 'blast_door', name: 'Blast Door', size: [4, 3.2, 0.55], cost: { Iron: 3, Copper: 1 }, category: 'access' },
  { id: 'ladder', name: 'Climb Ladder', size: [1.2, 3.4, 0.35], cost: { Wood: 2, Iron: 1 }, category: 'access' },
  { id: 'zip_anchor', name: 'Zip Anchor', size: [1.1, 2.8, 1.1], cost: { Iron: 2, Copper: 2 }, category: 'access' },
  // === 3 Sculpted Power & Defense Pieces (Phase 3 Pass 24: 31 -> 34 build pieces) ===
  { id: 'rift_generator', name: 'Rift Generator', size: [2.2, 2.8, 2.2], cost: { Titanium: 3, Cobalt: 2, 'Aether Shard': 1 }, category: 'station' },
  { id: 'power_relay', name: 'Power Relay', size: [1.0, 3.2, 1.0], cost: { Copper: 3, Silicon: 2 }, category: 'defense' },
  { id: 'cryo_turret', name: 'Cryo-Pulse Turret', size: [1.5, 2.0, 1.5], cost: { Iron: 3, Quartz: 2, Cobalt: 1 }, category: 'defense' },
  // === 11 Dynamic Contraption / Vehicle Pieces (Phase 3 Passes 26–29: 34 -> 45 build pieces) ===
  { id: 'dynamic_chassis', name: 'Dynamic Chassis', size: [3.2, 0.45, 4.4], cost: { Iron: 4, Wood: 2 }, category: 'vehicle' },
  { id: 'power_wheel', name: 'Power Wheel', size: [0.7, 1.1, 1.1], cost: { Iron: 2, Copper: 1 }, category: 'vehicle' },
  { id: 'rocket_thruster', name: 'Rocket Thruster', size: [0.9, 0.9, 1.4], cost: { Cobalt: 2, Sulfur: 2, Iron: 2 }, category: 'vehicle' },
  { id: 'driver_seat', name: 'Driver Seat', size: [1.0, 1.1, 1.0], cost: { Wood: 2, Iron: 1, Copper: 1 }, category: 'vehicle' },
  { id: 'rift_battery', name: 'Rift Battery', size: [1.1, 1.0, 1.1], cost: { Silicon: 2, Cobalt: 1, Quartz: 1 }, category: 'vehicle' },
  { id: 'ram_bumper', name: 'Kinetic Ram Bumper', size: [2.6, 0.9, 0.8], cost: { Iron: 3, Titanium: 1 }, category: 'vehicle' },
  { id: 'cargo_pod', name: 'Mobile Cargo Pod', size: [1.6, 1.3, 1.8], cost: { Iron: 3, Wood: 2, Silicon: 1 }, category: 'vehicle' },
  { id: 'lift_balloon', name: 'Aether Lift Balloon', size: [2.4, 3.2, 2.4], cost: { Wood: 2, Quartz: 2, 'Aether Shard': 1 }, category: 'vehicle' },
  { id: 'glider_wing', name: 'Aero Glider Wing', size: [3.2, 0.35, 1.8], cost: { Titanium: 2, Wood: 2, Copper: 1 }, category: 'vehicle' },
  { id: 'mining_drill', name: 'Rotary Mining Drill', size: [1.6, 1.3, 1.9], cost: { Iron: 4, Titanium: 2, Copper: 2 }, category: 'vehicle' },
  { id: 'vehicle_turret', name: 'Mounted Pulse Cannon', size: [1.4, 1.5, 1.6], cost: { Iron: 3, Cobalt: 2, Silicon: 2 }, category: 'vehicle' },
];

export const FISHING_TABLE: FishCatchDef[] = [
  { id: 'fish_scrap', name: 'Common Scrap', rarity: 'Common', weight: 38, credits: 50, essence: 1, material: 'Iron', amount: 1, color: '#cbd5e1', desc: 'Rusted alloy salvage pulled from the basin.' },
  { id: 'fish_rift_bass', name: 'Rare Rift-Bass', rarity: 'Rare', weight: 30, credits: 135, essence: 4, material: 'Cobalt', amount: 1, color: '#38bdf8', desc: 'Electric freshwater swimmer laced with cobalt.' },
  { id: 'fish_sunken_crate', name: 'Epic Sunken Weapon Crate', rarity: 'Epic', weight: 18, credits: 280, essence: 8, material: 'Titanium', amount: 2, trophy: 'Sunken Crate Relic', color: '#c084fc', desc: 'Sealed pre-collapse ordnance chest.' },
  { id: 'fish_bio_koi', name: 'Legendary Bioluminescent Koi', rarity: 'Legendary', weight: 10, credits: 460, essence: 14, material: 'Mithril', amount: 2, trophy: 'Bioluminescent Koi', color: '#fbbf24', desc: 'Radiant prism carp prized by the Citadel.' },
  { id: 'fish_leviathan_scale', name: 'Rift-Mythic Leviathan Scale', rarity: 'Rift-Mythic', weight: 4, credits: 820, essence: 24, material: 'Aether Shard', amount: 2, trophy: 'Leviathan Scale', color: '#fb7185', desc: 'Impossible armored scale pulsing with void fire.' },
];

export const RECIPES: RecipeDef[] = [
  { id: 'medkit', name: 'Field Medkit', station: 'Field 2x2', category: 'consumable', inputs: { Wood: 2, Sulfur: 1 }, outputLabel: '+60 HP', healHp: 60 },
  { id: 'shield_cell', name: 'Shield Battery', station: 'Field 2x2', category: 'consumable', inputs: { Copper: 2, Silicon: 1 }, outputLabel: '+55 Shield', healShield: 55 },
  { id: 'speed_serum', name: 'Swift Serum', station: 'Brewing Lab', category: 'consumable', inputs: { Sulfur: 1, Quartz: 1 }, outputLabel: '+35% Speed (25s)', buffType: 'speed', buffDuration: 25 },
  { id: 'berserk_stim', name: 'Berserk Stim', station: 'Brewing Lab', category: 'consumable', inputs: { Coal: 2, Uranium: 1 }, outputLabel: '+40% DMG (20s)', buffType: 'damage', buffDuration: 20 },
  { id: 'meal_rift_stew', name: 'Rift Stew', station: 'Field 2x2', category: 'meal', inputs: { Wood: 2, Coal: 1 }, outputLabel: '+55 HP & +55 SHD · Shield (30s)', effect: 'Hearty field broth with steady plating.', healHp: 55, healShield: 55, buffType: 'shield', buffDuration: 30 },
  { id: 'meal_frost_broth', name: 'Frost-Guard Broth', station: 'Field 2x2', category: 'meal', inputs: { Quartz: 1, Wood: 2 }, outputLabel: '+70 SHD · Thermal (35s)', effect: 'Hardens shields against cold & storms.', healShield: 70, buffType: 'thermal', buffDuration: 35 },
  { id: 'meal_overdrive_espresso', name: 'Overdrive Espresso', station: 'Brewing Lab', category: 'meal', inputs: { Coal: 2, Sulfur: 1 }, outputLabel: '+30 HP · +35% Speed (30s)', effect: 'High-octane roast for fast flanking.', healHp: 30, buffType: 'speed', buffDuration: 30 },
  { id: 'meal_stealth_lotus', name: 'Stealth Lotus Tea', station: 'Brewing Lab', category: 'meal', inputs: { Wood: 2, Quartz: 1 }, outputLabel: '+45 HP · Stealth (25s)', effect: 'Dampens thermal signature in raids.', healHp: 45, buffType: 'stealth', buffDuration: 25 },
  { id: 'meal_magma_chili', name: 'Magma Chili', station: 'Field 2x2', category: 'meal', inputs: { Sulfur: 2, Coal: 1 }, outputLabel: '+40 HP · +40% DMG (30s)', effect: 'Fiery spice supercharges weapon output.', healHp: 40, buffType: 'damage', buffDuration: 30 },
  { id: 'meal_chrono_feast', name: 'Mythic Chrono Feast', station: 'Arcane Table', category: 'meal', inputs: { 'Aether Shard': 1, Gold: 1, Wood: 2 }, outputLabel: 'Full HP/SHD · Low-Grav (45s)', effect: 'Time-warped banquet granting buoyant jumps.', healHp: 160, healShield: 110, buffType: 'lowgrav', buffDuration: 45 },
  { id: 'smelt_iron', name: 'Refine Iron', station: 'Blast Furnace', category: 'material', inputs: { Stone: 3, Coal: 1 }, outputLabel: '+2 Iron', materialGain: { Iron: 2 } },
  { id: 'smelt_titanium', name: 'Forge Titanium', station: 'Blast Furnace', category: 'material', inputs: { Iron: 2, Cobalt: 1 }, outputLabel: '+2 Titanium', materialGain: { Titanium: 2 } },
  { id: 'smelt_aether', name: 'Synthesize Aether', station: 'Arcane Table', category: 'material', inputs: { Quartz: 2, Obsidian: 1 }, outputLabel: '+1 Aether Shard', materialGain: { 'Aether Shard': 1 } },
  { id: 'craft_sg', name: 'Thermal Breacher', station: 'Workbench', category: 'weapon', inputs: { Iron: 4, Sulfur: 2, Copper: 2 }, outputLabel: 'Rare Shotgun', weaponId: 'sg_breach' },
  { id: 'craft_dmr', name: 'Glacier DMR', station: 'Anvil', category: 'weapon', inputs: { Titanium: 3, Quartz: 2 }, outputLabel: 'Epic DMR', weaponId: 'dmr_glacier' },
  { id: 'craft_rail', name: 'Null Vector Rail', station: 'Anvil', category: 'weapon', inputs: { Mithril: 2, Obsidian: 2, Uranium: 1 }, outputLabel: 'Legendary Rail', weaponId: 'sniper_void' },
  { id: 'craft_rift', name: 'Aether Arc Cannon', station: 'Arcane Table', category: 'weapon', inputs: { 'Rift Core': 1, 'Aether Shard': 2, Mithril: 2 }, outputLabel: 'Rift-Mythic', weaponId: 'energy_rift' },
  { id: 'inf_vamp', name: 'Infuse: Vampiric', station: 'Arcane Table', category: 'infusion', inputs: { 'Aether Shard': 1, Gold: 1 }, outputLabel: 'Heal on Hit', infusionId: 'Vampiric' },
  { id: 'inf_chain', name: 'Infuse: Chain Bolt', station: 'Arcane Table', category: 'infusion', inputs: { Copper: 3, Silicon: 2 }, outputLabel: 'Arc Lightning', infusionId: 'Chain Lightning' },
  { id: 'inf_exp', name: 'Infuse: Explosive', station: 'Arcane Table', category: 'infusion', inputs: { Sulfur: 3, Uranium: 1 }, outputLabel: 'AoE Blast', infusionId: 'Explosive Rounds' },
];

export interface OutpostPrefabDef {
  id: string;
  name: string;
  desc: string;
  pieces: Array<{ type: BuildPieceDef['id']; dx: number; dz: number; rotY: number }>;
  cost: Partial<Record<MaterialId, number>>;
}

export const OUTPOST_PREFABS: OutpostPrefabDef[] = [
  {
    id: 'prefab_bunker',
    name: 'Tactical Bunker',
    desc: 'U-shaped cover walls + shield generator',
    cost: { Wood: 6, Stone: 4, Cobalt: 1 },
    pieces: [
      { type: 'wall', dx: 0, dz: -4, rotY: 0 },
      { type: 'wall', dx: -4, dz: 0, rotY: Math.PI / 2 },
      { type: 'wall', dx: 4, dz: 0, rotY: Math.PI / 2 },
      { type: 'shield_gen', dx: 0, dz: 0, rotY: 0 },
    ],
  },
  {
    id: 'prefab_turret_nest',
    name: 'Defense Nest',
    desc: 'Dual auto-turrets + forward barricade',
    cost: { Iron: 4, Copper: 4, Wood: 2 },
    pieces: [
      { type: 'wall', dx: 0, dz: -3, rotY: 0 },
      { type: 'turret', dx: -3, dz: 0, rotY: 0 },
      { type: 'turret', dx: 3, dz: 0, rotY: 0 },
    ],
  },
  {
    id: 'prefab_sky_pad',
    name: 'Extractor Pad',
    desc: 'Jump pad + campfire + hover-skiff',
    cost: { Wood: 4, Copper: 4, Iron: 3 },
    pieces: [
      { type: 'teleporter', dx: -3, dz: 0, rotY: 0 },
      { type: 'campfire', dx: 0, dz: 0, rotY: 0 },
      { type: 'hover_skiff', dx: 4, dz: 0, rotY: 0 },
    ],
  },
];
