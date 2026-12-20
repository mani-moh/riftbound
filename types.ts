// tslint:disable
/* eslint-disable */
/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

export type Rarity =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Rift-Mythic';

export type ElementType =
  | 'Kinetic'
  | 'Fire'
  | 'Ice'
  | 'Shock'
  | 'Acid'
  | 'Void';

export type WeatherType =
  | 'Clear'
  | 'Acid Rain'
  | 'Sandstorm'
  | 'Blizzard'
  | 'Magnetic Surge'
  | 'Meteor Shower'
  | 'Blood Moon';

export type ExtractionMethod =
  | 'Helipad Flare'
  | 'Subterranean Subway'
  | 'Portal Beacon'
  | 'Grapple Skyhook'
  | 'Water Sub'
  | 'Train Car';

export type ExtractBeaconType = 'loud' | 'stealth' | 'rift';

export interface RaidRelicItem {
  id: string;
  name: string;
  value: number;
  rarity: Rarity;
  kind: 'data_core' | 'boss_relic' | 'fish_trophy';
  trophy?: string;
}

export interface SafePocketItem {
  id: string;
  kind: 'material' | 'credits' | 'relic';
  material?: MaterialId;
  label: string;
  amount: number;
  value: number;
  rarity: Rarity;
  relic?: RaidRelicItem;
}

export interface RaidBagState {
  credits: number;
  essence: number;
  materials: Partial<Record<MaterialId, number>>;
  relics: RaidRelicItem[];
  totalValue: number;
}

export type DifficultyTier = 'Standard' | 'Veteran' | 'Nightmare' | 'Chaos';

export type MutatorId =
  | 'low_grav'
  | 'double_loot'
  | 'blood_moon'
  | 'infinite_swarm'
  | 'melee_only'
  | 'ricochet'
  | 'shrinking_fast';

export interface BiomeDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  groundColor: string;
  groundAccent: string;
  propColor: string;
  buildingColor: string;
  accentColor: string;
  hazardColor: string;
  sunColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  weather: WeatherType;
  gravityScale: number;
  extractionMethod: ExtractionMethod;
  bossName: string;
  pois: string[];
  hasWater: boolean;
  hazardType: 'none' | 'lava' | 'acid' | 'cold' | 'radiation' | 'void';
  style: 'city' | 'cyber' | 'jungle' | 'ocean' | 'volcanic' | 'arctic' | 'badlands' | 'desert' | 'alien' | 'mire' | 'clockwork' | 'zerorift';
}

export type MaterialId =
  | 'Wood'
  | 'Stone'
  | 'Coal'
  | 'Copper'
  | 'Iron'
  | 'Gold'
  | 'Silicon'
  | 'Sulfur'
  | 'Quartz'
  | 'Obsidian'
  | 'Cobalt'
  | 'Titanium'
  | 'Uranium'
  | 'Mithril'
  | 'Aether Shard'
  | 'Rift Core';

export interface MaterialDef {
  id: MaterialId;
  color: string;
  emissive?: string;
  value: number;
  tier: number;
  rarity: Rarity;
}

export type WeaponClass =
  | 'Pistol'
  | 'SMG'
  | 'Rifle'
  | 'DMR'
  | 'Shotgun'
  | 'Sniper'
  | 'LMG'
  | 'Energy'
  | 'Launcher'
  | 'Bow'
  | 'Melee';

export type WeaponBehavior =
  | 'standard'
  | 'katana'
  | 'hammer'
  | 'chainsaw'
  | 'twin_smg'
  | 'ricochet'
  | 'flak'
  | 'gravity_carbine'
  | 'pierce_lance'
  | 'swarm_rocket'
  | 'whip_blade'
  | 'solar_beam'
  | 'crossbow';

export type AttachmentSlot = 'optic' | 'barrel' | 'mag' | 'ammo';

export interface AttachmentDef {
  id: string;
  slot: AttachmentSlot;
  name: string;
  damageMult: number;
  fireRateMult: number;
  magBonus: number;
  spreadMult: number;
  rangeBonus: number;
  elementOverride?: ElementType;
  color: string;
}

export type InfusionId =
  | 'Vampiric'
  | 'Chain Lightning'
  | 'Frostbite'
  | 'Explosive Rounds'
  | 'Auto-Smelt'
  | 'Featherfall'
  | 'Swiftness'
  | 'Magnet'
  | 'Unbreaking'
  | 'Overcharge'
  | 'Soulbound';

export interface WeaponDef {
  id: string;
  name: string;
  cls: WeaponClass;
  rarity: Rarity;
  element: ElementType;
  damage: number;
  fireRate: number; // shots per sec
  magSize: number;
  reloadSec: number;
  range: number;
  spread: number;
  pellets: number;
  isMelee: boolean;
  isHarvestTool?: boolean;
  harvestTier?: number;
  color: string;
  accent: string;
  attachments: Partial<Record<AttachmentSlot, string>>;
  infusions: InfusionId[];
  cost: number;
  behavior?: WeaponBehavior;
  desc?: string;
}

export type AbilitySlot = 'movement' | 'tactical' | 'utility' | 'ultimate';

export interface AbilityDef {
  id: string;
  name: string;
  slot: AbilitySlot;
  cooldown: number;
  element: ElementType;
  color: string;
  desc: string;
  unlockCost: number;
}

export type BuildTheme =
  | 'Timber'
  | 'Concrete'
  | 'Neon'
  | 'Obsidian'
  | 'Sandstone'
  | 'Clockwork'
  | 'Crystal';

export type BuildSubTool = 'place' | 'upgrade' | 'dismantle' | 'capture' | 'stamp';

export interface BlueprintPiece {
  type: BuildPieceType;
  theme: BuildTheme;
  dx: number;
  dy: number;
  dz: number;
  rotY: number;
  doorOpen?: boolean;
}

export interface CustomBlueprint {
  id: string;
  name: string;
  category: 'starter' | 'custom';
  subCategory?: 'outpost' | 'vehicle' | 'aerial';
  createdAt: number;
  pieces: BlueprintPiece[];
  totalCost: Partial<Record<MaterialId, number>>;
  footprint: [number, number];
  pieceCount: number;
}

export type BuildPieceType =
  | 'foundation'
  | 'wall'
  | 'window'
  | 'doorway'
  | 'ramp'
  | 'roof'
  | 'pillar'
  | 'turret'
  | 'shield_gen'
  | 'workbench'
  | 'campfire'
  | 'teleporter'
  | 'hover_skiff'
  | 'solar_panel'
  | 'healing_beacon'
  | 'loot_crate_storage'
  | 'laser_tripwire'
  | 'blast_furnace'
  | 'anvil_reforger'
  | 'brewing_lab'
  | 'arcane_table'
  | 'loom_tailor'
  | 'electronics_bench'
  | 'half_wall'
  | 'stairs'
  | 'catwalk'
  | 'blast_door'
  | 'glass_dome'
  | 'fence'
  | 'ladder'
  | 'zip_anchor'
  | 'rift_generator'
  | 'power_relay'
  | 'cryo_turret'
  | 'dynamic_chassis'
  | 'power_wheel'
  | 'rocket_thruster'
  | 'driver_seat'
  | 'rift_battery'
  | 'ram_bumper'
  | 'cargo_pod'
  | 'lift_balloon'
  | 'glider_wing'
  | 'mining_drill'
  | 'vehicle_turret';

export type ArmorSlot = 'helm' | 'chest' | 'boots';
export type EquippedArmorMap = Partial<Record<ArmorSlot, string>>;

export interface FishCatchDef {
  id: string;
  name: string;
  rarity: Rarity;
  weight: number;
  credits: number;
  essence: number;
  material?: MaterialId;
  amount?: number;
  trophy?: string;
  color: string;
  desc: string;
}

export interface BuildPieceDef {
  id: BuildPieceType;
  name: string;
  size: [number, number, number];
  cost: Partial<Record<MaterialId, number>>;
  category: 'structure' | 'access' | 'defense' | 'station' | 'vehicle';
}

export interface PlacedBuild {
  id: string;
  type: BuildPieceType;
  theme: BuildTheme;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  doorOpen?: boolean;
}

export type FactionId =
  | 'Vanguard'
  | 'Synth-Guild'
  | 'Wildkeepers'
  | 'Black Market'
  | 'Chrono-Order';

export interface ContractDef {
  id: string;
  faction: FactionId;
  title: string;
  objectiveType: 'kills' | 'harvest' | 'loot' | 'hack' | 'boss' | 'build' | 'extract';
  target: number;
  rewardCredits: number;
  rewardXp: number;
  rewardRep: number;
  biomeId?: string;
}

export interface RecipeDef {
  id: string;
  name: string;
  station: 'Field 2x2' | 'Workbench' | 'Blast Furnace' | 'Brewing Lab' | 'Anvil' | 'Arcane Table';
  category: 'consumable' | 'material' | 'weapon' | 'infusion' | 'meal';
  inputs: Partial<Record<MaterialId, number>>;
  outputLabel: string;
  effect?: string;
  healHp?: number;
  healShield?: number;
  buffDuration?: number;
  buffType?: 'speed' | 'damage' | 'shield' | 'stealth' | 'lowgrav' | 'thermal';
  weaponId?: string;
  infusionId?: InfusionId;
  materialGain?: Partial<Record<MaterialId, number>>;
}

export type CompanionType = 'None' | 'Robo-Dog' | 'Mini-Drone' | 'Crystal Fox' | 'Hover-Cat' | 'Wolf';

export type SkillTrack =
  | 'Combat'
  | 'Survival'
  | 'Crafting'
  | 'Engineering'
  | 'Tech'
  | 'Exploration';

export interface EnemyEntity {
  id: string;
  name: string;
  faction: 'Raiders' | 'Automata' | 'Wildlife' | 'Cultists' | 'Syndicate' | 'Boss';
  kind: 'grunt' | 'rusher' | 'sniper' | 'drone' | 'hound' | 'cultist' | 'assassin' | 'boss';
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  shield?: number;
  maxShield?: number;
  shieldBroken?: boolean;
  speed: number;
  damage: number;
  range: number;
  fireCd: number;
  attackTimer: number;
  primedElement: ElementType | null;
  primedTimer: number;
  slowTimer: number;
  color: string;
  accent: string;
  scale: number;
  alive: boolean;
}

export interface ResourceNode {
  id: string;
  material: MaterialId;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  scale: number;
  kind: 'ore' | 'tree' | 'crystal' | 'scrap' | 'herb' | 'relic';
  alive: boolean;
}

export interface LootDrop {
  id: string;
  kind: 'material' | 'credits' | 'medkit' | 'shield' | 'relic' | 'xp';
  material?: MaterialId;
  label: string;
  amount: number;
  rarity: Rarity;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface InteractableObj {
  id: string;
  kind: 'crate' | 'vault' | 'extract' | 'lore' | 'fish_spot' | 'campfire' | 'jump_pad' | 'drop_pod';
  label: string;
  x: number;
  y: number;
  z: number;
  used: boolean;
  locked?: boolean;
  extractType?: ExtractBeaconType;
  holdSeconds?: number;
}

export interface DamageNumber {
  id: number;
  text: string;
  x: number;
  y: number;
  z: number;
  color: string;
  life: number;
}

export interface PersistentSaveData {
  credits: number;
  essence: number;
  stash: Record<MaterialId, number>;
  consumables: Record<string, number>;
  unlockedAbilities: string[];
  equippedAbilities: Record<AbilitySlot, string>;
  unlockedWeapons: string[];
  equippedWeaponId: string;
  insuredWeaponId: string;
  weaponMods: Record<string, Partial<Record<AttachmentSlot, string>>>;
  weaponInfusions: Record<string, InfusionId[]>;
  weaponEnchantLevels?: Record<string, Partial<Record<InfusionId, 1 | 2 | 3>>>;
  enchantRollCounts?: Record<string, number>;
  skills: Record<SkillTrack, { level: number; xp: number }>;
  factionRep: Record<FactionId, number>;
  npcs: string[];
  companion: CompanionType;
  trophies: string[];
  blueprints: string[];
  citadelBuilds: PlacedBuild[];
  bestExtractValue: number;
  totalExtractions: number;
  totalKills: number;
  bossKills: number;
  backpackTier: number;
  safePocketTier: number;
  toolTier: number;
  safePocket: SafePocketItem[];
  pinnedGoalId: string | null;
  smelting?: SmeltingSaveState;
  weaponDurability?: Record<string, WeaponDurabilityEntry>;
  brewing?: BrewingSaveState;
  craftedArmor?: string[];
  equippedArmor?: EquippedArmorMap;
  droneInventory?: Record<string, number>;
  customBlueprints?: CustomBlueprint[];
}

export interface HudActiveDrone {
  id: string;
  tierId: string;
  shortName: string;
  color: string;
  batteryLeft: number;
  maxBattery: number;
}

export interface WeaponDurabilityEntry {
  cur: number;
  max: number;
  temper: number;
}

export interface BrewingJobSave {
  id: string;
  stationId: 'brewing_lab';
  recipeId: string;
  potionId: string;
  outputItemId: string;
  recipeName: string;
  concentrated: boolean;
  startedAt: number;
  durationSec: number;
  elapsedSec: number;
  outputQty: number;
  xp: number;
  color: string;
  completed?: boolean;
}

export interface BrewingSaveState {
  jobs: BrewingJobSave[];
  lastTickAt: number;
  queueSpeedTier: number;
}

export interface HudPotionBuff {
  id: string;
  name: string;
  color: string;
  remainingSec: number;
  concentrated: boolean;
}

export interface SmeltingJobSave {
  id: string;
  stationId: 'blast_furnace';
  recipeId: string;
  recipeName: string;
  startedAt: number;
  durationSec: number;
  elapsedSec: number;
  outputItemId: string;
  outputLabel: string;
  outputQty: number;
  outputKind: 'material' | 'ingot';
  materialId?: MaterialId;
  xp: number;
  color: string;
  completed?: boolean;
}

export interface SmeltingSaveState {
  activeFuelId: MaterialId | null;
  fuelBurnLeftSec: number;
  fuelMaxBurnSec: number;
  fuelSpeedMult: number;
  fuelHighTemp: boolean;
  jobs: SmeltingJobSave[];
  lastTickAt: number;
  queueSpeedTier: number;
}

export type PerfTier = 'max_fps' | 'balanced' | 'ultra';

export interface RaidStats {
  biomeId: string;
  mode: 'citadel' | 'raid';
  kills: number;
  crits: number;
  maxStreak: number;
  nodesHarvested: number;
  lootValue: number;
  cratesLooted: number;
  airdropsLooted: number;
  barrelsDetonated: number;
  dronesShot: number;
  vaultsHacked: number;
  buildsPlaced?: number;
  damageDealt: number;
  timeInRaid: number;
  bossDefeated: boolean;
  extracted: boolean;
  newBlueprints: string[];
  contractCompleted: string | null;
  grade?: 'S' | 'A' | 'B' | 'C';
  peakHeat?: number;
  extractMultiplier?: number;
  extractType?: ExtractBeaconType;
  fortifiedExtract?: boolean;
  relicsExtracted?: number;
  bankedCredits?: number;
  bankedValue?: number;
  bankedMaterials?: Partial<Record<MaterialId, number>>;
  savedPocketValue?: number;
  savedItems?: SafePocketItem[];
  lostBagValue?: number;
  lostMaterials?: Partial<Record<MaterialId, number>>;
  lostCredits?: number;
  bonusXp?: number;
  multiplierBreakdown?: Array<{ label: string; mult: number }>;
  newTrophies?: string[];
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  stamina: number;
  oxygen: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  weaponName: string;
  weaponRarity: Rarity;
  weaponElement: ElementType;
  weaponIsMelee: boolean;
  weaponCls: WeaponClass;
  weaponBehavior: WeaponBehavior;
  weaponDurabilityPct: number;
  weaponDurabilityState: 'PRISTINE' | 'SCUFFED' | 'WORN';
  weaponTemper: number;
  hotbarIndex: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  speedMs: number;
  spreadPx: number;
  adsActive: boolean;
  adsBlend: number;
  scopeActive: boolean;
  scopeZoomLabel: string;
  scopeRangeM: number;
  scopeColor: string;
  poiName: string;
  slideActive: boolean;
  gliding: boolean;
  zipping: boolean;
  climbingLadder: boolean;
  stormRadius: number;
  stormTimer: number;
  inStorm: boolean;
  extractActive: boolean;
  extractTimer: number;
  extractDist: number;
  extractBearing: number;
  promptLabel: string;
  promptKind: InteractableObj['kind'] | 'vehicle' | 'airdrop' | 'stash' | '';
  hitMarker: number;
  isCritHit: boolean;
  killstreak: number;
  killstreakText: string;
  comboText: string;
  comboTimer: number;
  eventBanner: string;
  abilityCooldowns: Record<AbilitySlot, number>;
  abilityMaxCooldowns: Record<AbilitySlot, number>;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossMaxPhase: number;
  bossVisible: boolean;
  bossIntroTitle: string;
  bossIntroSub: string;
  bossIntroTimer: number;
  bossBlindFlash: number;
  bossSignatureLabel: string;
  buildMode: boolean;
  buildAffordable: boolean;
  buildSubTool: BuildSubTool;
  buildStabilityPct: number;
  buildSnapped: boolean;
  buildSocketKind: string;
  buildInvalidReason: string;
  buildCanDismantle: boolean;
  buildTargetName: string;
  buildTargetTheme: BuildTheme | '';
  buildTargetTier: number;
  buildTargetHp: number;
  buildTargetMaxHp: number;
  buildTargetAction: string;
  buildTargetActionKind: 'upgrade' | 'repair' | 'repaint' | 'blocked' | '';
  buildTargetCost: Partial<Record<MaterialId, number>>;
  buildTargetCanAfford: boolean;
  buildTargetPowerText: string;
  buildTargetPowerStatus: 'overclocked' | 'brownout' | 'offline' | '';
  powerGeneratedW: number;
  powerConsumedW: number;
  powerStatus: 'overclocked' | 'brownout' | 'offline';
  blueprintName: string;
  blueprintValid: boolean;
  blueprintReason: string;
  blueprintOverlapCount: number;
  captureClusterCount: number;
  stealth: boolean;
  inVehicle: boolean;
  skiffBoost: number;
  skiffBoosting: boolean;
  inContraption: boolean;
  contraptionSpeedMs: number;
  contraptionBatteryPct: number;
  contraptionBoosting: boolean;
  contraptionBraking: boolean;
  contraptionWheels: number;
  contraptionThrusters: number;
  contraptionHeadlightsOn: boolean;
  contraptionRamReady: boolean;
  contraptionHasRamBumper: boolean;
  contraptionCargoBonusSlots: number;
  contraptionIsAerial: boolean;
  contraptionAltitudeM: number;
  contraptionBalloons: number;
  contraptionWings: number;
  contraptionDrills: number;
  contraptionTurrets: number;
  contraptionDrilling: boolean;
  warpFlash: number;
  thirdPerson: boolean;
  activeBuff: string;
  bulletTimeActive: boolean;
  parryActive: boolean;
  mechActive: boolean;
  mechTimer: number;
  mechShield: number;
  phantomActive: boolean;
  beamHeat: number;
  telekinesisLabel: string;
  speedLines: number;
  vaultPing: { x: number; z: number; dist: number; bearing: number } | null;
  heatLevel: number;
  heatProgress: number;
  heatLabel: string;
  stealthState: 'HIDDEN' | 'CAUTION' | 'HUNTED';
  primaryObjective: string;
  secondaryObjective: string;
  objectiveDist: number;
  objectiveBearing: number;
  raidBagValue: number;
  raidBagSlots: number;
  raidBagMaxSlots: number;
  raidBagRelics: number;
  safePocketCount: number;
  safePocketMax: number;
  extractMultiplier: number;
  extractType: ExtractBeaconType | '';
  extractFortified: boolean;
  shieldBreakFlash: number;
  activeMealBuff: string;
  activePotionBuffs: HudPotionBuff[];
  activeDrones: HudActiveDrone[];
  nightVisionActive: boolean;
  pointerLocked: boolean;
  damageFlash: number;
  damageBearing: number;
  killFlash: number;
  fps: number;
  dayPhase: number;
  airdropActive: boolean;
  airdropPos: { x: number; z: number } | null;
  airdropBearing: number;
  dronePos: { x: number; z: number } | null;
  minimapEnemies: Array<{ x: number; z: number; boss: boolean }>;
  minimapNodes: Array<{ x: number; z: number; kind: string }>;
  minimapExtract: { x: number; z: number };
  minimapVaults: Array<{ x: number; z: number; used: boolean }>;
  minimapTurrets: Array<{ x: number; z: number }>;
  minimapBarrels: Array<{ x: number; z: number }>;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number }>;
  minimapWater: { x: number; z: number; r: number } | null;
  minimapExtracts: Array<{ x: number; z: number; label: string; kind?: ExtractBeaconType }>;
  minimapPois: Array<{ name: string; x: number; z: number }>;
  minimapRoads: Array<{ x1: number; z1: number; x2: number; z2: number }>;
  bossBearing: number;
  floatingNums: Array<{ id: number; sx: number; sy: number; text: string; color: string; alpha: number; crit?: boolean }>;
  contractProgress: number;
  contractTarget: number;
  contractTitle: string;
  kills: number;
  cratesLooted: number;
  nodesHarvested: number;
}

export interface ActivePromptEvent {
  type: 'hack' | 'fish' | 'cook' | 'workbench' | 'furnace' | 'anvil' | 'brewing' | 'arcane_table' | 'loom' | 'electronics' | 'open_stash' | 'vault_opened' | 'toast' | 'contract_done' | 'extract_complete' | 'player_dead';
  text?: string;
  id?: string;
}
