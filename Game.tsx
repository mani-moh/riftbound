import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import {
  CapsuleCollider,
  CuboidCollider,
  Physics,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier';
import type { MutableRefObject } from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { combatAudio } from './audio/combatAudio';
import {
  ABILITIES,
  ATTACHMENTS,
  BUILD_GRID,
  BUILD_PIECES,
  BUILD_THEMES,
  COMPANIONS,
  DIFFICULTY_MODS,
  ELEMENT_COLOR,
  HOME_CITADEL_BIOME,
  MAP_HALF,
  MATERIALS,
  RARITY_COLOR,
  WEAPONS,
  WORLD_SIZE,
  getConfig,
} from './constants';
import { InputSnapshot, useInput } from './input';
import { computeArmorStats } from './systems/armorEngine';
import {
  createBossRuntimeState,
  getBossMaxPhase,
  getBossSignature,
  MAX_BOSS_HAZARDS,
  resetBossRuntimeState,
  tickBossEncounter,
} from './systems/bossBehaviors';
import {
  type ActivePotionBuff,
  applyPotionBuff,
  createDefaultPotionMods,
  tickPotionBuffsInPlace,
  writeCombinedPotionMods,
} from './systems/brewingEngine';
import {
  captureConnectedBlueprint,
  collectConnectedCluster,
  MAX_BLUEPRINT_PIECES,
  snapBlueprintOrigin,
  stampBlueprint,
  transformBlueprintPieces,
  validateBlueprintStamp,
} from './systems/blueprintEngine';
import {
  applyBuildDamage,
  computePieceMaxHp,
  findDismantleTarget,
  findNearestZipPartner,
  getBuildThemeTier,
  isBlastDoorBlocking,
  isDuplicateBuild,
  MAX_SUPPORT_HOPS,
  normalizeLegacyBuildHp,
  previewUpgradeOrRepair,
  resolveBuildSnap,
  resolveCascadeCollapse,
  toggleBlastDoor,
  upgradeOrRepairBuild,
} from './systems/buildingEngine';
import { resolveDamage } from './systems/combatPipeline';
import {
  assembleContraption,
  computeContraptionRamImpact,
  computeDrillHarvestTick,
  computeMountedTurretVolley,
  computeNearbyCargoBonusSlots,
  type ContraptionAssembly,
  type ContraptionState,
  createContraptionState,
  DRILL_COOLDOWN_SEC,
  DRILL_REACH_M,
  RAM_MIN_SPEED_MS,
  stepContraptionPhysics,
  syncContraptionPartsToBuilds,
} from './systems/contraptionEngine';
import {
  type ActiveCollectorDrone,
  type CollectorDroneTierId,
  createDroneTickScratchBuffers,
  deployCollectorDrone,
  tickCollectorDrones,
} from './systems/droneEngine';
import {
  applyWeaponWear,
  ensureWeaponDurability,
  getDurabilityCondition,
  getDurabilityPct,
  getEffectiveDurabilityMult,
  getTemperBonusMult,
  getWearPerUse,
} from './systems/durabilityEngine';
import { getEnchantModifiers } from './systems/enchantingEngine';
import { eventBus } from './systems/eventBus';
import { getMultitoolTierDef, resolveHarvestHit } from './systems/harvestingEngine';
import {
  createCandidateListPool,
  createCooldownStore,
  formatCandidatePrompt,
  getDefaultPriority,
  INTERACTION_PRIORITY,
  type InteractionKind,
  resolveBestCandidate,
} from './systems/interactionEngine';
import {
  beginLodFrame,
  classifyLodTier,
  createEmptyLodStats,
  createLodDirectorState,
  type LodStats,
  recordLodSample,
  resetLodDirector,
  shouldTickLod,
  updateLodScaler,
  writeLodStats,
} from './systems/lodDirector';
import {
  createFrameSmoother,
  getPerfBudget,
  pushFrameSample,
} from './systems/perfBudget';
import {
  computePowerGrid,
  createEmptyPowerGrid,
  formatPowerNodeLabel,
  type PowerGridSnapshot,
  type PowerStatus,
} from './systems/powerGridEngine';
import {
  computeExtractionMultiplier,
  computeHeatState,
  computeTrophyPerks,
  countBagSlots,
  EXTRACT_BEACON_META,
  getBackpackSlots,
  getSafePocketSlots,
} from './systems/raidLoop';
import {
  generateBiomeSalvageProps,
  resolveSalvageHit,
  SALVAGE_ARCHETYPES,
  type SalvagePropEntity,
} from './systems/salvageEngine';
import { SpatialHashGrid } from './systems/spatialGrid';
import {
  clearVfxPoolBundle,
  createEmptyVfxPoolStatsSummary,
  createVfxPoolBundle,
  DECAL_COLOR_BY_KIND,
  type DecalKind,
  elementToDecalKind,
  type PooledProjectile,
  VFX_GPU_LIMITS,
  type VfxPoolBundle,
  type VfxPoolStatsSummary,
  writeVfxPoolStatsSummary,
} from './systems/vfxPool';
import {
  createBarrelTexture,
  createBiomeGroundPBR,
  createContactShadowTexture,
  createFacadePBR,
  createGlowSpriteTexture,
  createMuzzleFlashTexture,
  createProceduralEnvironmentMap,
  createSkyDomeMaterial,
  createStormWallMaterial,
  createWaterShaderMaterial,
  mulberry32,
} from './procedural';
import {
  BIOME_ATMOSPHERE,
  BiomeKitWorld,
  getBiomeCentralColliders,
} from './scene/biomeKits';
import { CitadelHubWorld } from './scene/citadelHub';
import {
  BankVaultModel,
  InstancedDistrictDetails,
  InstancedUrbanCars,
  InstancedUrbanCover,
  LaunchPadModel,
  MetropolisCentralPlaza,
  type RooftopHvacItem,
  SupplyCrateModel,
  type TrafficSignalItem,
  type UrbanBarrierItem,
  type UrbanCarItem,
  type UrbanRubbleItem,
} from './scene/metropolisKit';
import type { DiagnosticsSnapshot } from './components/DiagnosticsOverlay';
import {
  createPlayerRigHandles,
  PlayerExoModel,
  type PlayerRigHandles,
} from './scene/playerModel';
import {
  AirdropCrateEvent,
  BiomeHeroLandmark,
  CompanionVisual,
  HorizonSilhouetteRing,
  PlazaLightPylons,
  SpawnDropPad,
  TacticalGuideLines,
} from './scene/worldDetails';
import {
  createWeaponRigHandles,
  getWeaponAdsConfig,
  type WeaponRigHandles,
  WeaponViewmodelRig,
} from './scene/weaponViewmodel';
import { ZiplineCables } from './scene/architecturalKit';
import { ActiveContraptionRig } from './scene/contraptionKit';
import { PowerConduitLines } from './scene/powerKit';
import { KloppenheimEnvironment } from './scene/cc0Assets';
import {
  BuildPieceVisual,
  type CargoItem,
  CollectorDroneVisual,
  EnemyVisual,
  ExtractionDropship,
  InstancedCargoContainers,
  InstancedPropField,
  OrbitalSkyCarrier,
  PilotedSkiffRig,
  type PropItem,
  RoadNetwork,
  type RoadSegment,
  SalvagePropVisual,
  SHARED_GEOM,
} from './scene/worldKit';
import { shapeStick, type TouchState } from './TouchControls';
import type {
  AbilityDef,
  AbilitySlot,
  ActivePromptEvent,
  BiomeDef,
  BuildPieceType,
  BuildSubTool,
  BuildTheme,
  ContractDef,
  CustomBlueprint,
  DifficultyTier,
  ElementType,
  EnemyEntity,
  HudSnapshot,
  InteractableObj,
  LootDrop,
  MaterialId,
  MutatorId,
  PerfTier,
  ExtractBeaconType,
  PersistentSaveData,
  PlacedBuild,
  RaidBagState,
  RaidRelicItem,
  RaidStats,
  ResourceNode,
  WeaponDef,
  WeaponDurabilityEntry,
} from './types';
import { isBodyAlive, toVec3 } from './utils';
import { GameState, gameAudio, usePageVisibility } from './utils/helper';

declare interface PlaygroundWindow extends Window {
  __PLAYGROUND_RENDER_ON_CAPTURE__?: boolean;
  __PLAYGROUND_WRAP_WEBGL_RENDERER__?: unknown;
}

// Allocation-free scratch math objects at module scope
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const PLAYER_SPAWN: [number, number, number] = [0, 0.25, 22];
const MAX_PARTICLES = VFX_GPU_LIMITS.particles;
const MAX_CASINGS = VFX_GPU_LIMITS.casings;
const MAX_TRACERS = VFX_GPU_LIMITS.tracers;
const MAX_WEATHER = 180;
const MAX_ENEMY_BARS = 56;
const MAX_ENEMY_BOLTS = VFX_GPU_LIMITS.enemyBolts;
const MAX_BARRELS = 36;
const MAX_SCORCH = VFX_GPU_LIMITS.decals;
const MAX_EXTRA_PROJ = VFX_GPU_LIMITS.projectiles;
const MAX_SNIPER_LASERS = 12;

interface CryoWallItem {
  id: number;
  x: number; y: number; z: number;
  rotY: number;
  life: number;
}

interface HoloDecoyItem {
  id: number;
  x: number; z: number;
  life: number;
}

interface GravityWellItem {
  id: number;
  x: number; y: number; z: number;
  life: number;
}

interface BuildingBox {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  emissive?: string;
  isLandmarkProxy?: boolean;
}

interface BarrelItem {
  id: number;
  x: number;
  z: number;
  hp: number;
  alive: boolean;
}

interface ActiveVfx {
  id: number;
  kind: 'ring' | 'beam' | 'dome' | 'nova';
  x: number;
  y: number;
  z: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
}

interface FloatingNum {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  crit?: boolean;
}

export interface GameProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  exitChat: (payload: Record<string, unknown>) => Promise<void>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef?: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  isPaused: boolean;
  assistEnabled: boolean;
  perfTier: PerfTier;
  mouseSensMult: number;
  dayNightEnabled: boolean;
  biome: BiomeDef;
  isCitadel: boolean;
  difficulty: DifficultyTier;
  activeMutators: MutatorId[];
  activeContract: ContractDef | null;
  saveData: PersistentSaveData;
  buildMode: boolean;
  buildSubTool?: BuildSubTool;
  onSetBuildSubTool?: (tool: BuildSubTool) => void;
  selectedBuildPiece: BuildPieceType;
  selectedBuildTheme: BuildTheme;
  hotbarIndex: number;
  onHotbarChange: (idx: number) => void;
  onToggleBuildMode: () => void;
  onBuildPlaced: (build: PlacedBuild, cost: Partial<Record<MaterialId, number>>) => void;
  onBuildRefund?: (refund: Partial<Record<MaterialId, number>>, removedIds: string[], isCitadel: boolean) => void;
  onBuildDoorToggle?: (buildId: string, open: boolean, isCitadel: boolean) => void;
  onBuildUpgraded?: (updated: PlacedBuild, cost: Partial<Record<MaterialId, number>>, action: 'upgrade' | 'repair' | 'repaint', isCitadel: boolean) => void;
  activeBlueprint?: CustomBlueprint | null;
  onBlueprintCaptured?: (bp: CustomBlueprint) => void;
  onBlueprintStamped?: (bp: CustomBlueprint, placed: PlacedBuild[], costPaid: Partial<Record<MaterialId, number>>) => void;
  onOpenBlueprintModal?: () => void;
  onLootCollected: (drop: {
    material?: MaterialId;
    amount: number;
    credits: number;
    essence: number;
    value: number;
    relic?: RaidRelicItem;
  }) => void;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onNodeHarvested: (material: MaterialId, amount: number) => void;
  onPromptEvent: (evt: ActivePromptEvent) => void;
  onRaidFinished: (stats: RaidStats) => void;
  hudRef: MutableRefObject<HudSnapshot>;
  cargoBonusSlotsRef?: MutableRefObject<number>;
  liveBuildsRef?: MutableRefObject<PlacedBuild[]>;
  activeSeatIdRef?: MutableRefObject<string | null>;
  garageSyncRef?: MutableRefObject<{ builds: PlacedBuild[]; dismountSeatId?: string | null; burstX?: number; burstY?: number; burstZ?: number; burstColor?: string } | null>;
  garageSyncVer?: number;
  raidBagRef: MutableRefObject<RaidBagState>;
  consumeHealRef: MutableRefObject<{ hp: number; shield: number; buff?: string; buffSec?: number; potionId?: string; potionConc?: boolean } | null>;
  vaultUnlockRef: MutableRefObject<string | null>;
  sideActivityCdRef: MutableRefObject<{ id: string; sec: number } | null>;
  onPassiveCredits?: (amount: number) => void;
  onWeaponWearFlush?: (map: Record<string, WeaponDurabilityEntry>) => void;
  onSalvageReward?: (xp: number, bonusConsumableId?: string) => void;
  droneDeployQueueRef?: MutableRefObject<{ tierId: CollectorDroneTierId; onAccepted?: () => void } | null>;
  signalFlareQueueRef?: MutableRefObject<boolean>;
  prefabQueueRef: MutableRefObject<{ name: string; pieces: Array<{ type: BuildPieceType; dx: number; dz: number; rotY: number }>; cost: Partial<Record<MaterialId, number>>; theme: BuildTheme } | null>;
  raidStatsRef: MutableRefObject<RaidStats>;
  playerPointerLockRef: MutableRefObject<boolean>;
  diagnosticsRef?: MutableRefObject<DiagnosticsSnapshot>;
  diagnosticsOpenRef?: MutableRefObject<boolean>;
}

function computeEffectiveWeapon(base: WeaponDef, save: PersistentSaveData, mutators: MutatorId[]) {
  const mods = save.weaponMods[base.id] ?? base.attachments;
  const ench = getEnchantModifiers(base.id, save, base.infusions);
  let dmgMult = 1;
  let rateMult = 1;
  let magBonus = 0;
  let spreadMult = 1;
  let rangeBonus = 0;
  let element: ElementType = base.element;

  Object.values(mods).forEach((attId) => {
    const att = ATTACHMENTS.find((a) => a.id === attId);
    if (!att) return;
    dmgMult *= att.damageMult;
    rateMult *= att.fireRateMult;
    magBonus += att.magBonus;
    spreadMult *= att.spreadMult;
    rangeBonus += att.rangeBonus;
    if (att.elementOverride) element = att.elementOverride;
  });

  if (ench.overchargeBonus > 0) dmgMult *= 1 + ench.overchargeBonus * 0.65;
  if (mutators.includes('ricochet')) dmgMult *= 1.3;
  if (mutators.includes('melee_only') && base.isMelee) dmgMult *= 2.2;
  const combatBonus = 1 + ((save.skills.Combat?.level ?? 1) - 1) * 0.06;

  const durEntry = ensureWeaponDurability(save.weaponDurability?.[base.id], base.rarity);
  const temperBonus = getTemperBonusMult(durEntry.temper);
  const durMult = getEffectiveDurabilityMult(durEntry.cur, durEntry.max);

  return {
    damage: Math.max(1, Math.round(base.damage * dmgMult * combatBonus * temperBonus.damageMult * durMult)),
    fireRate: base.fireRate * rateMult * temperBonus.fireRateMult,
    magSize: Math.max(1, base.magSize + magBonus),
    range: base.range + rangeBonus,
    spread: Math.max(0.002, base.spread * spreadMult),
    element,
    hasVamp: ench.vampiricPct > 0,
    vampiricPct: ench.vampiricPct,
    hasChain: ench.chainJumps > 0,
    chainJumps: ench.chainJumps,
    chainDmgMult: ench.chainDmgMult,
    hasExplosive: ench.explosiveRadius > 0,
    explosiveRadius: ench.explosiveRadius,
    explosiveDmgMult: ench.explosiveDmgMult,
    hasFrost: ench.hasFrostbite,
    frostSlowPct: ench.frostSlowPct,
    hasAutoSmelt: ench.hasAutoSmelt,
    autoSmeltBonusYield: ench.autoSmeltBonusYield,
    featherfallPct: ench.featherfallPct,
    swiftnessMult: ench.swiftnessMult,
    magnetBonusM: ench.magnetBonusM,
    hasUnbreaking: ench.unbreakingLevel > 0,
    unbreakingLevel: ench.unbreakingLevel,
    hasOvercharge: ench.overchargeBonus > 0,
    overchargeBonus: ench.overchargeBonus,
    soulboundXpMult: ench.soulboundXpMult,
    enchantTier: ench.highestTier,
    temperCritBonus: temperBonus.critBonus,
    temperLevel: temperBonus.level,
    attachments: mods,
  };
}

function isBlockedByBuildings(x: number, z: number, buildings: BuildingBox[], pad = 2.0): boolean {
  for (const b of buildings) {
    if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(z - b.z) < b.d * 0.5 + pad) return true;
  }
  return false;
}

const BUILD_PIECE_MAP = new Map(BUILD_PIECES.map((p) => [p.id, p]));
const WALKABLE_BUILD_TYPES = new Set<BuildPieceType>([
  'foundation',
  'roof',
  'ramp',
  'stairs',
  'catwalk',
  'glass_dome',
  'teleporter',
  'dynamic_chassis',
]);
const SOLID_COVER_BUILD_TYPES = new Set<BuildPieceType>([
  'wall',
  'half_wall',
  'window',
  'doorway',
  'blast_door',
  'fence',
  'glass_dome',
  'pillar',
  'turret',
  'shield_gen',
  'workbench',
  'hover_skiff',
  'solar_panel',
  'healing_beacon',
  'loot_crate_storage',
  'blast_furnace',
  'anvil_reforger',
  'brewing_lab',
  'arcane_table',
  'loom_tailor',
  'electronics_bench',
  'rift_generator',
  'power_relay',
  'cryo_turret',
]);
const _pushOut = { x: 0, z: 0 };

function toHudPromptKind(kind: InteractionKind): HudSnapshot['promptKind'] {
  if (kind === 'vehicle_exit' || kind === 'vehicle_entry') return 'vehicle';
  if (
    kind === 'airdrop' ||
    kind === 'stash' ||
    kind === 'crate' ||
    kind === 'vault' ||
    kind === 'extract' ||
    kind === 'lore' ||
    kind === 'fish_spot' ||
    kind === 'campfire' ||
    kind === 'jump_pad' ||
    kind === 'drop_pod'
  ) {
    return kind;
  }
  return '';
}

function getSupportHeight(x: number, y: number, z: number, builds: PlacedBuild[]): number {
  let best = 0;
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (!WALKABLE_BUILD_TYPES.has(b.type)) continue;
    const pd = BUILD_PIECE_MAP.get(b.type);
    if (!pd) continue;
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(-b.rotY);
    const s = Math.sin(-b.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= pd.size[0] * 0.5 + 0.25 && Math.abs(lz) <= pd.size[2] * 0.5 + 0.25) {
      let top = b.y + pd.size[1];
      // Sloped height interpolation for ramps & stepped tactical stairs (rises from +Z=0 up to -Z=height)
      if (b.type === 'ramp' || b.type === 'stairs') {
        const frac = THREE.MathUtils.clamp((pd.size[2] * 0.5 - lz) / pd.size[2], 0, 1);
        top = b.y + frac * pd.size[1];
      } else if (b.type === 'glass_dome') {
        const radNorm = Math.min(1, Math.hypot(lx, lz) / 2.0);
        top = b.y + 0.25 + Math.cos(radNorm * Math.PI * 0.5) * 1.9;
      }
      if (top <= y + 0.82 && top > best) best = top;
    }
  }
  return best;
}

/** Returns nearest solid-world obstruction distance along a ray (buildings + solid player builds). */
function getLineOfSightMaxDist(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
  buildings: BuildingBox[],
  builds: PlacedBuild[],
): number {
  let best = maxDist;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const hit = rayIntersectAABB(
      ox, oy, oz, dx, dy, dz, best,
      b.x - b.w * 0.5, 0, b.z - b.d * 0.5,
      b.x + b.w * 0.5, b.h, b.z + b.d * 0.5,
    );
    if (hit !== null && hit < best) best = hit;
  }
  for (let i = 0; i < builds.length; i++) {
    const pb = builds[i];
    if (
      pb.type === 'teleporter' ||
      pb.type === 'campfire' ||
      pb.type === 'hover_skiff' ||
      pb.type === 'workbench' ||
      pb.type === 'doorway' ||
      pb.type === 'fence' ||
      pb.type === 'ladder' ||
      pb.type === 'zip_anchor' ||
      (pb.type === 'blast_door' && pb.doorOpen)
    ) continue;
    const pd = BUILD_PIECE_MAP.get(pb.type);
    if (!pd) continue;
    const rot90 = Math.abs(Math.sin(pb.rotY)) > 0.7;
    const hw = (rot90 ? pd.size[2] : pd.size[0]) * 0.5;
    const hd = (rot90 ? pd.size[0] : pd.size[2]) * 0.5;
    const hit = rayIntersectAABB(
      ox, oy, oz, dx, dy, dz, best,
      pb.x - hw, pb.y, pb.z - hd,
      pb.x + hw, pb.y + pd.size[1], pb.z + hd,
    );
    if (hit !== null && hit < best) best = hit;
  }
  return best;
}

function isPointBlockedByBuild(x: number, y: number, z: number, pb: PlacedBuild): boolean {
  if (!SOLID_COVER_BUILD_TYPES.has(pb.type)) return false;
  if (pb.type === 'fence') return false; // Fences preserve full sightlines & gunfire!
  if (pb.type === 'blast_door' && !isBlastDoorBlocking(pb)) return false;
  const pd = BUILD_PIECE_MAP.get(pb.type);
  if (!pd) return false;
  if (y < pb.y || y > pb.y + pd.size[1]) return false;
  const dx = x - pb.x;
  const dz = z - pb.z;
  const c = Math.cos(-pb.rotY);
  const s = Math.sin(-pb.rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  if (pb.type === 'doorway' && Math.abs(lx) < 0.9 && y < pb.y + 2.2) return false;
  return Math.abs(lx) <= pd.size[0] * 0.5 + 0.14 && Math.abs(lz) <= pd.size[2] * 0.5 + 0.14;
}

function rayIntersectAABB(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number,
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

function resolveCircleOBB(
  x: number, z: number, r: number,
  bx: number, bz: number, bw: number, bd: number, rotY: number,
  out: { x: number; z: number },
): boolean {
  const dx = x - bx;
  const dz = z - bz;
  const hw = bw * 0.5;
  const hd = bd * 0.5;
  const c = rotY === 0 ? 1 : Math.cos(-rotY);
  const s = rotY === 0 ? 0 : Math.sin(-rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cz = Math.max(-hd, Math.min(hd, lz));
  const ox = lx - cx;
  const oz = lz - cz;
  const distSq = ox * ox + oz * oz;
  if (distSq >= r * r) return false;

  let nlx = 0;
  let nlz = 0;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    nlx = (ox / dist) * push;
    nlz = (oz / dist) * push;
  } else {
    const px = hw - Math.abs(lx) + r;
    const pz = hd - Math.abs(lz) + r;
    if (px < pz) nlx = lx >= 0 ? px : -px;
    else nlz = lz >= 0 ? pz : -pz;
  }
  const cw = rotY === 0 ? 1 : Math.cos(rotY);
  const sw = rotY === 0 ? 0 : Math.sin(rotY);
  out.x = x + (nlx * cw - nlz * sw);
  out.z = z + (nlx * sw + nlz * cw);
  return true;
}

function computeBuildSnap(
  px: number,
  py: number,
  pz: number,
  fx: number,
  fz: number,
  yaw: number,
  type: BuildPieceType,
  rotY: number,
  existing: PlacedBuild[],
) {
  return resolveBuildSnap(
    { x: px + fx * 7, y: py, z: pz + fz * 7 },
    yaw,
    type,
    rotY,
    existing,
    BUILD_GRID,
  );
}

function generateWorldData(biome: BiomeDef, isCitadel: boolean, diff: DifficultyTier, mutators: MutatorId[]) {
  const seed = isCitadel ? 777 : biome.index * 4099 + 1337;
  const rng = mulberry32(seed);
  const diffMod = DIFFICULTY_MODS[diff];
  const bloodMoon = mutators.includes('blood_moon');

  const buildings: BuildingBox[] = [];
  const props: PropItem[] = [];
  const cargos: CargoItem[] = [];
  const urbanCars: UrbanCarItem[] = [];
  const urbanBarriers: UrbanBarrierItem[] = [];
  const urbanRubble: UrbanRubbleItem[] = [];
  const rooftopHvacs: RooftopHvacItem[] = [];
  const trafficSignals: TrafficSignalItem[] = [];
  const roads: RoadSegment[] = [];
  const poiDistricts: Array<{ name: string; x: number; z: number }> = [];
  const extracts: Array<{ x: number; z: number; label: string; kind: ExtractBeaconType }> = [];
  const starterBuilds: PlacedBuild[] = [];
  const nodes: ResourceNode[] = [];
  const salvageProps: SalvagePropEntity[] = [];
  const interactables: InteractableObj[] = [];
  const enemies: EnemyEntity[] = [];
  const lootDrops: LootDrop[] = [];
  const barrels: BarrelItem[] = [];

  if (isCitadel) {
    // Solid colliders aligned to CitadelHubWorld bays (North gantry, West forge, East bio-dome)
    buildings.push(
      { x: 0, z: -24, w: 22, h: 14, d: 6, color: '#27364b', emissive: '#38bdf8' },
      { x: -26, z: 0, w: 4, h: 9, d: 16, color: '#2c3d52', emissive: '#f59e0b' },
    );
    interactables.push(
      { id: 'drop_pod', kind: 'drop_pod', label: 'Launch Raid (Citadel Hub)', x: 0, y: 0, z: -6, used: false },
      { id: 'citadel_fire', kind: 'campfire', label: 'Cook Buff Meal', x: -14, y: 0, z: 10, used: false },
      { id: 'citadel_fish', kind: 'fish_spot', label: 'Cast Line (Sky Pond)', x: 11, y: 0, z: 9, used: false },
      { id: 'citadel_lore', kind: 'lore', label: 'Chrono Terminal', x: 0, y: 0, z: 6, used: false },
      { id: 'citadel_pad', kind: 'jump_pad', label: 'Boost Pad', x: -8, y: 0, z: -6, used: false },
    );
    starterBuilds.push({ id: 'hub_skiff', type: 'hover_skiff', theme: 'Neon', x: 8, y: 0, z: 18, rotY: 0, hp: 300, maxHp: 300 });
    roads.push({ x1: 0, z1: 30, x2: 0, z2: -22, width: 8 }, { x1: -22, z1: 0, x2: 22, z2: 0, width: 6 });
    extracts.push({ x: 0, z: -6, label: 'Drop Pod Bay', kind: 'loud' });
    poiDistricts.push({ name: 'Citadel Plaza', x: 0, z: 0 });
    return { buildings, props, cargos, urbanCars, urbanBarriers, urbanRubble, rooftopHvacs, trafficSignals, roads, poiDistricts, extracts, starterBuilds, nodes, salvageProps, interactables, enemies, lootDrops, barrels, extractPos: { x: 0, z: -6 }, waterPos: { x: 18, z: 10, r: 9.5 } };
  }

  // FREE Starter Turbo Hover-Skiff parked right next to Drop Pad for effortless frontier traversal!
  starterBuilds.push({
    id: 'starter_skiff', type: 'hover_skiff', theme: 'Neon',
    x: 6.5, y: 0, z: 19, rotY: 0, hp: 350, maxHp: 350,
  });

  // === CENTRAL CITADEL COMPOUND (Maps 2–12 use exact bespoke landmark colliders from scene/biomeKits.tsx!) ===
  poiDistricts.push({ name: biome.pois[0] ?? 'Central Sector', x: 0, z: -12 });
  if (biome.id === 'shattered_metropolis') {
    buildings.push(
      { x: -10, z: -10, w: 7, h: 12, d: 7, color: biome.buildingColor, emissive: biome.accentColor },
      { x: 10, z: -10, w: 7, h: 12, d: 7, color: biome.buildingColor, emissive: biome.accentColor },
      { x: 0, z: -22, w: 26, h: 18, d: 9, color: biome.buildingColor, emissive: biome.hazardColor },
      { x: -24, z: 6, w: 12, h: 14, d: 10, color: biome.buildingColor, emissive: biome.accentColor },
      { x: 24, z: 6, w: 12, h: 10, d: 10, color: biome.buildingColor, emissive: biome.hazardColor },
    );
  } else {
    buildings.push(...getBiomeCentralColliders(biome));
  }
  interactables.push(
    { id: 'vault_central', kind: 'vault', label: 'Hack Central Vault', x: 0, y: 0, z: -10, used: false, locked: true },
  );

  // === 6 MASSIVE NAMED OUTER POI DISTRICTS (spanning a 1,520m × 1,520m frontier — 100x area!) ===
  const cargoColors = ['#b45309', '#1d4ed8', '#047857', '#991b1b', '#475569'];
  const districtRadiusMin = 210;
  const districtRadiusMax = 430;
  const distCount = 6;

  for (let d = 0; d < distCount; d++) {
    const ang = (d / distCount) * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const rad = districtRadiusMin + rng() * (districtRadiusMax - districtRadiusMin);
    const dx = Math.round(Math.cos(ang) * rad);
    const dz = Math.round(Math.sin(ang) * rad);
    const name = biome.pois[d + 1] ?? `Sector ${d + 2}`;
    poiDistricts.push({ name, x: dx, z: dz });

    // Glowing Transit Highway connecting Central Compound to this outer district!
    roads.push({ x1: 0, z1: -10, x2: dx, z2: dz, width: 12 });

    // Ring road connecting adjacent outer districts!
    const nextAng = ((d + 1) / distCount) * Math.PI * 2;
    if (d % 2 === 0) {
      roads.push({
        x1: dx, z1: dz,
        x2: Math.round(Math.cos(nextAng) * 300),
        z2: Math.round(Math.sin(nextAng) * 300),
        width: 9,
      });
    }

    // 7–9 Multi-tier Architectural Buildings per district (checked for clearance so walls/roofs never intersect!)
    const bCount = 8;
    for (let b = 0; b < bCount; b++) {
      const bw = b === 0 ? 20 + rng() * 8 : 10 + rng() * 10;
      const bdp = b === 0 ? 18 + rng() * 8 : 10 + rng() * 10;
      let bx = dx;
      let bz = dz;
      let placed = b === 0;
      if (b > 0) {
        for (let attempt = 0; attempt < 16; attempt++) {
          const ba = (b / bCount) * Math.PI * 2 + rng() * 0.28 + attempt * 0.18;
          const bd = 30 + rng() * 36;
          const tx = dx + Math.cos(ba) * bd;
          const tz = dz + Math.sin(ba) * bd;
          const overlaps = buildings.some(
            (eb) => Math.abs(tx - eb.x) < (bw + eb.w) * 0.5 + 3.5 && Math.abs(tz - eb.z) < (bdp + eb.d) * 0.5 + 3.5,
          );
          if (!overlaps) {
            bx = tx;
            bz = tz;
            placed = true;
            break;
          }
        }
      }
      if (!placed) continue;
      const bh =
        (b === 0
          ? (biome.style === 'city' || biome.style === 'cyber' ? 42 + rng() * 32 : 20 + rng() * 16)
          : (biome.style === 'city' || biome.style === 'cyber' ? 18 + rng() * 26 : 9 + rng() * 14)) +
        b * 0.37 +
        d * 0.19;
      buildings.push({
        x: bx, z: bz, w: bw, h: bh, d: bdp,
        color: biome.buildingColor,
        emissive: (b + d) % 2 === 0 ? biome.accentColor : biome.hazardColor,
      });
    }

    // Stacked Cargo Containers inside each district
    for (let c = 0; c < 8; c++) {
      const ca = rng() * Math.PI * 2;
      const cd = 18 + rng() * 44;
      const cx = dx + Math.cos(ca) * cd;
      const cz = dz + Math.sin(ca) * cd;
      if (isBlockedByBuildings(cx, cz, buildings, 4)) continue;
      cargos.push({
        x: cx, y: 0, z: cz, rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        w: 3.4, h: 3.0, d: 8.2, color: cargoColors[Math.floor(rng() * cargoColors.length)],
      });
      if (rng() > 0.55) {
        cargos.push({
          x: cx, y: 3.0, z: cz, rotY: Math.floor(rng() * 4) * (Math.PI / 2),
          w: 3.4, h: 3.0, d: 8.2, color: cargoColors[Math.floor(rng() * cargoColors.length)],
        });
      }
    }

    // District Locked Vault + Launch Jump Pad + Loot Crates + Fuel Barrels
    interactables.push({
      id: `vault_d${d}`, kind: 'vault', label: `Hack ${name} Vault`,
      x: dx + 14, y: 0, z: dz + 14, used: false, locked: true,
    });
    interactables.push({
      id: `jpad_d${d}`, kind: 'jump_pad', label: 'Exo Launch Pad',
      x: dx - 18, y: 0, z: dz + 16, used: false,
    });
    for (let k = 0; k < 3; k++) {
      interactables.push({
        id: `crate_d${d}_${k}`, kind: 'crate',
        label: k === 0 ? `${name} Mythic Cache` : 'Supply Crate',
        x: dx + (rng() - 0.5) * 62, y: 0, z: dz + (rng() - 0.5) * 62, used: false,
      });
    }
    for (let br = 0; br < 4; br++) {
      const bx = dx + (rng() - 0.5) * 58;
      const bz = dz + (rng() - 0.5) * 58;
      if (!isBlockedByBuildings(bx, bz, buildings, 2)) {
        barrels.push({ id: barrels.length + 1, x: bx, z: bz, hp: 32, alive: true });
      }
    }
  }

  // === 3 DIFFERENTIATED EXTRACTION BEACONS ACROSS THE FRONTIER ===
  const beaconTypes: ExtractBeaconType[] = ['loud', 'stealth', 'rift'];
  [0, 2, 4].forEach((dIdx, i) => {
    const bType = beaconTypes[i];
    const meta = EXTRACT_BEACON_META[bType];
    const a = (dIdx / distCount) * Math.PI * 2 + 0.48;
    const rad = i === 0 ? 115 : i === 1 ? 265 : 310;
    const ex = Math.round(Math.cos(a) * rad);
    const ez = Math.round(Math.sin(a) * rad);
    extracts.push({ x: ex, z: ez, label: `${meta.short} · ${meta.name}`, kind: bType });
    interactables.push({
      id: `extract_beacon_${i}`, kind: 'extract',
      label: bType === 'rift'
        ? `Rift Portal (${meta.holdSeconds}s · +0.5x · Needs Core/Boss)`
        : bType === 'stealth'
          ? `Quiet Tunnel (${meta.holdSeconds}s · Low Waves)`
          : `Fast Helipad (${meta.holdSeconds}s · Heavy Waves)`,
      x: ex, y: 0, z: ez, used: false,
      extractType: bType, holdSeconds: meta.holdSeconds,
    });
  });
  const primaryExtract = extracts[0];

  // === SHATTERED METROPOLIS (MAP 1) URBAN CARS, JERSEY BARRIERS & RUBBLE ===
  if (biome.id === 'shattered_metropolis') {
    const carPalette = ['#94a3b8', '#b91c1c', '#1d4ed8', '#d97706', '#334155', '#e2e8f0'];
    // Iconic abandoned traffic jam along the central avenue ahead of spawn
    urbanCars.push(
      { x: -7, z: 14, rotY: 0.18, color: '#94a3b8' },
      { x: 9, z: 4, rotY: -0.42, color: '#b91c1c' },
      { x: -12, z: -2, rotY: 0.85, color: '#d97706' },
      { x: 16, z: -18, rotY: 1.4, color: '#1d4ed8' },
    );
    urbanBarriers.push(
      { x: -4.2, z: 10, rotY: 0.12 },
      { x: 4.4, z: 10, rotY: -0.15 },
      { x: -5.5, z: -2, rotY: 0.35 },
      { x: 5.5, z: -2, rotY: -0.35 },
    );
    for (let i = 0; i < 42; i++) {
      const distObj = poiDistricts[i % poiDistricts.length];
      const ang = rng() * Math.PI * 2;
      const rad = i < 10 ? 18 + rng() * 34 : 16 + rng() * 56;
      const cx = distObj.x + Math.cos(ang) * rad;
      const cz = distObj.z + Math.sin(ang) * rad;
      if (Math.hypot(cx - PLAYER_SPAWN[0], cz - PLAYER_SPAWN[2]) < 10) continue;
      if (isBlockedByBuildings(cx, cz, buildings, 4)) continue;
      urbanCars.push({ x: cx, z: cz, rotY: rng() * Math.PI * 2, color: carPalette[Math.floor(rng() * carPalette.length)] });
    }
    for (let i = 0; i < 48; i++) {
      const distObj = poiDistricts[i % poiDistricts.length];
      const ang = rng() * Math.PI * 2;
      const rad = 14 + rng() * 48;
      const bx = distObj.x + Math.cos(ang) * rad;
      const bz = distObj.z + Math.sin(ang) * rad;
      if (isBlockedByBuildings(bx, bz, buildings, 2.5)) continue;
      urbanBarriers.push({ x: bx, z: bz, rotY: rng() * Math.PI });
    }
    for (let i = 0; i < 84; i++) {
      const distObj = poiDistricts[i % poiDistricts.length];
      const ang = rng() * Math.PI * 2;
      const rad = 12 + rng() * 68;
      const rx = distObj.x + Math.cos(ang) * rad;
      const rz = distObj.z + Math.sin(ang) * rad;
      if (Math.hypot(rx - PLAYER_SPAWN[0], rz - PLAYER_SPAWN[2]) < 9) continue;
      if (isBlockedByBuildings(rx, rz, buildings, 1.8)) continue;
      urbanRubble.push({ x: rx, z: rz, s: 0.75 + rng() * 1.65, rotY: rng() * Math.PI * 2 });
    }
    // Rooftop HVAC units on flat-topped skyscrapers across all districts
    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      if (b.w < 9 || b.d < 9) continue;
      rooftopHvacs.push({
        x: b.x + (rng() - 0.5) * b.w * 0.45,
        y: b.h + 1.8,
        z: b.z + (rng() - 0.5) * b.d * 0.45,
        w: 2.2 + rng() * 1.6,
        d: 1.8 + rng() * 1.4,
      });
    }
    // Traffic signal gantries framing highway entrances into each outer district
    roads.forEach((r) => {
      const dx = r.x2 - r.x1;
      const dz = r.z2 - r.z1;
      const len = Math.hypot(dx, dz);
      if (len < 60) return;
      const ang = Math.atan2(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;
      trafficSignals.push({
        x: r.x1 + dx * 0.18 + nx * (r.width * 0.55),
        z: r.z1 + dz * 0.18 + nz * (r.width * 0.55),
        rotY: ang,
      });
      trafficSignals.push({
        x: r.x1 + dx * 0.82 - nx * (r.width * 0.55),
        z: r.z1 + dz * 0.82 - nz * (r.width * 0.55),
        rotY: ang + Math.PI,
      });
    });
  }

  // === 260+ MULTI-TIER INSTANCED SCENERY PROPS (zero draw-call bloat!) ===
  const propKinds: Record<BiomeDef['style'], Array<PropItem['kind']>> = {
    city: ['pillar', 'rock'], cyber: ['pillar', 'crystal'], jungle: ['tree', 'rock'],
    ocean: ['coral', 'rock'], volcanic: ['spire', 'rock'], arctic: ['crystal', 'spire'],
    badlands: ['rock', 'spire'], desert: ['pillar', 'spire'], alien: ['crystal', 'spire'],
    mire: ['tree', 'rock'], clockwork: ['gear', 'pillar'], zerorift: ['crystal', 'spire', 'gear'],
  };
  const choices = propKinds[biome.style];
  for (let i = 0; i < 260; i++) {
    const px = (rng() - 0.5) * (WORLD_SIZE - 80);
    const pz = (rng() - 0.5) * (WORLD_SIZE - 80);
    if (Math.hypot(px - PLAYER_SPAWN[0], pz - PLAYER_SPAWN[2]) < 14) continue;
    if (extracts.some((ex) => Math.hypot(px - ex.x, pz - ex.z) < 14)) continue;
    if (isBlockedByBuildings(px, pz, buildings, 5)) continue;
    const kind = choices[Math.floor(rng() * choices.length)];
    props.push({
      x: px, z: pz, h: 6 + rng() * 14, r: 1.4 + rng() * 2.2, kind,
      color: kind === 'crystal' ? biome.accentColor : biome.propColor, accent: biome.accentColor,
    });
  }

  const pickOpen = (minDist: number, spread: number): [number, number] => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const rx = (rng() - 0.5) * spread;
      const rz = (rng() - 0.5) * spread;
      if (Math.hypot(rx - PLAYER_SPAWN[0], rz - PLAYER_SPAWN[2]) < minDist) continue;
      if (!isBlockedByBuildings(rx, rz, buildings, 3)) return [rx, rz];
    }
    return [16, 16];
  };

  // Remaining barrels & crates near central plaza too
  while (barrels.length < MAX_BARRELS) {
    const [bx, bz] = pickOpen(14, 140);
    barrels.push({ id: barrels.length + 1, x: bx, z: bz, hp: 32, alive: true });
  }
  for (let i = 0; i < 10; i++) {
    const [cx, cz] = pickOpen(10, 120);
    interactables.push({
      id: `crate_c_${i}`, kind: 'crate',
      label: i % 3 === 0 ? 'Open Mythic Cache' : 'Loot Supply Crate',
      x: cx, y: 0, z: cz, used: false,
    });
  }

  const waterPos = biome.hasWater ? { x: 46, z: 32, r: 22 } : null;
  interactables.push(
    { id: 'jump_spawn', kind: 'jump_pad', label: 'Exo Launch Pad', x: -10, y: 0, z: 14, used: false },
    { id: 'camp_spawn', kind: 'campfire', label: 'Cook Buff Meal', x: -10, y: 0, z: 22, used: false },
    { id: 'lore_1', kind: 'lore', label: 'Download Lore Log', x: 18, y: 0, z: -12, used: false },
  );
  if (waterPos) {
    interactables.push({
      id: 'fish_1', kind: 'fish_spot', label: 'Fish Rare Loot',
      x: waterPos.x - waterPos.r + 2.2, y: 0, z: waterPos.z, used: false,
    });
  }

  const tierPool: MaterialId[] =
    biome.index <= 2 ? ['Wood', 'Stone', 'Coal', 'Copper', 'Iron', 'Silicon']
      : biome.index <= 5 ? ['Iron', 'Copper', 'Gold', 'Sulfur', 'Quartz', 'Obsidian', 'Cobalt']
        : biome.index <= 9 ? ['Titanium', 'Cobalt', 'Obsidian', 'Uranium', 'Quartz', 'Mithril']
          : ['Mithril', 'Uranium', 'Aether Shard', 'Rift Core', 'Obsidian', 'Titanium'];

  // 58 Harvestable Resource Nodes scattered across Central Plaza & Outer Districts!
  for (let i = 0; i < 58; i++) {
    const targetDist = i < 22 ? null : poiDistricts[1 + (i % (poiDistricts.length - 1))];
    const [nx, nz] = targetDist
      ? [targetDist.x + (rng() - 0.5) * 90, targetDist.z + (rng() - 0.5) * 90]
      : pickOpen(9, 130);
    const mat = tierPool[Math.floor(rng() * tierPool.length)];
    const kind: ResourceNode['kind'] =
      mat === 'Wood' ? 'tree'
        : mat === 'Aether Shard' || mat === 'Rift Core' || mat === 'Quartz' || mat === 'Mithril' ? 'crystal'
          : mat === 'Silicon' || mat === 'Cobalt' ? 'scrap' : 'ore';
    const maxHp = 45 + MATERIALS[mat].tier * 22;
    nodes.push({ id: `node_${i}`, material: mat, x: nx, y: 0, z: nz, hp: maxHp, maxHp, scale: 0.95 + rng() * 0.5, kind, alive: true });
  }

  // 42 Patrolling Enemies across Central Sector + all 6 Outer POI Districts!
  const factions: Array<EnemyEntity['faction']> = ['Raiders', 'Automata', 'Wildlife', 'Cultists', 'Syndicate'];
  const kinds: Array<EnemyEntity['kind']> = ['grunt', 'rusher', 'sniper', 'drone', 'hound', 'cultist', 'assassin'];
  const factionColors: Record<EnemyEntity['faction'], [string, string]> = {
    Raiders: ['#dc2626', '#fbbf24'], Automata: ['#475569', '#38bdf8'], Wildlife: ['#15803d', '#a3e635'],
    Cultists: ['#7e22ce', '#f0abfc'], Syndicate: ['#1e293b', '#fb7185'], Boss: ['#7f1d1d', '#fb7185'],
  };
  const totalEnemies = bloodMoon ? 48 : 42;
  for (let i = 0; i < totalEnemies; i++) {
    const useDistrict = i >= 12;
    const distObj = useDistrict ? poiDistricts[1 + (i % (poiDistricts.length - 1))] : null;
    const [ex, ez] = distObj
      ? [distObj.x + (rng() - 0.5) * 76, distObj.z + (rng() - 0.5) * 76]
      : pickOpen(22, 118);
    const faction = factions[Math.floor(rng() * factions.length)];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const hpBase = (68 + biome.index * 13 + (kind === 'grunt' ? 14 : kind === 'drone' ? -12 : 10)) * diffMod.hpMult;
    const maxShd = (faction === 'Syndicate' || faction === 'Automata' || kind === 'sniper')
      ? Math.round((32 + biome.index * 6) * diffMod.hpMult)
      : 0;
    const [col, acc] = factionColors[faction];
    enemies.push({
      id: `enemy_${i}`, name: `${faction.slice(0, -1)} ${kind.toUpperCase()}`, faction, kind,
      x: ex, y: kind === 'drone' ? 2.4 : 0, z: ez, rotY: rng() * Math.PI * 2,
      hp: Math.round(hpBase), maxHp: Math.round(hpBase),
      shield: maxShd, maxShield: maxShd, shieldBroken: false,
      speed: kind === 'rusher' || kind === 'hound' ? 5.2 : kind === 'sniper' ? 2.4 : 3.6,
      damage: Math.max(4, Math.round((8 + biome.index * 1.1) * diffMod.dmgMult)),
      range: kind === 'hound' ? 3.2 : kind === 'sniper' ? 36 : 24,
      fireCd: kind === 'sniper' ? 3.1 : 2.15, attackTimer: 0.9 + rng() * 1.4,
      primedElement: null, primedTimer: 0, slowTimer: 0, color: col, accent: acc,
      scale: kind === 'drone' ? 1.1 : 1, alive: true,
    });
  }

  const bossHp = Math.round((520 + biome.index * 125) * diffMod.hpMult);
  const bossShd = Math.round((220 + biome.index * 45) * diffMod.hpMult);
  enemies.push({
    id: 'apex_boss', name: biome.bossName, faction: 'Boss', kind: 'boss',
    x: 0, y: 0, z: -48, rotY: 0, hp: bossHp, maxHp: bossHp,
    shield: bossShd, maxShield: bossShd, shieldBroken: false, speed: 3.1,
    damage: Math.max(8, Math.round((13 + biome.index * 1.6) * diffMod.dmgMult)),
    range: 34, fireCd: 1.75, attackTimer: 1.5,
    primedElement: null, primedTimer: 0, slowTimer: 0,
    color: '#312e81', accent: biome.hazardColor, scale: 2.5, alive: true,
  });

  // 28 Biome-Matched Destructible Salvage Props in open space away from buildings/water/beacons/spawn!
  const spawnedSalvage = generateBiomeSalvageProps(
    biome,
    28,
    (idx) => {
      const targetDist = idx < 12 ? null : poiDistricts[1 + (idx % Math.max(1, poiDistricts.length - 1))];
      for (let attempt = 0; attempt < 24; attempt++) {
        const sx = targetDist ? targetDist.x + (rng() - 0.5) * 92 : (rng() - 0.5) * 124;
        const sz = targetDist ? targetDist.z + (rng() - 0.5) * 92 : (rng() - 0.5) * 124;
        if (Math.hypot(sx - PLAYER_SPAWN[0], sz - PLAYER_SPAWN[2]) < 10) continue;
        if (isBlockedByBuildings(sx, sz, buildings, 4.0)) continue;
        if (waterPos && Math.hypot(sx - waterPos.x, sz - waterPos.z) < waterPos.r + 3.5) continue;
        if (extracts.some((ex) => Math.hypot(sx - ex.x, sz - ex.z) < 11)) continue;
        if (Math.hypot(sx, sz + 48) < 16) continue; // Keep Boss Arena clear
        if (salvageProps.some((sp) => Math.hypot(sp.x - sx, sp.z - sz) < 5.2)) continue;
        return [sx, sz];
      }
      return null;
    },
    rng,
  );
  salvageProps.push(...spawnedSalvage);

  for (let i = 0; i < 12; i++) {
    const [lx, lz] = pickOpen(6, 72);
    const mat = tierPool[Math.floor(rng() * tierPool.length)];
    lootDrops.push({
      id: `init_loot_${i}`, kind: 'material', material: mat, label: mat,
      amount: 2, rarity: MATERIALS[mat].rarity, x: lx, y: 0.45, z: lz, collected: false,
    });
  }

  return { buildings, props, cargos, urbanCars, urbanBarriers, urbanRubble, rooftopHvacs, trafficSignals, roads, poiDistricts, extracts, starterBuilds, nodes, salvageProps, interactables, enemies, lootDrops, barrels, extractPos: primaryExtract, waterPos };
}

function SkyDome({ biome, bloodMoon }: { biome: BiomeDef; bloodMoon: boolean }) {
  const mat = useMemo(() => createSkyDomeMaterial(biome, bloodMoon), [biome, bloodMoon]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.getElapsedTime();
  });
  return (
    <mesh material={mat}>
      <sphereGeometry args={[1040, 24, 16]} />
    </mesh>
  );
}

function AnimatedWater({ biome, x, z, r }: { biome: BiomeDef; x: number; z: number; r: number }) {
  const mat = useMemo(() => {
    const m = createWaterShaderMaterial(biome);
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    return m;
  }, [biome]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.getElapsedTime();
  });
  return (
    <mesh position={[x, 0.14, z]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <circleGeometry args={[r, 28]} />
    </mesh>
  );
}

function RiftStormWall({ visible, radiusRef }: { visible: boolean; radiusRef: MutableRefObject<number> }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => createStormWallMaterial(), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.visible = visible;
      const r = radiusRef.current;
      meshRef.current.scale.set(r, 1, r);
    }
  });
  return (
    <mesh ref={meshRef} position={[0, 75, 0]} material={mat}>
      <cylinderGeometry args={[1, 1, 150, 40, 1, true]} />
    </mesh>
  );
}

function WeatherParticles({ biome, weather, color, playerPosRef }: { biome: BiomeDef; weather: string; color: string; playerPosRef: MutableRefObject<THREE.Vector3> }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const atmo = BIOME_ATMOSPHERE[biome.id];
  const seeds = useMemo(() => {
    const rng = mulberry32(4242);
    return Array.from({ length: MAX_WEATHER }, () => ({
      x: (rng() - 0.5) * 52, y: rng() * 22, z: (rng() - 0.5) * 52, s: 0.5 + rng() * 1.1,
    }));
  }, []);

  useFrame(({ clock }, delta) => {
    const inst = meshRef.current;
    if (!inst) return;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;
    const speedY = atmo ? atmo.particleSpeedY : (weather === 'Acid Rain' ? -19 : weather === 'Blizzard' ? -6.5 : weather === 'Meteor Shower' ? -15 : -2.0);
    const driftX = atmo ? atmo.particleDriftX : (weather === 'Sandstorm' ? 11 : weather === 'Blizzard' ? 4 : 0.6);
    const szBase = atmo ? atmo.particleSize : 0.13;
    const isStreak = atmo ? (atmo.particleKind === 'acid' || atmo.particleKind === 'neon_rain') : (weather === 'Acid Rain');

    for (let i = 0; i < MAX_WEATHER; i++) {
      const sd = seeds[i];
      sd.y += speedY * dt * sd.s;
      sd.x += driftX * dt;
      if (sd.y < 0) sd.y = 22;
      if (sd.y > 22) sd.y = 0;
      if (sd.x > 26) sd.x -= 52;
      _dummy.position.set(px + sd.x, sd.y, pz + sd.z + Math.sin(t + i) * 0.35);
      _dummy.rotation.set(0, 0, 0);
      if (isStreak) _dummy.scale.set(szBase, 0.92, szBase);
      else _dummy.scale.set(szBase * sd.s, szBase * sd.s, szBase * sd.s);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  const pColor =
    weather === 'Blood Moon' ? '#fb7185'
      : atmo ? atmo.particleColor
        : weather === 'Acid Rain' ? '#a3e635'
          : weather === 'Blizzard' ? '#e0f2fe'
            : weather === 'Sandstorm' ? '#fbbf24'
              : weather === 'Meteor Shower' ? '#fb923c' : color;
  const pOpacity = atmo ? atmo.particleOpacity : (weather === 'Clear' ? 0.32 : 0.72);

  return (
    <instancedMesh ref={meshRef} args={[SHARED_GEOM.box1, undefined, MAX_WEATHER]} frustumCulled={false}>
      <meshBasicMaterial color={pColor} transparent opacity={pOpacity} />
    </instancedMesh>
  );
}

function SunRig({ biome, targetRef, dayNightEnabled, dayPhaseRef }: { biome: BiomeDef; targetRef: MutableRefObject<THREE.Vector3>; dayNightEnabled: boolean; dayPhaseRef: MutableRefObject<number> }) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const lastSnapRef = useRef({ x: 9999, z: 9999 });
  const atmo = BIOME_ATMOSPHERE[biome.id];
  useFrame((_, delta) => {
    const l = lightRef.current;
    if (!l) return;
    if (dayNightEnabled) {
      dayPhaseRef.current = (dayPhaseRef.current + Math.min(delta, 0.05) * 0.012) % 1;
    }
    const p = targetRef.current;
    const sx = Math.round(p.x / 3) * 3;
    const sz = Math.round(p.z / 3) * 3;
    const arc = Math.sin(dayPhaseRef.current * Math.PI);
    const elev = dayNightEnabled ? 18 + arc * 36 : (atmo?.sunElev ?? 46);
    const az = atmo?.sunAzimuth ?? 0.65;
    const offX = dayNightEnabled ? Math.cos(dayPhaseRef.current * Math.PI) * 36 : Math.cos(az) * 38;
    const offZ = dayNightEnabled ? 24 : Math.sin(az) * 38;
    if (dayNightEnabled || sx !== lastSnapRef.current.x || sz !== lastSnapRef.current.z) {
      lastSnapRef.current.x = sx;
      lastSnapRef.current.z = sz;
      l.position.set(sx + offX, elev, sz + offZ);
      l.target.position.set(sx, 0, sz);
      l.target.updateMatrixWorld();
      l.intensity = Math.max(2.6, biome.sunIntensity * (dayNightEnabled ? 0.72 + arc * 0.4 : 1));
    }
  });

  return (
    <directionalLight
      ref={lightRef}
      intensity={Math.max(3.0, biome.sunIntensity)}
      color={biome.sunColor}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-camera-near={1}
      shadow-camera-far={120}
      shadow-camera-left={-38}
      shadow-camera-right={38}
      shadow-camera-top={38}
      shadow-camera-bottom={-38}
      shadow-bias={-0.0005}
      shadow-normalBias={0.03}
    />
  );
}

function Scene(props: GameProps) {
  const {
    gameState, biome, isCitadel, difficulty, activeMutators, saveData,
    buildMode, hotbarIndex, hudRef, raidBagRef, consumeHealRef, vaultUnlockRef, sideActivityCdRef,
    droneDeployQueueRef, signalFlareQueueRef,
    prefabQueueRef, raidStatsRef, touchRef, externalInputRef, playerPointerLockRef,
    diagnosticsRef, diagnosticsOpenRef,
    liveBuildsRef, activeSeatIdRef, garageSyncRef, garageSyncVer,
  } = props;
  const trophyPerks = useMemo(() => computeTrophyPerks(saveData.trophies), [saveData.trophies]);
  const armorStats = useMemo(() => computeArmorStats(saveData.equippedArmor), [saveData.equippedArmor]);

  const cbRef = useRef(props);
  cbRef.current = props;

  const { camera, scene, size, gl } = useThree();
  const bodyRef = useRef<RapierRigidBody>(null);
  const playerMeshRef = useRef<THREE.Group>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);
  const ghostRef = useRef<THREE.Mesh>(null);
  const ghostMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const targetHighlightRef = useRef<THREE.Mesh>(null);
  const targetHighlightMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const bpGhostMeshRef = useRef<THREE.InstancedMesh>(null);
  const bpCaptureMeshRef = useRef<THREE.InstancedMesh>(null);
  const bpHudRef = useRef<{ name: string; valid: boolean; reason: string; overlaps: number; clusterCount: number }>({
    name: '', valid: true, reason: '', overlaps: 0, clusterCount: 0,
  });
  const lastBpOpenKeyRef = useRef(false);
  const socketRingRef = useRef<THREE.Mesh>(null);
  const socketDotRef = useRef<THREE.Mesh>(null);
  const buildSnapRef = useRef<{ stabilityPct: number; snapped: boolean; socketKind: string; invalidReason: string; canDismantle: boolean }>({
    stabilityPct: 100, snapped: false, socketKind: 'ground', invalidReason: '', canDismantle: false,
  });
  const buildTargetRef = useRef<{
    name: string;
    theme: BuildTheme | '';
    tier: number;
    hp: number;
    maxHp: number;
    action: string;
    actionKind: 'upgrade' | 'repair' | 'repaint' | 'blocked' | '';
    cost: Partial<Record<MaterialId, number>>;
    canAfford: boolean;
    powerText: string;
    powerStatus: PowerStatus | '';
  }>({
    name: '', theme: '', tier: 1, hp: 0, maxHp: 0, action: '', actionKind: '', cost: {}, canAfford: false,
    powerText: '', powerStatus: '',
  });
  const powerGridRef = useRef<PowerGridSnapshot>(createEmptyPowerGrid());
  const [powerLinksState, setPowerLinksState] = useState<PowerGridSnapshot['powerLinks']>([]);
  const spentTripwiresRef = useRef<Set<string>>(new Set());
  const autoOpenedDoorsRef = useRef<Set<string>>(new Set());
  const lastWarpPadIdRef = useRef<string | null>(null);
  const lastDismantlePressedRef = useRef(false);
  const lastBuildUpgradeKeyRef = useRef(false);
  const clockworkRepairTimerRef = useRef(0);
  const dirtyBuildsListRef = useRef(false);
  const extractColRef = useRef<THREE.Mesh>(null);
  const extractRingRef = useRef<THREE.Mesh>(null);
  const companionGroupRef = useRef<THREE.Group>(null);
  const lootDroneRef = useRef<THREE.Group>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const casingMeshRef = useRef<THREE.InstancedMesh>(null);
  const barrelMeshRef = useRef<THREE.InstancedMesh>(null);
  const boltMeshRef = useRef<THREE.InstancedMesh>(null);
  const enemyShadowMeshRef = useRef<THREE.InstancedMesh>(null);
  const scorchMeshRef = useRef<THREE.InstancedMesh>(null);
  const vfxPoolsRef = useRef<VfxPoolBundle>(createVfxPoolBundle(props.perfTier));
  const vfxPoolStatsRef = useRef<VfxPoolStatsSummary>(createEmptyVfxPoolStatsSummary());
  const frameSmootherRef = useRef(createFrameSmoother());
  const lodStateRef = useRef(createLodDirectorState());
  const lodStatsRef = useRef<LodStats>(createEmptyLodStats());
  const hpBgMeshRef = useRef<THREE.InstancedMesh>(null);
  const hpFillMeshRef = useRef<THREE.InstancedMesh>(null);
  const haloMeshRef = useRef<THREE.InstancedMesh>(null);
  const extraProjMeshRef = useRef<THREE.InstancedMesh>(null);
  const sniperLaserMeshRef = useRef<THREE.InstancedMesh>(null);
  const bossRingMeshRef = useRef<THREE.InstancedMesh>(null);
  const bossColMeshRef = useRef<THREE.InstancedMesh>(null);
  const bossLaneMeshRef = useRef<THREE.InstancedMesh>(null);
  const tracerGroupRef = useRef<THREE.Group>(null);

  const playerPosRef = useRef(new THREE.Vector3(...PLAYER_SPAWN));
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const thirdPersonRef = useRef(false);
  const [isThirdPerson, setIsThirdPerson] = useState(false);
  const playerRigRef = useRef<PlayerRigHandles>(createPlayerRigHandles());
  const lowHpPulseTimerRef = useRef(0);
  const lastTelegraphAtRef = useRef<Map<string, number>>(new Map());

  const inputRef = externalInputRef!;
  const worldData = useMemo(
    () => generateWorldData(biome, isCitadel, difficulty, activeMutators),
    [biome, isCitadel, difficulty, activeMutators],
  );

  const groundPBR = useMemo(() => createBiomeGroundPBR(biome), [biome]);
  const facadePBR = useMemo(() => createFacadePBR(biome), [biome]);
  const barrelPBR = useMemo(() => createBarrelTexture(), []);
  const shadowTex = useMemo(() => createContactShadowTexture(), []);
  const glowTex = useMemo(() => createGlowSpriteTexture(), []);
  const muzzleTex = useMemo(() => createMuzzleFlashTexture(), []);

  useEffect(() => {
    return () => {
      groundPBR.dispose();
      facadePBR.dispose();
      barrelPBR.dispose();
      shadowTex.dispose();
      glowTex.dispose();
      muzzleTex.dispose();
    };
  }, [groundPBR, facadePBR, barrelPBR, shadowTex, glowTex, muzzleTex]);

  const enemiesRef = useRef<EnemyEntity[]>([]);
  const nodesRef = useRef<ResourceNode[]>([]);
  const nodeShakeListRef = useRef<Array<{ id: string; t: number }>>([]);
  const enemyHitScaleListRef = useRef<Array<{ id: string; t: number }>>([]);
  const turretCdRef = useRef<Map<string, number>>(new Map());
  const interactCooldownsRef = useRef(createCooldownStore());
  const interactPoolRef = useRef(createCandidateListPool(48));
  const weaponDurabilityRef = useRef<Record<string, WeaponDurabilityEntry>>({ ...(saveData.weaponDurability ?? {}) });
  const durabilityDirtyRef = useRef(false);
  const durabilityFlushTimerRef = useRef(0);
  const lootRef = useRef<LootDrop[]>([]);
  const lootVelYRef = useRef<Record<string, number>>({});
  // Persistent XZ spatial hash grids + reusable zero-GC query scratch buffers
  const enemiesGridRef = useRef<SpatialHashGrid<EnemyEntity>>(new SpatialHashGrid(24));
  const nodesGridRef = useRef<SpatialHashGrid<ResourceNode>>(new SpatialHashGrid(24));
  const salvagePropsRef = useRef<SalvagePropEntity[]>([]);
  const salvageGridRef = useRef<SpatialHashGrid<SalvagePropEntity>>(new SpatialHashGrid(24));
  const salvageShakeListRef = useRef<Array<{ id: string; t: number }>>([]);
  const salvageRefs = useRef<Record<string, THREE.Group | null>>({});
  const collectorDronesRef = useRef<ActiveCollectorDrone[]>([]);
  const collectorDroneScratchRef = useRef(createDroneTickScratchBuffers());
  const collectorDroneGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const collectorDroneBeamRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const dirtyDroneListRef = useRef(false);
  const [collectorDroneVer, setCollectorDroneVer] = useState(0);
  const lootGridRef = useRef<SpatialHashGrid<LootDrop>>(new SpatialHashGrid(24));
  const buildsGridRef = useRef<SpatialHashGrid<PlacedBuild>>(new SpatialHashGrid(32));
  const enemyQueryBufRef = useRef<EnemyEntity[]>([]);
  const enemySepBufRef = useRef<EnemyEntity[]>([]);
  const nodeQueryBufRef = useRef<ResourceNode[]>([]);
  const salvageQueryBufRef = useRef<SalvagePropEntity[]>([]);
  const lootQueryBufRef = useRef<LootDrop[]>([]);
  const buildQueryBufRef = useRef<PlacedBuild[]>([]);
  const lootGridDirtyRef = useRef(true);
  const barrelsRef = useRef<BarrelItem[]>([]);
  const cryoWallsRef = useRef<CryoWallItem[]>([]);
  const holoDecoysRef = useRef<HoloDecoyItem[]>([]);
  const gravityWellsRef = useRef<GravityWellItem[]>([]);
  const interactablesRef = useRef<InteractableObj[]>([]);
  const placedBuildsRef = useRef<PlacedBuild[]>([]);
  const vfxRef = useRef<ActiveVfx[]>([]);
  const floatingNumsRef = useRef<FloatingNum[]>([]);
  // Batched dirty flags so rapid combat/VFX hits never spam React re-renders!
  const dirtyEnemyListRef = useRef(false);
  const dirtyNodeListRef = useRef(false);
  const dirtySalvageListRef = useRef(false);
  const dirtyLootListRef = useRef(false);
  const dirtyVfxRef = useRef(false);
  const dirtyTempWorldRef = useRef(false);
  const stateFlushTimerRef = useRef(0);
  // External movement-ability impulse / dash velocity preservation
  const dashTimerRef = useRef(0);
  const dashVelRef = useRef({ x: 0, y: 0, z: 0 });
  const dashUseYRef = useRef(false);
  // New expansion ability & weapon state refs
  const bulletTimeTimerRef = useRef(0);
  const parryTimerRef = useRef(0);
  const phantomTimerRef = useRef(0);
  const mechTimerRef = useRef(0);
  const mechShieldRef = useRef(0);
  const mechRocketCdRef = useRef(0);
  const [mechActiveState, setMechActiveState] = useState(false);
  const speedLinesRef = useRef(0);
  const critBuffTimerRef = useRef(0);
  const beamHeatRef = useRef(0);
  const akimboSideRef = useRef(1);
  const lootMagnetTimerRef = useRef(0);
  const vaultPingTimerRef = useRef(0);
  const hackedAllyRef = useRef<{ id: string; timer: number; fireCd: number } | null>(null);
  const telekinesisRef = useRef<{ kind: 'enemy' | 'barrel'; id: string | number; label: string; timer: number } | null>(null);
  const [cryoWallsState, setCryoWallsState] = useState<CryoWallItem[]>([]);
  const [holoDecoysState, setHoloDecoysState] = useState<HoloDecoyItem[]>([]);
  const [gravityWellsState, setGravityWellsState] = useState<GravityWellItem[]>([]);

  // Dynamic world events refs
  const airdropActiveRef = useRef(false);
  const airdropPosRef = useRef({ x: 18, z: -18 });
  const airdropYRef = useRef(56);
  const airdropSpawnTimerRef = useRef(36);
  const airdropLootedRef = useRef(false);
  const lootDroneAliveRef = useRef(!isCitadel);
  const lootDroneHpRef = useRef(120);
  const lootDronePosRef = useRef({ x: 26, y: 12, z: 0 });
  const hasDataCoreRef = useRef(false);
  const tensionTimerRef = useRef(0);
  const bossPhaseRef = useRef(1);
  const bossRuntimeRef = useRef(createBossRuntimeState());
  const dayPhaseRef = useRef(0.38);

  const [enemyListVer, setEnemyListVer] = useState(0);
  const [nodeListVer, setNodeListVer] = useState(0);
  const [salvageListVer, setSalvageListVer] = useState(0);
  const [lootListVer, setLootListVer] = useState(0);
  const [placedBuildsState, setPlacedBuildsState] = useState<PlacedBuild[]>(isCitadel ? saveData.citadelBuilds : []);
  const [vfxState, setVfxState] = useState<ActiveVfx[]>([]);

  const enemyRefs = useRef<Record<string, THREE.Group | null>>({});
  const nodeRefs = useRef<Record<string, THREE.Group | null>>({});
  const lootRefs = useRef<Record<string, THREE.Group | null>>({});
  const turretRefs = useRef<Record<string, THREE.Group | null>>({});
  const prevWeaponIdRef = useRef<string>('');

  // Combat, parkour & ultra-smooth spring-damper FPS animation refs
  const weaponRigRef = useRef<WeaponRigHandles>(createWeaponRigHandles());
  const swayXRef = useRef(0);
  const swayYRef = useRef(0);
  const drawBlendRef = useRef(0);
  const adsBlendRef = useRef(0);
  const cantBlendRef = useRef(0);
  const slideBlendRef = useRef(0);
  const boltKickRef = useRef(0);
  const pumpRackRef = useRef(0);
  const landDipRef = useRef(0);
  const swingSideRef = useRef(1);
  const inspectTimerRef = useRef(0);
  const lastInspectPressedRef = useRef(false);
  const outOfCombatTimerRef = useRef(0);
  const hpRef = useRef(getConfig('maxHealth'));
  const maxHpRef = useRef(getConfig('maxHealth'));
  const shieldRef = useRef(getConfig('maxShield'));
  const maxShieldRef = useRef(getConfig('maxShield'));
  const staminaRef = useRef(100);
  const oxygenRef = useRef(100);
  const ammoRef = useRef(36);
  const reloadingRef = useRef(false);
  const reloadTimerRef = useRef(0);
  const reloadTotalRef = useRef(1.0);
  const reloadAmtRef = useRef(0);
  const fireTimerRef = useRef(0);
  const recoilRef = useRef(0);
  const recoilPitchRef = useRef(0);
  const bloomRef = useRef(0);
  const swingRef = useRef(0);
  const moveAmtRef = useRef(0);
  const sprintRef = useRef(false);
  const slideTimerRef = useRef(0);
  const glidingRef = useRef(false);
  const lowAmmoRef = useRef(false);
  const adsRef = useRef(false);
  const hitMarkerRef = useRef(0);
  const isCritHitRef = useRef(false);
  const killFlashRef = useRef(0);
  const killstreakRef = useRef(0);
  const killstreakTimerRef = useRef(0);
  const killstreakTextRef = useRef('');
  const damageFlashRef = useRef(0);
  const damageBearingRef = useRef(0);
  const screenShakeRef = useRef(0);
  const shieldRegenDelayRef = useRef(0);
  const jumpCountRef = useRef(0);
  const coyoteTimerRef = useRef(0);
  const lastJumpPressedRef = useRef(false);
  const lastInteractPressedRef = useRef(false);
  const lastReloadPressedRef = useRef(false);
  const lastThirdPressedRef = useRef(false);
  const lastCrouchPressedRef = useRef(false);
  const lastMoveAbRef = useRef(false);
  const lastTacAbRef = useRef(false);
  const lastUtilAbRef = useRef(false);
  const lastUltAbRef = useRef(false);
  const wasAirborneRef = useRef(false);
  const buildRotRef = useRef(0);
  const inVehicleRef = useRef(false);
  const activeSkiffIdRef = useRef<string | null>(null);
  const [activeSkiffIdState, setActiveSkiffIdState] = useState<string | null>(null);
  const [activeSkiffTheme, setActiveSkiffTheme] = useState<BuildTheme>('Neon');
  const pilotedSkiffRef = useRef<THREE.Group>(null);
  const skiffPlumeLRef = useRef<THREE.Mesh>(null);
  const skiffPlumeRRef = useRef<THREE.Mesh>(null);
  const skiffBoostRef = useRef(100);
  const skiffBoostingRef = useRef(false);
  const skiffSideRef = useRef(1);
  const skiffHopCdRef = useRef(0);
  const inContraptionRef = useRef(false);
  const contraptionAssemblyRef = useRef<ContraptionAssembly | null>(null);
  const contraptionStateRef = useRef<ContraptionState | null>(null);
  const contraptionRigRef = useRef<THREE.Group>(null);
  const contraptionJetAudioCdRef = useRef(0);
  const contraptionRamCdRef = useRef<Map<string, number>>(new Map());
  const contraptionTurretCdRef = useRef(0);
  const contraptionDrillTickCdRef = useRef(0);
  const contraptionDrillAudioCdRef = useRef(0);
  const contraptionCannonSideRef = useRef(1);
  const contraptionAimYawRef = useRef(0);
  const lastHeadlightsKeyRef = useRef(false);
  const [activeContraptionAssembly, setActiveContraptionAssembly] = useState<ContraptionAssembly | null>(null);
  const [activeContraptionPartIds, setActiveContraptionPartIds] = useState<Set<string>>(() => new Set());
  const teleporterCdRef = useRef(0);
  const warpFlashRef = useRef(0);
  const solarTrickleRef = useRef(0);
  const ziplineRef = useRef<{
    fromId: string;
    toId: string;
    sx: number; sy: number; sz: number;
    ex: number; ey: number; ez: number;
    dist: number;
    progress: number;
  } | null>(null);
  const climbingLadderRef = useRef(false);
  const tripwireCdRef = useRef<Map<string, number>>(new Map());
  const buffRef = useRef<{ type: string; timer: number }>({ type: '', timer: 0 });
  const activePotionsRef = useRef<ActivePotionBuff[]>([]);
  const potionModsRef = useRef(createDefaultPotionMods());
  const lastNightVisRef = useRef(false);
  const comboRef = useRef<{ text: string; timer: number }>({ text: '', timer: 0 });
  const eventBannerRef = useRef<{ text: string; timer: number }>({ text: '', timer: 0 });
  const safeHistoryRef = useRef<Array<{ x: number; y: number; z: number; hp: number }>>([]);
  const historyTimerRef = useRef(0);
  const timeStopTimerRef = useRef(0);
  const berserkTimerRef = useRef(0);
  const cloakTimerRef = useRef(0);
  const muzzleFlashRef = useRef(0);
  const stepTimerRef = useRef(0);
  const stormRadiusRef = useRef(MAP_HALF * 1.15);
  const stormTimerRef = useRef(getConfig('raidDuration'));
  const extractActiveRef = useRef(false);
  const activeExtractPosRef = useRef<{ x: number; z: number }>({ x: 0, z: -6 });
  const activeExtractTypeRef = useRef<ExtractBeaconType>('loud');
  const extractHoldTotalRef = useRef(10);
  const extractFortifiedRef = useRef(false);
  const extractTimerRef = useRef(getConfig('extractHoldSeconds'));
  const extractWaveTimerRef = useRef(0);
  const extractBeepSecRef = useRef(99);
  const heatScoreRef = useRef(0);
  const peakHeatRef = useRef(1);
  const hunterSpawnCdRef = useRef(18);
  const lastNoiseTimerRef = useRef(0);
  const stealthStateRef = useRef<'HIDDEN' | 'CAUTION' | 'HUNTED'>('HIDDEN');
  const shieldBreakFlashRef = useRef(0);
  const hitstopTimerRef = useRef(0);
  const activeMealBuffRef = useRef('');
  const swarmTimerRef = useRef(0);
  const finishedRef = useRef(false);
  const hudThrottleRef = useRef(0);
  const fpsAccumRef = useRef({ frames: 0, time: 0, fps: 60 });
  const companionPosRef = useRef(new THREE.Vector3(PLAYER_SPAWN[0] + 2, 1.4, PLAYER_SPAWN[2]));
  const companionFireCdRef = useRef(0);
  const nextIdRef = useRef(1);
  const abilityCdRef = useRef<Record<AbilitySlot, number>>({ movement: 0, tactical: 0, utility: 0, ultimate: 0 });

  const hotbarWeapons = useMemo(() => {
    const owned = WEAPONS.filter((w) => saveData.unlockedWeapons.includes(w.id));
    return owned.length ? owned : [WEAPONS[0], WEAPONS[1]];
  }, [saveData.unlockedWeapons]);

  const activeWeapon = useMemo(() => {
    if (hotbarIndex >= 0 && hotbarIndex < hotbarWeapons.length) return hotbarWeapons[hotbarIndex];
    return WEAPONS.find((w) => w.id === saveData.equippedWeaponId) ?? WEAPONS[0];
  }, [hotbarIndex, hotbarWeapons, saveData.equippedWeaponId]);

  const effWeapon = useMemo(
    () => computeEffectiveWeapon(activeWeapon, saveData, activeMutators),
    [activeWeapon, saveData, activeMutators],
  );

  const adsCfg = useMemo(
    () => getWeaponAdsConfig(activeWeapon, Boolean(effWeapon.attachments.optic), effWeapon.attachments.optic),
    [activeWeapon, effWeapon.attachments.optic],
  );

  useEffect(() => {
    enemiesRef.current = worldData.enemies.map((e) => ({ ...e }));
    nodesRef.current = worldData.nodes.map((n) => ({ ...n }));
    salvagePropsRef.current = worldData.salvageProps.map((sp) => ({ ...sp }));
    salvageShakeListRef.current = [];
    salvageRefs.current = {};
    collectorDronesRef.current = [];
    collectorDroneGroupRefs.current = {};
    collectorDroneBeamRefs.current = {};
    dirtyDroneListRef.current = false;
    setCollectorDroneVer((v) => v + 1);
    lootRef.current = worldData.lootDrops.map((l) => ({ ...l }));
    barrelsRef.current = worldData.barrels.map((b) => ({ ...b }));
    interactablesRef.current = worldData.interactables.map((o) => ({ ...o }));
    placedBuildsRef.current = isCitadel
      ? [...worldData.starterBuilds, ...saveData.citadelBuilds.map(normalizeLegacyBuildHp)]
      : [...worldData.starterBuilds.map(normalizeLegacyBuildHp)];
    setPlacedBuildsState([...placedBuildsRef.current]);
    dirtyBuildsListRef.current = false;
    clockworkRepairTimerRef.current = 0;
    clearVfxPoolBundle(vfxPoolsRef.current);
    cryoWallsRef.current = [];
    holoDecoysRef.current = [];
    gravityWellsRef.current = [];
    setCryoWallsState([]);
    setHoloDecoysState([]);
    setGravityWellsState([]);
    bulletTimeTimerRef.current = 0;
    parryTimerRef.current = 0;
    phantomTimerRef.current = 0;
    mechTimerRef.current = 0;
    mechShieldRef.current = 0;
    setMechActiveState(false);
    speedLinesRef.current = 0;
    critBuffTimerRef.current = 0;
    beamHeatRef.current = 0;
    lootMagnetTimerRef.current = 0;
    vaultPingTimerRef.current = 0;
    hackedAllyRef.current = null;
    telekinesisRef.current = null;
    ammoRef.current = effWeapon.magSize;
    const totalHpMax = Math.round(getConfig('maxHealth') + armorStats.bonusHp);
    const perkShieldMax = Math.round((getConfig('maxShield') + armorStats.bonusShield) * trophyPerks.shieldMult);
    hpRef.current = totalHpMax;
    maxHpRef.current = totalHpMax;
    shieldRef.current = perkShieldMax;
    maxShieldRef.current = perkShieldMax;
    stormRadiusRef.current = MAP_HALF * 1.15;
    stormTimerRef.current = getConfig('raidDuration');
    extractActiveRef.current = false;
    activeExtractPosRef.current = { x: worldData.extractPos.x, z: worldData.extractPos.z };
    activeExtractTypeRef.current = 'loud';
    extractHoldTotalRef.current = 10;
    extractFortifiedRef.current = false;
    extractTimerRef.current = getConfig('extractHoldSeconds');
    heatScoreRef.current = 0;
    peakHeatRef.current = 1;
    hunterSpawnCdRef.current = 20;
    lastNoiseTimerRef.current = 0;
    stealthStateRef.current = 'HIDDEN';
    shieldBreakFlashRef.current = 0;
    hitstopTimerRef.current = 0;
    activeMealBuffRef.current = '';
    airdropActiveRef.current = false;
    airdropLootedRef.current = false;
    airdropSpawnTimerRef.current = 32;
    lootDroneAliveRef.current = !isCitadel;
    lootDroneHpRef.current = 120;
    bossPhaseRef.current = 1;
    resetBossRuntimeState(bossRuntimeRef.current);
    hasDataCoreRef.current = false;
    tensionTimerRef.current = 0;
    safeHistoryRef.current = [];
    comboRef.current = { text: '', timer: 0 };
    eventBannerRef.current = { text: '', timer: 0 };
    buffRef.current = { type: '', timer: 0 };
    activePotionsRef.current = [];
    writeCombinedPotionMods(activePotionsRef.current, potionModsRef.current);
    lastNightVisRef.current = false;
    timeStopTimerRef.current = 0;
    berserkTimerRef.current = 0;
    cloakTimerRef.current = 0;
    hitMarkerRef.current = 0;
    damageFlashRef.current = 0;
    killFlashRef.current = 0;
    screenShakeRef.current = 0;
    floatingNumsRef.current = [];
    abilityCdRef.current = { movement: 0, tactical: 0, utility: 0, ultimate: 0 };
    killstreakRef.current = 0;
    killstreakTimerRef.current = 0;
    killstreakTextRef.current = '';
    finishedRef.current = false;
    dashTimerRef.current = 0;
    dashUseYRef.current = false;
    nodeShakeListRef.current = [];
    enemyHitScaleListRef.current = [];
    turretCdRef.current.clear();
    interactCooldownsRef.current.clearCooldowns();
    interactPoolRef.current.reset();
    lastTelegraphAtRef.current.clear();
    tripwireCdRef.current.clear();
    spentTripwiresRef.current.clear();
    autoOpenedDoorsRef.current.clear();
    lastWarpPadIdRef.current = null;
    inVehicleRef.current = false;
    activeSkiffIdRef.current = null;
    setActiveSkiffIdState(null);
    skiffBoostRef.current = 100;
    skiffBoostingRef.current = false;
    skiffHopCdRef.current = 0;
    inContraptionRef.current = false;
    contraptionAssemblyRef.current = null;
    contraptionStateRef.current = null;
    contraptionJetAudioCdRef.current = 0;
    contraptionRamCdRef.current.clear();
    contraptionTurretCdRef.current = 0;
    contraptionDrillTickCdRef.current = 0;
    contraptionDrillAudioCdRef.current = 0;
    contraptionAimYawRef.current = 0;
    lastHeadlightsKeyRef.current = false;
    if (cbRef.current.cargoBonusSlotsRef) cbRef.current.cargoBonusSlotsRef.current = 0;
    if (cbRef.current.activeSeatIdRef) cbRef.current.activeSeatIdRef.current = null;
    if (cbRef.current.liveBuildsRef) cbRef.current.liveBuildsRef.current = placedBuildsRef.current;
    setActiveContraptionAssembly(null);
    setActiveContraptionPartIds(new Set());
    teleporterCdRef.current = 0;
    warpFlashRef.current = 0;
    solarTrickleRef.current = 0;
    ziplineRef.current = null;
    climbingLadderRef.current = false;
    enemyRefs.current = {};
    nodeRefs.current = {};
    lootRefs.current = {};
    turretRefs.current = {};
    if (particleMeshRef.current) particleMeshRef.current.count = 0;
    if (casingMeshRef.current) casingMeshRef.current.count = 0;
    if (boltMeshRef.current) boltMeshRef.current.count = 0;
    if (scorchMeshRef.current) scorchMeshRef.current.count = 0;
    if (extraProjMeshRef.current) extraProjMeshRef.current.count = 0;
    if (sniperLaserMeshRef.current) sniperLaserMeshRef.current.count = 0;
    if (bossRingMeshRef.current) bossRingMeshRef.current.count = 0;
    if (bossColMeshRef.current) bossColMeshRef.current.count = 0;
    if (bossLaneMeshRef.current) bossLaneMeshRef.current.count = 0;
    if (socketRingRef.current) socketRingRef.current.visible = false;
    if (socketDotRef.current) socketDotRef.current.visible = false;
    if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
    if (bpGhostMeshRef.current) bpGhostMeshRef.current.count = 0;
    if (bpCaptureMeshRef.current) bpCaptureMeshRef.current.count = 0;
    if (tracerGroupRef.current) {
      const children = tracerGroupRef.current.children;
      for (let i = 0; i < children.length; i++) children[i].visible = false;
    }
    writeVfxPoolStatsSummary(vfxPoolsRef.current, vfxPoolStatsRef.current);
    frameSmootherRef.current = createFrameSmoother();
    resetLodDirector(lodStateRef.current);
    writeLodStats(lodStateRef.current, lodStatsRef.current);
    dirtyEnemyListRef.current = false;
    dirtyNodeListRef.current = false;
    dirtySalvageListRef.current = false;
    dirtyLootListRef.current = false;
    dirtyVfxRef.current = false;
    dirtyTempWorldRef.current = false;
    vfxRef.current = [];
    setVfxState([]);
    // Prime spatial hash grids immediately on sector load
    enemiesGridRef.current.clear();
    for (let i = 0; i < enemiesRef.current.length; i++) {
      const e = enemiesRef.current[i];
      if (e.alive) enemiesGridRef.current.insert(e, e.x, e.z, e.scale);
    }
    nodesGridRef.current.clear();
    for (let i = 0; i < nodesRef.current.length; i++) {
      const n = nodesRef.current[i];
      if (n.alive) nodesGridRef.current.insert(n, n.x, n.z, 1.5);
    }
    salvageGridRef.current.clear();
    for (let i = 0; i < salvagePropsRef.current.length; i++) {
      const sp = salvagePropsRef.current[i];
      if (sp.alive) salvageGridRef.current.insert(sp, sp.x, sp.z, SALVAGE_ARCHETYPES[sp.archetype].radius);
    }
    lootGridRef.current.clear();
    for (let i = 0; i < lootRef.current.length; i++) {
      const l = lootRef.current[i];
      if (!l.collected) lootGridRef.current.insert(l, l.x, l.z, 0.6);
    }
    lootGridDirtyRef.current = false;
    buildsGridRef.current.clear();
    for (let i = 0; i < placedBuildsRef.current.length; i++) {
      const b = placedBuildsRef.current[i];
      const pd = BUILD_PIECE_MAP.get(b.type);
      const r = pd ? Math.max(pd.size[0], pd.size[2]) * 0.6 : 2.5;
      buildsGridRef.current.insert(b, b.x, b.z, r);
    }
    setEnemyListVer((v) => v + 1);
    setNodeListVer((v) => v + 1);
    setSalvageListVer((v) => v + 1);
    setLootListVer((v) => v + 1);
    const body = bodyRef.current;
    if (body && isBodyAlive(body)) {
      body.setTranslation({ x: PLAYER_SPAWN[0], y: PLAYER_SPAWN[1], z: PLAYER_SPAWN[2] }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    eventBus.emit('raid:start', { biomeId: biome.id, isCitadel, difficulty, mutators: activeMutators });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldData, isCitadel]);

  // Keep buildsGrid & BFS Power Grid synced ONLY when placedBuilds mutate (zero per-frame overhead!)
  useEffect(() => {
    if (liveBuildsRef) liveBuildsRef.current = placedBuildsRef.current;
    const grid = buildsGridRef.current;
    grid.clear();
    const aliveIds = new Set<string>();
    for (let i = 0; i < placedBuildsRef.current.length; i++) {
      const b = placedBuildsRef.current[i];
      aliveIds.add(b.id);
      const pd = BUILD_PIECE_MAP.get(b.type);
      const r = pd ? Math.max(pd.size[0], pd.size[2]) * 0.6 : 2.5;
      grid.insert(b, b.x, b.z, r);
    }
    // Recompute BFS Base Power Grid deterministically
    const pGrid = computePowerGrid(placedBuildsRef.current);
    powerGridRef.current = pGrid;
    setPowerLinksState(pGrid.powerLinks);
    // Clean up spent tripwire flags for removed or newly powered tripwires
    spentTripwiresRef.current.forEach((twId) => {
      const pSt = pGrid.nodeStates.get(twId);
      if (!aliveIds.has(twId) || (pSt && pSt.status !== 'offline')) {
        spentTripwiresRef.current.delete(twId);
      }
    });
    autoOpenedDoorsRef.current.forEach((dId) => {
      if (!aliveIds.has(dId)) autoOpenedDoorsRef.current.delete(dId);
    });
    eventBus.emit('power:grid_changed', {
      networkCount: pGrid.networks.length,
      generatedW: pGrid.totalGeneratedW,
      consumedW: pGrid.totalConsumedW,
      status: pGrid.overallStatus,
      linkCount: pGrid.powerLinks.length,
      isCitadel,
    });
  }, [placedBuildsState, isCitadel, liveBuildsRef]);

  // Immediate Contraption Garage sync (works cleanly even while the modal pauses useFrame!)
  useEffect(() => {
    if (!garageSyncRef?.current) return;
    const payload = garageSyncRef.current;
    garageSyncRef.current = null;
    if (payload.dismountSeatId && inContraptionRef.current && contraptionAssemblyRef.current?.seatId === payload.dismountSeatId) {
      inContraptionRef.current = false;
      contraptionAssemblyRef.current = null;
      contraptionStateRef.current = null;
      setActiveContraptionAssembly(null);
      setActiveContraptionPartIds(new Set());
      if (activeSeatIdRef) activeSeatIdRef.current = null;
    }
    placedBuildsRef.current = payload.builds;
    if (liveBuildsRef) liveBuildsRef.current = payload.builds;
    setPlacedBuildsState([...payload.builds]);
    if (payload.burstX !== undefined && payload.burstZ !== undefined) {
      spawnBurst(payload.burstX, payload.burstY ?? 1.2, payload.burstZ, payload.burstColor ?? '#22d3ee', 18, 7.5);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garageSyncVer]);

  useEffect(() => {
    const grid = nodesGridRef.current;
    grid.clear();
    for (let i = 0; i < nodesRef.current.length; i++) {
      const n = nodesRef.current[i];
      if (n.alive) grid.insert(n, n.x, n.z, 1.5);
    }
  }, [nodeListVer]);

  useEffect(() => {
    const grid = salvageGridRef.current;
    grid.clear();
    for (let i = 0; i < salvagePropsRef.current.length; i++) {
      const sp = salvagePropsRef.current[i];
      if (sp.alive) grid.insert(sp, sp.x, sp.z, SALVAGE_ARCHETYPES[sp.archetype].radius);
    }
  }, [salvageListVer]);

  useEffect(() => {
    lootGridDirtyRef.current = true;
  }, [lootListVer]);

  // Sync external Anvil repairs & temper upgrades cleanly into live combat ref
  useEffect(() => {
    if (saveData.weaponDurability) {
      weaponDurabilityRef.current = { ...saveData.weaponDurability };
      durabilityDirtyRef.current = false;
    }
  }, [saveData.weaponDurability]);

  // Live-update max HP / Shield cleanly when Exo-Armor is swapped inside Citadel or Loom
  useEffect(() => {
    const nextHpMax = Math.round(getConfig('maxHealth') + armorStats.bonusHp);
    const nextShMax = Math.round((getConfig('maxShield') + armorStats.bonusShield) * trophyPerks.shieldMult);
    const hpDelta = nextHpMax - maxHpRef.current;
    const shDelta = nextShMax - maxShieldRef.current;
    maxHpRef.current = nextHpMax;
    maxShieldRef.current = nextShMax;
    hpRef.current = Math.max(1, Math.min(nextHpMax, hpRef.current + (hpDelta > 0 ? hpDelta : 0)));
    shieldRef.current = Math.max(0, Math.min(nextShMax, shieldRef.current + (shDelta > 0 ? shDelta : 0)));
  }, [armorStats.bonusHp, armorStats.bonusShield, trophyPerks.shieldMult]);

  // Flush pending weapon wear immediately when pausing / opening Anvil or Rig overlays
  useEffect(() => {
    if (props.isPaused && durabilityDirtyRef.current) {
      durabilityDirtyRef.current = false;
      cbRef.current.onWeaponWearFlush?.({ ...weaponDurabilityRef.current });
    }
  }, [props.isPaused]);

  useEffect(() => {
    ammoRef.current = effWeapon.magSize;
    reloadingRef.current = false;
    reloadTimerRef.current = 0;
    reloadTotalRef.current = Math.max(0.5, activeWeapon.reloadSec);
    // Smooth equip draw-in animation + crisp swap foley!
    drawBlendRef.current = 1.0;
    inspectTimerRef.current = 0;
    if (prevWeaponIdRef.current && prevWeaponIdRef.current !== activeWeapon.id) {
      combatAudio.playWeaponSwap();
    }
    prevWeaponIdRef.current = activeWeapon.id;
  }, [activeWeapon.id, activeWeapon.reloadSec, effWeapon.magSize]);

  // Balanced near/far (0.1 -> 1100) gives 5x sharper depth precision across the huge frontier and kills distant z-fighting!
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const baseFov = getConfig('fov');
      const aspect = size.width / Math.max(1, size.height);
      camera.fov = aspect < 1 ? Math.min(82, baseFov / Math.pow(Math.max(aspect, 0.45), 0.45)) : baseFov;
      camera.near = 0.1;
      camera.far = 1180;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

  // Keep VFX pool capacities synced with perfTier budget without leaking old slots.
  useEffect(() => {
    if (vfxPoolsRef.current.tier === props.perfTier) return;
    clearVfxPoolBundle(vfxPoolsRef.current, true);
    vfxPoolsRef.current = createVfxPoolBundle(props.perfTier);
    writeVfxPoolStatsSummary(vfxPoolsRef.current, vfxPoolStatsRef.current);
  }, [props.perfTier]);

  // Zero-out dynamic InstancedMesh counts on mount so no stray (0,0,0) cubes ever flash!
  useEffect(() => {
    if (particleMeshRef.current) particleMeshRef.current.count = 0;
    if (casingMeshRef.current) casingMeshRef.current.count = 0;
    if (boltMeshRef.current) boltMeshRef.current.count = 0;
    if (barrelMeshRef.current) barrelMeshRef.current.count = 0;
    if (enemyShadowMeshRef.current) enemyShadowMeshRef.current.count = 0;
    if (hpBgMeshRef.current) hpBgMeshRef.current.count = 0;
    if (hpFillMeshRef.current) hpFillMeshRef.current.count = 0;
    if (haloMeshRef.current) haloMeshRef.current.count = 0;
    if (scorchMeshRef.current) scorchMeshRef.current.count = 0;
    if (extraProjMeshRef.current) extraProjMeshRef.current.count = 0;
    if (sniperLaserMeshRef.current) sniperLaserMeshRef.current.count = 0;
    if (bossRingMeshRef.current) bossRingMeshRef.current.count = 0;
    if (bossColMeshRef.current) bossColMeshRef.current.count = 0;
    if (bossLaneMeshRef.current) bossLaneMeshRef.current.count = 0;
    if (bpGhostMeshRef.current) bpGhostMeshRef.current.count = 0;
    if (bpCaptureMeshRef.current) bpCaptureMeshRef.current.count = 0;
  }, []);

  const stampScorchDecal = useCallback((x: number, z: number, radius: number, kind: DecalKind = 'scorch') => {
    const slot = vfxPoolsRef.current.decals.acquire();
    const d = slot.item;
    d.x = x;
    // Slight per-slot Y stagger prevents elemental marks & craters from z-fighting with roads or each other!
    d.y = 0.22 + (slot.index % 8) * 0.004;
    d.z = z;
    d.radius = radius;
    d.alpha = kind === 'cryo' ? 0.62 : kind === 'acid' ? 0.66 : kind === 'void' ? 0.72 : 0.8;
    d.life = kind === 'cryo' || kind === 'acid' ? 18 : 36;
    d.maxLife = d.life;
    d.rotY = Math.random() * Math.PI * 2;
    d.kind = kind;
    d.color = DECAL_COLOR_BY_KIND[kind];
  }, []);

  useEffect(() => {
    const atmo = BIOME_ATMOSPHERE[biome.id];
    const fogCol = activeMutators.includes('blood_moon') ? '#5c1828' : biome.fogColor;
    scene.background = new THREE.Color(fogCol);
    scene.fog = new THREE.Fog(
      fogCol,
      biome.fogNear * (atmo?.fogNearScale ?? 1),
      biome.fogFar * (atmo?.fogFarScale ?? 1),
    );
  }, [biome, activeMutators, scene]);

  // Procedural Studio + Sky IBL Environment Map (PMREMGenerator) assigned once per biome!
  const bloodMoonEnv = activeMutators.includes('blood_moon');
  useEffect(() => {
    if (!(gl instanceof THREE.WebGLRenderer)) return;
    // A loaded CC0 HDRI owns the environment; do not overwrite it on biome changes.
    if (scene.userData.cc0Environment) return;
    const envTex = createProceduralEnvironmentMap(gl, biome, bloodMoonEnv);
    const prevEnv = scene.environment;
    scene.environment = envTex;
    return () => {
      if (scene.environment === envTex) scene.environment = prevEnv;
      envTex.dispose();
    };
  }, [gl, scene, biome, bloodMoonEnv]);

  const spawnBurst = useCallback((x: number, y: number, z: number, color: string, count = 8, speed = 7) => {
    const pool = vfxPoolsRef.current.particles;
    for (let i = 0; i < count; i++) {
      const p = pool.acquire().item;
      p.x = x; p.y = y; p.z = z;
      p.vx = (Math.random() - 0.5) * speed * 2;
      p.vy = Math.random() * speed * 1.15 + 1.8;
      p.vz = (Math.random() - 0.5) * speed * 2;
      p.color = color; p.size = 0.14 + Math.random() * 0.2;
      p.life = 0.32 + Math.random() * 0.32; p.maxLife = p.life;
      p.gravity = 14;
    }
  }, []);

  const ejectCasing = useCallback(() => {
    const c = vfxPoolsRef.current.casings.acquire().item;
    camera.getWorldDirection(_forward);
    _right.set(-_forward.z, 0, _forward.x).normalize();
    c.x = camera.position.x + _forward.x * 0.4 + _right.x * 0.26;
    c.y = camera.position.y - 0.14;
    c.z = camera.position.z + _forward.z * 0.4 + _right.z * 0.26;
    c.vx = _right.x * (2.6 + Math.random() * 1.4);
    c.vy = 2.0 + Math.random() * 1.2;
    c.vz = _right.z * (2.6 + Math.random() * 1.4);
    c.rx = Math.random() * 6; c.ry = Math.random() * 6; c.rz = 0;
    c.rvx = 12; c.rvy = 10; c.rvz = 0;
    c.life = 0.9;
  }, [camera]);

  const spawnLootPop = useCallback((drop: LootDrop) => {
    lootRef.current.push(drop);
    lootVelYRef.current[drop.id] = 4.6 + Math.random() * 1.8;
    lootGridDirtyRef.current = true;
    dirtyLootListRef.current = true;
  }, []);

  const spawnTracer = useCallback((sx: number, sy: number, sz: number, ex: number, ey: number, ez: number, color: string) => {
    const tr = vfxPoolsRef.current.tracers.acquire().item;
    tr.sx = sx; tr.sy = sy; tr.sz = sz; tr.ex = ex; tr.ey = ey; tr.ez = ez;
    tr.color = color; tr.life = 0.085; tr.maxLife = 0.085; tr.width = 1;
  }, []);

  const spawnExtraProj = useCallback((cfg: {
    kind: PooledProjectile['kind'];
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    dmg: number; elem: ElementType; color: string;
    life: number; bounces: number;
    targetId: string | null; stuckEnemyId: string | null;
    stuckOffX?: number; stuckOffY?: number; stuckOffZ?: number;
    owner?: PooledProjectile['owner'];
  }) => {
    const p = vfxPoolsRef.current.projectiles.acquire().item;
    p.kind = cfg.kind;
    p.owner = cfg.owner ?? 'player';
    p.x = cfg.x; p.y = cfg.y; p.z = cfg.z;
    p.vx = cfg.vx; p.vy = cfg.vy; p.vz = cfg.vz;
    p.dmg = cfg.dmg; p.elem = cfg.elem; p.color = cfg.color;
    p.life = cfg.life;
    p.bouncesLeft = cfg.bounces;
    p.bouncing = cfg.bounces > 0;
    p.homing = cfg.kind === 'rocket';
    p.piercing = false;
    p.radius = cfg.kind === 'rocket' ? 0.34 : 0.22;
    p.targetId = cfg.targetId; p.stuckEnemyId = cfg.stuckEnemyId;
    p.stuckOffX = cfg.stuckOffX ?? 0; p.stuckOffY = cfg.stuckOffY ?? 0; p.stuckOffZ = cfg.stuckOffZ ?? 0;
  }, []);

  const pushFloatNum = useCallback((x: number, y: number, z: number, text: string, color: string, crit = false) => {
    floatingNumsRef.current.push({
      id: nextIdRef.current++, x: x + (Math.random() - 0.5) * 0.4, y: y + 0.5, z: z + (Math.random() - 0.5) * 0.4,
      vy: crit ? 3.0 : 2.3, text, color, life: crit ? 0.9 : 0.7, maxLife: crit ? 0.9 : 0.7, crit,
    });
    if (floatingNumsRef.current.length > 22) floatingNumsRef.current.shift();
  }, []);

  const pushNodeShake = useCallback((id: string, dur: number) => {
    const list = nodeShakeListRef.current;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) { list[i].t = dur; return; }
    }
    list.push({ id, t: dur });
  }, []);

  const pushSalvageShake = useCallback((id: string, dur: number) => {
    const list = salvageShakeListRef.current;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) { list[i].t = dur; return; }
    }
    list.push({ id, t: dur });
  }, []);

  const pushEnemyHitScale = useCallback((id: string, val: number) => {
    const list = enemyHitScaleListRef.current;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) { list[i].t = val; return; }
    }
    list.push({ id, t: val });
  }, []);

  const pushVfx = useCallback((kind: ActiveVfx['kind'], x: number, y: number, z: number, color: string, radius: number, maxLife = 0.65) => {
    const item: ActiveVfx = { id: nextIdRef.current++, kind, x, y, z, color, radius, life: maxLife, maxLife };
    vfxRef.current = [...vfxRef.current.slice(-7), item];
    dirtyVfxRef.current = true;
  }, []);

  const applyDamageToSalvage = useCallback(
    (prop: SalvagePropEntity, baseDmg: number, isHarvestTool: boolean) => {
      if (!prop.alive) return;
      const res = resolveSalvageHit(prop, baseDmg, {
        isHarvestTool,
        toolTier: cbRef.current.saveData.toolTier ?? 1,
        scavengerBonus: armorStats.harvestYieldMult > 1,
        doubleLoot: activeMutators.includes('double_loot'),
      });
      if (res.damageDealt <= 0) return;
      pushSalvageShake(prop.id, res.stageChanged ? 0.34 : 0.2);
      hitMarkerRef.current = 0.2;
      spawnBurst(
        prop.x,
        0.95,
        prop.z,
        res.shockBurst ? '#facc15' : res.debrisColor,
        res.destroyed ? 18 : res.stageChanged ? 10 : 5,
        res.destroyed ? 9.5 : 5.2,
      );
      if (res.destroyed) {
        combatAudio.playSalvageBreak(res.soundKind, false);
        if (res.shockBurst) {
          pushVfx('nova', prop.x, 0.7, prop.z, '#facc15', 4.5, 0.36);
          stampScorchDecal(prop.x, prop.z, 1.8, 'scorch');
        }
        pushFloatNum(prop.x, 2.05, prop.z, res.feedbackText, '#fde047', true);
        let bonusConsumable: string | undefined;
        res.drops.forEach((drop, idx) => {
          if (drop.kind === 'material' && drop.material) {
            spawnLootPop({
              id: `svdrop_${nextIdRef.current++}`,
              kind: 'material',
              material: drop.material,
              label: drop.label,
              amount: drop.amount,
              rarity: drop.rarity,
              x: prop.x + (idx - 1) * 0.58,
              y: 0.7 + idx * 0.12,
              z: prop.z + ((idx % 2 === 0 ? 1 : -1) * 0.38),
              collected: false,
            });
          } else if (drop.kind === 'credits') {
            spawnLootPop({
              id: `svcr_${nextIdRef.current++}`,
              kind: 'credits',
              label: drop.label,
              amount: drop.amount,
              rarity: drop.rarity,
              x: prop.x + 0.5,
              y: 0.85,
              z: prop.z,
              collected: false,
            });
          } else if (drop.kind === 'essence') {
            cbRef.current.onLootCollected({ credits: 0, essence: drop.amount, amount: 1, value: drop.amount * 15 });
          } else if (drop.kind === 'consumable' && drop.consumableId) {
            bonusConsumable = drop.consumableId;
            pushFloatNum(prop.x, 2.55, prop.z, drop.label, '#4ade80', true);
          }
        });
        cbRef.current.onSalvageReward?.(res.xpReward, bonusConsumable);
        eventBus.emit('salvage:broken', {
          propId: prop.id,
          archetype: prop.archetype,
          biomeId: biome.id,
          stage: res.nextStage,
          dropsCount: res.drops.length,
          bonusCredits: res.bonusCredits,
          shockBurst: res.shockBurst,
          xp: res.xpReward,
        });
        dirtySalvageListRef.current = true;
      } else {
        if (res.stageChanged) {
          combatAudio.playSalvageBreak(res.soundKind, true);
          pushFloatNum(prop.x, 1.9, prop.z, res.feedbackText, res.enteredCritical ? '#fb923c' : '#fde047', res.enteredCritical);
        } else {
          combatAudio.playMiningClink(1);
          pushFloatNum(prop.x, 1.75, prop.z, res.feedbackText, '#e2e8f0');
        }
        // Stage 0 -> 1 pops an immediate micro-drop!
        res.drops.forEach((drop) => {
          if (drop.kind === 'material' && drop.material) {
            spawnLootPop({
              id: `svmc_${nextIdRef.current++}`,
              kind: 'material',
              material: drop.material,
              label: drop.label,
              amount: drop.amount,
              rarity: drop.rarity,
              x: prop.x + (Math.random() - 0.5) * 0.6,
              y: 0.9,
              z: prop.z + (Math.random() - 0.5) * 0.6,
              collected: false,
            });
          }
        });
      }
    },
    [activeMutators, armorStats.harvestYieldMult, biome.id, pushFloatNum, pushSalvageShake, pushVfx, spawnBurst, spawnLootPop, stampScorchDecal],
  );

  const damageSalvageInRadius = useCallback(
    (x: number, z: number, radius: number, baseDmg: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(z) || radius <= 0) return;
      const near = salvageGridRef.current.queryRadius(x, z, radius, salvageQueryBufRef.current);
      for (let i = 0; i < near.length; i++) {
        if (near[i].alive) applyDamageToSalvage(near[i], baseDmg, false);
      }
    },
    [applyDamageToSalvage],
  );

  const applyDamageToEnemy = useCallback(
    (enemy: EnemyEntity, baseDmg: number, elem: ElementType, isCrit = false, isStealth = false, allowChain = true, isWeakpoint = false) => {
      if (!enemy.alive) return;
      const damageMult =
        trophyPerks.dmgMult *
        potionModsRef.current.damageMult *
        (isCrit || isStealth || isWeakpoint ? armorStats.critStealthMult : 1) *
        (buffRef.current.type === 'damage' ? 1.4 : 1) *
        (berserkTimerRef.current > 0 ? 1.35 : 1);
      const prevPrimed = enemy.primedElement;
      const res = resolveDamage({
        baseDamage: baseDmg,
        element: elem,
        isCrit,
        isWeakpoint,
        isStealth,
        critMult: 1.75 + trophyPerks.critBonus + effWeapon.temperCritBonus + effWeapon.overchargeBonus,
        damageMult,
        shield: enemy.shield ?? 0,
        targetHp: enemy.hp,
        primedElement: prevPrimed,
      });

      const dmg = res.finalDamage;
      enemy.primedElement = res.nextPrimedElement;
      enemy.primedTimer = res.nextPrimedTimer;

      // Elemental Combo Reaction
      if (res.reaction && prevPrimed) {
        const rxBonus = effWeapon.overchargeBonus > 0 ? Math.round(res.reaction.bonusDamage * effWeapon.overchargeBonus) : 0;
        const extraRxHp = rxBonus > 0 ? Math.max(0, res.newHp - rxBonus) : res.newHp;
        if (rxBonus > 0) res.newHp = extraRxHp;
        comboRef.current = { text: res.reaction.name, timer: 1.7 };
        screenShakeRef.current = Math.max(screenShakeRef.current, 0.25);
        pushVfx('nova', enemy.x, enemy.y + 1.2 * enemy.scale, enemy.z, res.reaction.color, 4.4, 0.48);
        stampScorchDecal(enemy.x, enemy.z, 2.2, elementToDecalKind(elem));
        spawnBurst(enemy.x, enemy.y + 1.2 * enemy.scale, enemy.z, res.reaction.color, 14, 9.5);
        combatAudio.playBarrelExplosion();
        eventBus.emit('combat:reaction', {
          enemyId: enemy.id,
          reactionName: res.reaction.name,
          bonusDamage: res.reaction.bonusDamage + rxBonus,
          primedElement: prevPrimed,
          triggerElement: elem,
        });
      }

      if (elem === 'Ice' || effWeapon.hasFrost) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.6 + effWeapon.frostSlowPct * 3.0);
        if (effWeapon.hasFrost && !enemy.primedElement) {
          enemy.primedElement = 'Ice';
          enemy.primedTimer = 5.0;
        }
      }
      let brokeShield = false;
      if ((enemy.shield ?? 0) > 0) {
        enemy.shield = res.newShield;
        if (res.shieldBroken && !enemy.shieldBroken) {
          enemy.shieldBroken = true;
          brokeShield = true;
          shieldBreakFlashRef.current = 0.55;
          hitstopTimerRef.current = 0.042;
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.22);
          combatAudio.playShieldBreakShatter();
          spawnBurst(enemy.x, enemy.y + 1.2 * enemy.scale, enemy.z, '#38bdf8', 18, 10.5);
          pushFloatNum(enemy.x, enemy.y + 2.15 * enemy.scale, enemy.z, 'SHIELD BREAK!', '#38bdf8', true);
          eventBus.emit('combat:shield_break', {
            enemyId: enemy.id,
            enemyName: enemy.name,
            element: elem,
            damage: dmg,
          });
        }
      }
      enemy.hp = res.newHp;
      if (res.staggerMs >= 350 && enemy.kind !== 'boss') {
        enemy.attackTimer = Math.max(enemy.attackTimer, res.staggerMs / 1000);
      }
      pushEnemyHitScale(enemy.id, 0.14);
      raidStatsRef.current.damageDealt += dmg;
      if (isCrit || isStealth) raidStatsRef.current.crits += 1;

      // Subtle knockback impulse
      if (enemy.kind !== 'boss') {
        const kx = enemy.x - playerPosRef.current.x;
        const kz = enemy.z - playerPosRef.current.z;
        const kl = Math.max(0.1, Math.hypot(kx, kz));
        enemy.x += (kx / kl) * 0.45;
        enemy.z += (kz / kl) * 0.45;
      }

      hitMarkerRef.current = 0.24;
      isCritHitRef.current = isCrit || isStealth || isWeakpoint || brokeShield;
      if (isWeakpoint) {
        combatAudio.playWeakpointPing();
      } else if (isStealth) combatAudio.playStealthBackstab();
      else if (!brokeShield) combatAudio.playHitTick(isCrit);

      const hitBlue = !brokeShield && (enemy.shield ?? 0) > 0;
      pushFloatNum(
        enemy.x, enemy.y + 1.75 * enemy.scale, enemy.z,
        isWeakpoint ? `WEAKPOINT ${dmg}!` : isStealth ? `BACKSTAB ${dmg}!` : isCrit ? `${dmg}!` : String(dmg),
        isWeakpoint ? '#fde047' : hitBlue ? '#38bdf8' : isStealth ? '#e879f9' : isCrit ? '#fbbf24' : ELEMENT_COLOR[elem],
        isCrit || isStealth || isWeakpoint || brokeShield,
      );
      spawnBurst(enemy.x, enemy.y + (isWeakpoint ? 1.85 : 1.2) * enemy.scale, enemy.z, isWeakpoint ? '#fde047' : hitBlue ? '#38bdf8' : isCrit ? '#fbbf24' : ELEMENT_COLOR[elem], isWeakpoint ? 14 : isCrit ? 7 : 4, isWeakpoint ? 8.5 : 5.5);

      // Boss Phase 2 (60% HP) & Zero-Rift Sovereign Phase 3 (33% HP) with radial pushback wave!
      const maxPh = getBossMaxPhase(biome.id);
      if (enemy.kind === 'boss' && enemy.hp > 0) {
        const triggerPhase = (nextPh: number, label: string, color: string) => {
          bossPhaseRef.current = nextPh;
          eventBus.emit('boss:phase', { biomeId: biome.id, bossName: enemy.name, phase: nextPh, maxPhase: maxPh, hpRatio: enemy.hp / Math.max(1, enemy.maxHp) });
          enemy.speed *= nextPh === 2 ? 1.28 : 1.18;
          enemy.fireCd *= nextPh === 2 ? 0.78 : 0.82;
          hitstopTimerRef.current = nextPh === 3 ? 0.085 : 0.065;
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.42);
          combatAudio.playBossRoar();
          eventBannerRef.current = { text: `${enemy.name.toUpperCase()} — ${label}`, timer: 3.4 };
          pushVfx('nova', enemy.x, 1.0, enemy.z, color, 16, 0.95);
          // Non-lethal radial pushback impulse on player if close
          const pdx = playerPosRef.current.x - enemy.x;
          const pdz = playerPosRef.current.z - enemy.z;
          const pd = Math.hypot(pdx, pdz);
          if (pd < 18 && pd > 0.1) {
            dashTimerRef.current = Math.max(dashTimerRef.current, 0.28);
            dashUseYRef.current = true;
            dashVelRef.current.x = (pdx / pd) * 20;
            dashVelRef.current.y = 7.5;
            dashVelRef.current.z = (pdz / pd) * 20;
          }
          for (let d = 0; d < 2; d++) {
            enemiesRef.current.push({
              id: `boss_dr_${nextIdRef.current++}`, name: 'Apex Guard Drone', faction: 'Automata', kind: 'drone',
              x: enemy.x + (d === 0 ? -6 : 6), y: 2.6, z: enemy.z + 2, rotY: 0, hp: 110, maxHp: 110,
              speed: 5.0, damage: 12, range: 26, fireCd: 1.4, attackTimer: 0.9,
              primedElement: null, primedTimer: 0, slowTimer: 0, color: '#1e293b', accent: color, scale: 1.2, alive: true,
            });
          }
          dirtyEnemyListRef.current = true;
        };

        if (bossPhaseRef.current === 1 && enemy.hp <= enemy.maxHp * 0.6) {
          triggerPhase(2, 'PHASE II ENRAGED!', '#fb7185');
        } else if (maxPh >= 3 && bossPhaseRef.current === 2 && !bossRuntimeRef.current.phase3Done && enemy.hp <= enemy.maxHp * 0.33) {
          bossRuntimeRef.current.phase3Done = true;
          triggerPhase(3, 'PHASE III SINGULARITY!', '#e879f9');
        }
      }

      if (effWeapon.hasVamp || berserkTimerRef.current > 0) {
        const vampRate = Math.max(effWeapon.vampiricPct, berserkTimerRef.current > 0 ? 0.08 : 0);
        hpRef.current = Math.min(maxHpRef.current, hpRef.current + Math.max(2, Math.round(dmg * vampRate)));
      }

      // Death check BEFORE chaining so dead target cannot re-trigger oddly
      if (enemy.hp <= 0 && enemy.alive) {
        enemy.alive = false;
        killFlashRef.current = 0.45;
        hitstopTimerRef.current = Math.max(hitstopTimerRef.current, enemy.kind === 'boss' ? 0.08 : 0.03);
        killstreakRef.current += 1;
        killstreakTimerRef.current = 5.5;
        raidStatsRef.current.maxStreak = Math.max(raidStatsRef.current.maxStreak, killstreakRef.current);
        const ks = killstreakRef.current;
        killstreakTextRef.current = ks >= 5 ? 'UNSTOPPABLE!' : ks === 4 ? 'RAMPAGE!' : ks === 3 ? 'TRIPLE KILL!' : ks === 2 ? 'DOUBLE KILL!' : '';
        // Raise Raid Director Heat Level!
        heatScoreRef.current += enemy.kind === 'boss' ? 95 : enemy.faction === 'Syndicate' ? 22 : 14;
        const hNow = computeHeatState(heatScoreRef.current);
        if (hNow.level > peakHeatRef.current) {
          peakHeatRef.current = hNow.level;
          eventBannerRef.current = { text: `HEAT LEVEL ${hNow.level} — ${hNow.label}!`, timer: 2.8 };
          combatAudio.playEnemyTelegraph();
        }
        combatAudio.playKillConfirm(ks);
        screenShakeRef.current = Math.max(screenShakeRef.current, enemy.kind === 'boss' ? 0.55 : 0.16);
        spawnBurst(enemy.x, enemy.y + 1.2 * enemy.scale, enemy.z, enemy.accent, enemy.kind === 'boss' ? 30 : 14, 10);
        eventBus.emit('combat:enemy_kill', { enemyId: enemy.id, enemyName: enemy.name, kind: enemy.kind, faction: enemy.faction, isBoss: enemy.kind === 'boss', biomeId: biome.id, streak: ks, heatLevel: hNow.level });
        cbRef.current.onEnemyKilled(enemy);

        const heatBoost = 1 + (hNow.level - 1) * 0.12;
        const lootMult =
          (activeMutators.includes('double_loot') ? 2 : 1) *
          DIFFICULTY_MODS[difficulty].lootMult *
          (cbRef.current.saveData.companion === 'Crystal Fox' ? 1.25 : 1) *
          trophyPerks.lootMult *
          heatBoost;
        spawnLootPop({
          id: `drop_${nextIdRef.current++}`, kind: 'credits',
          label: `${Math.round((enemy.kind === 'boss' ? 500 : 75) * lootMult)} CR`,
          amount: Math.round((enemy.kind === 'boss' ? 500 : 75) * lootMult),
          rarity: enemy.kind === 'boss' ? 'Rift-Mythic' : hNow.level >= 4 ? 'Epic' : 'Uncommon',
          x: enemy.x, y: enemy.y + 0.7, z: enemy.z, collected: false,
        });
        if (enemy.kind === 'boss' || Math.random() < 0.45) {
          const isMed = Math.random() < 0.55;
          spawnLootPop({
            id: `orb_${nextIdRef.current++}`,
            kind: isMed ? 'medkit' : 'shield',
            label: isMed ? '+34 HP' : '+34 SHD',
            amount: 34,
            rarity: isMed ? 'Uncommon' : 'Rare',
            x: enemy.x + 0.65, y: enemy.y + 0.75, z: enemy.z + 0.4, collected: false,
          });
        }
        if (hNow.level >= 4 && Math.random() < 0.45 && enemy.kind !== 'boss') {
          const rareMat: MaterialId = hNow.level === 5 ? 'Aether Shard' : 'Titanium';
          spawnLootPop({
            id: `hmat_${nextIdRef.current++}`, kind: 'material', material: rareMat,
            label: rareMat, amount: 1, rarity: MATERIALS[rareMat].rarity,
            x: enemy.x - 0.55, y: enemy.y + 0.75, z: enemy.z + 0.4, collected: false,
          });
        }
        if (enemy.kind === 'boss') {
          const bSig = getBossSignature(biome.id);
          spawnLootPop({
            id: `core_${nextIdRef.current++}`, kind: 'material', material: 'Rift Core', label: 'Rift Core',
            amount: 2, rarity: 'Rift-Mythic', x: enemy.x + 1.4, y: enemy.y + 0.7, z: enemy.z, collected: false,
          });
          spawnLootPop({
            id: `relic_boss_${nextIdRef.current++}`, kind: 'relic',
            label: bSig.trophyName, amount: Math.round(bSig.trophyValue * lootMult), rarity: 'Rift-Mythic',
            x: enemy.x - 1.2, y: enemy.y + 0.9, z: enemy.z, collected: false,
          });
          raidStatsRef.current.bossDefeated = true;
          hasDataCoreRef.current = true;
          eventBannerRef.current = { text: `${enemy.name.toUpperCase()} DEFEATED — ${bSig.trophyName.toUpperCase()} DROPPED!`, timer: 4.4 };
        }
        dirtyEnemyListRef.current = true;
      }

      // Chain Lightning routed cleanly through applyDamageToEnemy with allowChain=false! (1/2/3 jumps!)
      if (allowChain && effWeapon.hasChain) {
        let prevX = enemy.x;
        let prevY = enemy.y + 1.3;
        let prevZ = enemy.z;
        const visited = new Set<string>([enemy.id]);
        for (let jump = 0; jump < Math.max(1, effWeapon.chainJumps); jump++) {
          const other = enemiesRef.current.find(
            (o) => o.alive && !visited.has(o.id) && Math.hypot(o.x - prevX, o.z - prevZ) < 12,
          );
          if (!other) break;
          visited.add(other.id);
          spawnTracer(prevX, prevY, prevZ, other.x, other.y + 1.3, other.z, '#facc15');
          applyDamageToEnemy(other, Math.round(dmg * effWeapon.chainDmgMult), 'Shock', false, false, false);
          prevX = other.x;
          prevY = other.y + 1.3;
          prevZ = other.z;
        }
      }
    },
    [activeMutators, armorStats.critStealthMult, biome.id, difficulty, effWeapon.chainDmgMult, effWeapon.chainJumps, effWeapon.frostSlowPct, effWeapon.hasChain, effWeapon.hasFrost, effWeapon.hasVamp, effWeapon.overchargeBonus, effWeapon.temperCritBonus, effWeapon.vampiricPct, pushEnemyHitScale, pushFloatNum, pushVfx, spawnBurst, spawnLootPop, spawnTracer, trophyPerks.critBonus, trophyPerks.dmgMult, trophyPerks.lootMult],
  );

  const detonateBarrel = useCallback(
    (barrel: BarrelItem) => {
      if (!barrel.alive) return;
      barrel.alive = false;
      heatScoreRef.current += 8;
      raidStatsRef.current.barrelsDetonated += 1;
      combatAudio.playBarrelExplosion();
      screenShakeRef.current = Math.max(screenShakeRef.current, 0.38);
      stampScorchDecal(barrel.x, barrel.z, 3.6, 'crater');
      pushVfx('nova', barrel.x, 0.6, barrel.z, '#f97316', 10, 0.55);
      spawnBurst(barrel.x, 1.0, barrel.z, '#f97316', 22, 12);
      // Spatial grid AoE query (complete enemy loop before chaining to avoid buffer re-entrancy!)
      const near = enemiesGridRef.current.queryRadius(barrel.x, barrel.z, 10.5, enemyQueryBufRef.current);
      for (let i = 0; i < near.length; i++) {
        const e = near[i];
        if (e.alive) applyDamageToEnemy(e, 145, 'Fire', true);
      }
      damageSalvageInRadius(barrel.x, barrel.z, 10.5, 95);
      // Chain reaction!
      for (const other of barrelsRef.current) {
        if (other.alive && Math.hypot(other.x - barrel.x, other.z - barrel.z) < 8.5) {
          detonateBarrel(other);
        }
      }
    },
    [applyDamageToEnemy, damageSalvageInRadius, pushVfx, spawnBurst, stampScorchDecal],
  );

  const castAbility = useCallback(
    (slot: AbilitySlot) => {
      const abId = cbRef.current.saveData.equippedAbilities[slot];
      const ab: AbilityDef | undefined = ABILITIES.find((a) => a.id === abId);
      if (!ab || abilityCdRef.current[slot] > 0) return;
      abilityCdRef.current[slot] = ab.cooldown * armorStats.cooldownMult;
      const p = playerPosRef.current;
      camera.getWorldDirection(_forward);
      _forward.normalize();
      gameAudio.playPowerupChime();

      if (slot === 'movement') {
        const body = bodyRef.current;
        if (ab.id === 'chrono_rewind' && safeHistoryRef.current.length > 0) {
          const snap = safeHistoryRef.current[0];
          dashTimerRef.current = 0; dashUseYRef.current = false;
          if (body && isBodyAlive(body)) {
            body.setTranslation({ x: snap.x, y: snap.y + 0.3, z: snap.z }, true);
            body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          }
          hpRef.current = Math.min(maxHpRef.current, Math.max(hpRef.current, snap.hp));
          pushVfx('ring', p.x, p.y + 1, p.z, ab.color, 3.5, 0.5);
        } else if (ab.id === 'shadow_step' && body && isBodyAlive(body)) {
          // Teleport behind nearest aimed enemy within 22m + 3s crit buff!
          let target: EnemyEntity | null = null;
          let bestScore = -1;
          for (const e of enemiesRef.current) {
            if (!e.alive) continue;
            const dx = e.x - p.x; const dz = e.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 24 || d < 1.2) continue;
            const dot = (dx * _forward.x + dz * _forward.z) / d;
            if (dot > 0.5 && dot > bestScore) { bestScore = dot; target = e; }
          }
          if (target) {
            const awayX = target.x - p.x; const awayZ = target.z - p.z;
            const al = Math.max(0.1, Math.hypot(awayX, awayZ));
            const tx = THREE.MathUtils.clamp(target.x + (awayX / al) * 2.6, -MAP_HALF + 3, MAP_HALF - 3);
            const tz = THREE.MathUtils.clamp(target.z + (awayZ / al) * 2.6, -MAP_HALF + 3, MAP_HALF - 3);
            body.setTranslation({ x: tx, y: Math.max(0.35, target.y + 0.3), z: tz }, true);
            body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            yawRef.current = Math.atan2(-(target.x - tx), -(target.z - tz));
            critBuffTimerRef.current = 3.0;
            speedLinesRef.current = 0.85;
            pushVfx('dome', tx, target.y + 0.8, tz, ab.color, 3.2, 0.45);
            combatAudio.playStealthBackstab();
          } else {
            // Fallback forward blink if no enemy in sightline
            dashTimerRef.current = 0.24; dashUseYRef.current = false; speedLinesRef.current = 0.7;
            const hLen = Math.hypot(_forward.x, _forward.z);
            dashVelRef.current.x = (hLen > 0.05 ? _forward.x / hLen : -Math.sin(yawRef.current)) * 30;
            dashVelRef.current.z = (hLen > 0.05 ? _forward.z / hLen : -Math.cos(yawRef.current)) * 30;
            critBuffTimerRef.current = 2.0;
          }
        } else if (body && isBodyAlive(body)) {
          const isHover = ab.id === 'exo_hover';
          const isGrapple = ab.id === 'grapple_surge';
          const isWallDash = ab.id === 'wall_dash';
          const boost = isWallDash ? 34 : isHover ? 15 : isGrapple ? 25 : 28;
          const boostY = isWallDash ? 2.4 : isHover ? 11.5 : isGrapple ? 8.5 : 4.2;
          const hLen = Math.hypot(_forward.x, _forward.z);
          const dirX = hLen > 0.05 ? _forward.x / hLen : -Math.sin(yawRef.current);
          const dirZ = hLen > 0.05 ? _forward.z / hLen : -Math.cos(yawRef.current);
          dashTimerRef.current = isHover ? 0.55 : isGrapple ? 0.34 : isWallDash ? 0.28 : 0.22;
          dashUseYRef.current = isHover;
          dashVelRef.current.x = dirX * boost;
          dashVelRef.current.y = boostY;
          dashVelRef.current.z = dirZ * boost;
          if (isWallDash) speedLinesRef.current = 1.0;
          body.setLinvel(toVec3({ x: dashVelRef.current.x, y: boostY, z: dashVelRef.current.z }), true);
          pushVfx('ring', p.x, p.y + 0.5, p.z, ab.color, 2.8, 0.4);
        }
      } else if (slot === 'tactical') {
        const tx = p.x + _forward.x * 10;
        const tz = p.z + _forward.z * 10;
        if (ab.id === 'aegis_dome') {
          shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + 60);
          pushVfx('dome', p.x, p.y, p.z, ab.color, 5.5, 2.4);
          gameAudio.playShieldBlock();
        } else if (ab.id === 'parry_deflect') {
          parryTimerRef.current = 0.55;
          pushVfx('dome', p.x, p.y + 0.8, p.z, ab.color, 2.8, 0.55);
          gameAudio.playShieldBlock();
          // Stagger nearby rushers immediately via spatial grid
          const near = enemiesGridRef.current.queryRadius(p.x, p.z, 5.5, enemyQueryBufRef.current);
          for (let i = 0; i < near.length; i++) {
            const e = near[i];
            if (!e.alive || e.kind === 'boss') continue;
            const dx = e.x - p.x; const dz = e.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d < 5.5) {
              e.x += (dx / Math.max(0.1, d)) * 4.5;
              e.z += (dz / Math.max(0.1, d)) * 4.5;
              e.slowTimer = 2.0;
              e.attackTimer = 1.8;
            }
          }
        } else if (ab.id === 'bullet_time') {
          bulletTimeTimerRef.current = 4.0;
          pushVfx('dome', p.x, p.y + 1, p.z, '#38bdf8', 22, 0.9);
          combatAudio.playEnemyTelegraph();
        } else if (ab.id === 'holo_decoy') {
          const dX = p.x + _forward.x * 7; const dZ = p.z + _forward.z * 7;
          holoDecoysRef.current.push({ id: nextIdRef.current++, x: dX, z: dZ, life: 6.0 });
          dirtyTempWorldRef.current = true;
          pushVfx('ring', dX, 0.4, dZ, '#22d3ee', 4.5, 0.6);
        } else if (ab.id === 'cryo_wall') {
          const wx = p.x + _forward.x * 5.2; const wz = p.z + _forward.z * 5.2;
          const wy = getSupportHeight(wx, p.y, wz, placedBuildsRef.current);
          cryoWallsRef.current.push({ id: nextIdRef.current++, x: wx, y: wy, z: wz, rotY: yawRef.current, life: 7.0 });
          dirtyTempWorldRef.current = true;
          combatAudio.playBuildSnap();
          const nearCryo = enemiesGridRef.current.queryRadius(wx, wz, 6.5, enemyQueryBufRef.current);
          for (let i = 0; i < nearCryo.length; i++) {
            const e = nearCryo[i];
            if (!e.alive) continue;
            e.slowTimer = 4.0; e.primedElement = 'Ice'; e.primedTimer = 5.0;
          }
        } else if (ab.id === 'micro_missiles') {
          const visTargets = enemiesRef.current.filter((e) => e.alive && Math.hypot(e.x - p.x, e.z - p.z) < 68);
          for (let mi = 0; mi < 6; mi++) {
            const tgt = visTargets.length > 0 ? visTargets[mi % visTargets.length] : null;
            const spread = (mi - 2.5) * 0.22;
            const ang = yawRef.current + spread;
            spawnExtraProj({
              kind: 'rocket',
              x: p.x + Math.sin(ang) * 0.6, y: p.y + 1.8 + (mi % 2) * 0.35, z: p.z - Math.cos(ang) * 0.6,
              vx: -Math.sin(ang) * 18, vy: 5 + (mi % 3) * 1.4, vz: -Math.cos(ang) * 18,
              dmg: 52, elem: 'Fire', color: '#fb923c', life: 3.4, bounces: 0,
              targetId: tgt?.id ?? null, stuckEnemyId: null,
            });
          }
          combatAudio.playWeaponFire('Launcher');
        } else if (ab.id === 'kinetic_lift') {
          if (telekinesisRef.current) {
            // Hurl currently grabbed target!
            const tk = telekinesisRef.current;
            telekinesisRef.current = null;
            const hx = p.x + _forward.x * 16; const hz = p.z + _forward.z * 16;
            if (tk.kind === 'barrel') {
              const bar = barrelsRef.current.find((b) => b.id === tk.id);
              if (bar && bar.alive) { bar.x = hx; bar.z = hz; detonateBarrel(bar); }
            } else {
              const en = enemiesRef.current.find((e) => e.id === tk.id);
              if (en && en.alive) {
                en.x = hx; en.y = en.kind === 'drone' ? 2.4 : 0; en.z = hz;
                applyDamageToEnemy(en, 115, 'Void', true);
                pushVfx('nova', hx, 0.8, hz, '#a78bfa', 7.5, 0.55);
                const nearLift = enemiesGridRef.current.queryRadius(hx, hz, 7.5, enemyQueryBufRef.current);
                for (let i = 0; i < nearLift.length; i++) {
                  const other = nearLift[i];
                  if (other.alive && other.id !== en.id) {
                    applyDamageToEnemy(other, 65, 'Void');
                  }
                }
              }
            }
            combatAudio.playBarrelExplosion();
          } else {
            // Grab nearest barrel or enemy within 18m!
            let foundBar = barrelsRef.current.find((b) => b.alive && Math.hypot(b.x - p.x, b.z - p.z) < 18);
            if (foundBar) {
              telekinesisRef.current = { kind: 'barrel', id: foundBar.id, label: 'FUEL DRUM — [Q]/[LMB] HURL', timer: 1.65 };
              pushVfx('ring', foundBar.x, 1.0, foundBar.z, '#a78bfa', 2.4, 0.4);
            } else {
              const foundEn = enemiesGridRef.current.queryNearest(p.x, p.z, 18, (e) => e.alive && e.kind !== 'boss');
              if (foundEn) {
                telekinesisRef.current = { kind: 'enemy', id: foundEn.id, label: `${foundEn.name} — [Q] HURL`, timer: 1.65 };
                pushVfx('ring', foundEn.x, 1.2, foundEn.z, '#a78bfa', 2.6, 0.4);
              } else {
                // Kinetic shockwave fallback if nothing grab-able nearby
                pushVfx('nova', tx, 1.0, tz, ab.color, 7.5, 0.55);
                const nearKin = enemiesGridRef.current.queryRadius(tx, tz, 8, enemyQueryBufRef.current);
                for (let i = 0; i < nearKin.length; i++) {
                  if (nearKin[i].alive) applyDamageToEnemy(nearKin[i], 60, 'Void');
                }
              }
            }
          }
        } else {
          pushVfx('nova', tx, 1.0, tz, ab.color, 8.5, 0.6);
          const nearTac = enemiesGridRef.current.queryRadius(tx, tz, 10, enemyQueryBufRef.current);
          for (let i = 0; i < nearTac.length; i++) {
            const e = nearTac[i];
            if (!e.alive) continue;
            applyDamageToEnemy(e, 78, ab.element);
            if (ab.id === 'void_vortex') {
              e.x = THREE.MathUtils.lerp(e.x, tx, 0.55);
              e.z = THREE.MathUtils.lerp(e.z, tz, 0.55);
            }
          }
        }
      } else if (slot === 'utility') {
        if (ab.id === 'cloak_field') {
          cloakTimerRef.current = 6.5;
          pushVfx('dome', p.x, p.y, p.z, ab.color, 2.4, 0.8);
        } else if (ab.id === 'loot_magnet') {
          lootMagnetTimerRef.current = 3.5;
          vaultPingTimerRef.current = 10.0;
          pushVfx('ring', p.x, p.y + 0.6, p.z, '#c084fc', 24, 0.85);
          cbRef.current.onPromptEvent({ type: 'toast', text: 'Loot Magnet active — Nearest vault pinged!' });
        } else if (ab.id === 'jump_pad_deploy') {
          const placed: PlacedBuild = {
            id: `jpad_dep_${nextIdRef.current++}`, type: 'teleporter', theme: cbRef.current.selectedBuildTheme,
            x: p.x, y: getSupportHeight(p.x, p.y, p.z, placedBuildsRef.current), z: p.z, rotY: 0, hp: 180, maxHp: 180,
          };
          placedBuildsRef.current.push(placed);
          setPlacedBuildsState([...placedBuildsRef.current]);
          combatAudio.playBuildSnap();
          const body = bodyRef.current;
          if (body && isBodyAlive(body)) body.setLinvel(toVec3({ x: 0, y: 15.5, z: 0 }), true);
        } else if (ab.id === 'hack_pulse') {
          pushVfx('ring', p.x, p.y + 0.8, p.z, '#4ade80', 22, 0.85);
          let converted = false;
          const nearHack = enemiesGridRef.current.queryRadius(p.x, p.z, 22, enemyQueryBufRef.current);
          for (let i = 0; i < nearHack.length; i++) {
            const e = nearHack[i];
            if (!e.alive) continue;
            if (e.faction === 'Automata' || e.kind === 'drone') {
              e.slowTimer = 5.0; e.attackTimer = 5.0;
            }
            if (!converted && e.kind !== 'boss') {
              converted = true;
              hackedAllyRef.current = { id: e.id, timer: 12.0, fireCd: 0.4 };
              cbRef.current.onPromptEvent({ type: 'toast', text: `${e.name} hacked! Friendly for 12s!` });
            }
          }
        } else if (ab.id === 'auto_turret') {
          const tx = Math.round((p.x + _forward.x * 3) / 2) * 2;
          const tz = Math.round((p.z + _forward.z * 3) / 2) * 2;
          const ty = getSupportHeight(tx, p.y, tz, placedBuildsRef.current);
          const placed: PlacedBuild = {
            id: `turret_${nextIdRef.current++}`, type: 'turret', theme: cbRef.current.selectedBuildTheme,
            x: tx, y: ty, z: tz, rotY: yawRef.current, hp: 150, maxHp: 150,
          };
          placedBuildsRef.current.push(placed);
          setPlacedBuildsState([...placedBuildsRef.current]);
          combatAudio.playBuildSnap();
        } else {
          buffRef.current = { type: 'speed', timer: 7.5 };
          pushVfx('ring', p.x, p.y + 0.6, p.z, ab.color, 18, 0.75);
          if (ab.id === 'emp_blast') {
            const nearEmp = enemiesGridRef.current.queryRadius(p.x, p.z, 18, enemyQueryBufRef.current);
            for (let i = 0; i < nearEmp.length; i++) {
              const e = nearEmp[i];
              if (e.alive) { e.slowTimer = 4.5; applyDamageToEnemy(e, 56, 'Shock'); }
            }
          }
        }
      } else if (slot === 'ultimate') {
        screenShakeRef.current = Math.max(screenShakeRef.current, 0.36);
        if (ab.id === 'time_stop') {
          timeStopTimerRef.current = 5.5;
          pushVfx('dome', p.x, p.y, p.z, ab.color, 26, 1.3);
        } else if (ab.id === 'berserk_fury') {
          berserkTimerRef.current = 7.5; ammoRef.current = effWeapon.magSize;
          pushVfx('ring', p.x, p.y + 0.8, p.z, ab.color, 5.5, 0.8);
        } else if (ab.id === 'mech_drop') {
          mechTimerRef.current = 22.0;
          mechShieldRef.current = 180;
          setMechActiveState(true);
          pushVfx('nova', p.x, 0.6, p.z, '#fbbf24', 10, 0.8);
          combatAudio.playBossRoar();
          eventBannerRef.current = { text: 'ARMORED WALKER ONLINE — LMB MINIGUN / RMB ROCKETS', timer: 3.4 };
        } else if (ab.id === 'phantom_blade') {
          phantomTimerRef.current = 6.0;
          speedLinesRef.current = 0.8;
          pushVfx('ring', p.x, p.y + 1.0, p.z, '#e879f9', 6.0, 0.75);
          combatAudio.playStealthBackstab();
          eventBannerRef.current = { text: 'PHANTOM BLADE OVERDRIVE — 6s!', timer: 2.5 };
        } else if (ab.id === 'gravity_well') {
          const gx = p.x + _forward.x * 16; const gz = p.z + _forward.z * 16;
          gravityWellsRef.current.push({ id: nextIdRef.current++, x: gx, y: 2.6, z: gz, life: 4.0 });
          dirtyTempWorldRef.current = true;
          combatAudio.playBossRoar();
        } else {
          const tx = ab.id === 'orbital_strike' ? p.x + _forward.x * 16 : p.x;
          const tz = ab.id === 'orbital_strike' ? p.z + _forward.z * 16 : p.z;
          pushVfx(ab.id === 'orbital_strike' ? 'beam' : 'nova', tx, 0.2, tz, ab.color, 13, 1.15);
          stampScorchDecal(tx, tz, 4.8, ab.id === 'orbital_strike' ? 'crater' : elementToDecalKind(ab.element));
          combatAudio.playBarrelExplosion();
          const nearUlt = enemiesGridRef.current.queryRadius(tx, tz, 14, enemyQueryBufRef.current);
          for (let i = 0; i < nearUlt.length; i++) {
            const e = nearUlt[i];
            if (e.alive) applyDamageToEnemy(e, 225, ab.element, true);
          }
          damageSalvageInRadius(tx, tz, 14, 140);
        }
      }
      comboRef.current = { text: `${ab.name.toUpperCase()}!`, timer: 1.25 };
    },
    [applyDamageToEnemy, armorStats.cooldownMult, camera, damageSalvageInRadius, detonateBarrel, effWeapon.magSize, pushVfx, spawnExtraProj, stampScorchDecal],
  );

  const fireOrHarvest = useCallback(() => {
    const p = playerPosRef.current;
    camera.getWorldDirection(_forward);
    _forward.normalize();

    if (cbRef.current.buildMode) {
      const subTool = cbRef.current.buildSubTool ?? 'place';

      // === BLUEPRINT CAPTURE SUB-TOOL ===
      if (subTool === 'capture') {
        const targetBuild = findDismantleTarget(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 28, placedBuildsRef.current,
        );
        if (!targetBuild) {
          gameAudio.playErrorBuzz();
          cbRef.current.onPromptEvent({ type: 'toast', text: 'Aim at a placed structure to capture!' });
          return;
        }
        const customCount = cbRef.current.saveData.customBlueprints?.length ?? 0;
        const captured = captureConnectedBlueprint(
          placedBuildsRef.current,
          targetBuild.id,
          `Outpost #${customCount + 1}`,
          MAX_BLUEPRINT_PIECES,
        );
        if (!captured) {
          gameAudio.playErrorBuzz();
          return;
        }
        cbRef.current.onBlueprintCaptured?.(captured);
        eventBus.emit('blueprint:captured', {
          id: captured.id,
          name: captured.name,
          pieceCount: captured.pieceCount,
          footprint: captured.footprint,
          isCitadel: cbRef.current.isCitadel,
        });
        spawnBurst(targetBuild.x, targetBuild.y + 1.2, targetBuild.z, '#fbbf24', 14, 7);
        combatAudio.playBlueprintCapture();
        return;
      }

      // === BLUEPRINT GHOST STAMP SUB-TOOL ===
      if (subTool === 'stamp') {
        const bp = cbRef.current.activeBlueprint;
        if (!bp) {
          cbRef.current.onOpenBlueprintModal?.();
          return;
        }
        const fwdX = -Math.sin(yawRef.current);
        const fwdZ = -Math.cos(yawRef.current);
        const [ox, oz] = snapBlueprintOrigin(p.x + fwdX * 12, p.z + fwdZ * 12, BUILD_GRID);
        const res = stampBlueprint(
          bp,
          { x: ox, y: 0, z: oz },
          buildRotRef.current,
          placedBuildsRef.current,
          cbRef.current.saveData.stash,
          cbRef.current.isCitadel,
          () => `bp_bld_${nextIdRef.current++}`,
        );
        if (!res.ok) {
          gameAudio.playErrorBuzz();
          cbRef.current.onPromptEvent({ type: 'toast', text: res.reason ?? 'Cannot stamp blueprint here!' });
          return;
        }
        placedBuildsRef.current.push(...res.placed);
        setPlacedBuildsState([...placedBuildsRef.current]);
        raidStatsRef.current.buildsPlaced = (raidStatsRef.current.buildsPlaced ?? 0) + res.placed.length;
        cbRef.current.onBlueprintStamped?.(bp, res.placed, res.costPaid);
        eventBus.emit('blueprint:stamped', {
          id: bp.id,
          name: bp.name,
          pieceCount: res.placed.length,
          x: ox,
          y: 0,
          z: oz,
          isCitadel: cbRef.current.isCitadel,
        });
        for (let i = 0; i < Math.min(8, res.placed.length); i++) {
          const pc = res.placed[i];
          spawnBurst(pc.x, pc.y + 1.0, pc.z, BUILD_THEMES[pc.theme].accent, 7, 5.5);
        }
        combatAudio.playBlueprintStamp();
        return;
      }

      // === UPGRADE / REPAIR / REPAINT SUB-TOOL ===
      if (subTool === 'upgrade') {
        const targetBuild = findDismantleTarget(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 22, placedBuildsRef.current,
        );
        if (!targetBuild) {
          gameAudio.playErrorBuzz();
          return;
        }
        const res = upgradeOrRepairBuild(
          placedBuildsRef.current,
          targetBuild.id,
          cbRef.current.selectedBuildTheme,
          cbRef.current.saveData.stash,
          cbRef.current.isCitadel,
        );
        if (!res.ok || !res.updated || res.action === 'none') {
          gameAudio.playErrorBuzz();
          cbRef.current.onPromptEvent({ type: 'toast', text: res.reason ?? 'Cannot upgrade or repair!' });
          return;
        }
        placedBuildsRef.current = res.builds;
        setPlacedBuildsState([...res.builds]);
        cbRef.current.onBuildUpgraded?.(res.updated, res.costPaid, res.action, cbRef.current.isCitadel);
        eventBus.emit('build:upgraded', {
          buildId: res.updated.id,
          type: res.updated.type,
          fromTheme: res.previousTheme ?? res.updated.theme,
          toTheme: res.updated.theme,
          action: res.action,
          newMaxHp: res.updated.maxHp,
          isCitadel: cbRef.current.isCitadel,
        });
        spawnBurst(
          res.updated.x,
          res.updated.y + 1.1,
          res.updated.z,
          res.action === 'repair' ? '#34d399' : BUILD_THEMES[res.updated.theme].accent,
          14,
          6.5,
        );
        combatAudio.playBuildUpgrade(res.action);
        return;
      }

      // === DISMANTLE SUB-TOOL (LMB) ===
      if (subTool === 'dismantle') {
        const targetBuild = findDismantleTarget(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 22, placedBuildsRef.current,
        );
        if (targetBuild && targetBuild.id !== activeSkiffIdRef.current && targetBuild.id !== 'hub_skiff' && targetBuild.id !== 'starter_skiff' && !contraptionAssemblyRef.current?.partIds.includes(targetBuild.id)) {
          const ratio = cbRef.current.isCitadel ? 1.0 : 0.75;
          const col = resolveCascadeCollapse(placedBuildsRef.current, targetBuild.id, ratio);
          if (col.removed) {
            placedBuildsRef.current = col.remaining;
            setPlacedBuildsState([...col.remaining]);
            const removedIds = [col.removed.id, ...col.collapsed.map((c) => c.id)];
            if (ziplineRef.current && (removedIds.includes(ziplineRef.current.fromId) || removedIds.includes(ziplineRef.current.toId))) {
              ziplineRef.current = null;
            }
            cbRef.current.onBuildRefund?.(col.totalRefund, removedIds, cbRef.current.isCitadel);
            const refundCount = Object.values(col.totalRefund).reduce((a, b) => a + (b ?? 0), 0);
            spawnBurst(col.removed.x, col.removed.y + 1.0, col.removed.z, '#fbbf24', 12, 6.2);
            eventBus.emit('build:dismantled', {
              buildId: col.removed.id,
              type: col.removed.type,
              isCitadel: cbRef.current.isCitadel,
              collapsedCount: col.collapsed.length,
              refundCount,
            });
            if (col.collapsed.length > 0) {
              combatAudio.playCascadeCollapse();
              screenShakeRef.current = Math.max(screenShakeRef.current, 0.28);
              for (let ci = 0; ci < col.collapsed.length; ci++) {
                const cb = col.collapsed[ci];
                spawnBurst(cb.x, cb.y + 1.0, cb.z, '#f97316', 14, 8.5);
              }
              eventBus.emit('build:collapsed', {
                rootBuildId: col.removed.id,
                collapsedCount: col.collapsed.length,
                biomeId: biome.id,
              });
              pushFloatNum(col.removed.x, col.removed.y + 2.2, col.removed.z, `CASCADE ×${col.collapsed.length}!`, '#fb923c', true);
            } else {
              combatAudio.playBuildDismantle();
            }
          }
        }
        return;
      }

      // === PLACE SUB-TOOL (default) ===
      const pieceDef = BUILD_PIECE_MAP.get(cbRef.current.selectedBuildPiece) ?? BUILD_PIECES[0];
      const fwdX = -Math.sin(yawRef.current);
      const fwdZ = -Math.cos(yawRef.current);
      const snap = computeBuildSnap(p.x, p.y, p.z, fwdX, fwdZ, yawRef.current, cbRef.current.selectedBuildPiece, buildRotRef.current, placedBuildsRef.current);
      if (!snap.valid) {
        gameAudio.playErrorBuzz();
        cbRef.current.onPromptEvent({ type: 'toast', text: snap.invalidReason ?? 'Cannot place here!' });
        return;
      }
      const canAfford = cbRef.current.isCitadel || Object.entries(pieceDef.cost).every(
        ([mat, need]) => (cbRef.current.saveData.stash[mat as MaterialId] ?? 0) >= (need ?? 0),
      );
      if (!canAfford) {
        gameAudio.playErrorBuzz();
        cbRef.current.onPromptEvent({ type: 'toast', text: 'Not enough materials!' });
        return;
      }
      const pieceMaxHp = computePieceMaxHp(cbRef.current.selectedBuildPiece, cbRef.current.selectedBuildTheme);
      const placed: PlacedBuild = {
        id: `build_${nextIdRef.current++}`, type: cbRef.current.selectedBuildPiece,
        theme: cbRef.current.selectedBuildTheme, x: snap.x, y: snap.y, z: snap.z, rotY: snap.rotY, hp: pieceMaxHp, maxHp: pieceMaxHp,
      };
      placedBuildsRef.current.push(placed);
      setPlacedBuildsState([...placedBuildsRef.current]);
      raidStatsRef.current.buildsPlaced = (raidStatsRef.current.buildsPlaced ?? 0) + 1;
      cbRef.current.onBuildPlaced(placed, cbRef.current.isCitadel ? {} : pieceDef.cost);
      spawnBurst(snap.x, snap.y + 1, snap.z, snap.supportLevel >= MAX_SUPPORT_HOPS ? '#fbbf24' : BUILD_THEMES[cbRef.current.selectedBuildTheme].accent, 8, 4.5);
      combatAudio.playBuildSnap();
      return;
    }

    if (inContraptionRef.current) return;

    // If piloting the Hover-Skiff, LMB fires twin hull-mounted energy repeater cannons!
    if (inVehicleRef.current) {
      skiffSideRef.current *= -1;
      muzzleFlashRef.current = 0.05;
      screenShakeRef.current = Math.max(screenShakeRef.current, 0.045);
      combatAudio.playWeaponFire('Energy');
      _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const sx = camera.position.x + _forward.x * 2.1 + _right.x * (1.18 * skiffSideRef.current);
      const sy = camera.position.y - 0.58;
      const sz = camera.position.z + _forward.z * 2.1 + _right.z * (1.18 * skiffSideRef.current);
      const wallMax = getLineOfSightMaxDist(
        camera.position.x, camera.position.y, camera.position.z,
        _forward.x, _forward.y, _forward.z, 130, worldData.buildings, placedBuildsRef.current,
      );
      if (lootDroneAliveRef.current) {
        _vecB.set(lootDronePosRef.current.x - camera.position.x, lootDronePosRef.current.y - camera.position.y, lootDronePosRef.current.z - camera.position.z);
        const dd = _vecB.length();
        if (dd < wallMax && _forward.dot(_vecB.divideScalar(Math.max(0.01, dd))) > 0.96) {
          lootDroneHpRef.current -= 38;
          hitMarkerRef.current = 0.2;
          spawnTracer(sx, sy, sz, lootDronePosRef.current.x, lootDronePosRef.current.y, lootDronePosRef.current.z, '#38bdf8');
          if (lootDroneHpRef.current <= 0) {
            lootDroneAliveRef.current = false; raidStatsRef.current.dronesShot += 1;
            combatAudio.playBarrelExplosion();
            eventBannerRef.current = { text: 'LOOT DRONE DOWN — MYTHIC CACHE DROPPED!', timer: 3.2 };
            spawnLootPop({ id: `ldr_${nextIdRef.current++}`, kind: 'credits', label: '320 CR', amount: 320, rarity: 'Legendary', x: lootDronePosRef.current.x, y: 1.5, z: lootDronePosRef.current.z, collected: false });
          }
          return;
        }
      }
      for (const bar of barrelsRef.current) {
        if (!bar.alive) continue;
        _vecB.set(bar.x - camera.position.x, 0.85 - camera.position.y, bar.z - camera.position.z);
        const bd = _vecB.length();
        if (bd < wallMax && _forward.dot(_vecB.divideScalar(Math.max(0.1, bd))) > 0.965) {
          bar.hp -= 40; spawnTracer(sx, sy, sz, bar.x, 0.85, bar.z, '#38bdf8');
          if (bar.hp <= 0) detonateBarrel(bar);
          return;
        }
      }
      let hitE: EnemyEntity | null = null; let bestD = wallMax;
      for (const e of enemiesRef.current) {
        if (!e.alive) continue;
        _vecB.set(e.x - camera.position.x, e.y + 1.1 * e.scale - camera.position.y, e.z - camera.position.z);
        const d = _vecB.length();
        if (d < bestD && _forward.dot(_vecB.divideScalar(Math.max(0.01, d))) > 0.955) { bestD = d; hitE = e; }
      }
      if (hitE) {
        spawnTracer(sx, sy, sz, hitE.x, hitE.y + 1.1 * hitE.scale, hitE.z, '#38bdf8');
        applyDamageToEnemy(hitE, 38, 'Shock', Math.random() < 0.22);
      } else {
        const endD = Math.min(wallMax, 68);
        spawnTracer(sx, sy, sz, camera.position.x + _forward.x * endD, camera.position.y + _forward.y * endD, camera.position.z + _forward.z * endD, '#38bdf8');
        if (wallMax < 130) spawnBurst(camera.position.x + _forward.x * wallMax, camera.position.y + _forward.y * wallMax, camera.position.z + _forward.z * wallMax, '#38bdf8', 3, 4);
      }
      return;
    }

    // If piloting Heavy Armored Walker (mech_drop), LMB fires twin rotary miniguns!
    if (mechTimerRef.current > 0) {
      akimboSideRef.current *= -1;
      recoilRef.current = Math.min(1, recoilRef.current + 0.25);
      muzzleFlashRef.current = 0.05;
      screenShakeRef.current = Math.max(screenShakeRef.current, 0.05);
      combatAudio.playWeaponFire('LMG');
      _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const sx = camera.position.x + _forward.x * 0.9 + _right.x * (0.48 * akimboSideRef.current);
      const sy = camera.position.y - 0.16;
      const sz = camera.position.z + _forward.z * 0.9 + _right.z * (0.48 * akimboSideRef.current);
      const wallMax = getLineOfSightMaxDist(camera.position.x, camera.position.y, camera.position.z, _forward.x, _forward.y, _forward.z, 120, worldData.buildings, placedBuildsRef.current);
      let hitE: EnemyEntity | null = null; let bestD = wallMax;
      for (const e of enemiesRef.current) {
        if (!e.alive) continue;
        _vecB.set(e.x - camera.position.x, e.y + 1.1 * e.scale - camera.position.y, e.z - camera.position.z);
        const d = _vecB.length();
        if (d < bestD && _forward.dot(_vecB.divideScalar(Math.max(0.01, d))) > 0.96) { bestD = d; hitE = e; }
      }
      if (hitE) {
        spawnTracer(sx, sy, sz, hitE.x, hitE.y + 1.1 * hitE.scale, hitE.z, '#fbbf24');
        applyDamageToEnemy(hitE, 32, 'Kinetic', Math.random() < 0.2);
      } else {
        spawnTracer(sx, sy, sz, camera.position.x + _forward.x * Math.min(wallMax, 55), camera.position.y + _forward.y * Math.min(wallMax, 55), camera.position.z + _forward.z * Math.min(wallMax, 55), '#fbbf24');
      }
      return;
    }

    // If holding an enemy or fuel drum via Kinetic Lift, LMB hurls it!
    if (telekinesisRef.current) {
      const tk = telekinesisRef.current;
      telekinesisRef.current = null;
      const hx = p.x + _forward.x * 16; const hz = p.z + _forward.z * 16;
      if (tk.kind === 'barrel') {
        const bar = barrelsRef.current.find((b) => b.id === tk.id);
        if (bar && bar.alive) { bar.x = hx; bar.z = hz; detonateBarrel(bar); }
      } else {
        const en = enemiesRef.current.find((e) => e.id === tk.id);
        if (en && en.alive) {
          en.x = hx; en.y = en.kind === 'drone' ? 2.4 : 0; en.z = hz;
          applyDamageToEnemy(en, 115, 'Void', true);
          pushVfx('nova', hx, 0.8, hz, '#a78bfa', 7.5, 0.55);
          const nearHurl = enemiesGridRef.current.queryRadius(hx, hz, 7.5, enemyQueryBufRef.current);
          for (let i = 0; i < nearHurl.length; i++) {
            const other = nearHurl[i];
            if (other.alive && other.id !== en.id) applyDamageToEnemy(other, 65, 'Void');
          }
        }
      }
      combatAudio.playBarrelExplosion();
      return;
    }

    const bh = activeWeapon.behavior ?? 'standard';
    const isPhantom = phantomTimerRef.current > 0;

    if (activeWeapon.isMelee || isPhantom) {
      if (!cbRef.current.isCitadel) {
        const curDur = weaponDurabilityRef.current[activeWeapon.id];
        weaponDurabilityRef.current[activeWeapon.id] = applyWeaponWear(
          curDur,
          activeWeapon.rarity,
          getWearPerUse(activeWeapon, effWeapon.hasUnbreaking, effWeapon.unbreakingLevel),
        );
        durabilityDirtyRef.current = true;
      }
      swingSideRef.current *= -1;
      swingRef.current = 1.0;
      const fx = -Math.sin(yawRef.current);
      const fz = -Math.cos(yawRef.current);
      const effRange = isPhantom ? 9.0 : effWeapon.range;

      // Micro-lunge forward for Rift Katana & Phantom Blade Overdrive!
      if ((bh === 'katana' || isPhantom) && dashTimerRef.current <= 0) {
        dashTimerRef.current = 0.14; dashUseYRef.current = false;
        dashVelRef.current.x = fx * 20; dashVelRef.current.z = fz * 20;
        speedLinesRef.current = Math.max(speedLinesRef.current, 0.55);
      }

      if (bh === 'chainsaw') {
        combatAudio.playWeaponFire('SMG');
        spawnTracer(camera.position.x + fx * 0.6, camera.position.y - 0.15, camera.position.z + fz * 0.6, camera.position.x + fx * 5.2, camera.position.y - 0.1, camera.position.z + fz * 5.2, '#38bdf8');
      } else if (bh === 'hammer') {
        combatAudio.playBarrelExplosion();
        screenShakeRef.current = Math.max(screenShakeRef.current, 0.32);
        const hx = p.x + fx * 3.8; const hz = p.z + fz * 3.8;
        pushVfx('nova', hx, 0.25, hz, '#f59e0b', 8.5, 0.5);
        stampScorchDecal(hx, hz, 3.2, 'crater');
        const nearHam = enemiesGridRef.current.queryRadius(hx, hz, 8.5, enemyQueryBufRef.current);
        for (let i = 0; i < nearHam.length; i++) {
          const e = nearHam[i];
          if (!e.alive) continue;
          applyDamageToEnemy(e, effWeapon.damage, 'Kinetic', true);
          if (e.kind !== 'boss') {
            const kx = e.x - hx; const kz = e.z - hz; const kl = Math.max(0.1, Math.hypot(kx, kz));
            e.x += (kx / kl) * 4.5; e.z += (kz / kl) * 4.5;
          }
        }
        damageSalvageInRadius(hx, hz, 8.5, effWeapon.damage * 1.35);
      } else if (bh === 'whip_blade') {
        gameAudio.playArcadeLaser();
        spawnTracer(camera.position.x + fx * 0.5, camera.position.y - 0.1, camera.position.z + fz * 0.5, camera.position.x + fx * effRange, camera.position.y - 0.1, camera.position.z + fz * effRange, '#facc15');
        pushVfx('ring', p.x + fx * 4.5, 0.7, p.z + fz * 4.5, '#facc15', 3.5, 0.32);
      } else {
        combatAudio.playWeaponFire('Melee');
      }

      // Harvestable nodes in forward cone (spatial grid query + tiered hardness engine!)
      const toolTier = cbRef.current.saveData.toolTier ?? 1;
      const hasFortune = cbRef.current.saveData.companion === 'Crystal Fox' || (cbRef.current.saveData.skills.Survival?.level ?? 1) >= 3;
      const nearNodes = nodesGridRef.current.queryRadius(p.x, p.z, effRange + 2.5, nodeQueryBufRef.current);
      for (let i = 0; i < nearNodes.length; i++) {
        const n = nearNodes[i];
        if (!n.alive) continue;
        const dist = Math.hypot(n.x - p.x, n.z - p.z);
        const toX = (n.x - p.x) / Math.max(0.1, dist);
        const toZ = (n.z - p.z) / Math.max(0.1, dist);
        if (dist < 1.6 || toX * fx + toZ * fz > 0.25) {
          const hRes = resolveHarvestHit(
            toolTier,
            n.material,
            effWeapon.damage * 1.45,
            effWeapon.hasAutoSmelt,
            hasFortune,
            activeMutators.includes('double_loot'),
            n.hp,
          );
          n.hp = Math.max(hRes.canHarvest ? 0 : 1, n.hp - hRes.damageDealt);
          pushNodeShake(n.id, hRes.canHarvest ? 0.28 : 0.16);
          hitMarkerRef.current = 0.2;
          combatAudio.playMiningClink(MATERIALS[n.material].tier);
          spawnBurst(n.x, 1.3, n.z, hRes.canHarvest ? MATERIALS[n.material].color : '#fb7185', hRes.canHarvest ? 9 : 4, hRes.canHarvest ? 5.8 : 3.2);
          const destroyed = hRes.canHarvest && n.hp <= 0;
          eventBus.emit('harvest:hit', {
            nodeId: n.id,
            material: n.material,
            toolTier: hRes.toolTier,
            requiredTier: hRes.requiredTier,
            canHarvest: hRes.canHarvest,
            damage: hRes.damageDealt,
            destroyed,
            autoSmelted: hRes.autoSmelted,
            veinBonus: hRes.veinBonus,
          });
          if (!hRes.canHarvest) {
            gameAudio.playErrorBuzz();
            pushFloatNum(n.x, 2.05, n.z, `HARDNESS — ${hRes.feedbackText}`, '#fb7185', true);
          } else if (destroyed) {
            n.alive = false;
            const bonusHarvest = armorStats.harvestYieldMult > 1 ? 1 : 0;
            hRes.drops.forEach((drop, dIdx) => {
              const outAmt = drop.amount + (dIdx === 0 ? bonusHarvest : 0);
              cbRef.current.onNodeHarvested(drop.material, outAmt);
              spawnLootPop({
                id: `ndrop_${nextIdRef.current++}`, kind: 'material', material: drop.material,
                label: `${drop.material} +${outAmt}`, amount: outAmt, rarity: MATERIALS[drop.material].rarity,
                x: n.x + dIdx * 0.7, y: 0.7 + dIdx * 0.15, z: n.z + dIdx * 0.4, collected: false,
              });
            });
            if (hRes.bonusEssence > 0) {
              cbRef.current.onLootCollected({ credits: 0, essence: hRes.bonusEssence, amount: 1, value: hRes.bonusEssence * 15 });
            }
            pushFloatNum(n.x, 2.15, n.z, hRes.feedbackText, hRes.feedbackKind === 'bonus' ? '#fde047' : '#fbbf24', hRes.feedbackKind === 'bonus');
            dirtyNodeListRef.current = true;
          } else {
            pushFloatNum(n.x, 2.0, n.z, `-${hRes.damageDealt}`, '#fbbf24');
          }
          break;
        }
      }

      // Destructible Salvage Props in forward melee cone (Multitool deals 2.2x bonus!)
      const nearSalv = salvageGridRef.current.queryRadius(p.x, p.z, effRange + 2.8, salvageQueryBufRef.current);
      for (let si = 0; si < nearSalv.length; si++) {
        const sp = nearSalv[si];
        if (!sp.alive) continue;
        const sDist = Math.hypot(sp.x - p.x, sp.z - p.z);
        const sToX = (sp.x - p.x) / Math.max(0.1, sDist);
        const sToZ = (sp.z - p.z) / Math.max(0.1, sDist);
        if (sDist < 1.9 || sToX * fx + sToZ * fz > 0.22) {
          applyDamageToSalvage(sp, effWeapon.damage, Boolean(activeWeapon.isHarvestTool));
          break;
        }
      }

      // Forward-facing enemy melee cone (hammer already slammed AoE above)
      if (bh !== 'hammer') {
        const coneMin = bh === 'katana' || isPhantom ? 0.1 : bh === 'chainsaw' ? 0.45 : 0.28;
        for (const e of enemiesRef.current) {
          if (!e.alive) continue;
          const dist = Math.hypot(e.x - p.x, e.z - p.z);
          if (dist < effRange + 2.3 * e.scale) {
            const toX = (e.x - p.x) / Math.max(0.1, dist);
            const toZ = (e.z - p.z) / Math.max(0.1, dist);
            if (dist < 1.8 || toX * fx + toZ * fz > coneMin) {
              const isStealth = cloakTimerRef.current > 0;
              const mDmg = isPhantom ? Math.max(95, effWeapon.damage) : effWeapon.damage;
              applyDamageToEnemy(e, mDmg, isPhantom ? 'Void' : effWeapon.element, true, isStealth);
            }
          }
        }
      }
      return;
    }

    if (reloadingRef.current) return;
    if (ammoRef.current <= 0) {
      reloadingRef.current = true;
      reloadTotalRef.current = Math.max(0.5, activeWeapon.reloadSec);
      reloadTimerRef.current = reloadTotalRef.current;
      combatAudio.playReloadClick();
      return;
    }

    if (berserkTimerRef.current <= 0) ammoRef.current -= 1;
    if (!cbRef.current.isCitadel) {
      const curDur = weaponDurabilityRef.current[activeWeapon.id];
      weaponDurabilityRef.current[activeWeapon.id] = applyWeaponWear(
        curDur,
        activeWeapon.rarity,
        getWearPerUse(activeWeapon, effWeapon.hasUnbreaking, effWeapon.unbreakingLevel),
      );
      durabilityDirtyRef.current = true;
    }
    inspectTimerRef.current = 0;
    recoilRef.current = Math.min(1, recoilRef.current + (activeWeapon.cls === 'Shotgun' || activeWeapon.cls === 'Sniper' ? 0.72 : 0.34));
    recoilPitchRef.current = Math.min(0.11, recoilPitchRef.current + (activeWeapon.cls === 'Shotgun' ? 0.032 : activeWeapon.cls === 'Sniper' ? 0.042 : bh === 'solar_beam' ? 0.002 : 0.011));
    boltKickRef.current = 1.0;
    if (activeWeapon.cls === 'Shotgun') pumpRackRef.current = 1.0;
    bloomRef.current = Math.min(1.0, bloomRef.current + (activeWeapon.cls === 'Shotgun' ? 0.4 : bh === 'solar_beam' ? 0.02 : 0.14));
    screenShakeRef.current = Math.max(screenShakeRef.current, activeWeapon.cls === 'Launcher' || activeWeapon.cls === 'Sniper' ? 0.16 : bh === 'solar_beam' ? 0.015 : 0.04);
    muzzleFlashRef.current = 0.065;
    combatAudio.playWeaponFire(activeWeapon.cls);
    if (activeWeapon.cls !== 'Bow' && activeWeapon.cls !== 'Energy' && bh !== 'swarm_rocket') ejectCasing();

    const elemColor = ELEMENT_COLOR[effWeapon.element];
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (bh === 'twin_smg') akimboSideRef.current *= -1;
    const muzzleOffset = bh === 'twin_smg' ? 0.28 * akimboSideRef.current : adsRef.current ? 0 : 0.22;
    const startX = camera.position.x + _forward.x * 0.72 + _right.x * muzzleOffset;
    const startY = camera.position.y + _forward.y * 0.72 - (adsRef.current ? 0.08 : 0.14);
    const startZ = camera.position.z + _forward.z * 0.72 + _right.z * muzzleOffset;

    // === SPECIAL PROJECTILE WEAPONS ===
    if (bh === 'swarm_rocket') {
      const visTargets = enemiesRef.current.filter((e) => e.alive && Math.hypot(e.x - p.x, e.z - p.z) < 88);
      for (let ri = 0; ri < 3; ri++) {
        const tgt = visTargets.length > 0 ? visTargets[ri % visTargets.length] : null;
        const spreadAng = (ri - 1) * 0.14;
        const ang = yawRef.current + spreadAng;
        spawnExtraProj({
          kind: 'rocket', x: startX, y: startY + ri * 0.08, z: startZ,
          vx: -Math.sin(ang) * 26, vy: _forward.y * 26 + 3.2, vz: -Math.cos(ang) * 26,
          dmg: effWeapon.damage, elem: 'Fire', color: '#f59e0b', life: 3.5, bounces: 0,
          targetId: tgt?.id ?? null, stuckEnemyId: null,
        });
      }
      return;
    }

    if (bh === 'ricochet' || bh === 'flak') {
      const count = bh === 'flak' ? activeWeapon.pellets : 1;
      for (let i = 0; i < count; i++) {
        _vecA.copy(_forward);
        const effSp = effWeapon.spread * (adsRef.current ? 0.42 : 1);
        _vecA.x += (Math.random() - 0.5) * effSp;
        _vecA.y += (Math.random() - 0.5) * effSp;
        _vecA.z += (Math.random() - 0.5) * effSp;
        _vecA.normalize();
        const spd = bh === 'ricochet' ? 62 : 34;
        spawnExtraProj({
          kind: bh === 'ricochet' ? 'ricochet' : 'flak',
          x: startX, y: startY, z: startZ,
          vx: _vecA.x * spd, vy: _vecA.y * spd, vz: _vecA.z * spd,
          dmg: effWeapon.damage, elem: effWeapon.element, color: elemColor,
          life: 2.0, bounces: 1, targetId: null, stuckEnemyId: null,
        });
      }
      return;
    }

    // === SOLAR BEAM RIFLE RAMPING HEAT ===
    let dmgOverride = effWeapon.damage;
    if (bh === 'solar_beam') {
      beamHeatRef.current = Math.min(1.0, beamHeatRef.current + 0.09);
      dmgOverride = Math.round(effWeapon.damage * (1 + beamHeatRef.current * 1.6));
    }

    const assistConeDeg = touchRef.current.usingTouch ? getConfig('aimAssistDegrees') : cbRef.current.assistEnabled ? 8 : 3.2;
    const minCos = Math.cos((assistConeDeg * Math.PI) / 180);
    const critGuaranteed = critBuffTimerRef.current > 0;

    for (let pel = 0; pel < activeWeapon.pellets; pel++) {
      _vecA.copy(_forward);
      const effSpread = effWeapon.spread * (adsRef.current ? 0.42 : 1 + bloomRef.current * 0.85);
      _vecA.x += (Math.random() - 0.5) * effSpread;
      _vecA.y += (Math.random() - 0.5) * effSpread;
      _vecA.z += (Math.random() - 0.5) * effSpread;
      _vecA.normalize();

      const wallMaxDist = getLineOfSightMaxDist(
        camera.position.x, camera.position.y, camera.position.z,
        _vecA.x, _vecA.y, _vecA.z, effWeapon.range, worldData.buildings, placedBuildsRef.current,
      );

      // Void Lance Sniper: PIERCING beam hitting ALL enemies in line up to solid wall!
      if (bh === 'pierce_lance') {
        const endX = camera.position.x + _vecA.x * wallMaxDist;
        const endY = camera.position.y + _vecA.y * wallMaxDist;
        const endZ = camera.position.z + _vecA.z * wallMaxDist;
        spawnTracer(startX, startY, startZ, endX, endY, endZ, '#f43f5e');
        pushVfx('ring', endX, Math.max(0.2, endY), endZ, '#f43f5e', 2.4, 0.3);
        for (const e of enemiesRef.current) {
          if (!e.alive) continue;
          _vecB.set(e.x - camera.position.x, e.y + 1.15 * e.scale - camera.position.y, e.z - camera.position.z);
          const d = _vecB.length();
          if (d <= wallMaxDist && _vecA.dot(_vecB.divideScalar(Math.max(0.01, d))) > Math.cos(Math.atan2(1.25 * e.scale, Math.max(1.5, d)))) {
            applyDamageToEnemy(e, dmgOverride, effWeapon.element, true, cloakTimerRef.current > 0);
          }
        }
        continue;
      }

      if (lootDroneAliveRef.current) {
        _vecB.set(lootDronePosRef.current.x - camera.position.x, lootDronePosRef.current.y - camera.position.y, lootDronePosRef.current.z - camera.position.z);
        const dd = _vecB.length();
        if (dd < wallMaxDist && _vecA.dot(_vecB.divideScalar(Math.max(0.01, dd))) > 0.96) {
          lootDroneHpRef.current -= dmgOverride;
          hitMarkerRef.current = 0.2;
          spawnTracer(startX, startY, startZ, lootDronePosRef.current.x, lootDronePosRef.current.y, lootDronePosRef.current.z, '#fbbf24');
          spawnBurst(lootDronePosRef.current.x, lootDronePosRef.current.y, lootDronePosRef.current.z, '#fbbf24', 8, 7);
          if (lootDroneHpRef.current <= 0) {
            lootDroneAliveRef.current = false; raidStatsRef.current.dronesShot += 1;
            combatAudio.playBarrelExplosion();
            eventBannerRef.current = { text: 'LOOT DRONE DOWN — MYTHIC CACHE DROPPED!', timer: 3.2 };
            spawnLootPop({ id: `ldr_${nextIdRef.current++}`, kind: 'credits', label: '320 CR', amount: 320, rarity: 'Legendary', x: lootDronePosRef.current.x, y: 1.5, z: lootDronePosRef.current.z, collected: false });
            spawnLootPop({ id: `ldm_${nextIdRef.current++}`, kind: 'material', material: 'Aether Shard', label: 'Aether Shard', amount: 2, rarity: 'Rift-Mythic', x: lootDronePosRef.current.x + 1.2, y: 1.5, z: lootDronePosRef.current.z, collected: false });
          }
          continue;
        }
      }

      let hitBarrel = false;
      for (const bar of barrelsRef.current) {
        if (!bar.alive) continue;
        _vecB.set(bar.x - camera.position.x, 0.85 - camera.position.y, bar.z - camera.position.z);
        const bd = _vecB.length();
        if (bd < wallMaxDist && _vecA.dot(_vecB.divideScalar(Math.max(0.1, bd))) > 0.97) {
          bar.hp -= dmgOverride; spawnTracer(startX, startY, startZ, bar.x, 0.85, bar.z, '#f97316');
          hitBarrel = true; if (bar.hp <= 0) detonateBarrel(bar); break;
        }
      }
      if (hitBarrel) continue;

      let bestEnemy: EnemyEntity | null = null;
      let bestDist = wallMaxDist;
      let bestCrit = critGuaranteed;
      let bestWeakpoint = false;

      for (const e of enemiesRef.current) {
        if (!e.alive) continue;
        _vecB.set(e.x - camera.position.x, e.y + 1.1 * e.scale - camera.position.y, e.z - camera.position.z);
        const dist = _vecB.length();
        if (dist > bestDist) continue;
        _vecB.divideScalar(Math.max(0.01, dist));
        const dot = _vecA.dot(_vecB);
        const hitRadiusCos = Math.cos(Math.atan2(1.15 * e.scale, Math.max(1.5, dist)));
        if (dot >= Math.min(hitRadiusCos, minCos)) {
          if (e.kind === 'boss') {
            // Check glowing chest & crown weakpoint cores for 2.0x precision CRIT!
            const wpTol = Math.cos(Math.atan2(0.42 * e.scale, Math.max(1.5, dist)));
            _vecC.set(e.x - camera.position.x, e.y + 1.24 * e.scale - camera.position.y, e.z - camera.position.z).normalize();
            const hitChest = _vecA.dot(_vecC) > wpTol;
            _vecC.set(e.x - camera.position.x, e.y + 2.28 * e.scale - camera.position.y, e.z - camera.position.z).normalize();
            const hitCrown = _vecA.dot(_vecC) > wpTol;
            bestWeakpoint = hitChest || hitCrown;
            bestCrit = critGuaranteed || bestWeakpoint;
          } else {
            bestWeakpoint = false;
            _vecC.set(e.x - camera.position.x, e.y + 1.72 * e.scale - camera.position.y, e.z - camera.position.z).normalize();
            bestCrit = critGuaranteed || _vecA.dot(_vecC) > Math.cos(Math.atan2(0.46 * e.scale, Math.max(1.5, dist)));
          }
          bestDist = dist; bestEnemy = e;
        }
      }

      if (bestEnemy) {
        spawnTracer(startX, startY, startZ, bestEnemy.x, bestEnemy.y + (bestCrit ? 1.7 : 1.1) * bestEnemy.scale, bestEnemy.z, bh === 'solar_beam' ? '#fde047' : elemColor);
        applyDamageToEnemy(bestEnemy, dmgOverride, effWeapon.element, bestCrit, cloakTimerRef.current > 0, true, bestWeakpoint);
        if (bh === 'gravity_carbine') {
          const nearPull = enemiesGridRef.current.queryRadius(bestEnemy.x, bestEnemy.z, 9, enemyQueryBufRef.current);
          for (let i = 0; i < nearPull.length; i++) {
            const other = nearPull[i];
            if (!other.alive || other.kind === 'boss') continue;
            const d = Math.hypot(other.x - bestEnemy.x, other.z - bestEnemy.z);
            if (d > 0.6) {
              other.x = THREE.MathUtils.lerp(other.x, bestEnemy.x, 0.25);
              other.z = THREE.MathUtils.lerp(other.z, bestEnemy.z, 0.25);
            }
          }
        } else if (bh === 'crossbow') {
          // Attach a timed sticky explosive bolt!
          spawnExtraProj({
            kind: 'sticky', x: bestEnemy.x, y: bestEnemy.y + 1.1 * bestEnemy.scale, z: bestEnemy.z,
            vx: 0, vy: 0, vz: 0, dmg: 115, elem: 'Shock', color: '#38bdf8',
            life: 0.85, bounces: 0, targetId: null, stuckEnemyId: bestEnemy.id,
            stuckOffX: 0, stuckOffY: 1.1 * bestEnemy.scale, stuckOffZ: 0,
          });
        }
        if (effWeapon.hasExplosive || activeWeapon.cls === 'Launcher') {
          const splashRad = effWeapon.explosiveRadius > 0 ? effWeapon.explosiveRadius : 6.5;
          const splashMult = effWeapon.explosiveDmgMult > 0 ? effWeapon.explosiveDmgMult : 0.55;
          pushVfx('nova', bestEnemy.x, bestEnemy.y + 1, bestEnemy.z, '#fb923c', splashRad * 0.85, 0.35);
          stampScorchDecal(bestEnemy.x, bestEnemy.z, Math.min(4.2, splashRad * 0.38), elementToDecalKind(effWeapon.element));
          const nearExp = enemiesGridRef.current.queryRadius(bestEnemy.x, bestEnemy.z, splashRad, enemyQueryBufRef.current);
          for (let i = 0; i < nearExp.length; i++) {
            const other = nearExp[i];
            if (other.alive && other.id !== bestEnemy.id) applyDamageToEnemy(other, dmgOverride * splashMult, 'Fire');
          }
          damageSalvageInRadius(bestEnemy.x, bestEnemy.z, splashRad, dmgOverride * splashMult);
        }
      } else {
        let hitNode: ResourceNode | null = null;
        for (const n of nodesRef.current) {
          if (!n.alive) continue;
          _vecB.set(n.x - camera.position.x, n.y + 1.0 - camera.position.y, n.z - camera.position.z);
          const dist = _vecB.length();
          if (dist > Math.min(34, wallMaxDist)) continue;
          if (_vecA.dot(_vecB.divideScalar(Math.max(0.01, dist))) > 0.96) { hitNode = n; break; }
        }
        if (hitNode) {
          spawnTracer(startX, startY, startZ, hitNode.x, 1.0, hitNode.z, elemColor);
          const rToolTier = cbRef.current.saveData.toolTier ?? 1;
          const rFortune = cbRef.current.saveData.companion === 'Crystal Fox' || (cbRef.current.saveData.skills.Survival?.level ?? 1) >= 3;
          const rRes = resolveHarvestHit(
            rToolTier,
            hitNode.material,
            dmgOverride * 0.72,
            effWeapon.hasAutoSmelt,
            rFortune,
            activeMutators.includes('double_loot'),
            hitNode.hp,
          );
          hitNode.hp = Math.max(rRes.canHarvest ? 0 : 1, hitNode.hp - rRes.damageDealt);
          pushNodeShake(hitNode.id, rRes.canHarvest ? 0.24 : 0.14);
          combatAudio.playMiningClink(MATERIALS[hitNode.material].tier);
          spawnBurst(hitNode.x, 1.0, hitNode.z, rRes.canHarvest ? MATERIALS[hitNode.material].color : '#fb7185', 5, 4);
          const destroyed = rRes.canHarvest && hitNode.hp <= 0;
          eventBus.emit('harvest:hit', {
            nodeId: hitNode.id,
            material: hitNode.material,
            toolTier: rRes.toolTier,
            requiredTier: rRes.requiredTier,
            canHarvest: rRes.canHarvest,
            damage: rRes.damageDealt,
            destroyed,
            autoSmelted: rRes.autoSmelted,
            veinBonus: rRes.veinBonus,
          });
          if (!rRes.canHarvest) {
            pushFloatNum(hitNode.x, 1.9, hitNode.z, rRes.feedbackText, '#fb7185', true);
          } else if (destroyed) {
            hitNode.alive = false;
            rRes.drops.forEach((drop, dIdx) => {
              cbRef.current.onNodeHarvested(drop.material, drop.amount);
              spawnLootPop({
                id: `ndrop_${nextIdRef.current++}`, kind: 'material', material: drop.material,
                label: `${drop.material} +${drop.amount}`, amount: drop.amount, rarity: MATERIALS[drop.material].rarity,
                x: hitNode.x + dIdx * 0.65, y: 0.7, z: hitNode.z + dIdx * 0.35, collected: false,
              });
            });
            if (rRes.bonusEssence > 0) {
              cbRef.current.onLootCollected({ credits: 0, essence: rRes.bonusEssence, amount: 1, value: rRes.bonusEssence * 15 });
            }
            pushFloatNum(hitNode.x, 2.0, hitNode.z, rRes.feedbackText, rRes.feedbackKind === 'bonus' ? '#fde047' : '#fbbf24', rRes.feedbackKind === 'bonus');
            dirtyNodeListRef.current = true;
          }
        } else {
          // Check ranged shot against Destructible Salvage Props via spatial hash grid
          let hitSalv: SalvagePropEntity | null = null;
          let bestSD = Math.min(48, wallMaxDist);
          const salvCands = salvageGridRef.current.queryRadius(
            camera.position.x + _vecA.x * 20,
            camera.position.z + _vecA.z * 20,
            30,
            salvageQueryBufRef.current,
          );
          for (let si = 0; si < salvCands.length; si++) {
            const sp = salvCands[si];
            if (!sp.alive) continue;
            _vecB.set(sp.x - camera.position.x, 0.72 - camera.position.y, sp.z - camera.position.z);
            const sDist = _vecB.length();
            if (sDist > bestSD) continue;
            if (_vecA.dot(_vecB.divideScalar(Math.max(0.01, sDist))) > 0.962) {
              bestSD = sDist;
              hitSalv = sp;
            }
          }
          if (hitSalv) {
            spawnTracer(startX, startY, startZ, hitSalv.x, 0.75, hitSalv.z, elemColor);
            applyDamageToSalvage(hitSalv, dmgOverride * 0.85, false);
            if (effWeapon.hasExplosive || activeWeapon.cls === 'Launcher') {
              damageSalvageInRadius(hitSalv.x, hitSalv.z, 5.5, dmgOverride * 0.5);
            }
          } else {
            const hitDist = Math.min(wallMaxDist, 50);
            const hx = camera.position.x + _vecA.x * hitDist;
            const hy = camera.position.y + _vecA.y * hitDist;
            const hz = camera.position.z + _vecA.z * hitDist;
            spawnTracer(startX, startY, startZ, hx, hy, hz, bh === 'solar_beam' ? '#fde047' : elemColor);
            if (wallMaxDist < effWeapon.range) {
              spawnBurst(hx, hy, hz, '#e2e8f0', 4, 4.2);
              if (bh === 'crossbow') {
                spawnExtraProj({
                  kind: 'sticky', x: hx, y: hy, z: hz, vx: 0, vy: 0, vz: 0,
                  dmg: 105, elem: 'Shock', color: '#38bdf8', life: 0.85, bounces: 0,
                  targetId: null, stuckEnemyId: null,
                });
              }
            }
          }
        }
      }
    }
  }, [activeMutators, activeWeapon, applyDamageToEnemy, applyDamageToSalvage, camera, damageSalvageInRadius, detonateBarrel, effWeapon, ejectCasing, pushNodeShake, pushVfx, spawnBurst, spawnExtraProj, spawnLootPop, spawnTracer, stampScorchDecal, touchRef, worldData.buildings]);

  // Main 60Hz Loop
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const tClock = clock.getElapsedTime();

    if (cbRef.current.gameState.status === 'START') {
      if (weaponRigRef.current.root) weaponRigRef.current.root.visible = false;
      const ang = tClock * 0.11;
      camera.position.set(Math.cos(ang) * 82, 28 + Math.sin(tClock * 0.2) * 5, Math.sin(ang) * 82);
      camera.lookAt(0, 10, -24);
      return;
    }

    if (cbRef.current.isPaused || cbRef.current.gameState.status !== 'PLAYING' || finishedRef.current) return;
    const body = bodyRef.current;
    if (!body || !isBodyAlive(body)) return;

    // Update rolling frame-time smoother, LOD hysteresis scaler, and per-frame LOD counters
    pushFrameSample(frameSmootherRef.current, dt);
    const lodState = lodStateRef.current;
    const lodFrame = beginLodFrame(lodState);
    const lodBudget = getPerfBudget(cbRef.current.perfTier);
    const lodScale = updateLodScaler(lodState, frameSmootherRef.current);

    // Rebuild enemies spatial hash grid once per frame for O(1) cell queries across combat/AI/turrets
    const eGrid = enemiesGridRef.current;
    eGrid.clear();
    const aliveSrc = enemiesRef.current;
    for (let i = 0; i < aliveSrc.length; i++) {
      const e = aliveSrc[i];
      if (e.alive) eGrid.insert(e, e.x, e.z, e.scale);
    }

    // Brief tactile micro-hitstop on shield-break / kill / boss phase transition!
    if (hitstopTimerRef.current > 0) {
      hitstopTimerRef.current = Math.max(0, hitstopTimerRef.current - dt);
      shieldBreakFlashRef.current = Math.max(0, shieldBreakFlashRef.current - dt * 1.8);
      return;
    }
    shieldBreakFlashRef.current = Math.max(0, shieldBreakFlashRef.current - dt * 2.2);
    lastNoiseTimerRef.current = Math.max(0, lastNoiseTimerRef.current - dt);

    // Deterministic vault unlock handling inside frame loop
    if (vaultUnlockRef.current) {
      const vid = vaultUnlockRef.current;
      vaultUnlockRef.current = null;
      const obj = interactablesRef.current.find((o) => o.id === vid);
      if (obj && !obj.used) {
        obj.used = true;
        obj.locked = false;
        raidStatsRef.current.vaultsHacked += 1;
        hasDataCoreRef.current = true;
        heatScoreRef.current += 45;
        eventBus.emit('vault:hacked', { vaultId: vid, biomeId: biome.id, heatLevel: computeHeatState(heatScoreRef.current).level });
        gameAudio.playLevelUpStinger();
        const bonusMats: MaterialId[] = ['Aether Shard', 'Mithril', 'Gold', 'Titanium'];
        bonusMats.forEach((m, idx) => {
          spawnLootPop({
            id: `vault_drop_${nextIdRef.current++}`, kind: 'material', material: m, label: m,
            amount: idx === 0 ? 1 : 2, rarity: MATERIALS[m].rarity,
            x: obj.x + (idx - 1.5) * 1.4, y: 0.8, z: obj.z + 1.8, collected: false,
          });
        });
        spawnLootPop({
          id: `vault_core_${nextIdRef.current++}`, kind: 'relic',
          label: 'Vault Data Core', amount: 1, rarity: 'Legendary',
          x: obj.x, y: 1.05, z: obj.z + 2.3, collected: false,
        });
        cbRef.current.onPromptEvent({ type: 'vault_opened', text: 'Vault unlocked! Data Core dropped — Rift Beacon UNLOCKED!' });
      }
    }

    const input = inputRef.current;
    const t = touchRef.current;

    // One-click Outpost Prefab placement queue (checks affordability, skips duplicates, deducts materials, calls onBuildPlaced!)
    if (prefabQueueRef.current) {
      const pq = prefabQueueRef.current;
      prefabQueueRef.current = null;
      const pPos = playerPosRef.current;
      const fwdX = -Math.sin(yawRef.current);
      const fwdZ = -Math.cos(yawRef.current);
      const bx = Math.round((pPos.x + fwdX * 8) / BUILD_GRID) * BUILD_GRID;
      const bz = Math.round((pPos.z + fwdZ * 8) / BUILD_GRID) * BUILD_GRID;
      const canAfford = cbRef.current.isCitadel || Object.entries(pq.cost).every(
        ([m, need]) => (cbRef.current.saveData.stash[m as MaterialId] ?? 0) >= (need ?? 0),
      );
      if (!canAfford) {
        gameAudio.playErrorBuzz();
        cbRef.current.onPromptEvent({ type: 'toast', text: 'Not enough materials for Prefab!' });
      } else {
        const newPieces: PlacedBuild[] = [];
        const baseY = getSupportHeight(bx, pPos.y, bz, placedBuildsRef.current);
        for (let i = 0; i < pq.pieces.length; i++) {
          const pc = pq.pieces[i];
          const px = bx + pc.dx;
          const pz = bz + pc.dz;
          if (isDuplicateBuild(placedBuildsRef.current, pc.type, px, baseY, pz, pc.rotY)) continue;
          const prefabHp = computePieceMaxHp(pc.type, pq.theme);
          const placed: PlacedBuild = {
            id: `prefab_${nextIdRef.current++}`, type: pc.type, theme: pq.theme,
            x: px, y: baseY, z: pz, rotY: pc.rotY, hp: prefabHp, maxHp: prefabHp,
          };
          placedBuildsRef.current.push(placed);
          newPieces.push(placed);
        }
        if (newPieces.length === 0) {
          gameAudio.playErrorBuzz();
          cbRef.current.onPromptEvent({ type: 'toast', text: `${pq.name} already built here!` });
        } else {
          setPlacedBuildsState([...placedBuildsRef.current]);
          raidStatsRef.current.buildsPlaced = (raidStatsRef.current.buildsPlaced ?? 0) + newPieces.length;
          newPieces.forEach((piece, idx) => {
            cbRef.current.onBuildPlaced(piece, !cbRef.current.isCitadel && idx === 0 ? pq.cost : {});
          });
          combatAudio.playBuildSnap();
          eventBannerRef.current = { text: `${pq.name.toUpperCase()} DEPLOYED!`, timer: 2.2 };
        }
      }
    }

    // Apply fishing / cooking cooldowns reported back from App.tsx modals & tick unified cooldown store
    const interactCds = interactCooldownsRef.current;
    if (sideActivityCdRef.current) {
      const sac = sideActivityCdRef.current;
      sideActivityCdRef.current = null;
      interactCds.setCooldown(sac.id, sac.sec);
    }
    interactCds.tickCooldowns(dt);

    if (consumeHealRef.current) {
      const ch = consumeHealRef.current;
      consumeHealRef.current = null;
      if (ch.hp > 0) hpRef.current = Math.min(maxHpRef.current, hpRef.current + ch.hp);
      if (ch.shield > 0) shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + ch.shield);
      if (ch.buff && ch.buffSec) {
        buffRef.current = { type: ch.buff, timer: ch.buffSec };
        activeMealBuffRef.current = ch.buff.toUpperCase();
      }
      if (ch.potionId) {
        const applied = applyPotionBuff(activePotionsRef.current, ch.potionId, Boolean(ch.potionConc));
        activePotionsRef.current = applied.buffs;
        writeCombinedPotionMods(activePotionsRef.current, potionModsRef.current);
        if (applied.def?.cleanseAcid) {
          pushFloatNum(playerPosRef.current.x, playerPosRef.current.y + 1.8, playerPosRef.current.z, 'CLEANSED!', '#84cc16', true);
        }
        eventBus.emit('potion:drunk', {
          potionId: ch.potionId,
          potionName: applied.def?.name ?? ch.potionId,
          concentrated: Boolean(ch.potionConc),
          durationSec: applied.durationSec,
          activeCount: activePotionsRef.current.length,
        });
        combatAudio.playPotionDrink();
      } else {
        gameAudio.playPowerupChime();
      }
    }

    // Zero-alloc 60Hz multi-buff potion ticker + Night-Vision fog clarity toggle
    if (activePotionsRef.current.length > 0) {
      tickPotionBuffsInPlace(activePotionsRef.current, dt);
    }
    writeCombinedPotionMods(activePotionsRef.current, potionModsRef.current);
    const pMods = potionModsRef.current;
    if (pMods.nightVision !== lastNightVisRef.current) {
      lastNightVisRef.current = pMods.nightVision;
      if (scene.fog instanceof THREE.Fog) {
        const atmo = BIOME_ATMOSPHERE[biome.id];
        const baseNear = biome.fogNear * (atmo?.fogNearScale ?? 1);
        const baseFar = biome.fogFar * (atmo?.fogFarScale ?? 1);
        scene.fog.near = pMods.nightVision ? baseNear * 1.65 : baseNear;
        scene.fog.far = pMods.nightVision ? baseFar * 1.75 : baseFar;
        scene.fog.color.set(pMods.nightVision ? '#0f3d2e' : (activeMutators.includes('blood_moon') ? '#5c1828' : biome.fogColor));
      }
    }

    fpsAccumRef.current.frames++;
    fpsAccumRef.current.time += dt;
    if (fpsAccumRef.current.time >= 0.5) {
      fpsAccumRef.current.fps = Math.round(fpsAccumRef.current.frames / fpsAccumRef.current.time);
      fpsAccumRef.current.frames = 0; fpsAccumRef.current.time = 0;
    }

    if (typeof input.hotbarTap === 'number' && input.hotbarTap >= 0) {
      if (input.hotbarTap < hotbarWeapons.length) {
        cbRef.current.onHotbarChange(input.hotbarTap);
      }
      input.hotbarTap = -1;
    }
    if (input.wheelDelta !== 0) {
      if (hotbarWeapons.length > 1) {
        const curIdx = hotbarIndex >= 0 && hotbarIndex < hotbarWeapons.length ? hotbarIndex : 0;
        const nextIdx = (curIdx + input.wheelDelta + hotbarWeapons.length) % hotbarWeapons.length;
        cbRef.current.onHotbarChange(nextIdx);
      }
      input.wheelDelta = 0;
    }

    const tpDown = input.actions.thirdPerson;
    if (tpDown && !lastThirdPressedRef.current) {
      thirdPersonRef.current = !thirdPersonRef.current;
      setIsThirdPerson(thirdPersonRef.current);
    }
    lastThirdPressedRef.current = tpDown;

    // Look inputs scaled by sensitivity AND zoomed ADS precision multiplier!
    const adsSensFactor = THREE.MathUtils.lerp(1.0, adsCfg.sensMult, adsBlendRef.current);
    const sens = getConfig('mouseSensitivity') * cbRef.current.mouseSensMult * adsSensFactor;
    const tSens = getConfig('touchLookSensitivity') * cbRef.current.mouseSensMult * adsSensFactor;
    let dYaw = 0;
    let dPitch = 0;
    if (Math.abs(input.pointer.mouseDx) > 0 || Math.abs(input.pointer.mouseDy) > 0) {
      dYaw -= input.pointer.mouseDx * sens;
      dPitch -= input.pointer.mouseDy * sens;
      input.pointer.mouseDx = 0; input.pointer.mouseDy = 0;
    }
    if (Math.abs(t.lookDx) > 0 || Math.abs(t.lookDy) > 0) {
      dYaw -= t.lookDx * tSens;
      dPitch -= t.lookDy * tSens;
      t.lookDx = 0; t.lookDy = 0;
    }
    if (!inContraptionRef.current && (dYaw !== 0 || dPitch !== 0)) {
      yawRef.current += dYaw;
      pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dPitch, -1.25, 1.25);
      swayXRef.current = THREE.MathUtils.clamp(swayXRef.current + dYaw * 0.42, -0.055, 0.055);
      swayYRef.current = THREE.MathUtils.clamp(swayYRef.current + dPitch * 0.42, -0.045, 0.045);
    } else if (inContraptionRef.current && (dYaw !== 0 || dPitch !== 0)) {
      contraptionAimYawRef.current = THREE.MathUtils.clamp(contraptionAimYawRef.current + dYaw * 0.85, -0.95, 0.95);
      pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dPitch * 0.8, -0.45, 0.55);
    }
    // Exponential frame-rate independent weapon sway settling
    const swayDecay = Math.exp(-10.5 * dt);
    swayXRef.current *= swayDecay;
    swayYRef.current *= swayDecay;

    let moveX = (input.actions.right ? 1 : 0) - (input.actions.left ? 1 : 0);
    let moveZ = (input.actions.down ? 1 : 0) - (input.actions.up ? 1 : 0);
    if (t.stickActive) {
      const shaped = shapeStick(t.stickX, t.stickY, getConfig('touchDeadZone'), getConfig('touchSteerExpo'));
      moveX += shaped.x; moveZ += shaped.y;
    }
    const moveLen = Math.hypot(moveX, moveZ);
    if (moveLen > 1) { moveX /= moveLen; moveZ /= moveLen; }
    moveAmtRef.current = THREE.MathUtils.lerp(moveAmtRef.current, moveLen > 0.1 ? 1 : 0, 10 * dt);

    const sprinting = (input.actions.sprint || (t.stickActive && moveLen > 0.85)) && moveLen > 0.1 && staminaRef.current > 2;
    const crouching = input.actions.crouch;

    // Tactical Slide Boost when tapping Crouch while sprinting!
    if (crouching && !lastCrouchPressedRef.current && sprinting && slideTimerRef.current <= 0 && staminaRef.current >= 16) {
      slideTimerRef.current = 0.55;
      staminaRef.current -= 16;
      combatAudio.playSlideWhoosh();
      spawnBurst(playerPosRef.current.x, 0.2, playerPosRef.current.z, biome.groundAccent, 6, 3.2);
    }
    lastCrouchPressedRef.current = crouching;
    slideTimerRef.current = Math.max(0, slideTimerRef.current - dt);

    sprintRef.current = sprinting && slideTimerRef.current <= 0;
    lowAmmoRef.current = !activeWeapon.isMelee && ammoRef.current <= Math.max(2, effWeapon.magSize * 0.25);
    adsRef.current = input.pointer.rightDown;
    let speed = getConfig('playerSpeed') * trophyPerks.speedMult * armorStats.moveSpeedMult * pMods.moveSpeedMult * effWeapon.swiftnessMult * (slideTimerRef.current > 0 ? 2.15 : sprinting ? getConfig('sprintMultiplier') : crouching ? 0.62 : 1);
    if (buffRef.current.type === 'speed') speed *= 1.35;
    if (inVehicleRef.current) {
      const wantBoost = (input.actions.sprint || (t.stickActive && moveLen > 0.85)) && moveLen > 0.1;
      const boosting = wantBoost && skiffBoostRef.current > 2;
      skiffBoostingRef.current = boosting;
      if (boosting) {
        skiffBoostRef.current = Math.max(0, skiffBoostRef.current - 30 * dt);
        speed = 76;
        speedLinesRef.current = Math.max(speedLinesRef.current, 0.55);
      } else {
        skiffBoostRef.current = Math.min(100, skiffBoostRef.current + 22 * dt);
        speed = 44;
      }
    } else {
      skiffBoostingRef.current = false;
      skiffBoostRef.current = Math.min(100, skiffBoostRef.current + 18 * dt);
    }

    if (sprinting && slideTimerRef.current <= 0 && !inVehicleRef.current) staminaRef.current = Math.max(0, staminaRef.current - 18 * dt);
    else staminaRef.current = Math.min(100, staminaRef.current + 20 * pMods.staminaRegenMult * dt);

    _forward.set(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
    _right.set(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));
    let vx = (_right.x * moveX - _forward.x * moveZ) * speed;
    let vz = (_right.z * moveX - _forward.z * moveZ) * speed;

    const currentVel = body.linvel();
    const curPos = body.translation();
    // Safety floor & arena bounds guard: never let physics drop player into void!
    const safeX = THREE.MathUtils.clamp(curPos.x, -MAP_HALF + 1.5, MAP_HALF - 1.5);
    const safeZ = THREE.MathUtils.clamp(curPos.z, -MAP_HALF + 1.5, MAP_HALF - 1.5);
    if (curPos.y < -1.5 || safeX !== curPos.x || safeZ !== curPos.z) {
      body.setTranslation({ x: safeX, y: Math.max(0.5, curPos.y), z: safeZ }, true);
      if (curPos.y < -1.5) body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    playerPosRef.current.set(safeX, Math.max(0, curPos.y), safeZ);

    // Proper grounded check against BOTH ground (y=0) AND elevated player-built foundations/ramps/roofs!
    const supportY = getSupportHeight(safeX, curPos.y, safeZ, placedBuildsRef.current);
    let effPosY = curPos.y;
    const heightAboveSupport = curPos.y - supportY;
    // Smoothly step up player-built sloped ramps when moving horizontally onto them
    if (supportY > curPos.y + 0.04 && supportY - curPos.y <= 0.72 && currentVel.y <= 1.2) {
      effPosY = supportY;
      body.setTranslation({ x: safeX, y: effPosY, z: safeZ }, true);
    }
    const grounded = (effPosY - supportY) <= 0.24 && Math.abs(currentVel.y) < 1.8;
    if (grounded) {
      if (wasAirborneRef.current) {
        wasAirborneRef.current = false;
        const soften = 1 - effWeapon.featherfallPct;
        landDipRef.current = 0.065 * soften;
        gameAudio.playJumpLandingThud();
        screenShakeRef.current = Math.max(screenShakeRef.current, 0.06 * soften);
        spawnBurst(safeX, supportY + 0.1, safeZ, biome.groundAccent, 5, 2.8);
      }
      coyoteTimerRef.current = t.usingTouch ? 0.16 : 0.1;
      jumpCountRef.current = 0;
    } else {
      if (heightAboveSupport > 0.55) wasAirborneRef.current = true;
      coyoteTimerRef.current = Math.max(0, coyoteTimerRef.current - dt);
    }

    const jumpTap = (t.taps.jump ?? 0) > 0;
    if (jumpTap) t.taps.jump = 0;
    const jumpPressed = input.actions.jump || input.actions.confirm || jumpTap;
    let vy = currentVel.y;
    glidingRef.current = false;
    skiffHopCdRef.current = Math.max(0, skiffHopCdRef.current - dt);
    if (jumpPressed && !lastJumpPressedRef.current) {
      if (inVehicleRef.current) {
        if (skiffHopCdRef.current <= 0) {
          vy = 13.2;
          skiffHopCdRef.current = 0.85;
          gameAudio.playRetroJump();
          spawnBurst(safeX, Math.max(0.2, curPos.y), safeZ, '#38bdf8', 7, 5);
        }
      } else if (coyoteTimerRef.current > 0 || (getConfig('enableDoubleJump') && jumpCountRef.current < 2)) {
        const lgBonus = (buffRef.current.type === 'lowgrav' ? 1.32 : 1) * pMods.jumpMult;
        vy = getConfig('jumpForce') * (biome.gravityScale < 0.7 ? 1.05 : 1) * lgBonus;
        coyoteTimerRef.current = 0; jumpCountRef.current += 1;
        gameAudio.playRetroJump();
      }
    } else if (jumpPressed && !grounded && vy < -1.5 && jumpCountRef.current >= 1) {
      vy = Math.max(vy, pMods.gravityMult < 0.8 ? -1.4 : -2.6);
      glidingRef.current = true;
    }
    // Apply Astral Low-Grav Flask + Featherfall enchantment buoyancy when descending airborne
    const airBuoyancy = Math.max(
      pMods.gravityMult < 0.99 ? (1 - pMods.gravityMult) * 0.82 : 0,
      effWeapon.featherfallPct > 0 ? effWeapon.featherfallPct * 0.72 : 0,
    );
    if (!grounded && !inVehicleRef.current && airBuoyancy > 0 && vy < 4) {
      vy += Math.abs(getConfig('gravity')) * airBuoyancy * dt;
    }
    lastJumpPressedRef.current = jumpPressed;

    // Preserve horizontal/vertical impulse from movement abilities (phase_blink, grapple_surge, exo_hover)!
    if (dashTimerRef.current > 0) {
      dashTimerRef.current = Math.max(0, dashTimerRef.current - dt);
      const decay = Math.exp(-3.2 * dt);
      dashVelRef.current.x *= decay;
      dashVelRef.current.z *= decay;
      vx = dashVelRef.current.x + vx * 0.25;
      vz = dashVelRef.current.z + vz * 0.25;
      if (dashUseYRef.current) {
        vy = Math.max(vy, dashVelRef.current.y * 0.45);
        dashVelRef.current.y *= Math.exp(-2.2 * dt);
      }
      if (dashTimerRef.current <= 0) dashUseYRef.current = false;
    }

    // Smooth Ladder Climbing (when holding W or Space beside a mounted ladder)
    let isClimbing = false;
    if (!inVehicleRef.current && !inContraptionRef.current && !ziplineRef.current) {
      for (let i = 0; i < placedBuildsRef.current.length; i++) {
        const b = placedBuildsRef.current[i];
        if (b.type !== 'ladder') continue;
        const ldDist = Math.hypot(safeX - b.x, safeZ - b.z);
        if (ldDist < 1.35 && curPos.y >= b.y - 0.5 && curPos.y <= b.y + 3.85) {
          if (input.actions.up || jumpPressed) {
            vy = 6.4;
            isClimbing = true;
            coyoteTimerRef.current = 0.14;
            jumpCountRef.current = 0;
          } else if (input.actions.down) {
            vy = -3.8;
            isClimbing = true;
          }
          break;
        }
      }
    }
    climbingLadderRef.current = isClimbing;

    // Rapid tensioned Zipline Cable traversal (Space detaches early!)
    if (ziplineRef.current) {
      const zp = ziplineRef.current;
      if (jumpPressed && !lastJumpPressedRef.current) {
        ziplineRef.current = null;
        vy = 6.8;
        gameAudio.playRetroJump();
      } else {
        const zipSpeed = 28;
        zp.progress += (zipSpeed * dt) / Math.max(1, zp.dist);
        const u = Math.min(1, zp.progress);
        const sag = Math.min(1.6, zp.dist * 0.028) * Math.sin(u * Math.PI);
        const zx = zp.sx + (zp.ex - zp.sx) * u;
        const zy = zp.sy + (zp.ey - zp.sy) * u - sag - 0.65;
        const zz = zp.sz + (zp.ez - zp.sz) * u;
        body.setTranslation({ x: zx, y: zy, z: zz }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        speedLinesRef.current = Math.max(speedLinesRef.current, 0.58);
        if (u >= 1) {
          ziplineRef.current = null;
          body.setLinvel({ x: 0, y: 4.5, z: 0 }, true);
          gameAudio.playConfirmSelect();
        }
      }
    } else if (inContraptionRef.current && contraptionStateRef.current && contraptionAssemblyRef.current) {
      const cState = contraptionStateRef.current;
      const cAsm = contraptionAssemblyRef.current;
      const cThrottle = (input.actions.up ? 1 : 0) - (input.actions.down ? 1 : 0) + (t.stickActive ? -t.stickY : 0);
      const cSteer = (input.actions.right ? 1 : 0) - (input.actions.left ? 1 : 0) + (t.stickActive ? t.stickX : 0);
      stepContraptionPhysics(
        cState,
        {
          throttle: Math.max(-1, Math.min(1, cThrottle)),
          steer: Math.max(-1, Math.min(1, cSteer)),
          boost: Boolean(input.actions.sprint),
          brake: cState.isAerialCapable ? false : Boolean(input.actions.jump),
          ascend: cState.isAerialCapable ? Boolean(input.actions.jump) : false,
          descend: cState.isAerialCapable ? Boolean(input.actions.crouch) : false,
        },
        () => 0,
        dt,
      );
      yawRef.current = cState.yaw;
      if (contraptionRigRef.current) {
        contraptionRigRef.current.rotation.order = 'YXZ';
        contraptionRigRef.current.position.set(cState.x, cState.y, cState.z);
        contraptionRigRef.current.rotation.set(cState.pitch, cState.yaw, cState.roll);
      }
      // Headlights toggle [L] while driving (zero React state!)
      const hlDown = Boolean(input.actions.headlights);
      if (hlDown && !lastHeadlightsKeyRef.current) {
        cState.headlightsOn = !cState.headlightsOn;
        combatAudio.playHeadlightClick(cState.headlightsOn);
      }
      lastHeadlightsKeyRef.current = hlDown;

      // Keep player physics body synced cleanly to the contraption seat for compass/minimap/enemies/storm
      body.setTranslation({ x: cState.x, y: cState.y + 0.65, z: cState.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerPosRef.current.set(cState.x, cState.y + 0.65, cState.z);
      contraptionJetAudioCdRef.current = Math.max(0, contraptionJetAudioCdRef.current - dt);
      if (cState.boosting) {
        speedLinesRef.current = Math.max(speedLinesRef.current, 0.56);
        if (contraptionJetAudioCdRef.current <= 0) {
          contraptionJetAudioCdRef.current = 0.34;
          combatAudio.playThrusterJet();
        }
        if (Math.random() < 0.65) {
          spawnBurst(
            cState.x + Math.sin(cState.yaw) * (cAsm.halfLength + 0.4),
            cState.y + 0.85,
            cState.z + Math.cos(cState.yaw) * (cAsm.halfLength + 0.4),
            '#38bdf8',
            2,
            5.5,
          );
        }
      }

      // Momentum Ramming Physics against enemies & destructible Salvage Props (0.45s per-target CD!)
      const ram = computeContraptionRamImpact(
        cState.speedMs,
        cState.totalMass,
        cState.ramBumperCount,
        cState.boosting,
      );
      if (ram.active) {
        const hitRad = Math.max(cAsm.halfWidth, cAsm.halfLength) + 1.4;
        const rFwdX = -Math.sin(cState.yaw);
        const rFwdZ = -Math.cos(cState.yaw);
        const ramCds = contraptionRamCdRef.current;

        const ramEnemies = eGrid.queryRadius(cState.x, cState.z, hitRad, enemyQueryBufRef.current);
        let didImpact = false;
        for (let ei = 0; ei < ramEnemies.length; ei++) {
          const e = ramEnemies[ei];
          if (!e.alive || e.kind === 'drone') continue;
          const lastHit = ramCds.get(e.id) ?? -10;
          if (tClock - lastHit < 0.45) continue;
          const distE = Math.hypot(e.x - cState.x, e.z - cState.z);
          if (distE > hitRad + 0.75 * e.scale) continue;

          ramCds.set(e.id, tClock);
          didImpact = true;
          applyDamageToEnemy(e, ram.damage, 'Kinetic', cState.ramBumperCount > 0 || cState.boosting);
          if (e.kind !== 'boss') {
            const awayX = e.x - cState.x;
            const awayZ = e.z - cState.z;
            const aLen = Math.max(0.1, Math.hypot(awayX, awayZ));
            const kb = ram.knockback * 0.42;
            e.x += (awayX / aLen * 0.5 + rFwdX * 0.5) * kb;
            e.z += (awayZ / aLen * 0.5 + rFwdZ * 0.5) * kb;
          }
          spawnBurst(e.x, e.y + 1.1 * e.scale, e.z, cState.ramBumperCount > 0 ? '#fbbf24' : '#e2e8f0', 12, 9.5);
          eventBus.emit('contraption:ram_hit', {
            targetKind: 'enemy',
            targetId: e.id,
            speedMs: Number(cState.speedMs.toFixed(1)),
            damage: ram.damage,
            hasBumper: cState.ramBumperCount > 0,
            boosting: cState.boosting,
            biomeId: biome.id,
          });
        }

        const ramSalv = salvageGridRef.current.queryRadius(cState.x, cState.z, hitRad, salvageQueryBufRef.current);
        for (let si = 0; si < ramSalv.length; si++) {
          const sp = ramSalv[si];
          if (!sp.alive) continue;
          const lastHit = ramCds.get(sp.id) ?? -10;
          if (tClock - lastHit < 0.45) continue;
          ramCds.set(sp.id, tClock);
          didImpact = true;
          const sDmg = ram.shattersSalvage ? Math.max(260, ram.damage * 2.5) : Math.round(ram.damage * 1.1);
          applyDamageToSalvage(sp, sDmg, false);
          lootMagnetTimerRef.current = Math.max(lootMagnetTimerRef.current, 1.4);
          eventBus.emit('contraption:ram_hit', {
            targetKind: 'salvage',
            targetId: sp.id,
            speedMs: Number(cState.speedMs.toFixed(1)),
            damage: sDmg,
            hasBumper: cState.ramBumperCount > 0,
            boosting: cState.boosting,
            biomeId: biome.id,
          });
        }

        if (didImpact) {
          combatAudio.playContraptionRam(cState.ramBumperCount > 0, ram.damage >= 80);
          screenShakeRef.current = Math.max(screenShakeRef.current, cState.ramBumperCount > 0 ? 0.24 : 0.16);
          const slowdown = 1 - Math.min(0.42, 0.28 * ram.recoilMult);
          cState.vx *= slowdown;
          cState.vz *= slowdown;
        }
      }

      // === Mounted Pulse Cannon (LMB) & Rotary Mining Drill (RMB) — Pass 29 ===
      contraptionTurretCdRef.current = Math.max(0, contraptionTurretCdRef.current - dt);
      contraptionDrillTickCdRef.current = Math.max(0, contraptionDrillTickCdRef.current - dt);
      contraptionDrillAudioCdRef.current = Math.max(0, contraptionDrillAudioCdRef.current - dt);
      cState.turretAimYaw = contraptionAimYawRef.current;
      cState.turretAimPitch = pitchRef.current;
      cState.turretRecoil = Math.max(0, cState.turretRecoil - 6.5 * dt);

      const cFireHeld = Boolean(input.pointer.down || input.pointer.pendingFire || t.held.fire);
      if (cState.turretCount > 0 && cFireHeld && contraptionTurretCdRef.current <= 0) {
        input.pointer.pendingFire = false;
        const volley = computeMountedTurretVolley(cState.turretCount, cState.battery);
        if (volley.canFire) {
          cState.battery = Math.max(0, cState.battery - volley.batteryCost);
          contraptionTurretCdRef.current = volley.cooldownSec;
          cState.turretRecoil = 1.0;
          contraptionCannonSideRef.current *= -1;
          const aimYaw = cState.yaw + contraptionAimYawRef.current;
          const aimPitch = pitchRef.current;
          const aCosP = Math.cos(aimPitch);
          const aimDirX = -Math.sin(aimYaw) * aCosP;
          const aimDirY = Math.sin(aimPitch);
          const aimDirZ = -Math.cos(aimYaw) * aCosP;
          const sideX = Math.cos(cState.yaw) * 0.85 * contraptionCannonSideRef.current;
          const sideZ = -Math.sin(cState.yaw) * 0.85 * contraptionCannonSideRef.current;
          const muzzleX = cState.x + sideX + aimDirX * 1.6;
          const muzzleY = cState.y + 1.48 + aimDirY * 1.2;
          const muzzleZ = cState.z + sideZ + aimDirZ * 1.6;
          const wallMax = getLineOfSightMaxDist(
            muzzleX, muzzleY, muzzleZ, aimDirX, aimDirY, aimDirZ, 125, worldData.buildings, placedBuildsRef.current,
          );
          let hitE: EnemyEntity | null = null;
          let bestD = wallMax;
          for (let ei = 0; ei < enemiesRef.current.length; ei++) {
            const en = enemiesRef.current[ei];
            if (!en.alive) continue;
            _vecB.set(en.x - muzzleX, en.y + 1.15 * en.scale - muzzleY, en.z - muzzleZ);
            const distE = _vecB.length();
            if (distE > bestD) continue;
            _vecB.divideScalar(Math.max(0.05, distE));
            if (aimDirX * _vecB.x + aimDirY * _vecB.y + aimDirZ * _vecB.z > 0.945) {
              bestD = distE;
              hitE = en;
            }
          }
          if (hitE) {
            spawnTracer(muzzleX, muzzleY, muzzleZ, hitE.x, hitE.y + 1.15 * hitE.scale, hitE.z, '#38bdf8');
            applyDamageToEnemy(hitE, volley.damage, 'Shock', Math.random() < 0.22);
          } else {
            const endD = Math.min(wallMax, 88);
            const ex = muzzleX + aimDirX * endD;
            const ey = muzzleY + aimDirY * endD;
            const ez = muzzleZ + aimDirZ * endD;
            spawnTracer(muzzleX, muzzleY, muzzleZ, ex, ey, ez, '#38bdf8');
            if (wallMax < 125) spawnBurst(ex, ey, ez, '#38bdf8', 5, 5.5);
          }
          combatAudio.playPulseCannon(cState.turretCount);
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.06);
          muzzleFlashRef.current = 0.05;
          eventBus.emit('contraption:turret_fired', {
            turretCount: cState.turretCount,
            damage: volley.damage,
            batteryCost: volley.batteryCost,
            hitEnemyId: hitE?.id ?? null,
            biomeId: biome.id,
          });
        } else {
          contraptionTurretCdRef.current = 0.35;
          gameAudio.playErrorBuzz();
        }
      }

      const wantDrill = cState.drillCount > 0 && Boolean(input.pointer.rightDown);
      cState.drilling = wantDrill;
      if (wantDrill) {
        const dTick = computeDrillHarvestTick(cState.drillCount, cbRef.current.saveData.toolTier ?? 1, cState.battery, dt);
        cState.battery = Math.max(0, cState.battery - dTick.batteryDrain);
        cState.drillSpinAngle = (cState.drillSpinAngle + (dTick.throttled ? 9 : 26) * dt) % (Math.PI * 20);
        if (contraptionDrillAudioCdRef.current <= 0) {
          contraptionDrillAudioCdRef.current = 0.18;
          combatAudio.playRotaryDrill();
        }
        if (contraptionDrillTickCdRef.current <= 0) {
          contraptionDrillTickCdRef.current = DRILL_COOLDOWN_SEC;
          const noseX = cState.x - Math.sin(cState.yaw) * (cAsm.halfLength + 0.35);
          const noseZ = cState.z - Math.cos(cState.yaw) * (cAsm.halfLength + 0.35);
          const hitDmg = Math.max(12, Math.round(dTick.dps * DRILL_COOLDOWN_SEC));
          const hasFortune = cbRef.current.saveData.companion === 'Crystal Fox' || (cbRef.current.saveData.skills.Survival?.level ?? 1) >= 3;

          const nearNodes = nodesGridRef.current.queryRadius(noseX, noseZ, DRILL_REACH_M, nodeQueryBufRef.current);
          let drilledAny = false;
          for (let ni = 0; ni < nearNodes.length; ni++) {
            const n = nearNodes[ni];
            if (!n.alive) continue;
            const hRes = resolveHarvestHit(
              dTick.effectiveTier,
              n.material,
              hitDmg,
              false,
              hasFortune,
              activeMutators.includes('double_loot'),
              n.hp,
            );
            n.hp = Math.max(hRes.canHarvest ? 0 : 1, n.hp - hRes.damageDealt);
            pushNodeShake(n.id, 0.24);
            spawnBurst(n.x, 1.15, n.z, hRes.canHarvest ? MATERIALS[n.material].color : '#fb7185', hRes.canHarvest ? 7 : 3, 6.2);
            const destroyed = hRes.canHarvest && n.hp <= 0;
            if (destroyed) {
              n.alive = false;
              const bonusH = armorStats.harvestYieldMult > 1 ? 1 : 0;
              hRes.drops.forEach((drop, dIdx) => {
                const amt = drop.amount + (dIdx === 0 ? bonusH : 0);
                cbRef.current.onNodeHarvested(drop.material, amt);
                spawnLootPop({
                  id: `drld_${nextIdRef.current++}`, kind: 'material', material: drop.material,
                  label: `${drop.material} +${amt}`, amount: amt, rarity: MATERIALS[drop.material].rarity,
                  x: n.x + dIdx * 0.5, y: 0.7, z: n.z, collected: false,
                });
              });
              lootMagnetTimerRef.current = Math.max(lootMagnetTimerRef.current, 1.4);
              pushFloatNum(n.x, 2.1, n.z, `DRILL T${dTick.effectiveTier}!`, '#fde047', true);
              dirtyNodeListRef.current = true;
            }
            eventBus.emit('contraption:drill_harvest', {
              targetKind: 'node',
              targetId: n.id,
              effectiveTier: dTick.effectiveTier,
              damage: hRes.damageDealt,
              destroyed,
              biomeId: biome.id,
            });
            drilledAny = true;
            break;
          }

          const nearSalv = salvageGridRef.current.queryRadius(noseX, noseZ, DRILL_REACH_M, salvageQueryBufRef.current);
          for (let si = 0; si < nearSalv.length; si++) {
            const sp = nearSalv[si];
            if (!sp.alive) continue;
            const prevAlive = sp.alive;
            applyDamageToSalvage(sp, hitDmg * 1.45, true);
            lootMagnetTimerRef.current = Math.max(lootMagnetTimerRef.current, 1.5);
            eventBus.emit('contraption:drill_harvest', {
              targetKind: 'salvage',
              targetId: sp.id,
              effectiveTier: dTick.effectiveTier,
              damage: Math.round(hitDmg * 1.45),
              destroyed: prevAlive && !sp.alive,
              biomeId: biome.id,
            });
            drilledAny = true;
            break;
          }

          if (drilledAny) {
            screenShakeRef.current = Math.max(screenShakeRef.current, 0.08);
          } else {
            spawnBurst(noseX, cState.y + 0.72, noseZ, '#fbbf24', 2, 4.2);
          }
        }
      } else if (cState.drillCount > 0) {
        cState.drillSpinAngle = (cState.drillSpinAngle + 2.2 * dt) % (Math.PI * 20);
      }
    } else {
      lastHeadlightsKeyRef.current = false;
      body.setLinvel(toVec3({ x: vx, y: vy, z: vz }), true);
    }

    if (grounded && moveLen > 0.25 && !inVehicleRef.current && !inContraptionRef.current && slideTimerRef.current <= 0) {
      stepTimerRef.current -= dt;
      if (stepTimerRef.current <= 0) {
        stepTimerRef.current = sprinting ? 0.28 : 0.42;
        if (!pMods.silentSteps) gameAudio.playFootstepStone();
      }
    }

    if (pilotedSkiffRef.current) {
      pilotedSkiffRef.current.visible = inVehicleRef.current;
      if (inVehicleRef.current) {
        pilotedSkiffRef.current.position.set(safeX, Math.max(0.05, curPos.y + 0.08 + Math.sin(tClock * 5) * 0.05), safeZ);
        pilotedSkiffRef.current.rotation.y = yawRef.current;
        const pScale = skiffBoostingRef.current ? 1.55 + Math.sin(tClock * 46) * 0.35 : 0.65 + moveAmtRef.current * 0.38;
        if (skiffPlumeLRef.current) skiffPlumeLRef.current.scale.set(skiffBoostingRef.current ? 1.3 : 0.9, pScale, skiffBoostingRef.current ? 1.3 : 0.9);
        if (skiffPlumeRRef.current) skiffPlumeRRef.current.scale.set(skiffBoostingRef.current ? 1.3 : 0.9, pScale, skiffBoostingRef.current ? 1.3 : 0.9);
        if (skiffBoostingRef.current && Math.random() < 0.55) {
          spawnBurst(safeX + Math.sin(yawRef.current) * 2.5, Math.max(0.4, curPos.y + 0.5), safeZ + Math.cos(yawRef.current) * 2.5, '#38bdf8', 2, 4.5);
        }
      }
    }

    if (playerMeshRef.current) {
      playerMeshRef.current.rotation.y = yawRef.current;
      // Imperative 60Hz articulated Chrono-Scavenger 3P animation (ZERO React re-renders!)
      const pr = playerRigRef.current;
      if (pr.root && thirdPersonRef.current) {
        const mAmt = moveAmtRef.current;
        const speedHz = sprinting ? 13.5 : 9.2;
        const stride = Math.sin(tClock * speedHz) * (sprinting ? 0.72 : 0.48) * mAmt;
        const slideK = slideBlendRef.current;
        if (pr.legL) pr.legL.rotation.x = slideK > 0.2 ? -0.95 : grounded ? stride : 0.35;
        if (pr.legR) pr.legR.rotation.x = slideK > 0.2 ? 0.35 : grounded ? -stride : -0.28;
        if (pr.torso) {
          pr.torso.position.y = 0.97 + Math.abs(Math.sin(tClock * speedHz * 2)) * 0.032 * mAmt - slideK * 0.24;
          pr.torso.rotation.x = (sprinting ? -0.18 : crouching ? -0.22 : -0.06) * mAmt + slideK * 0.55;
        }
        if (pr.head) {
          pr.head.rotation.x = THREE.MathUtils.clamp(pitchRef.current * 0.45, -0.42, 0.42);
        }
        if (pr.armL) pr.armL.rotation.x = -stride * 0.25 + (adsRef.current ? -0.25 : 0);
        if (pr.armR) pr.armR.rotation.x = recoilRef.current * 0.22 - swingRef.current * 1.1;
        const boostOn = !grounded || dashTimerRef.current > 0 || glidingRef.current;
        const plumeScale = boostOn ? 1.05 + Math.sin(tClock * 38) * 0.28 : 0.01;
        if (pr.thrusterGlowL) pr.thrusterGlowL.scale.set(1, plumeScale, 1);
        if (pr.thrusterGlowR) pr.thrusterGlowR.scale.set(1, plumeScale, 1);
      }
    }

    // Buttery damped screen-shake & smooth landing dip spring
    screenShakeRef.current *= Math.exp(-12 * dt);
    landDipRef.current *= Math.exp(-10 * dt);
    recoilPitchRef.current *= Math.exp(-11 * dt);
    const shakeX = Math.sin(tClock * 47) * screenShakeRef.current * 0.08;
    const shakeY = Math.cos(tClock * 59) * screenShakeRef.current * 0.08;
    const targetSlide = slideTimerRef.current > 0 ? 1 : 0;
    slideBlendRef.current = THREE.MathUtils.lerp(slideBlendRef.current, targetSlide, 1 - Math.exp(-14 * dt));
    const mechOn = mechTimerRef.current > 0;
    const mechStomp = mechOn ? Math.abs(Math.sin(tClock * 5.8)) * 0.09 * moveAmtRef.current : 0;
    const eyeH = (mechOn ? 2.82 : crouching ? 1.18 : inVehicleRef.current ? 2.15 : 1.72) - slideBlendRef.current * 0.62 - landDipRef.current * 1.1 + mechStomp;
    const slideTilt = -slideBlendRef.current * 0.08;
    _camEuler.set(pitchRef.current + recoilPitchRef.current + shakeY, yawRef.current + shakeX, slideTilt, 'YXZ');
    if (inContraptionRef.current && contraptionStateRef.current) {
      const cs = contraptionStateRef.current;
      const camDist = cs.isAerialCapable ? (cs.boosting ? 14.2 : 12.2) : (cs.boosting ? 10.6 : 9.2);
      const camHeight = cs.isAerialCapable ? 5.6 : 4.2;
      const pivX = cs.x;
      const pivY = cs.y + (cs.isAerialCapable ? 2.4 : 1.85);
      const pivZ = cs.z;
      const desiredX = cs.x + Math.sin(cs.yaw) * camDist;
      const desiredY = cs.y + camHeight;
      const desiredZ = cs.z + Math.cos(cs.yaw) * camDist;
      const rdx = desiredX - pivX;
      const rdy = desiredY - pivY;
      const rdz = desiredZ - pivZ;
      const rLen = Math.max(0.01, Math.hypot(rdx, rdy, rdz));
      let bestPull = rLen;
      for (let i = 0; i < worldData.buildings.length; i++) {
        const b = worldData.buildings[i];
        const hit = rayIntersectAABB(
          pivX, pivY, pivZ, rdx / rLen, rdy / rLen, rdz / rLen, bestPull,
          b.x - b.w * 0.5, 0, b.z - b.d * 0.5,
          b.x + b.w * 0.5, b.h, b.z + b.d * 0.5,
        );
        if (hit !== null && hit < bestPull) bestPull = hit;
      }
      const pull = bestPull < rLen ? Math.max(2.2, bestPull - 0.5) : rLen;
      camera.position.set(
        THREE.MathUtils.clamp(pivX + (rdx / rLen) * pull, -MAP_HALF + 0.8, MAP_HALF - 0.8),
        Math.max(1.2, pivY + (rdy / rLen) * pull),
        THREE.MathUtils.clamp(pivZ + (rdz / rLen) * pull, -MAP_HALF + 0.8, MAP_HALF - 0.8),
      );
      camera.lookAt(
        cs.x - Math.sin(cs.yaw + contraptionAimYawRef.current * (cs.turretCount > 0 ? 0.55 : 0)) * 6.5,
        cs.y + 1.35 + (cs.turretCount > 0 ? Math.sin(pitchRef.current) * 3.5 : 0),
        cs.z - Math.cos(cs.yaw + contraptionAimYawRef.current * (cs.turretCount > 0 ? 0.55 : 0)) * 6.5,
      );
    } else if (thirdPersonRef.current) {
      camera.quaternion.setFromEuler(_camEuler);
      const pivX = safeX;
      const pivY = curPos.y + eyeH + 0.45;
      const pivZ = safeZ;
      _vecC.set(0, 0.25, 5.2).applyQuaternion(camera.quaternion);
      const maxPull = _vecC.length();
      const dirX = _vecC.x / Math.max(0.001, maxPull);
      const dirY = _vecC.y / Math.max(0.001, maxPull);
      const dirZ = _vecC.z / Math.max(0.001, maxPull);
      let bestDist = maxPull;

      // Ray-vs-AABB pullback against world buildings
      for (let i = 0; i < worldData.buildings.length; i++) {
        const b = worldData.buildings[i];
        const hit = rayIntersectAABB(
          pivX, pivY, pivZ, dirX, dirY, dirZ, bestDist,
          b.x - b.w * 0.5, 0, b.z - b.d * 0.5,
          b.x + b.w * 0.5, b.h, b.z + b.d * 0.5,
        );
        if (hit !== null && hit < bestDist) bestDist = hit;
      }
      // Ray-vs-AABB pullback against solid player-built structures
      for (let i = 0; i < placedBuildsRef.current.length; i++) {
        const pb = placedBuildsRef.current[i];
        if (!SOLID_COVER_BUILD_TYPES.has(pb.type) && pb.type !== 'foundation' && pb.type !== 'roof') continue;
        const pd = BUILD_PIECE_MAP.get(pb.type);
        if (!pd) continue;
        const rot90 = Math.abs(Math.sin(pb.rotY)) > 0.7;
        const hw = (rot90 ? pd.size[2] : pd.size[0]) * 0.5;
        const hd = (rot90 ? pd.size[0] : pd.size[2]) * 0.5;
        const hit = rayIntersectAABB(
          pivX, pivY, pivZ, dirX, dirY, dirZ, bestDist,
          pb.x - hw, pb.y, pb.z - hd,
          pb.x + hw, pb.y + pd.size[1], pb.z + hd,
        );
        if (hit !== null && hit < bestDist) bestDist = hit;
      }
      const clampedDist = bestDist < maxPull ? Math.max(0.55, bestDist - 0.35) : maxPull;
      const camX = THREE.MathUtils.clamp(pivX + dirX * clampedDist, -MAP_HALF + 0.8, MAP_HALF - 0.8);
      const camZ = THREE.MathUtils.clamp(pivZ + dirZ * clampedDist, -MAP_HALF + 0.8, MAP_HALF - 0.8);
      const camFloor = getSupportHeight(camX, pivY, camZ, placedBuildsRef.current) + 0.45;
      camera.position.set(camX, Math.max(camFloor, pivY + dirY * clampedDist), camZ);
    } else {
      camera.position.set(safeX, curPos.y + eyeH + Math.sin(tClock * 10.5) * 0.026 * moveAmtRef.current, safeZ);
      camera.quaternion.setFromEuler(_camEuler);
    }

    // Toggle UPGRADE / REPAIR [U] and BLUEPRINTS [P] cleanly ONLY while inside Build Mode!
    const upgKeyDown = cbRef.current.buildMode && input.actions.buildUpgrade;
    if (upgKeyDown && !lastBuildUpgradeKeyRef.current) {
      const nextTool: BuildSubTool = (cbRef.current.buildSubTool ?? 'place') === 'upgrade' ? 'place' : 'upgrade';
      cbRef.current.onSetBuildSubTool?.(nextTool);
      gameAudio.playCrispClick();
    }
    lastBuildUpgradeKeyRef.current = upgKeyDown;

    const bpOpenKeyDown = cbRef.current.buildMode && input.actions.blueprintLibrary;
    if (bpOpenKeyDown && !lastBpOpenKeyRef.current) {
      cbRef.current.onOpenBlueprintModal?.();
      gameAudio.playCrispClick();
    }
    lastBpOpenKeyRef.current = bpOpenKeyDown;

    // Dismantle aimed placed build piece in Build Mode via RMB or X (outside Build Mode, RMB stays ADS & X stays moveAbility!)
    const dismantleRaw = cbRef.current.buildMode && (input.pointer.rightDown || input.actions.moveAbility);
    if (cbRef.current.buildMode && adsRef.current) {
      adsRef.current = false;
    }
    if (dismantleRaw && !lastDismantlePressedRef.current) {
      camera.getWorldDirection(_forward);
      _forward.normalize();
      const targetBuild = findDismantleTarget(
        camera.position.x, camera.position.y, camera.position.z,
        _forward.x, _forward.y, _forward.z, 22, placedBuildsRef.current,
      );
      if (targetBuild && targetBuild.id !== activeSkiffIdRef.current && targetBuild.id !== 'hub_skiff' && targetBuild.id !== 'starter_skiff' && !contraptionAssemblyRef.current?.partIds.includes(targetBuild.id)) {
        const ratio = cbRef.current.isCitadel ? 1.0 : 0.75;
        const col = resolveCascadeCollapse(placedBuildsRef.current, targetBuild.id, ratio);
        if (col.removed) {
          placedBuildsRef.current = col.remaining;
          setPlacedBuildsState([...col.remaining]);
          const removedIds = [col.removed.id, ...col.collapsed.map((c) => c.id)];
          if (ziplineRef.current && (removedIds.includes(ziplineRef.current.fromId) || removedIds.includes(ziplineRef.current.toId))) {
            ziplineRef.current = null;
          }
          cbRef.current.onBuildRefund?.(col.totalRefund, removedIds, cbRef.current.isCitadel);
          const refundCount = Object.values(col.totalRefund).reduce((a, b) => a + (b ?? 0), 0);
          spawnBurst(col.removed.x, col.removed.y + 1.0, col.removed.z, '#fbbf24', 12, 6.2);
          eventBus.emit('build:dismantled', {
            buildId: col.removed.id,
            type: col.removed.type,
            isCitadel: cbRef.current.isCitadel,
            collapsedCount: col.collapsed.length,
            refundCount,
          });
          if (col.collapsed.length > 0) {
            combatAudio.playCascadeCollapse();
            screenShakeRef.current = Math.max(screenShakeRef.current, 0.28);
            for (let ci = 0; ci < col.collapsed.length; ci++) {
              const cb = col.collapsed[ci];
              spawnBurst(cb.x, cb.y + 1.0, cb.z, '#f97316', 14, 8.5);
            }
            eventBus.emit('build:collapsed', {
              rootBuildId: col.removed.id,
              collapsedCount: col.collapsed.length,
              biomeId: biome.id,
            });
            pushFloatNum(col.removed.x, col.removed.y + 2.2, col.removed.z, `CASCADE ×${col.collapsed.length}!`, '#fb923c', true);
          } else {
            combatAudio.playBuildDismantle();
          }
        }
      }
      if (input.pointer.rightDown) input.pointer.rightDown = false;
    }
    lastDismantlePressedRef.current = dismantleRaw;

    // === PRECISION ADS & ZERO-LAG SYNCHRONOUS WEAPON VIEWMODEL UPDATE ===
    const expFast = 1 - Math.exp(-16 * dt);
    const expMed = 1 - Math.exp(-11 * dt);
    const adsTarget = adsRef.current && !mechOn && !activeWeapon.isMelee && !cbRef.current.buildMode && !reloadingRef.current ? 1 : 0;
    adsBlendRef.current = THREE.MathUtils.lerp(adsBlendRef.current, adsTarget, expFast);
    const aB = adsBlendRef.current;
    const scopeActiveNow = adsCfg.useScopeOverlay && aB > 0.62 && !thirdPersonRef.current;

    const wr = weaponRigRef.current;
    if (wr.root && wr.body) {
      const showVm = !thirdPersonRef.current && !scopeActiveNow && !inVehicleRef.current && !inContraptionRef.current;
      wr.root.visible = showVm;
      if (showVm) {
        wr.root.position.copy(camera.position);
        wr.root.quaternion.copy(camera.quaternion);

        drawBlendRef.current *= Math.exp(-9.5 * dt);
        boltKickRef.current *= Math.exp(-18 * dt);
        pumpRackRef.current *= Math.exp(-9.0 * dt);
        const isInspDown = input.actions.inspect;
        if (isInspDown && !lastInspectPressedRef.current && !reloadingRef.current && !cbRef.current.buildMode) {
          inspectTimerRef.current = 2.1;
          combatAudio.playReloadClick();
        }
        lastInspectPressedRef.current = isInspDown;
        inspectTimerRef.current = Math.max(0, inspectTimerRef.current - dt);

        const cantTarget = (sprintRef.current || slideTimerRef.current > 0) && adsTarget === 0 && !activeWeapon.isMelee && !cbRef.current.buildMode ? 1 : 0;
        cantBlendRef.current = THREE.MathUtils.lerp(cantBlendRef.current, cantTarget, expMed);

        const cB = cantBlendRef.current;
        const drawB = drawBlendRef.current;
        const rec = recoilRef.current;
        const sw = swingRef.current;
        const stab = 1 - aB * 0.92; // Precision breathing/sway stabilization during ADS!
        const bob = moveAmtRef.current * stab;
        const bobSpeed = sprintRef.current ? 12.2 : 8.6;
        const bobX = Math.cos(tClock * bobSpeed * 0.5) * 0.015 * bob;
        const bobY = Math.abs(Math.sin(tClock * bobSpeed * 0.5)) * 0.015 * bob;
        const breathX = Math.sin(tClock * 1.45) * 0.0026 * stab;
        const breathY = Math.cos(tClock * 2.15) * 0.003 * stab;

        let rldPosY = 0; let rldRotX = 0; let rldRotZ = 0; let magDropY = 0;
        if (reloadingRef.current) {
          const rp = 1 - Math.max(0, Math.min(1, reloadTimerRef.current / Math.max(0.25, reloadTotalRef.current)));
          const lift = Math.sin(rp * Math.PI);
          rldPosY = -lift * 0.08;
          rldRotX = -lift * 0.48;
          rldRotZ = lift * 0.52;
          if (rp > 0.22 && rp < 0.76) {
            const mp = Math.sin(((rp - 0.22) / 0.54) * Math.PI);
            magDropY = -mp * 0.22;
          }
        }

        let inspRotY = 0; let inspRotZ = 0; let inspX = 0;
        if (inspectTimerRef.current > 0) {
          const ip = 1 - inspectTimerRef.current / 2.1;
          const wave = Math.sin(ip * Math.PI);
          inspRotY = Math.sin(ip * Math.PI * 2) * 0.48 * wave;
          inspRotZ = wave * 0.34;
          inspX = -wave * 0.08;
        }

        const baseX = THREE.MathUtils.lerp(0.26, 0.0, aB) - cB * 0.08 + swayXRef.current * stab + bobX + breathX + inspX;
        const baseY = THREE.MathUtils.lerp(-0.22, adsCfg.aimY, aB) - cB * 0.032 - drawB * 0.28 - landDipRef.current * 0.45 * stab + bobY + breathY + rldPosY - rec * (0.016 * (1 - aB * 0.4));
        // Shift viewmodel slightly forward (-0.08) so stocks never touch the sharpened camera.near (0.1) plane!
        const baseZ = THREE.MathUtils.lerp(-0.52, adsCfg.aimZ - 0.1, aB) + rec * (0.08 * (1 - aB * 0.35));

        wr.body.position.set(baseX, baseY, baseZ);
        const meleeSide = swingSideRef.current;
        wr.body.rotation.set(
          rec * (0.12 * (1 - aB * 0.65)) - sw * 0.95 + rldRotX - cB * 0.18 - drawB * 0.45 + swayYRef.current * 1.2 * stab,
          cB * 0.46 + sw * 0.48 * meleeSide + inspRotY - swayXRef.current * 1.3 * stab,
          -sw * 0.42 * meleeSide + rldRotZ + cB * 0.3 + inspRotZ,
        );

        if (wr.bolt) {
          if (activeWeapon.cls === 'Bow') wr.bolt.position.z = -0.18 + aB * 0.12;
          else wr.bolt.position.z = (activeWeapon.cls === 'Pistol' ? -0.04 : -0.06) + boltKickRef.current * 0.075;
        }
        if (wr.pump) wr.pump.position.z = -0.26 + Math.sin(pumpRackRef.current * Math.PI) * 0.11;
        if (wr.mag) wr.mag.position.y = (effWeapon.attachments.mag ? -0.11 : -0.088) + magDropY;
        if (wr.rotor) {
          wr.rotor.rotation.z = tClock * (cbRef.current.buildMode ? 1.5 : 3.2 + boltKickRef.current * 8.0);
          wr.rotor.rotation.y = cbRef.current.buildMode ? tClock * 1.4 : 0;
        }
        if (wr.laserBeam) {
          wr.laserBeam.visible = !activeWeapon.isMelee && !cbRef.current.buildMode && aB < 0.7;
        }
        if (wr.ledMats.length === 5 && !activeWeapon.isMelee) {
          const frac = ammoRef.current / Math.max(1, effWeapon.magSize);
          const colHex = frac <= 0.25 ? (Math.sin(tClock * 18) > 0 ? '#fb7185' : '#450a0a') : frac <= 0.5 ? '#fbbf24' : ELEMENT_COLOR[effWeapon.element];
          wr.ledMats.forEach((m, i) => { m.color.set(frac > i * 0.2 ? colHex : '#1e293b'); });
        }
        if (wr.heatMat) {
          const h = beamHeatRef.current;
          wr.heatMat.color.setRGB(
            1.0,
            THREE.MathUtils.lerp(0.82, 0.24, Math.max(0, h - 0.35) / 0.65),
            THREE.MathUtils.lerp(0.2, 0.08, h),
          );
        }
        if (wr.flash) {
          const showFlash = muzzleFlashRef.current > 0 && !activeWeapon.isMelee && !cbRef.current.buildMode;
          wr.flash.visible = showFlash;
          if (showFlash) {
            const sc = (activeWeapon.cls === 'Shotgun' || activeWeapon.cls === 'Launcher' ? 0.44 : 0.3) + Math.random() * 0.14;
            wr.flash.scale.set(sc, sc, 1);
            wr.flash.rotation.z = Math.random() * Math.PI * 2;
          }
        }
      }
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const baseFov = getConfig('fov');
      const aspect = size.width / Math.max(1, size.height);
      const portraitBase = aspect < 1 ? Math.min(82, baseFov / Math.pow(Math.max(aspect, 0.45), 0.45)) : baseFov;
      const zoomDrop = adsCfg.zoomFovOffset * aB;
      const boostKick = skiffBoostingRef.current ? 13 : inVehicleRef.current ? 4.5 : 0;
      const targetFov = Math.max(20, portraitBase - zoomDrop + (aB < 0.2 ? (boostKick || (slideTimerRef.current > 0 ? 11 : glidingRef.current ? 9 : sprinting ? 6.5 : 0)) : 0));
      if (Math.abs(camera.fov - targetFov) > 0.18) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 14 * dt);
        camera.updateProjectionMatrix();
      }
    }

    if (muzzleLightRef.current) {
      muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - dt);
      muzzleLightRef.current.intensity = muzzleFlashRef.current > 0 ? 18 : 0;
      camera.getWorldDirection(_forward);
      muzzleLightRef.current.position.set(camera.position.x + _forward.x * 1.1, camera.position.y + _forward.y * 1.1, camera.position.z + _forward.z * 1.1);
    }

    // Decay timers
    fireTimerRef.current = Math.max(0, fireTimerRef.current - dt);
    recoilRef.current = Math.max(0, recoilRef.current - 3.8 * dt);
    bloomRef.current = Math.max(0, bloomRef.current - 2.2 * dt);
    swingRef.current = Math.max(0, swingRef.current - 5.4 * dt);
    hitMarkerRef.current = Math.max(0, hitMarkerRef.current - dt);
    killFlashRef.current = Math.max(0, killFlashRef.current - dt * 1.8);
    damageFlashRef.current = Math.max(0, damageFlashRef.current - dt * 2.2);
    teleporterCdRef.current = Math.max(0, teleporterCdRef.current - dt);
    warpFlashRef.current = Math.max(0, warpFlashRef.current - dt * 2.1);
    timeStopTimerRef.current = Math.max(0, timeStopTimerRef.current - dt);
    berserkTimerRef.current = Math.max(0, berserkTimerRef.current - dt);
    cloakTimerRef.current = Math.max(0, cloakTimerRef.current - dt);
    bulletTimeTimerRef.current = Math.max(0, bulletTimeTimerRef.current - dt);
    parryTimerRef.current = Math.max(0, parryTimerRef.current - dt);
    phantomTimerRef.current = Math.max(0, phantomTimerRef.current - dt);
    speedLinesRef.current = Math.max(0, speedLinesRef.current - dt * 1.4);
    critBuffTimerRef.current = Math.max(0, critBuffTimerRef.current - dt);
    lootMagnetTimerRef.current = Math.max(0, lootMagnetTimerRef.current - dt);
    vaultPingTimerRef.current = Math.max(0, vaultPingTimerRef.current - dt);
    mechRocketCdRef.current = Math.max(0, mechRocketCdRef.current - dt);
    if (mechTimerRef.current > 0) {
      mechTimerRef.current = Math.max(0, mechTimerRef.current - dt);
      if (mechTimerRef.current <= 0) {
        mechShieldRef.current = 0;
        setMechActiveState(false);
        gameAudio.playPowerupChime();
        eventBannerRef.current = { text: 'ARMORED WALKER EJECTED', timer: 2.2 };
      } else if (adsRef.current && mechRocketCdRef.current <= 0 && !cbRef.current.buildMode) {
        mechRocketCdRef.current = 0.92;
        camera.getWorldDirection(_forward);
        _forward.normalize();
        _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        const visT = enemiesRef.current.filter((e) => e.alive && Math.hypot(e.x - safeX, e.z - safeZ) < 88);
        for (let ri = 0; ri < 2; ri++) {
          const tgt = visT.length > 0 ? visT[ri % visT.length] : null;
          const side = ri === 0 ? -0.9 : 0.9;
          spawnExtraProj({
            kind: 'rocket',
            x: camera.position.x + _forward.x * 0.9 + _right.x * side,
            y: camera.position.y + 0.15,
            z: camera.position.z + _forward.z * 0.9 + _right.z * side,
            vx: _forward.x * 24, vy: _forward.y * 24 + 4.2, vz: _forward.z * 24,
            dmg: 88, elem: 'Fire', color: '#fb923c', life: 3.6, bounces: 0,
            targetId: tgt?.id ?? null, stuckEnemyId: null,
          });
        }
        combatAudio.playWeaponFire('Launcher');
        screenShakeRef.current = Math.max(screenShakeRef.current, 0.14);
      }
    }
    if (killstreakTimerRef.current > 0) {
      killstreakTimerRef.current -= dt;
      if (killstreakTimerRef.current <= 0) { killstreakRef.current = 0; killstreakTextRef.current = ''; }
    }
    if (buffRef.current.timer > 0) { buffRef.current.timer -= dt; if (buffRef.current.timer <= 0) { buffRef.current.type = ''; activeMealBuffRef.current = ''; } }
    if (comboRef.current.timer > 0) comboRef.current.timer -= dt;
    if (eventBannerRef.current.timer > 0) eventBannerRef.current.timer -= dt;
    (['movement', 'tactical', 'utility', 'ultimate'] as AbilitySlot[]).forEach((s) => { abilityCdRef.current[s] = Math.max(0, abilityCdRef.current[s] - dt); });

    historyTimerRef.current += dt;
    if (historyTimerRef.current >= 0.6) {
      historyTimerRef.current = 0;
      safeHistoryRef.current.push({ x: curPos.x, y: curPos.y, z: curPos.z, hp: hpRef.current });
      if (safeHistoryRef.current.length > 6) safeHistoryRef.current.shift();
    }

    // Generous hero shield regen (+ Chrono Shield Elixir + Vanguard armor set!) + gentle out-of-combat low-HP recovery!
    const shieldRate = ((cbRef.current.saveData.companion === 'Mini-Drone' ? 17 : 11) + pMods.shieldRegenBonus) * armorStats.shieldRegenMult;
    if (shieldRegenDelayRef.current > 0) shieldRegenDelayRef.current -= dt;
    else if (shieldRef.current < maxShieldRef.current) shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + shieldRate * dt);

    outOfCombatTimerRef.current += dt;
    if (outOfCombatTimerRef.current > 4.0 && hpRef.current < maxHpRef.current * 0.55) {
      hpRef.current = Math.min(maxHpRef.current * 0.55, hpRef.current + 9 * dt);
    }

    const rDown = input.actions.reload;
    if (rDown && !lastReloadPressedRef.current) {
      if (cbRef.current.buildMode) { buildRotRef.current += Math.PI / 2; combatAudio.playBuildSnap(); }
      else if (!activeWeapon.isMelee && !reloadingRef.current && ammoRef.current < effWeapon.magSize) {
        reloadingRef.current = true;
        reloadTotalRef.current = Math.max(0.5, activeWeapon.reloadSec);
        reloadTimerRef.current = reloadTotalRef.current;
        combatAudio.playReloadClick();
      }
    }
    lastReloadPressedRef.current = rDown;

    if (reloadingRef.current) {
      reloadTimerRef.current -= dt * pMods.reloadSpeedMult * armorStats.reloadSpeedMult;
      reloadAmtRef.current = THREE.MathUtils.lerp(reloadAmtRef.current, 1, 10 * dt);
      if (reloadTimerRef.current <= 0) {
        reloadingRef.current = false; ammoRef.current = effWeapon.magSize; combatAudio.playReloadLock();
      }
    } else reloadAmtRef.current = THREE.MathUtils.lerp(reloadAmtRef.current, 0, 10 * dt);

    if (hpRef.current > 0 && hpRef.current <= maxHpRef.current * 0.28) {
      lowHpPulseTimerRef.current -= dt;
      if (lowHpPulseTimerRef.current <= 0) {
        lowHpPulseTimerRef.current = 1.15;
        combatAudio.playLowHpPulse();
      }
    } else {
      lowHpPulseTimerRef.current = 0.2;
    }

    const fireHeld = input.pointer.down || input.pointer.pendingFire || Boolean(t.held.fire);
    if (!(fireHeld && (activeWeapon.behavior ?? 'standard') === 'solar_beam')) {
      beamHeatRef.current = Math.max(0, beamHeatRef.current - dt * 0.55);
    }
    if (fireHeld && fireTimerRef.current <= 0) {
      input.pointer.pendingFire = false;
      const toolSpd = activeWeapon.isHarvestTool ? getMultitoolTierDef(cbRef.current.saveData.toolTier ?? 1).swingSpeedMult * armorStats.harvestYieldMult : 1;
      const baseRate = inVehicleRef.current ? 8.5 : mechTimerRef.current > 0 ? 11.5 : phantomTimerRef.current > 0 ? 5.2 : effWeapon.fireRate * toolSpd;
      const rate = berserkTimerRef.current > 0 ? baseRate * 1.65 : baseRate;
      fireTimerRef.current = cbRef.current.buildMode ? 0.3 : 1 / Math.max(0.5, rate);
      if (!cbRef.current.buildMode && (activeWeapon.behavior ?? 'standard') !== 'crossbow' && !activeWeapon.isMelee) {
        lastNoiseTimerRef.current = 3.2;
      }
      fireOrHarvest();
    }

    if (input.actions.tactical && !lastTacAbRef.current) castAbility('tactical');
    if (input.actions.utility && !lastUtilAbRef.current) castAbility('utility');
    if (input.actions.ultimate && !lastUltAbRef.current) castAbility('ultimate');
    if (!cbRef.current.buildMode && input.actions.moveAbility && !lastMoveAbRef.current) castAbility('movement');
    lastTacAbRef.current = input.actions.tactical;
    lastUtilAbRef.current = input.actions.utility;
    lastUltAbRef.current = input.actions.ultimate;
    lastMoveAbRef.current = input.actions.moveAbility;

    // Ghost preview (PLACE / STAMP) OR 3D Holographic Target Highlight (UPGRADE/REPAIR, DISMANTLE, CAPTURE)!
    const curPieceDef = BUILD_PIECE_MAP.get(cbRef.current.selectedBuildPiece) ?? BUILD_PIECES[0];
    const buildAffordable = cbRef.current.isCitadel || Object.entries(curPieceDef.cost).every(([m, n]) => (cbRef.current.saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
    const curSubTool: BuildSubTool = cbRef.current.buildSubTool ?? 'place';
    if (ghostRef.current) {
      if (bpGhostMeshRef.current && !(cbRef.current.buildMode && curSubTool === 'stamp')) {
        bpGhostMeshRef.current.count = 0;
      }
      if (bpCaptureMeshRef.current && !(cbRef.current.buildMode && curSubTool === 'capture')) {
        bpCaptureMeshRef.current.count = 0;
      }

      if (cbRef.current.buildMode && curSubTool === 'stamp') {
        ghostRef.current.visible = false;
        if (socketRingRef.current) socketRingRef.current.visible = false;
        if (socketDotRef.current) socketDotRef.current.visible = false;
        if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
        const bp = cbRef.current.activeBlueprint;
        const inst = bpGhostMeshRef.current;
        if (bp && inst) {
          const fwdX = -Math.sin(yawRef.current);
          const fwdZ = -Math.cos(yawRef.current);
          const [ox, oz] = snapBlueprintOrigin(safeX + fwdX * 12, safeZ + fwdZ * 12, BUILD_GRID);
          const transformed = transformBlueprintPieces(bp, ox, 0, oz, buildRotRef.current);
          const val = validateBlueprintStamp(transformed, placedBuildsRef.current, cbRef.current.saveData.stash, cbRef.current.isCitadel);
          const tintHex = val.canPlace ? '#22d3ee' : '#f43f5e';
          _color.set(tintHex);
          const cnt = Math.min(MAX_BLUEPRINT_PIECES, transformed.length);
          for (let i = 0; i < cnt; i++) {
            const tp = transformed[i];
            const pd = BUILD_PIECE_MAP.get(tp.type) ?? BUILD_PIECES[0];
            _dummy.position.set(tp.x, tp.y + pd.size[1] * 0.5, tp.z);
            _dummy.rotation.set(0, tp.finalRotY, 0);
            _dummy.scale.set(pd.size[0], pd.size[1], pd.size[2]);
            _dummy.updateMatrix();
            inst.setMatrixAt(i, _dummy.matrix);
            inst.setColorAt(i, _color);
          }
          inst.count = cnt;
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          bpHudRef.current.name = bp.name;
          bpHudRef.current.valid = val.canPlace;
          bpHudRef.current.reason = val.reason ?? '';
          bpHudRef.current.overlaps = val.overlapCount;
        } else {
          if (inst) inst.count = 0;
          bpHudRef.current.name = '';
          bpHudRef.current.valid = false;
          bpHudRef.current.reason = 'No blueprint selected';
        }
        buildTargetRef.current.name = '';
      } else if (cbRef.current.buildMode && curSubTool === 'capture') {
        ghostRef.current.visible = false;
        if (socketRingRef.current) socketRingRef.current.visible = false;
        if (socketDotRef.current) socketDotRef.current.visible = false;
        if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
        camera.getWorldDirection(_forward);
        _forward.normalize();
        const aimed = findDismantleTarget(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 28, placedBuildsRef.current,
        );
        const capInst = bpCaptureMeshRef.current;
        if (aimed && capInst) {
          const cluster = collectConnectedCluster(placedBuildsRef.current, aimed.id, MAX_BLUEPRINT_PIECES);
          const cnt = Math.min(MAX_BLUEPRINT_PIECES, cluster.length);
          for (let i = 0; i < cnt; i++) {
            const cb = cluster[i];
            const pd = BUILD_PIECE_MAP.get(cb.type) ?? BUILD_PIECES[0];
            _dummy.position.set(cb.x, cb.y + pd.size[1] * 0.5, cb.z);
            _dummy.rotation.set(0, cb.rotY, 0);
            _dummy.scale.set(pd.size[0] + 0.14, pd.size[1] + 0.14, pd.size[2] + 0.14);
            _dummy.updateMatrix();
            capInst.setMatrixAt(i, _dummy.matrix);
            _color.set(cb.id === aimed.id ? '#fbbf24' : '#22d3ee');
            capInst.setColorAt(i, _color);
          }
          capInst.count = cnt;
          capInst.instanceMatrix.needsUpdate = true;
          if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
          bpHudRef.current.clusterCount = cnt;
        } else {
          if (capInst) capInst.count = 0;
          bpHudRef.current.clusterCount = 0;
        }
        buildTargetRef.current.name = '';
      } else if (cbRef.current.buildMode && curSubTool === 'place') {
        ghostRef.current.visible = true;
        if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
        const fwdX = -Math.sin(yawRef.current);
        const fwdZ = -Math.cos(yawRef.current);
        const snap = computeBuildSnap(safeX, curPos.y, safeZ, fwdX, fwdZ, yawRef.current, cbRef.current.selectedBuildPiece, buildRotRef.current, placedBuildsRef.current);
        ghostRef.current.position.set(snap.x, snap.y + curPieceDef.size[1] / 2, snap.z);
        ghostRef.current.rotation.y = snap.rotY;
        ghostRef.current.scale.set(curPieceDef.size[0], curPieceDef.size[1], curPieceDef.size[2]);
        const ghostHex = !buildAffordable || !snap.valid
          ? '#f43f5e'
          : snap.supportLevel >= MAX_SUPPORT_HOPS
            ? '#fbbf24'
            : '#22d3ee';
        if (ghostMatRef.current) ghostMatRef.current.color.set(ghostHex);

        if (socketRingRef.current && socketDotRef.current) {
          const showSocket = Boolean(snap.snappedToId && snap.socketPoint);
          socketRingRef.current.visible = showSocket;
          socketDotRef.current.visible = showSocket;
          if (showSocket && snap.socketPoint) {
            const pScale = 1 + Math.sin(tClock * 10) * 0.14;
            socketRingRef.current.position.set(snap.socketPoint.x, snap.socketPoint.y + 0.04, snap.socketPoint.z);
            socketRingRef.current.scale.set(pScale, pScale, pScale);
            socketDotRef.current.position.set(snap.socketPoint.x, snap.socketPoint.y + 0.06, snap.socketPoint.z);
          }
        }
        buildSnapRef.current.stabilityPct = snap.stabilityPct;
        buildSnapRef.current.snapped = Boolean(snap.snappedToId);
        buildSnapRef.current.socketKind = snap.socketKind;
        buildSnapRef.current.invalidReason = !buildAffordable ? 'Need materials' : (snap.invalidReason ?? '');
        camera.getWorldDirection(_forward);
        _forward.normalize();
        buildSnapRef.current.canDismantle = Boolean(
          findDismantleTarget(
            camera.position.x, camera.position.y, camera.position.z,
            _forward.x, _forward.y, _forward.z, 22, placedBuildsRef.current,
          ),
        );
        buildTargetRef.current.name = '';
      } else if (cbRef.current.buildMode) {
        ghostRef.current.visible = false;
        if (socketRingRef.current) socketRingRef.current.visible = false;
        if (socketDotRef.current) socketDotRef.current.visible = false;
        camera.getWorldDirection(_forward);
        _forward.normalize();
        const aimed = findDismantleTarget(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 22, placedBuildsRef.current,
        );
        buildSnapRef.current.canDismantle = Boolean(aimed);
        if (aimed && targetHighlightRef.current && targetHighlightMatRef.current) {
          const pd = BUILD_PIECE_MAP.get(aimed.type) ?? BUILD_PIECES[0];
          targetHighlightRef.current.visible = true;
          targetHighlightRef.current.position.set(aimed.x, aimed.y + pd.size[1] * 0.5, aimed.z);
          targetHighlightRef.current.rotation.y = aimed.rotY;
          targetHighlightRef.current.scale.set(pd.size[0] + 0.16, pd.size[1] + 0.16, pd.size[2] + 0.16);

          if (curSubTool === 'dismantle') {
            targetHighlightMatRef.current.color.set('#f43f5e');
            buildTargetRef.current.name = '';
          } else {
            const preview = previewUpgradeOrRepair(
              aimed,
              cbRef.current.selectedBuildTheme,
              cbRef.current.saveData.stash,
              cbRef.current.isCitadel,
            );
            const colHex =
              preview.action === 'blocked' || !preview.canAfford
                ? '#f43f5e'
                : preview.action === 'repair'
                  ? '#34d399'
                  : '#22d3ee';
            targetHighlightMatRef.current.color.set(colHex);
            const tInfo = getBuildThemeTier(aimed.theme);
            buildTargetRef.current.name = pd.name;
            buildTargetRef.current.theme = aimed.theme;
            buildTargetRef.current.tier = tInfo.tier;
            buildTargetRef.current.hp = Math.round(aimed.hp);
            buildTargetRef.current.maxHp = Math.round(aimed.maxHp);
            buildTargetRef.current.action = preview.label;
            buildTargetRef.current.actionKind = preview.action;
            buildTargetRef.current.cost = preview.cost;
            buildTargetRef.current.canAfford = preview.canAfford;
            const pBadge = formatPowerNodeLabel(aimed.type, powerGridRef.current.nodeStates.get(aimed.id));
            buildTargetRef.current.powerText = pBadge.text;
            buildTargetRef.current.powerStatus = pBadge.status;
          }
        } else {
          if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
          buildTargetRef.current.name = '';
          buildTargetRef.current.powerText = '';
          buildTargetRef.current.powerStatus = '';
        }
      } else {
        ghostRef.current.visible = false;
        if (socketRingRef.current) socketRingRef.current.visible = false;
        if (socketDotRef.current) socketDotRef.current.visible = false;
        if (targetHighlightRef.current) targetHighlightRef.current.visible = false;
        buildTargetRef.current.name = '';
        buildTargetRef.current.powerText = '';
        buildTargetRef.current.powerStatus = '';
      }
    }

    // Active node wobble shake animation (LOD-gated, zero Object.entries allocation!)
    const shakes = nodeShakeListRef.current;
    for (let i = shakes.length - 1; i >= 0; i--) {
      const s = shakes[i];
      s.t = Math.max(0, s.t - dt);
      const ng = nodeRefs.current[s.id];
      if (ng) {
        if (s.t <= 0) {
          ng.rotation.z = 0;
        } else {
          const ndx = ng.position.x - safeX;
          const ndz = ng.position.z - safeZ;
          const nTier = classifyLodTier(ndx * ndx + ndz * ndz, lodBudget, false, lodScale);
          if (nTier <= 1) ng.rotation.z = Math.sin(tClock * 52) * 0.14 * (s.t / 0.28);
        }
      }
      if (s.t <= 0) shakes.splice(i, 1);
    }

    // Progressive 3-stage salvage prop fracture tilt, hit-shake, LOD visibility & critical seam glow (ZERO React setState!)
    const sShakes = salvageShakeListRef.current;
    for (let i = sShakes.length - 1; i >= 0; i--) {
      const ss = sShakes[i];
      ss.t = Math.max(0, ss.t - dt);
      if (ss.t <= 0) sShakes.splice(i, 1);
    }
    const salvList = salvagePropsRef.current;
    for (let i = 0; i < salvList.length; i++) {
      const sp = salvList[i];
      if (!sp.alive) continue;
      const sg = salvageRefs.current[sp.id];
      if (!sg) continue;
      const sdx = sp.x - safeX;
      const sdz = sp.z - safeZ;
      const sLod = classifyLodTier(sdx * sdx + sdz * sdz, lodBudget, false, lodScale);
      sg.visible = sLod < 3;
      if (!sg.visible) continue;
      if (sLod === 0 || shouldTickLod(i, lodFrame, sLod)) {
        let shakeAmt = 0;
        for (let si = 0; si < sShakes.length; si++) {
          if (sShakes[si].id === sp.id) { shakeAmt = sShakes[si].t; break; }
        }
        const tiltBase = sp.stage === 2 ? 0.14 : sp.stage === 1 ? 0.065 : 0;
        sg.rotation.z = tiltBase + (shakeAmt > 0 ? Math.sin(tClock * 54) * 0.12 * (shakeAmt / 0.34) : 0);
        sg.rotation.x = sp.stage === 2 ? 0.075 : sp.stage === 1 ? 0.03 : 0;
        const scPulse = sp.scale * (sp.stage === 2 ? 0.96 : 1.0) * (1 + shakeAmt * 0.16);
        sg.scale.set(scPulse, scPulse, scPulse);
        const visualRoot = sg.children[0];
        if (visualRoot) {
          const seam = visualRoot.getObjectByName('seamMesh');
          if (seam) {
            seam.visible = sp.stage >= 1;
            if (sp.stage === 2) {
              const p = 0.92 + Math.sin(tClock * 16 + i) * 0.18;
              seam.scale.set(p * 1.12, p * 1.12, p * 1.12);
            } else if (sp.stage === 1) {
              seam.scale.set(0.95, 0.95, 0.95);
            }
          }
        }
      }
      // Subtle ambient sparks on Stage 2 critical fractures close to player
      if (sp.stage === 2 && sLod === 0 && Math.random() < dt * 2.2) {
        spawnBurst(sp.x, 0.85, sp.z, SALVAGE_ARCHETYPES[sp.archetype].seamColor, 1, 2.8);
      }
    }

    // Unified Interaction Pipeline (zero per-frame allocations, deterministic priority + look-cone tie-breaking!)
    const iPool = interactPoolRef.current;
    iPool.reset();

    if (inContraptionRef.current) {
      iPool.push(
        contraptionAssemblyRef.current?.seatId ?? 'active_contraption',
        'vehicle_exit',
        'Exit Contraption',
        safeX, curPos.y, safeZ, 99,
        INTERACTION_PRIORITY.VEHICLE_EXIT,
        0, undefined, false,
        { kind: 'contraption_exit' },
      );
    } else if (inVehicleRef.current) {
      iPool.push(
        activeSkiffIdRef.current ?? 'active_skiff',
        'vehicle_exit',
        'Exit Hover-Skiff',
        safeX, curPos.y, safeZ, 99,
        INTERACTION_PRIORITY.VEHICLE_EXIT,
      );
    }

    const hasRelicOrBoss =
      hasDataCoreRef.current ||
      raidStatsRef.current.bossDefeated ||
      raidStatsRef.current.vaultsHacked > 0 ||
      raidBagRef.current.relics.length > 0;

    for (let i = 0; i < interactablesRef.current.length; i++) {
      const obj = interactablesRef.current[i];
      if (obj.kind === 'jump_pad') {
        if (Math.hypot(obj.x - safeX, obj.z - safeZ) < 2.0 && curPos.y < 0.8) {
          body.setLinvel(toVec3({ x: vx, y: 18.5, z: vz }), true);
          gameAudio.playRetroJump();
        }
        continue;
      }
      if (obj.used && obj.kind !== 'extract' && obj.kind !== 'campfire' && obj.kind !== 'fish_spot' && obj.kind !== 'drop_pod') continue;
      if (obj.kind === 'extract' && extractActiveRef.current) continue;
      const cdLeft = interactCds.getCooldown(obj.id);
      const isRiftLocked = obj.kind === 'extract' && obj.extractType === 'rift' && !hasRelicOrBoss;
      iPool.push(
        obj.id,
        obj.kind,
        obj.label,
        obj.x, obj.y, obj.z, 4.6,
        getDefaultPriority(obj.kind),
        cdLeft,
        isRiftLocked ? 'Needs Core/Boss' : undefined,
        Boolean(obj.locked || isRiftLocked),
        obj,
      );
    }

    if (airdropActiveRef.current && !airdropLootedRef.current && airdropYRef.current < 1.2) {
      iPool.push(
        'airdrop_active',
        'airdrop',
        'Claim Mythic Airdrop',
        airdropPosRef.current.x, airdropYRef.current, airdropPosRef.current.z, 4.5,
        INTERACTION_PRIORITY.CRITICAL_OBJECTIVE,
      );
    }

    let solarCount = 0;
    const pNodes = powerGridRef.current.nodeStates;
    // Clear warp-pad arrival lock as soon as player steps off the pad
    if (lastWarpPadIdRef.current) {
      const lp = placedBuildsRef.current.find((pb) => pb.id === lastWarpPadIdRef.current);
      if (!lp || Math.hypot(lp.x - safeX, lp.z - safeZ) > 2.6) {
        lastWarpPadIdRef.current = null;
      }
    }
    for (let i = 0; i < placedBuildsRef.current.length; i++) {
      const b = placedBuildsRef.current[i];
      const d = Math.hypot(b.x - safeX, b.z - safeZ);
      const pSt = pNodes.get(b.id);
      const pEff = pSt && pSt.status !== 'offline' ? pSt.efficiency : 0;
      const isPowered = pEff > 0;
      if (b.type === 'shield_gen') {
        const shRad = 10 + pEff * 4;
        if (d < shRad) shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + 12 * (1 + pEff * 0.4) * dt);
      }
      if (b.type === 'healing_beacon' && d < 10) {
        hpRef.current = Math.min(maxHpRef.current, hpRef.current + 7.5 * (1 + pEff * 0.4) * dt);
        if (isPowered) {
          bossRuntimeRef.current.blindFlash = Math.max(0, bossRuntimeRef.current.blindFlash - dt * 6);
          damageFlashRef.current = Math.min(damageFlashRef.current, 0.08);
        }
      }
      if (b.type === 'solar_panel') {
        solarCount += 1;
        if (d < 10) shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + 5 * dt);
      }
      if (b.type === 'loot_crate_storage') {
        iPool.push(b.id, 'stash', 'Open Stash Terminal', b.x, b.y, b.z, 4.5, INTERACTION_PRIORITY.WORLD_INTERACTABLE, 0, undefined, false, b);
      }
      if (b.type === 'cargo_pod' && !inContraptionRef.current) {
        iPool.push(b.id, 'stash', 'Open Mobile Cargo Pod (+8 Slots)', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.WORLD_INTERACTABLE, 0, undefined, false, b);
      }
      if (b.type === 'workbench') {
        iPool.push(b.id, 'station', 'Use Workbench (3×3 Craft)', b.x, b.y, b.z, 4.8, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'blast_furnace') {
        iPool.push(b.id, 'station', 'Use Blast Furnace (Smelt)', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'anvil_reforger') {
        iPool.push(b.id, 'station', 'Use Anvil Reforger (Repair/Temper)', b.x, b.y, b.z, 4.8, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'brewing_lab') {
        iPool.push(b.id, 'station', 'Use Brewing Lab (Potions)', b.x, b.y, b.z, 4.8, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'arcane_table') {
        iPool.push(b.id, 'station', 'Use Arcane Table (Enchant)', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'loom_tailor') {
        iPool.push(b.id, 'station', 'Use Loom Tailor (Exo-Armor)', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'electronics_bench') {
        iPool.push(b.id, 'station', 'Use Electronics Bench (Drones)', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.UTILITY_STATION, 0, undefined, false, b);
      }
      if (b.type === 'blast_door') {
        // Powered Blast Doors auto-open smoothly within 4.5m & auto-close behind the player!
        if (isPowered && !inVehicleRef.current && Math.abs(curPos.y - b.y) < 3.0) {
          if (d < 4.5 && !b.doorOpen) {
            b.doorOpen = true;
            autoOpenedDoorsRef.current.add(b.id);
            combatAudio.playBlastDoorSlide(true);
            dirtyBuildsListRef.current = true;
          } else if (d > 5.4 && b.doorOpen && autoOpenedDoorsRef.current.has(b.id)) {
            b.doorOpen = false;
            autoOpenedDoorsRef.current.delete(b.id);
            combatAudio.playBlastDoorSlide(false);
            dirtyBuildsListRef.current = true;
          }
        }
        iPool.push(
          b.id,
          'switch',
          b.doorOpen ? 'Close Blast Door' : 'Open Blast Door',
          b.x, b.y, b.z, 4.6,
          INTERACTION_PRIORITY.UTILITY_STATION,
          0, undefined, false, b,
        );
      }
      if (b.type === 'zip_anchor' && !inVehicleRef.current && !ziplineRef.current) {
        const zpMatch = findNearestZipPartner(b, placedBuildsRef.current);
        if (zpMatch) {
          iPool.push(
            b.id,
            'zipline',
            `Zip to Anchor (${Math.round(zpMatch.dist)}m)`,
            b.x, b.y, b.z, 4.6,
            INTERACTION_PRIORITY.UTILITY_STATION,
            0, undefined, false, { anchor: b, partner: zpMatch.partner, dist: zpMatch.dist },
          );
        }
      }
      if (b.type === 'laser_tripwire') {
        const isSpent = !isPowered && spentTripwiresRef.current.has(b.id);
        const lastTw = tripwireCdRef.current.get(b.id) ?? -10;
        const rearmCd = isPowered ? 4.0 : 99999;
        if (!isSpent && tClock - lastTw > rearmCd) {
          for (const e of enemiesRef.current) {
            if (!e.alive || e.kind === 'drone') continue;
            if (Math.abs(e.y - b.y) > 2.2) continue;
            const edx = e.x - b.x; const edz = e.z - b.z;
            const cc = Math.cos(-b.rotY); const cs = Math.sin(-b.rotY);
            const lx = edx * cc - edz * cs; const lz = edx * cs + edz * cc;
            if (Math.abs(lx) <= 1.9 && Math.abs(lz) <= 0.72) {
              tripwireCdRef.current.set(b.id, tClock);
              if (!isPowered) spentTripwiresRef.current.add(b.id);
              applyDamageToEnemy(e, isPowered ? 62 : 46, 'Shock', true);
              e.slowTimer = Math.max(e.slowTimer, 1.8);
              spawnBurst(e.x, e.y + 0.8, e.z, '#fb7185', 8, 6);
              break;
            }
          }
        }
      }
      if (
        b.type === 'teleporter' &&
        d < 2.1 &&
        Math.abs(curPos.y - b.y) < 1.1 &&
        lastWarpPadIdRef.current !== b.id &&
        (isPowered || teleporterCdRef.current <= 0) &&
        !inVehicleRef.current
      ) {
        let dest: PlacedBuild | null = null;
        let bestTd = Infinity;
        for (const o of placedBuildsRef.current) {
          if (o.type !== 'teleporter' || o.id === b.id) continue;
          const td = Math.hypot(o.x - b.x, o.z - b.z);
          if (td < bestTd) { bestTd = td; dest = o; }
        }
        if (dest) {
          teleporterCdRef.current = isPowered ? 0 : 1.5;
          lastWarpPadIdRef.current = dest.id;
          warpFlashRef.current = 0.78;
          pushVfx('ring', b.x, b.y + 0.6, b.z, '#22d3ee', 3.4, 0.5);
          pushVfx('ring', dest.x, dest.y + 0.6, dest.z, '#22d3ee', 3.8, 0.65);
          body.setTranslation({ x: dest.x, y: dest.y + 0.6, z: dest.z }, true);
          body.setLinvel({ x: 0, y: 1.5, z: 0 }, true);
          gameAudio.playPowerupChime();
          cbRef.current.onPromptEvent({ type: 'toast', text: isPowered ? 'Instant Warp (POWERED)!' : 'Warped across Teleporter Network!' });
        } else {
          teleporterCdRef.current = 0.65;
          body.setLinvel(toVec3({ x: vx, y: 17.5, z: vz }), true);
          gameAudio.playRetroJump();
          cbRef.current.onPromptEvent({ type: 'toast', text: 'Place a 2nd Teleporter to link a warp pad!' });
        }
      }
      if (b.type === 'hover_skiff' && !inVehicleRef.current && !inContraptionRef.current) {
        iPool.push(b.id, 'vehicle_entry', 'Pilot Hover-Skiff', b.x, b.y, b.z, 5.0, INTERACTION_PRIORITY.VEHICLE_ENTRY, 0, undefined, false, b);
      }
      if (b.type === 'driver_seat' && !inVehicleRef.current && !inContraptionRef.current && d < 5.6) {
        const asm = assembleContraption(placedBuildsRef.current, b.id);
        if (asm.valid) {
          iPool.push(
            b.id,
            'vehicle_entry',
            asm.isAerialCapable
              ? `Pilot Airship (${asm.balloonCount}B/${asm.wingCount}Wg/${asm.thrusterCount}T)`
              : `Drive Contraption (${asm.wheelCount}W/${asm.thrusterCount}T)`,
            b.x, b.y, b.z, 5.6,
            INTERACTION_PRIORITY.VEHICLE_ENTRY,
            0, undefined, false,
            { kind: 'contraption_entry', assembly: asm },
          );
        }
      }
    }
    // Citadel Armory (West Bay), Bio-Dome Brewing Lab (East Bay) & South Arcane Table stations
    if (isCitadel) {
      iPool.push('citadel_workbench', 'station', 'Armory Workbench (3×3 Craft)', -18, 0, -3, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_furnace', 'station', 'Armory Blast Furnace (Smelt)', -19.9, 0, 4.8, 5.4, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_anvil', 'station', 'Armory Anvil Reforger (Repair/Temper)', -19.9, 0, 1.4, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_brewing', 'station', 'Bio-Dome Brewing Lab (Potions)', 15.8, 0, 1.2, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_arcane', 'station', 'Arcane Enchanting Table', 0, 0, 11.4, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_loom', 'station', 'Loom & Exo-Armor Tailor', -15.5, 0, -10.5, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
      iPool.push('citadel_electronics', 'station', 'Electronics Bench (Drones)', 15.5, 0, -10.5, 5.2, INTERACTION_PRIORITY.UTILITY_STATION);
    }

    // Passive Solar Panel Credit & Shield trickle in Home Citadel!
    if (isCitadel && solarCount > 0) {
      solarTrickleRef.current += dt;
      if (solarTrickleRef.current >= 5.0) {
        solarTrickleRef.current = 0;
        const inc = Math.min(60, solarCount * 12);
        shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + solarCount * 10);
        cbRef.current.onPassiveCredits?.(inc);
      }
    }

    const bestInteract = resolveBestCandidate(
      iPool.items,
      safeX, curPos.y, safeZ,
      -Math.sin(yawRef.current), -Math.cos(yawRef.current),
      inVehicleRef.current || inContraptionRef.current,
    );
    let promptLabel = formatCandidatePrompt(bestInteract);
    const promptKind: HudSnapshot['promptKind'] = bestInteract ? toHudPromptKind(bestInteract.kind) : '';

    const actTap = (t.taps.act ?? 0) > 0;
    if (actTap) t.taps.act = 0;
    const interactPressed = input.actions.interact || actTap;
    if (interactPressed && !lastInteractPressedRef.current && bestInteract) {
      eventBus.emit('interaction:trigger', {
        id: bestInteract.id,
        kind: bestInteract.kind,
        label: bestInteract.label,
        biomeId: biome.id,
        locked: bestInteract.locked,
      });

      if (bestInteract.kind === 'vehicle_exit') {
        const exMeta = bestInteract.meta as { kind?: string } | undefined;
        if (exMeta?.kind === 'contraption_exit' && inContraptionRef.current && contraptionAssemblyRef.current && contraptionStateRef.current) {
          const cAsm = contraptionAssemblyRef.current;
          const cState = contraptionStateRef.current;
          placedBuildsRef.current = syncContraptionPartsToBuilds(placedBuildsRef.current, cAsm, cState);
          setPlacedBuildsState([...placedBuildsRef.current]);
          const exitX = THREE.MathUtils.clamp(cState.x + Math.cos(cState.yaw) * (cAsm.halfWidth + 1.4), -MAP_HALF + 2, MAP_HALF - 2);
          const exitZ = THREE.MathUtils.clamp(cState.z - Math.sin(cState.yaw) * (cAsm.halfWidth + 1.4), -MAP_HALF + 2, MAP_HALF - 2);
          body.setTranslation({ x: exitX, y: Math.max(0.4, cState.y + 0.5), z: exitZ }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          inContraptionRef.current = false;
          contraptionAssemblyRef.current = null;
          contraptionStateRef.current = null;
          if (cbRef.current.activeSeatIdRef) cbRef.current.activeSeatIdRef.current = null;
          setActiveContraptionAssembly(null);
          setActiveContraptionPartIds(new Set());
          combatAudio.playContraptionMount(false);
          eventBus.emit('contraption:dismounted', {
            seatId: cAsm.seatId ?? '',
            x: exitX,
            y: Math.max(0, cState.y),
            z: exitZ,
            batteryLeft: Math.round(cState.battery),
            isCitadel: cbRef.current.isCitadel,
          });
        } else {
          inVehicleRef.current = false;
          skiffBoostingRef.current = false;
          const skId = activeSkiffIdRef.current;
          if (skId) {
            const skObj = placedBuildsRef.current.find((pb) => pb.id === skId);
            if (skObj) {
              skObj.x = safeX;
              skObj.y = Math.max(0, supportY);
              skObj.z = safeZ;
              skObj.rotY = yawRef.current;
              setPlacedBuildsState([...placedBuildsRef.current]);
            }
            activeSkiffIdRef.current = null;
            setActiveSkiffIdState(null);
          }
          gameAudio.playConfirmSelect();
        }
      } else if (bestInteract.kind === 'airdrop') {
        airdropLootedRef.current = true; airdropActiveRef.current = false;
        raidStatsRef.current.airdropsLooted += 1;
        heatScoreRef.current += 35;
        gameAudio.playLevelUpStinger();
        cbRef.current.onLootCollected({ credits: 420, essence: 16, material: 'Mithril', amount: 3, value: 420 + 720 });
        cbRef.current.onPromptEvent({ type: 'toast', text: 'Airdrop claimed! +420 CR, +3 Mithril & +16 Essence!' });
      } else if (bestInteract.kind === 'stash') {
        if (document.pointerLockElement) document.exitPointerLock();
        cbRef.current.onPromptEvent({ type: 'open_stash' });
      } else if (bestInteract.kind === 'switch') {
        const toggled = toggleBlastDoor(placedBuildsRef.current, bestInteract.id);
        if (toggled) {
          setPlacedBuildsState([...placedBuildsRef.current]);
          combatAudio.playBlastDoorSlide(Boolean(toggled.doorOpen));
          cbRef.current.onBuildDoorToggle?.(toggled.id, Boolean(toggled.doorOpen), cbRef.current.isCitadel);
          eventBus.emit('build:door_toggle', { buildId: toggled.id, open: Boolean(toggled.doorOpen), isCitadel: cbRef.current.isCitadel });
        }
      } else if (bestInteract.kind === 'zipline') {
        const zm = bestInteract.meta as { anchor: PlacedBuild; partner: PlacedBuild; dist: number } | undefined;
        if (zm) {
          ziplineRef.current = {
            fromId: zm.anchor.id,
            toId: zm.partner.id,
            sx: zm.anchor.x, sy: zm.anchor.y + 2.52, sz: zm.anchor.z,
            ex: zm.partner.x, ey: zm.partner.y + 2.52, ez: zm.partner.z,
            dist: zm.dist,
            progress: 0.04,
          };
          combatAudio.playZiplineWhoosh();
          eventBus.emit('build:zipline', { fromId: zm.anchor.id, toId: zm.partner.id, dist: Math.round(zm.dist), isCitadel: cbRef.current.isCitadel });
        }
      } else if (bestInteract.kind === 'station') {
        if (document.pointerLockElement) document.exitPointerLock();
        const bMeta = bestInteract.meta as PlacedBuild | undefined;
        const isFurnace = bestInteract.id === 'citadel_furnace' || bMeta?.type === 'blast_furnace';
        const isAnvil = bestInteract.id === 'citadel_anvil' || bMeta?.type === 'anvil_reforger';
        const isBrew = bestInteract.id === 'citadel_brewing' || bMeta?.type === 'brewing_lab';
        const isArcane = bestInteract.id === 'citadel_arcane' || bMeta?.type === 'arcane_table';
        const isLoom = bestInteract.id === 'citadel_loom' || bMeta?.type === 'loom_tailor';
        const isElec = bestInteract.id === 'citadel_electronics' || bMeta?.type === 'electronics_bench';
        cbRef.current.onPromptEvent({
          type: isElec ? 'electronics' : isLoom ? 'loom' : isArcane ? 'arcane_table' : isBrew ? 'brewing' : isAnvil ? 'anvil' : isFurnace ? 'furnace' : 'workbench',
          id: bestInteract.id,
        });
      } else if (bestInteract.kind === 'vehicle_entry') {
        const entMeta = bestInteract.meta as ({ kind?: string; assembly?: ContraptionAssembly } & Partial<PlacedBuild>) | undefined;
        if (entMeta?.kind === 'contraption_entry' && entMeta.assembly) {
          const asm = entMeta.assembly;
          const rtState = createContraptionState(asm, MAP_HALF - 3);
          inContraptionRef.current = true;
          contraptionAssemblyRef.current = asm;
          contraptionStateRef.current = rtState;
          if (cbRef.current.activeSeatIdRef) cbRef.current.activeSeatIdRef.current = asm.seatId;
          contraptionRamCdRef.current.clear();
          contraptionTurretCdRef.current = 0;
          contraptionDrillTickCdRef.current = 0;
          contraptionDrillAudioCdRef.current = 0;
          contraptionAimYawRef.current = 0;
          lastHeadlightsKeyRef.current = false;
          setActiveContraptionAssembly(asm);
          setActiveContraptionPartIds(new Set(asm.partIds));
          yawRef.current = asm.originRotY;
          body.setTranslation({ x: asm.originX, y: asm.originY + 0.65, z: asm.originZ }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          combatAudio.playContraptionMount(true);
          if (asm.warnings.length > 0) {
            cbRef.current.onPromptEvent({ type: 'toast', text: `Mounted (${asm.warnings[0]})` });
          }
          eventBus.emit('contraption:mounted', {
            seatId: asm.seatId ?? '',
            pieceCount: asm.parts.length,
            mass: asm.totalMass,
            wheels: asm.wheelCount,
            thrusters: asm.thrusterCount,
            batteryCapacity: asm.batteryCapacity,
            isCitadel: cbRef.current.isCitadel,
          });
        } else if (entMeta?.id) {
          const skiff = entMeta as PlacedBuild;
          inVehicleRef.current = true;
          activeSkiffIdRef.current = skiff.id;
          setActiveSkiffIdState(skiff.id);
          setActiveSkiffTheme(skiff.theme);
          body.setTranslation({ x: skiff.x, y: skiff.y + 0.35, z: skiff.z }, true);
          gameAudio.playConfirmSelect();
        }
      } else {
        const obj = bestInteract.meta as InteractableObj | undefined;
        if (obj) {
          if (obj.kind === 'drop_pod') {
            cbRef.current.onPromptEvent({ type: 'toast', text: 'Open Citadel Hub to deploy to a Sector!' });
          } else if (obj.kind === 'crate' && !obj.used) {
            obj.used = true; raidStatsRef.current.cratesLooted += 1;
            const lootAmt = activeMutators.includes('double_loot') ? 240 : 120;
            cbRef.current.onLootCollected({ credits: lootAmt, essence: 4, amount: 1, value: lootAmt });
            combatAudio.playPickupEscalated();
            cbRef.current.onPromptEvent({ type: 'toast', text: `Crate looted! +${lootAmt} Credits & Essence` });
          } else if (obj.kind === 'vault' && obj.locked) {
            if (document.pointerLockElement) document.exitPointerLock();
            cbRef.current.onPromptEvent({ type: 'hack', id: obj.id });
          } else if (obj.kind === 'lore' && !obj.used) {
            obj.used = true;
            cbRef.current.onLootCollected({ credits: 180, essence: 10, amount: 1, value: 180 });
            gameAudio.playLevelUpStinger();
            cbRef.current.onPromptEvent({ type: 'toast', text: 'Lore decoded! +180 CR & +10 Essence' });
          } else if (obj.kind === 'campfire') {
            const cdLeft = interactCds.getCooldown(obj.id);
            if (cdLeft > 0) {
              gameAudio.playErrorBuzz();
              cbRef.current.onPromptEvent({ type: 'toast', text: `Campfire resting (${Math.ceil(cdLeft)}s)` });
            } else {
              if (document.pointerLockElement) document.exitPointerLock();
              cbRef.current.onPromptEvent({ type: 'cook', id: obj.id });
            }
          } else if (obj.kind === 'fish_spot') {
            const cdLeft = interactCds.getCooldown(obj.id);
            if (cdLeft > 0) {
              gameAudio.playErrorBuzz();
              cbRef.current.onPromptEvent({ type: 'toast', text: `Fishing spot resting (${Math.ceil(cdLeft)}s)` });
            } else {
              if (document.pointerLockElement) document.exitPointerLock();
              cbRef.current.onPromptEvent({ type: 'fish', id: obj.id });
            }
          } else if (obj.kind === 'extract' && !extractActiveRef.current) {
            const eType: ExtractBeaconType = obj.extractType ?? 'loud';
            if (eType === 'rift' && !hasRelicOrBoss) {
              gameAudio.playErrorBuzz();
              cbRef.current.onPromptEvent({ type: 'toast', text: 'Rift Portal locked: Crack a Vault Data Core or defeat the Apex Boss!' });
            } else {
              const meta = EXTRACT_BEACON_META[eType];
              const fort = placedBuildsRef.current.some(
                (pb) =>
                  (pb.type === 'turret' || pb.type === 'shield_gen' || pb.type === 'wall' || pb.type === 'healing_beacon') &&
                  Math.hypot(pb.x - obj.x, pb.z - obj.z) < 18,
              ) || cryoWallsRef.current.some((cw) => Math.hypot(cw.x - obj.x, cw.z - obj.z) < 18);
              extractActiveRef.current = true;
              activeExtractPosRef.current = { x: obj.x, z: obj.z };
              activeExtractTypeRef.current = eType;
              extractHoldTotalRef.current = meta.holdSeconds;
              extractFortifiedRef.current = fort;
              extractTimerRef.current = meta.holdSeconds;
              extractBeepSecRef.current = 99;
              combatAudio.playExtractSiren();
              eventBannerRef.current = {
                text: `${meta.short} EXTRACT INBOUND (${meta.holdSeconds}s)${fort ? ' · FORTIFIED +0.2x!' : ''}`,
                timer: 3.8,
              };
            }
          }
        }
      }
      // Strictly interact only — no tactical ability fallback on E!
    }
    lastInteractPressedRef.current = interactPressed;

    // Kinetic Lift telekinesis levitation & auto-hurl on expire
    if (telekinesisRef.current) {
      const tk = telekinesisRef.current;
      tk.timer -= dt;
      camera.getWorldDirection(_forward);
      _forward.normalize();
      const hx = camera.position.x + _forward.x * 4.2;
      const hy = Math.max(0.8, camera.position.y + _forward.y * 4.2 - 0.35);
      const hz = camera.position.z + _forward.z * 4.2;
      if (tk.kind === 'barrel') {
        const bar = barrelsRef.current.find((b) => b.id === tk.id);
        if (!bar || !bar.alive) telekinesisRef.current = null;
        else if (tk.timer <= 0) {
          telekinesisRef.current = null;
          bar.x = THREE.MathUtils.clamp(camera.position.x + _forward.x * 14, -MAP_HALF + 2, MAP_HALF - 2);
          bar.z = THREE.MathUtils.clamp(camera.position.z + _forward.z * 14, -MAP_HALF + 2, MAP_HALF - 2);
          detonateBarrel(bar);
        } else {
          bar.x = THREE.MathUtils.lerp(bar.x, hx, 12 * dt);
          bar.z = THREE.MathUtils.lerp(bar.z, hz, 12 * dt);
        }
      } else {
        const en = enemiesRef.current.find((e) => e.id === tk.id);
        if (!en || !en.alive) telekinesisRef.current = null;
        else if (tk.timer <= 0) {
          telekinesisRef.current = null;
          const tx = THREE.MathUtils.clamp(camera.position.x + _forward.x * 15, -MAP_HALF + 2, MAP_HALF - 2);
          const tz = THREE.MathUtils.clamp(camera.position.z + _forward.z * 15, -MAP_HALF + 2, MAP_HALF - 2);
          en.x = tx; en.y = en.kind === 'drone' ? 2.4 : 0; en.z = tz;
          applyDamageToEnemy(en, 115, 'Void', true);
          pushVfx('nova', tx, 0.8, tz, '#a78bfa', 7.5, 0.55);
          for (const other of enemiesRef.current) {
            if (other.alive && other.id !== en.id && Math.hypot(other.x - tx, other.z - tz) < 7.5) {
              applyDamageToEnemy(other, 65, 'Void');
            }
          }
          combatAudio.playBarrelExplosion();
        } else {
          en.x = THREE.MathUtils.lerp(en.x, hx, 12 * dt);
          en.y = THREE.MathUtils.lerp(en.y, hy, 12 * dt);
          en.z = THREE.MathUtils.lerp(en.z, hz, 12 * dt);
          en.attackTimer = 1.0;
        }
      }
    }

    // Loot pop gravity + bob visual, then spatial-grid magnetic vacuum & pickup check
    const lGrid = lootGridRef.current;
    if (lootGridDirtyRef.current) {
      lootGridDirtyRef.current = false;
      lGrid.clear();
      for (let i = 0; i < lootRef.current.length; i++) {
        const l = lootRef.current[i];
        if (!l.collected) lGrid.insert(l, l.x, l.z, 0.6);
      }
    }
    for (let i = 0; i < lootRef.current.length; i++) {
      const l = lootRef.current[i];
      if (l.collected) continue;
      if (lootVelYRef.current[l.id] !== undefined) {
        lootVelYRef.current[l.id] -= 16 * dt;
        l.y += lootVelYRef.current[l.id] * dt;
        const floorY = getSupportHeight(l.x, l.y, l.z, placedBuildsRef.current) + 0.45;
        if (l.y <= floorY) { l.y = floorY; delete lootVelYRef.current[l.id]; }
      }
      const lg = lootRefs.current[l.id];
      if (lg) {
        const ldx = l.x - safeX;
        const ldz = l.z - safeZ;
        const lCritical = l.kind === 'relic';
        const lTier = classifyLodTier(ldx * ldx + ldz * ldz, lodBudget, lCritical, lodScale);
        lg.visible = lTier < 3 || lCritical;
        if (lTier === 0 || (lTier === 1 && shouldTickLod(i, lodFrame, 1)) || lCritical) {
          lg.rotation.y = tClock * 2.4 + l.x;
          lg.position.set(l.x, l.y + Math.sin(tClock * 3.5 + l.z) * 0.14, l.z);
        }
      }
    }
    const magnetOn = lootMagnetTimerRef.current > 0;
    const magnetRad = (magnetOn ? 36 : cbRef.current.assistEnabled ? 8.5 : 6.2) + effWeapon.magnetBonusM;
    const magnetSpd = magnetOn ? 26 : 14 + effWeapon.magnetBonusM * 0.6;
    const pickupRad = cbRef.current.assistEnabled ? 3.2 : 2.3;
    const nearLoot = lGrid.queryRadius(safeX, safeZ, magnetRad, lootQueryBufRef.current);
    for (let i = 0; i < nearLoot.length; i++) {
      const l = nearLoot[i];
      if (l.collected) continue;
      const dx = safeX - l.x;
      const dz = safeZ - l.z;
      const d = Math.hypot(dx, dz);
      if (d < magnetRad && d > 0.2) {
        const pull = (magnetOn ? 0.55 + (1 - d / magnetRad) * 0.45 : (1 - d / magnetRad)) * magnetSpd * dt;
        l.x += (dx / d) * pull; l.z += (dz / d) * pull;
        lootGridDirtyRef.current = true;
      }
      if (d < pickupRad) {
        l.collected = true; dirtyLootListRef.current = true; lootGridDirtyRef.current = true;
        if (l.kind === 'medkit') {
          hpRef.current = Math.min(maxHpRef.current, hpRef.current + l.amount);
          pushFloatNum(safeX, curPos.y + 1.4, safeZ, `+${l.amount} HP`, '#4ade80');
        } else if (l.kind === 'shield') {
          shieldRef.current = Math.min(maxShieldRef.current, shieldRef.current + l.amount);
          pushFloatNum(safeX, curPos.y + 1.4, safeZ, `+${l.amount} SHD`, '#38bdf8');
        } else if (l.kind === 'relic') {
          hasDataCoreRef.current = true;
          const isBoss = l.id.startsWith('relic_boss_');
          const rVal = isBoss && l.amount > 10 ? l.amount : isBoss ? 920 : 520;
          cbRef.current.onLootCollected({
            credits: 0, essence: isBoss ? 14 : 10, amount: 1, value: rVal,
            relic: {
              id: l.id,
              name: l.label,
              value: rVal,
              rarity: isBoss ? 'Rift-Mythic' : 'Legendary',
              kind: isBoss ? 'boss_relic' : 'data_core',
              trophy: isBoss ? l.label : undefined,
            },
          });
          eventBannerRef.current = { text: `RELIC SECURED: ${l.label.toUpperCase()} — EXTRACT TO BANK!`, timer: 3.4 };
        } else if (l.kind === 'credits') cbRef.current.onLootCollected({ credits: l.amount, essence: 1, amount: 1, value: l.amount });
        else if (l.material) cbRef.current.onLootCollected({ material: l.material, amount: l.amount, credits: 0, essence: 2, value: MATERIALS[l.material].value * l.amount });
        combatAudio.playPickupEscalated();
      }
    }

    // Dynamic World Events (Airdrop + Roving Loot Drone + Storm + Extraction)
    const inStorm = !isCitadel && Math.hypot(curPos.x, curPos.z) > stormRadiusRef.current;
    if (!isCitadel) {
      raidStatsRef.current.timeInRaid += dt;
      stormTimerRef.current = Math.max(0, stormTimerRef.current - dt * (activeMutators.includes('shrinking_fast') ? 1.35 : 1));
      stormRadiusRef.current = THREE.MathUtils.lerp(10, MAP_HALF * 1.15, stormTimerRef.current / Math.max(1, getConfig('raidDuration')));
      if (inStorm) {
        const stormDmg =
          7.5 *
          pMods.envDmgMult *
          armorStats.stormDmgMult *
          (1 - armorStats.hazardResist) *
          (1 - armorStats.allResist) *
          (buffRef.current.type === 'thermal' ? 0.5 : 1);
        hpRef.current -= stormDmg * dt;
        damageFlashRef.current = Math.max(damageFlashRef.current, 0.35);
      }

      // Airdrop event trigger
      if (!airdropActiveRef.current && !airdropLootedRef.current) {
        airdropSpawnTimerRef.current -= dt;
        if (airdropSpawnTimerRef.current <= 0) {
          airdropActiveRef.current = true;
          airdropYRef.current = 86;
          airdropPosRef.current = { x: (Math.random() - 0.5) * 260, z: (Math.random() - 0.5) * 260 };
          eventBannerRef.current = { text: 'GOLDEN AIRDROP INBOUND!', timer: 3.6 };
          combatAudio.playExtractSiren();
        }
      } else if (airdropActiveRef.current && airdropYRef.current > 0) {
        airdropYRef.current = Math.max(0, airdropYRef.current - 9.5 * dt);
      }

      // Roving Loot Drone orbit
      if (lootDroneAliveRef.current && lootDroneRef.current) {
        lootDronePosRef.current.x = Math.cos(tClock * 0.28) * 28;
        lootDronePosRef.current.z = Math.sin(tClock * 0.28) * 28;
        lootDronePosRef.current.y = 11.5 + Math.sin(tClock * 1.8) * 1.2;
        lootDroneRef.current.visible = true;
        lootDroneRef.current.position.set(lootDronePosRef.current.x, lootDronePosRef.current.y, lootDronePosRef.current.z);
        lootDroneRef.current.rotation.y = -tClock * 0.28;
      } else if (lootDroneRef.current) {
        lootDroneRef.current.visible = false;
      }

      // Raid Director dynamic Hunter-Killer / Syndicate flanker spawning at Heat 3–5!
      const hState = computeHeatState(heatScoreRef.current);
      if (hState.level > peakHeatRef.current) peakHeatRef.current = hState.level;
      if (hState.level >= 3) {
        hunterSpawnCdRef.current -= dt;
        if (hunterSpawnCdRef.current <= 0) {
          hunterSpawnCdRef.current = hState.level >= 4 ? 16 : 24;
          const aliveCnt = enemiesRef.current.filter((e) => e.alive).length;
          if (aliveCnt < 22) {
            const isElite = hState.level >= 4;
            const spawnCount = isElite ? 2 : 1;
            for (let sc = 0; sc < spawnCount; sc++) {
              const a = Math.random() * Math.PI * 2;
              const hpVal = Math.round((isElite ? 115 : 85) * (1 + biome.index * 0.1) * DIFFICULTY_MODS[difficulty].hpMult);
              const shVal = isElite ? Math.round(52 * DIFFICULTY_MODS[difficulty].hpMult) : 0;
              enemiesRef.current.push({
                id: `hk_${nextIdRef.current++}`,
                name: isElite ? 'Syndicate Flanker' : 'Hunter-Killer',
                faction: isElite ? 'Syndicate' : 'Automata',
                kind: isElite ? 'assassin' : 'rusher',
                x: THREE.MathUtils.clamp(safeX + Math.cos(a) * 28, -MAP_HALF + 3, MAP_HALF - 3),
                y: 0,
                z: THREE.MathUtils.clamp(safeZ + Math.sin(a) * 28, -MAP_HALF + 3, MAP_HALF - 3),
                rotY: 0, hp: hpVal, maxHp: hpVal, shield: shVal, maxShield: shVal, shieldBroken: false,
                speed: isElite ? 5.8 : 4.9,
                damage: Math.max(6, Math.round((10 + biome.index) * DIFFICULTY_MODS[difficulty].dmgMult)),
                range: isElite ? 20 : 22, fireCd: isElite ? 1.5 : 1.9, attackTimer: 1.0,
                primedElement: null, primedTimer: 0, slowTimer: 0,
                color: isElite ? '#1e1b4b' : '#334155', accent: isElite ? '#fb7185' : '#38bdf8',
                scale: isElite ? 1.12 : 1.05, alive: true,
              });
            }
            dirtyEnemyListRef.current = true;
            eventBannerRef.current = {
              text: isElite ? 'ELITE SYNDICATE SQUAD INBOUND!' : 'HUNTER-KILLER TRACKING YOU!',
              timer: 2.8,
            };
          }
        }
      }

      if (extractActiveRef.current) {
        extractTimerRef.current = Math.max(0, extractTimerRef.current - dt);
        // Live check whether player fortified beacon with turret / shield_gen / wall / cryo_wall within 18m!
        extractFortifiedRef.current = placedBuildsRef.current.some(
          (pb) =>
            (pb.type === 'turret' || pb.type === 'cryo_turret' || pb.type === 'shield_gen' || pb.type === 'wall' || pb.type === 'healing_beacon') &&
            Math.hypot(pb.x - activeExtractPosRef.current.x, pb.z - activeExtractPosRef.current.z) < 18,
        ) || cryoWallsRef.current.some((cw) => Math.hypot(cw.x - activeExtractPosRef.current.x, cw.z - activeExtractPosRef.current.z) < 18);

        const ceilSec = Math.ceil(extractTimerRef.current);
        if (ceilSec <= 5 && ceilSec > 0 && ceilSec < extractBeepSecRef.current) {
          extractBeepSecRef.current = ceilSec;
          combatAudio.playExtractSiren();
        }
        const bMeta = EXTRACT_BEACON_META[activeExtractTypeRef.current];
        extractWaveTimerRef.current -= dt;
        if (extractWaveTimerRef.current <= 0) {
          extractWaveTimerRef.current = bMeta.waveRate;
          let aliveWaves = 0;
          let aliveTotal = 0;
          for (let i = 0; i < enemiesRef.current.length; i++) {
            const en = enemiesRef.current[i];
            if (!en.alive) continue;
            aliveTotal++;
            if (en.id.startsWith('wave_')) aliveWaves++;
          }
          const maxWaves = activeExtractTypeRef.current === 'stealth' ? 3 : 7;
          if (aliveWaves < maxWaves && aliveTotal < 20) {
            const a = Math.random() * Math.PI * 2;
            const hpVal = Math.round((56 + biome.index * 11) * DIFFICULTY_MODS[difficulty].hpMult);
            const shVal = activeExtractTypeRef.current === 'rift' ? 40 : 0;
            enemiesRef.current.push({
              id: `wave_${nextIdRef.current++}`, name: activeExtractTypeRef.current === 'rift' ? 'Rift Wraith' : 'Storm Raider',
              faction: activeExtractTypeRef.current === 'rift' ? 'Syndicate' : 'Raiders',
              kind: 'rusher',
              x: THREE.MathUtils.clamp(activeExtractPosRef.current.x + Math.cos(a) * 22, -MAP_HALF + 3, MAP_HALF - 3),
              y: 0,
              z: THREE.MathUtils.clamp(activeExtractPosRef.current.z + Math.sin(a) * 22, -MAP_HALF + 3, MAP_HALF - 3),
              rotY: 0, hp: hpVal, maxHp: hpVal, shield: shVal, maxShield: shVal, shieldBroken: false,
              speed: 4.6, damage: Math.max(4, Math.round((7 + biome.index) * DIFFICULTY_MODS[difficulty].dmgMult)), range: 18, fireCd: 2.1, attackTimer: 1.2,
              primedElement: null, primedTimer: 0, slowTimer: 0, color: activeExtractTypeRef.current === 'rift' ? '#581c87' : '#be123c', accent: activeExtractTypeRef.current === 'rift' ? '#c084fc' : '#fbbf24', scale: 1, alive: true,
            });
            dirtyEnemyListRef.current = true;
          }
        }
        if (extractTimerRef.current <= 0) {
          const nearActive = Math.hypot(safeX - activeExtractPosRef.current.x, safeZ - activeExtractPosRef.current.z) < 15;
          if (nearActive) {
            finishedRef.current = true;
            if (durabilityDirtyRef.current) {
              durabilityDirtyRef.current = false;
              cbRef.current.onWeaponWearFlush?.({ ...weaponDurabilityRef.current });
            }
            // Cleanly despawn active drones & clear contraption/zipline/ladder/potion state on extract!
            if (inContraptionRef.current && contraptionAssemblyRef.current && contraptionStateRef.current) {
              placedBuildsRef.current = syncContraptionPartsToBuilds(placedBuildsRef.current, contraptionAssemblyRef.current, contraptionStateRef.current);
              setPlacedBuildsState([...placedBuildsRef.current]);
              inContraptionRef.current = false;
              contraptionAssemblyRef.current = null;
              contraptionStateRef.current = null;
              if (cbRef.current.activeSeatIdRef) cbRef.current.activeSeatIdRef.current = null;
              setActiveContraptionAssembly(null);
              setActiveContraptionPartIds(new Set());
            }
            ziplineRef.current = null;
            climbingLadderRef.current = false;
            collectorDronesRef.current = [];
            collectorDroneGroupRefs.current = {};
            collectorDroneBeamRefs.current = {};
            dirtyDroneListRef.current = true;
            activePotionsRef.current = [];
            writeCombinedPotionMods(activePotionsRef.current, potionModsRef.current);
            raidStatsRef.current.extracted = true;
            raidStatsRef.current.peakHeat = peakHeatRef.current;
            raidStatsRef.current.extractType = activeExtractTypeRef.current;
            raidStatsRef.current.fortifiedExtract = extractFortifiedRef.current;
            eventBus.emit('extract:complete', { biomeId: biome.id, beaconType: activeExtractTypeRef.current, fortified: extractFortifiedRef.current, heatLevel: peakHeatRef.current, timeInRaid: raidStatsRef.current.timeInRaid });
            gameAudio.playVictoryFanfare();
            cbRef.current.onRaidFinished({ ...raidStatsRef.current });
            return;
          } else {
            promptLabel = 'RETURN TO EXTRACTION ZONE';
            eventBannerRef.current = { text: 'RETURN TO EXTRACTION ZONE', timer: 0.4 };
          }
        }
      }

      if (activeMutators.includes('infinite_swarm')) {
        swarmTimerRef.current += dt;
        if (swarmTimerRef.current >= 14 && enemiesRef.current.filter((e) => e.alive).length < 18) {
          swarmTimerRef.current = 0;
          const a = Math.random() * Math.PI * 2;
          enemiesRef.current.push({
            id: `swarm_${nextIdRef.current++}`, name: 'Rift Stalker', faction: 'Wildlife', kind: 'hound',
            x: safeX + Math.cos(a) * 26, y: 0, z: safeZ + Math.sin(a) * 26,
            rotY: 0, hp: 90, maxHp: 90, speed: 6.2, damage: 12, range: 3.5, fireCd: 1.0, attackTimer: 0.5,
            primedElement: null, primedTimer: 0, slowTimer: 0, color: '#581c87', accent: '#e879f9', scale: 1, alive: true,
          });
          dirtyEnemyListRef.current = true;
        }
      }
    }

    if (extractColRef.current) {
      const pulse = extractActiveRef.current ? 1.85 + Math.sin(tClock * 9) * 0.25 : 0.72;
      extractColRef.current.scale.set(pulse, 1, pulse);
    }
    if (extractRingRef.current) extractRingRef.current.rotation.z = tClock * (extractActiveRef.current ? 2.4 : 0.6);

    // Companion AI (properly oriented facing -Z toward target/heading + LOS check!)
    if (cbRef.current.saveData.companion !== 'None' && companionGroupRef.current) {
      const targetX = safeX + Math.cos(tClock * 1.1) * 2.5;
      const targetZ = safeZ + Math.sin(tClock * 1.1) * 2.5;
      companionPosRef.current.lerp(_vecA.set(targetX, curPos.y + 1.35 + Math.sin(tClock * 3) * 0.2, targetZ), 5 * dt);
      companionGroupRef.current.position.copy(companionPosRef.current);
      const tgt = !isCitadel
        ? (eGrid.queryNearest(safeX, safeZ, 22, (e) => e.alive) ?? undefined)
        : undefined;
      companionGroupRef.current.rotation.y = tgt
        ? Math.atan2(-(tgt.x - companionPosRef.current.x), -(tgt.z - companionPosRef.current.z))
        : yawRef.current;
      companionFireCdRef.current -= dt;
      if (tgt && companionFireCdRef.current <= 0) {
        const dxC = tgt.x - companionPosRef.current.x;
        const dyC = tgt.y + 1.1 - companionPosRef.current.y;
        const dzC = tgt.z - companionPosRef.current.z;
        const dC = Math.max(0.1, Math.hypot(dxC, dyC, dzC));
        const losMax = getLineOfSightMaxDist(
          companionPosRef.current.x, companionPosRef.current.y, companionPosRef.current.z,
          dxC / dC, dyC / dC, dzC / dC, dC, worldData.buildings, placedBuildsRef.current,
        );
        if (losMax >= dC - 0.6) {
          companionFireCdRef.current = 1.5;
          spawnTracer(companionPosRef.current.x, companionPosRef.current.y, companionPosRef.current.z, tgt.x, tgt.y + 1.1, tgt.z, '#38bdf8');
          applyDamageToEnemy(tgt, cbRef.current.saveData.companion === 'Hover-Cat' ? 32 : 26, 'Shock');
        }
      }
    }

    // Tactical Signal Flare emergency airdrop trigger (from Electronics Bench gadget!)
    if (signalFlareQueueRef?.current) {
      signalFlareQueueRef.current = false;
      if (!isCitadel) {
        airdropActiveRef.current = true;
        airdropLootedRef.current = false;
        airdropYRef.current = 72;
        airdropPosRef.current = {
          x: THREE.MathUtils.clamp(safeX + -Math.sin(yawRef.current) * 16, -MAP_HALF + 8, MAP_HALF - 8),
          z: THREE.MathUtils.clamp(safeZ + -Math.cos(yawRef.current) * 16, -MAP_HALF + 8, MAP_HALF - 8),
        };
        eventBannerRef.current = { text: 'SIGNAL FLARE — EMERGENCY SUPPLY DROP INBOUND!', timer: 3.6 };
        combatAudio.playExtractSiren();
      }
    }

    // Deploy queued Auto-Harvest Collector Drone (max 2 active simultaneously!)
    if (droneDeployQueueRef?.current) {
      const req = droneDeployQueueRef.current;
      droneDeployQueueRef.current = null;
      if (!isCitadel) {
        const res = deployCollectorDrone(
          collectorDronesRef.current,
          req.tierId,
          safeX + 1.8,
          curPos.y,
          safeZ - 1.2,
          `cd_${nextIdRef.current++}`,
        );
        if (res.ok && res.drone) {
          req.onAccepted?.();
          dirtyDroneListRef.current = true;
          combatAudio.playDroneServo('deploy');
          eventBus.emit('drone:deployed', {
            droneId: res.drone.id,
            tierId: res.drone.tierId,
            name: res.drone.name,
            batterySec: res.drone.batteryLeft,
            activeCount: collectorDronesRef.current.filter((x) => x.alive).length,
          });
          eventBannerRef.current = { text: `${res.drone.shortName} DEPLOYED (${Math.round(res.drone.batteryLeft)}s)!`, timer: 2.6 };
        } else {
          gameAudio.playErrorBuzz();
          cbRef.current.onPromptEvent({ type: 'toast', text: res.reason ?? 'Cannot deploy drone!' });
        }
      }
    }

    // Tick Auto-Harvest Collector Drones (zero per-frame React setState!)
    if (!isCitadel && collectorDronesRef.current.length > 0) {
      const dScratch = collectorDroneScratchRef.current;
      const movedLootFlag = tickCollectorDrones(
        collectorDronesRef.current,
        dt,
        tClock,
        safeX,
        curPos.y,
        safeZ,
        nodesGridRef.current,
        salvageGridRef.current,
        lootGridRef.current,
        dScratch,
      );
      if (movedLootFlag) lootGridDirtyRef.current = true;

      // Process drone laser events
      for (let ei = 0; ei < dScratch.events.length; ei++) {
        const ev = dScratch.events[ei];
        if (ev.kind === 'expired') {
          combatAudio.playDroneServo('expire');
          const dObj = collectorDronesRef.current.find((x) => x.id === ev.droneId);
          eventBus.emit('drone:expired', { droneId: ev.droneId, tierId: ev.tierId, name: dObj?.name ?? ev.tierId });
          dirtyDroneListRef.current = true;
        } else if (ev.kind === 'vault_ping') {
          vaultPingTimerRef.current = Math.max(vaultPingTimerRef.current, 7.5);
          eventBus.emit('drone:harvested', { droneId: ev.droneId, tierId: ev.tierId, targetKind: 'vault_ping' });
        } else if (ev.kind === 'node_hit' && ev.node && ev.node.alive) {
          const n = ev.node;
          const dToolTier = ev.tierId === 'drone_mk3' ? 6 : 3;
          const hRes = resolveHarvestHit(
            dToolTier,
            n.material,
            ev.damage,
            ev.autoSmelt,
            false,
            activeMutators.includes('double_loot'),
            n.hp,
          );
          n.hp = Math.max(hRes.canHarvest ? 0 : 1, n.hp - hRes.damageDealt);
          pushNodeShake(n.id, 0.22);
          combatAudio.playDroneServo('laser');
          spawnBurst(n.x, 1.0, n.z, MATERIALS[n.material].color, 5, 4.2);
          if (hRes.canHarvest && n.hp <= 0) {
            n.alive = false;
            dirtyNodeListRef.current = true;
            hRes.drops.forEach((drop) => {
              cbRef.current.onNodeHarvested(drop.material, drop.amount);
              eventBus.emit('drone:harvested', {
                droneId: ev.droneId,
                tierId: ev.tierId,
                targetKind: 'node',
                material: drop.material,
                amount: drop.amount,
              });
            });
            pushFloatNum(n.x, 1.9, n.z, `DRONE: ${hRes.feedbackText}`, '#22d3ee');
          }
        } else if (ev.kind === 'salvage_hit' && ev.salvage && ev.salvage.alive) {
          combatAudio.playDroneServo('laser');
          applyDamageToSalvage(ev.salvage, ev.damage, true);
          eventBus.emit('drone:harvested', { droneId: ev.droneId, tierId: ev.tierId, targetKind: 'salvage' });
        }
      }

      // Remove dead drones & sync 3D refs + mining laser beams
      let anyAlive = false;
      for (let i = collectorDronesRef.current.length - 1; i >= 0; i--) {
        const d = collectorDronesRef.current[i];
        if (!d.alive) {
          collectorDronesRef.current.splice(i, 1);
          dirtyDroneListRef.current = true;
          continue;
        }
        anyAlive = true;
        const dg = collectorDroneGroupRefs.current[d.id];
        if (dg) {
          dg.position.set(d.x, d.y, d.z);
          dg.rotation.y = d.rotY;
        }
        const bm = collectorDroneBeamRefs.current[d.id];
        if (bm) {
          if (d.beamActiveTimer > 0) {
            bm.visible = true;
            _vecA.set(d.x, d.y - 0.36, d.z);
            _vecB.set(d.beamTargetX, d.beamTargetY, d.beamTargetZ);
            bm.position.copy(_vecA).lerp(_vecB, 0.5);
            bm.lookAt(_vecB);
            bm.scale.set(1.5, 1.5, Math.max(0.2, _vecA.distanceTo(_vecB)));
          } else {
            bm.visible = false;
          }
        }
      }
      if (!anyAlive && dirtyDroneListRef.current) {
        collectorDroneGroupRefs.current = {};
        collectorDroneBeamRefs.current = {};
      }
    }

    // Auto-Turrets & Cryo-Pulse Turrets (powered overclock bonuses via BFS Power Grid!)
    for (const b of placedBuildsRef.current) {
      if (b.type !== 'turret' && b.type !== 'cryo_turret') continue;
      const pSt = pNodes.get(b.id);
      const pEff = pSt && pSt.status !== 'offline' ? pSt.efficiency : 0;
      const bonusMult = pSt ? pSt.bonusMultiplier : 1.0;
      const cd = Math.max(0, (turretCdRef.current.get(b.id) ?? 0) - dt);
      turretCdRef.current.set(b.id, cd);
      const tg = turretRefs.current[b.id];
      const baseRange = b.type === 'cryo_turret' ? 26 : 28;
      const effRange = baseRange * (1 + (b.type === 'cryo_turret' ? 0.15 : 0.2) * pEff);
      const tgt = eGrid.queryNearest(b.x, b.z, effRange, (e) => e.alive) ?? undefined;
      if (tgt && tg) {
        tg.rotation.y = Math.atan2(-(tgt.x - b.x), -(tgt.z - b.z));
        if (cd <= 0) {
          if (b.type === 'cryo_turret') {
            turretCdRef.current.set(b.id, 0.65 / bonusMult);
            spawnTracer(b.x, b.y + 1.35, b.z, tgt.x, tgt.y + 1.15, tgt.z, '#38bdf8');
            spawnBurst(tgt.x, tgt.y + 1.1, tgt.z, '#7dd3fc', pEff > 0 ? 10 : 6, 5.5);
            applyDamageToEnemy(tgt, 18, 'Ice');
            tgt.slowTimer = Math.max(tgt.slowTimer, 2.5);
            // Powered Cryo-Pulse Turret gains frost AoE splash!
            if (pEff > 0) {
              stampScorchDecal(tgt.x, tgt.z, 2.2, 'cryo');
              const nearCryo = eGrid.queryRadius(tgt.x, tgt.z, 5.5, enemyQueryBufRef.current);
              for (let ci = 0; ci < nearCryo.length; ci++) {
                const other = nearCryo[ci];
                if (other.alive && other.id !== tgt.id) {
                  other.slowTimer = Math.max(other.slowTimer, 2.5);
                  other.primedElement = 'Ice';
                  other.primedTimer = 5.0;
                  applyDamageToEnemy(other, 10, 'Ice', false, false, false);
                }
              }
            }
          } else {
            turretCdRef.current.set(b.id, 0.42 / bonusMult);
            spawnTracer(b.x, b.y + 1.5, b.z, tgt.x, tgt.y + 1.2, tgt.z, pEff > 0 ? '#34d399' : '#fbbf24');
            applyDamageToEnemy(tgt, 24, 'Kinetic');
          }
        }
      }
    }

    // Active enemy hit-scale bump decay (zero per-enemy object allocation)
    const hitScales = enemyHitScaleListRef.current;
    for (let i = hitScales.length - 1; i >= 0; i--) {
      const hs = hitScales[i];
      hs.t = Math.max(0, hs.t - dt * 1.4);
      const en = enemiesRef.current.find((item) => item.id === hs.id);
      if (en && en.alive) {
        const grp = enemyRefs.current[en.id];
        if (grp) {
          const sc = en.scale * (1 + hs.t);
          grp.scale.set(sc, sc, sc);
        }
      }
      if (hs.t <= 0) hitScales.splice(i, 1);
    }

    // Update Holo Decoys (taunt enemies for 6s then detonate!)
    if (holoDecoysRef.current.length > 0) {
      let decDirty = false;
      for (let i = holoDecoysRef.current.length - 1; i >= 0; i--) {
        const dc = holoDecoysRef.current[i];
        dc.life -= dt;
        if (dc.life <= 0) {
          decDirty = true;
          holoDecoysRef.current.splice(i, 1);
          pushVfx('nova', dc.x, 0.8, dc.z, '#22d3ee', 9.5, 0.55);
          stampScorchDecal(dc.x, dc.z, 3.2);
          combatAudio.playBarrelExplosion();
          const nearDec = eGrid.queryRadius(dc.x, dc.z, 9.5, enemyQueryBufRef.current);
          for (let ei = 0; ei < nearDec.length; ei++) {
            if (nearDec[ei].alive) applyDamageToEnemy(nearDec[ei], 110, 'Shock', true);
          }
        }
      }
      if (decDirty) dirtyTempWorldRef.current = true;
    }

    // Update Cryo Walls (expire cleanly + slow nearby foes)
    if (cryoWallsRef.current.length > 0) {
      let cwDirty = false;
      for (let i = cryoWallsRef.current.length - 1; i >= 0; i--) {
        const cw = cryoWallsRef.current[i];
        cw.life -= dt;
        if (cw.life <= 0) {
          cwDirty = true;
          cryoWallsRef.current.splice(i, 1);
        }
      }
      if (cwDirty) dirtyTempWorldRef.current = true;
    }

    // Update Gravity Wells (pull enemies & barrels inward for 4s then implode!)
    if (gravityWellsRef.current.length > 0) {
      let gwDirty = false;
      for (let i = gravityWellsRef.current.length - 1; i >= 0; i--) {
        const gw = gravityWellsRef.current[i];
        gw.life -= dt;
        if (gw.life <= 0) {
          gwDirty = true;
          gravityWellsRef.current.splice(i, 1);
          pushVfx('nova', gw.x, 1.0, gw.z, '#c084fc', 12, 0.7);
          stampScorchDecal(gw.x, gw.z, 4.4, 'void');
          combatAudio.playBarrelExplosion();
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.36);
          const nearGw = eGrid.queryRadius(gw.x, gw.z, 12, enemyQueryBufRef.current);
          for (let ei = 0; ei < nearGw.length; ei++) {
            if (nearGw[ei].alive) applyDamageToEnemy(nearGw[ei], 165, 'Void', true);
          }
          for (const bar of barrelsRef.current) {
            if (bar.alive && Math.hypot(bar.x - gw.x, bar.z - gw.z) < 8) detonateBarrel(bar);
          }
        } else {
          const nearPull = eGrid.queryRadius(gw.x, gw.z, 18, enemyQueryBufRef.current);
          for (let ei = 0; ei < nearPull.length; ei++) {
            const e = nearPull[ei];
            if (!e.alive || e.kind === 'boss') continue;
            const d = Math.hypot(gw.x - e.x, gw.z - e.z);
            if (d < 18 && d > 1.2) {
              const pull = (1 - d / 18) * 14 * dt;
              e.x += ((gw.x - e.x) / d) * pull;
              e.z += ((gw.z - e.z) / d) * pull;
              e.primedElement = 'Void'; e.primedTimer = 2.5;
            }
          }
          for (const bar of barrelsRef.current) {
            if (!bar.alive) continue;
            const d = Math.hypot(gw.x - bar.x, gw.z - bar.z);
            if (d < 18 && d > 1.2) {
              const pull = (1 - d / 18) * 11 * dt;
              bar.x += ((gw.x - bar.x) / d) * pull;
              bar.z += ((gw.z - bar.z) / d) * pull;
            }
          }
        }
      }
      if (gwDirty) dirtyTempWorldRef.current = true;
    }

    // Update Hacked Ally timer
    if (hackedAllyRef.current) {
      const ha = hackedAllyRef.current;
      ha.timer -= dt;
      ha.fireCd -= dt;
      const ally = enemiesRef.current.find((e) => e.id === ha.id && e.alive);
      if (!ally || ha.timer <= 0) {
        hackedAllyRef.current = null;
      } else if (ha.fireCd <= 0) {
        const tgt = enemiesRef.current.find((o) => o.alive && o.id !== ally.id && Math.hypot(o.x - ally.x, o.z - ally.z) < 26);
        if (tgt) {
          ha.fireCd = 0.72;
          ally.rotY = Math.atan2(-(tgt.x - ally.x), -(tgt.z - ally.z));
          spawnTracer(ally.x, ally.y + 1.3 * ally.scale, ally.z, tgt.x, tgt.y + 1.1 * tgt.scale, tgt.z, '#4ade80');
          applyDamageToEnemy(tgt, 28, 'Shock');
        }
      }
    }

    // Enemy AI + Enemy-vs-Enemy separation + Obstacle/Build sliding collision!
    const bulletTimeScale = bulletTimeTimerRef.current > 0 ? 0.3 : 1.0;
    const enemySpeedScale = (cbRef.current.assistEnabled ? 0.85 : 1.0) * bulletTimeScale;
    const isFrozen = timeStopTimerRef.current > 0;
    const allEnemies = enemiesRef.current;
    const decoys = holoDecoysRef.current;
    const cWalls = cryoWallsRef.current;
    const hackedId = hackedAllyRef.current?.id ?? null;
    let barIdx = 0; let shIdx = 0; let haloIdx = 0; let laserIdx = 0;
    let nearestAggroDist = 999;

    for (let i = 0; i < allEnemies.length; i++) {
      const e = allEnemies[i];
      if (!e.alive) continue;
      if (e.primedTimer > 0) { e.primedTimer -= dt; if (e.primedTimer <= 0) e.primedElement = null; }
      if (e.slowTimer > 0) e.slowTimer -= dt;
      for (let cwi = 0; cwi < cWalls.length; cwi++) {
        if (Math.hypot(e.x - cWalls[cwi].x, e.z - cWalls[cwi].z) < 4.5) {
          e.slowTimer = Math.max(e.slowTimer, 1.5);
        }
      }
      // Taunt check: aim at nearest active Holo Decoy within 22m
      let tgtX = safeX; let tgtY = curPos.y + 1.1; let tgtZ = safeZ;
      for (let dci = 0; dci < decoys.length; dci++) {
        const dc = decoys[dci];
        if (Math.hypot(dc.x - e.x, dc.z - e.z) < 22) {
          tgtX = dc.x; tgtY = 1.0; tgtZ = dc.z;
          break;
        }
      }
      const dx = tgtX - e.x;
      const dz = tgtZ - e.z;
      const dist = Math.hypot(dx, dz);
      const isStealthed = cloakTimerRef.current > 0 || buffRef.current.type === 'stealth';
      const baseDetectRange = isStealthed ? 9 : crouching && lastNoiseTimerRef.current <= 0 ? 19 : lastNoiseTimerRef.current > 0 ? 44 : 34;
      const detectRange = baseDetectRange * pMods.detectRadiusMult * armorStats.detectionMult;
      if (e.id !== hackedId && dist < nearestAggroDist) nearestAggroDist = dist;

      if (e.id !== hackedId && !isFrozen && dist < detectRange) {
        e.rotY = Math.atan2(-dx, -dz);
        // Rusher lunge boost when closing inside 12m!
        const rusherLunge = (e.kind === 'rusher' || e.kind === 'assassin') && dist < 12 && dist > 3.5 && e.attackTimer < 0.8 ? 1.55 : 1.0;
        const effSpeed = e.speed * enemySpeedScale * rusherLunge * (e.slowTimer > 0 ? 0.4 : 1);
        if (dist > e.range * 0.72) {
          e.x += (dx / Math.max(0.1, dist)) * effSpeed * dt;
          e.z += (dz / Math.max(0.1, dist)) * effSpeed * dt;
        }
        e.attackTimer -= dt * bulletTimeScale;

        // Visible Sniper Laser Sightline telegraph for 0.8s before firing!
        if (e.kind === 'sniper' && e.attackTimer > 0 && e.attackTimer <= 0.8 && dist <= e.range && sniperLaserMeshRef.current && laserIdx < MAX_SNIPER_LASERS) {
          const sx = e.x; const sy = e.y + 1.4 * e.scale; const sz = e.z;
          _vecA.set(sx, sy, sz);
          _vecB.set(tgtX, tgtY, tgtZ);
          _dummy.position.copy(_vecA).lerp(_vecB, 0.5);
          _dummy.lookAt(_vecB);
          _dummy.scale.set(0.045, 0.045, Math.max(0.5, _vecA.distanceTo(_vecB)));
          _dummy.updateMatrix();
          sniperLaserMeshRef.current.setMatrixAt(laserIdx++, _dummy.matrix);
        }

        if (e.attackTimer <= 0 && dist <= e.range) {
          e.attackTimer = e.fireCd;
          const shots = e.kind === 'boss' && bossPhaseRef.current === 2 ? 3 : 1;
          for (let sh = 0; sh < shots; sh++) {
            const bolt = vfxPoolsRef.current.enemyBolts.acquire().item;
            const spreadAng = (sh - (shots - 1) * 0.5) * 0.18;
            const baseAng = Math.atan2(dx, dz) + spreadAng;
            const bSpd = e.kind === 'sniper' ? 24 : e.kind === 'boss' ? 17 : 13.5;
            bolt.owner = e.kind === 'boss' ? 'boss' : 'enemy';
            bolt.x = e.x; bolt.y = e.y + 1.35 * e.scale; bolt.z = e.z;
            bolt.vx = Math.sin(baseAng) * bSpd;
            bolt.vy = (tgtY - bolt.y) / Math.max(0.3, dist / bSpd);
            bolt.vz = Math.cos(baseAng) * bSpd;
            bolt.dmg = e.damage * (cbRef.current.assistEnabled ? 0.8 : 1);
            bolt.color = e.accent;
            bolt.life = 2.6;
          }
        }
      }

      // Enemy-vs-enemy separation force via spatial hash grid (zero O(N²) full scan!)
      const sepNear = eGrid.queryRadius(e.x, e.z, Math.max(3.5, e.scale * 3.0), enemySepBufRef.current);
      for (let j = 0; j < sepNear.length; j++) {
        const o = sepNear[j];
        if (!o.alive || o.id === e.id || Math.abs(e.y - o.y) > 2.2) continue;
        if (e.id > o.id) continue; // resolve each pair once
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const minSep = (e.scale + o.scale) * 0.95;
        const dSq = sx * sx + sz * sz;
        if (dSq < minSep * minSep) {
          const d = dSq > 1e-4 ? Math.sqrt(dSq) : 0.1;
          const nx = dSq > 1e-4 ? sx / d : 1;
          const nz = dSq > 1e-4 ? sz / d : 0;
          const push = (minSep - d) * 0.5;
          if (e.kind !== 'boss') { e.x += nx * push; e.z += nz * push; }
          if (o.kind !== 'boss') { o.x -= nx * push; o.z -= nz * push; }
        }
      }

      // Enemy-vs-building and solid player-built obstacle sliding collision
      const eRad = 0.72 * e.scale;
      for (let bIdx = 0; bIdx < worldData.buildings.length; bIdx++) {
        const b = worldData.buildings[bIdx];
        if (e.y < b.h && resolveCircleOBB(e.x, e.z, eRad, b.x, b.z, b.w, b.d, 0, _pushOut)) {
          e.x = _pushOut.x;
          e.z = _pushOut.z;
        }
      }
      if (e.kind !== 'drone') {
        const nearBuilds = buildsGridRef.current.queryRadius(e.x, e.z, eRad + 4.5, buildQueryBufRef.current);
        for (let pIdx = 0; pIdx < nearBuilds.length; pIdx++) {
          const pb = nearBuilds[pIdx];
          if (!SOLID_COVER_BUILD_TYPES.has(pb.type)) continue;
          if (pb.type === 'blast_door' && !isBlastDoorBlocking(pb)) continue;
          if (pb.type === 'glass_dome') continue;
          const pd = BUILD_PIECE_MAP.get(pb.type);
          if (!pd || e.y > pb.y + pd.size[1]) continue;
          if (resolveCircleOBB(e.x, e.z, eRad, pb.x, pb.z, pd.size[0], pd.size[2], pb.rotY, _pushOut)) {
            e.x = _pushOut.x;
            e.z = _pushOut.z;
          }
        }
        // Keep ground enemies from ghosting through parked Metropolis sedans!
        if (worldData.urbanCars.length > 0) {
          for (let cIdx = 0; cIdx < worldData.urbanCars.length; cIdx++) {
            const car = worldData.urbanCars[cIdx];
            if (Math.abs(e.x - car.x) > 4.5 || Math.abs(e.z - car.z) > 4.5) continue;
            if (resolveCircleOBB(e.x, e.z, eRad, car.x, car.z, 2.1, 4.4, car.rotY, _pushOut)) {
              e.x = _pushOut.x;
              e.z = _pushOut.z;
            }
          }
        }
      }
      e.x = THREE.MathUtils.clamp(e.x, -MAP_HALF + 2, MAP_HALF - 2);
      e.z = THREE.MathUtils.clamp(e.z, -MAP_HALF + 2, MAP_HALF - 2);

      const pEdx = e.x - safeX;
      const pEdz = e.z - safeZ;
      const pDistSq = pEdx * pEdx + pEdz * pEdz;
      const eCritical =
        e.kind === 'boss' ||
        e.id === hackedId ||
        (e.attackTimer < 0.85 && dist <= e.range);
      const eLod = classifyLodTier(pDistSq, lodBudget, eCritical, lodScale);
      recordLodSample(lodState, eLod);
      const tickVisual = eCritical || shouldTickLod(i, lodFrame, eLod);

      const grp = enemyRefs.current[e.id];
      if (grp) {
        grp.visible = eLod < 3 || eCritical;
        if (grp.visible && (eLod === 0 || tickVisual)) {
          const walking = !isFrozen && dist < 34 && dist > e.range * 0.72;
          const bobY = e.kind === 'drone'
            ? Math.sin(tClock * 3 + e.x) * 0.28
            : walking
              ? Math.abs(Math.sin(tClock * 9.5 + i)) * 0.08
              : 0;
          grp.position.set(e.x, e.y + bobY, e.z);
          grp.rotation.y = e.rotY;

          const visualRoot = eLod <= 1 ? grp.children[0] : undefined;
          if (visualRoot) {
            const legL = visualRoot.getObjectByName('legL');
            const legR = visualRoot.getObjectByName('legR');
            const armL = visualRoot.getObjectByName('armL');
            const armR = visualRoot.getObjectByName('armR');
            const torso = visualRoot.getObjectByName('torso');
            const telegraph = visualRoot.getObjectByName('telegraph');
            if (legL && legR) {
              const swing = walking ? Math.sin(tClock * 10 + i * 1.3) * 0.58 : 0;
              legL.rotation.x = swing;
              legR.rotation.x = -swing;
              if (armL) armL.rotation.x = -swing * 0.45;
              if (armR) armR.rotation.x = Math.sin(tClock * 2.5 + i) * 0.08;
            }
            if (torso && e.kind === 'drone') {
              torso.rotation.z = Math.sin(tClock * 2.2 + i) * 0.12;
              const ring = visualRoot.getObjectByName('ring');
              if (ring) ring.rotation.z = tClock * 4.2 + i;
            }
            const bossHalo = visualRoot.getObjectByName('bossHalo');
            if (bossHalo) bossHalo.rotation.z = tClock * (e.kind === 'boss' ? 1.4 : 2.1);
            if (e.kind === 'boss') {
              const wpCore = visualRoot.getObjectByName('weakpointCore');
              const wpRing = visualRoot.getObjectByName('weakpointRing');
              const wpCrown = visualRoot.getObjectByName('weakpointCrown');
              const wpPulse = 0.27 + Math.sin(tClock * 9.5) * 0.04;
              if (wpCore) { wpCore.rotation.y = tClock * 2.8; wpCore.scale.set(wpPulse, wpPulse, wpPulse); }
              if (wpRing) { wpRing.rotation.z = -tClock * 2.2; }
              if (wpCrown) { wpCrown.rotation.y = -tClock * 3.1; }
            }
            if (telegraph) {
              const isRusherLunging = (e.kind === 'rusher' || e.kind === 'assassin') && dist < 12 && dist > 3.5 && e.attackTimer < 0.8;
              const windingUp = !isFrozen && ((dist <= e.range && e.attackTimer < 0.36 && e.attackTimer > 0) || isRusherLunging);
              if (windingUp) {
                const pulse = isRusherLunging ? 1.65 + Math.sin(tClock * 48) * 0.5 : 1.4 + Math.sin(tClock * 42) * 0.45;
                telegraph.scale.set(pulse, pulse, isRusherLunging ? 1.7 : 1.4);
                const lastTel = lastTelegraphAtRef.current.get(e.id) ?? 0;
                if (tClock - lastTel > e.fireCd * 0.7 && dist < 24) {
                  lastTelegraphAtRef.current.set(e.id, tClock);
                  combatAudio.playEnemyTelegraph();
                }
              } else {
                telegraph.scale.set(1, 1, 1);
              }
            }
          }
        }
      }

      if (enemyShadowMeshRef.current && shIdx < MAX_ENEMY_BARS && (eLod <= 1 || e.kind === 'boss') && pDistSq <= lodBudget.shadowUpdateDist * lodBudget.shadowUpdateDist) {
        _dummy.position.set(e.x, 0.17 + (shIdx % 6) * 0.004, e.z); _dummy.rotation.set(-Math.PI / 2, 0, 0);
        const s = 1.6 * e.scale; _dummy.scale.set(s, s, 1); _dummy.updateMatrix();
        enemyShadowMeshRef.current.setMatrixAt(shIdx++, _dummy.matrix);
      }
      if (hpBgMeshRef.current && hpFillMeshRef.current && eLod <= 1 && e.kind !== 'boss' && e.hp < e.maxHp && dist < 38 && barIdx < MAX_ENEMY_BARS) {
        const pct = Math.max(0.02, e.hp / Math.max(1, e.maxHp));
        _dummy.position.set(e.x, e.y + 2.25 * e.scale, e.z);
        _dummy.quaternion.copy(camera.quaternion);
        _dummy.scale.set(1.1, 0.14, 1); _dummy.updateMatrix();
        hpBgMeshRef.current.setMatrixAt(barIdx, _dummy.matrix);
        _dummy.translateX(-(1 - pct) * 0.5);
        _dummy.scale.set(1.02 * pct, 0.09, 1); _dummy.updateMatrix();
        hpFillMeshRef.current.setMatrixAt(barIdx, _dummy.matrix);
        barIdx++;
      }
      const hasActiveShield = (e.shield ?? 0) > 0;
      if (haloMeshRef.current && eLod <= 2 && (e.primedElement || hasActiveShield || pMods.nightVision) && haloIdx < MAX_ENEMY_BARS) {
        _dummy.position.set(e.x, hasActiveShield && !e.primedElement ? 0.22 : 0.14, e.z);
        _dummy.rotation.set(-Math.PI / 2, 0, tClock * 2.5);
        const hs = (hasActiveShield ? 1.28 : pMods.nightVision ? 1.22 : 1.15) * e.scale;
        _dummy.scale.set(hs, hs, 1);
        _dummy.updateMatrix();
        haloMeshRef.current.setMatrixAt(haloIdx, _dummy.matrix);
        _color.set(e.primedElement ? ELEMENT_COLOR[e.primedElement] : hasActiveShield ? '#38bdf8' : '#34d399');
        haloMeshRef.current.setColorAt(haloIdx, _color);
        haloIdx++;
      }
    }
    if (enemyShadowMeshRef.current) { enemyShadowMeshRef.current.count = shIdx; enemyShadowMeshRef.current.instanceMatrix.needsUpdate = true; }
    if (hpBgMeshRef.current && hpFillMeshRef.current) {
      hpBgMeshRef.current.count = barIdx; hpFillMeshRef.current.count = barIdx;
      hpBgMeshRef.current.instanceMatrix.needsUpdate = true; hpFillMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (haloMeshRef.current) {
      haloMeshRef.current.count = haloIdx; haloMeshRef.current.instanceMatrix.needsUpdate = true;
      if (haloMeshRef.current.instanceColor) haloMeshRef.current.instanceColor.needsUpdate = true;
    }
    if (sniperLaserMeshRef.current) {
      sniperLaserMeshRef.current.count = laserIdx;
      sniperLaserMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // === SIGNATURE APEX BOSS ENCOUNTER TICK + POOLED TELEGRAPH INSTANCEDMESH SYNC ===
    if (!isCitadel) {
      const bossEnt = enemiesRef.current.find((e) => e.kind === 'boss' && e.alive);
      tickBossEncounter({
        biomeId: biome.id,
        boss: bossEnt,
        phase: bossPhaseRef.current,
        state: bossRuntimeRef.current,
        dt,
        bulletTimeScale,
        isFrozen,
        playerX: safeX,
        playerY: curPos.y,
        playerZ: safeZ,
        assistEnabled: cbRef.current.assistEnabled,
        mapHalf: MAP_HALF,
        onRoar: () => combatAudio.playBossRoar(),
        onTelegraph: (atk) => combatAudio.playBossAttackCue(atk),
        onExplosion: () => combatAudio.playBarrelExplosion(),
        onSpawnBolt: (bx, by, bz, vx, vy, vz, dmg, color, life) => {
          const bolt = vfxPoolsRef.current.enemyBolts.acquire().item;
          bolt.owner = 'boss';
          bolt.x = bx; bolt.y = by; bolt.z = bz;
          bolt.vx = vx; bolt.vy = vy; bolt.vz = vz;
          bolt.dmg = dmg; bolt.color = color; bolt.life = life;
        },
        onDamagePlayer: (dmg, dirX, dirZ, opts) => {
          // Antidote Vial blocks Acid/Spore pool DoTs!
          if (pMods.acidImmune && biome.id === 'whispering_mire' && !opts?.parriable && !opts?.blind) {
            return;
          }
          if (opts?.parriable && parryTimerRef.current > 0) {
            gameAudio.playShieldBlock();
            spawnBurst(safeX, curPos.y + 1.2, safeZ, '#fde047', 10, 8);
            pushFloatNum(safeX, curPos.y + 1.85, safeZ, 'BLOCKED!', '#fde047', true);
            return;
          }
          if (phantomTimerRef.current > 0) return;
          if (opts?.slow) {
            staminaRef.current = Math.max(0, staminaRef.current - 26);
            pushFloatNum(safeX, curPos.y + 1.5, safeZ, 'SLOWED!', '#7dd3fc');
          }
          shieldRegenDelayRef.current = 2.0; outOfCombatTimerRef.current = 0; damageFlashRef.current = 0.52;
          damageBearingRef.current = Math.atan2(dirX, dirZ) - yawRef.current;
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.22);
          let rem = dmg * (1 - armorStats.allResist) * (1 - (opts?.parriable ? 0 : armorStats.hazardResist));
          if (mechTimerRef.current > 0 && mechShieldRef.current > 0) {
            const mAbs = Math.min(mechShieldRef.current, rem);
            mechShieldRef.current -= mAbs; rem -= mAbs;
          }
          if (rem > 0) {
            if (shieldRef.current > 0) {
              const abs = Math.min(shieldRef.current, rem);
              shieldRef.current -= abs; hpRef.current -= rem - abs;
              gameAudio.playShieldBlock();
            } else hpRef.current -= rem;
          }
        },
        onPullPlayer: (toX, toZ, strength) => {
          const dxP = toX - safeX; const dzP = toZ - safeZ;
          const dP = Math.max(0.2, Math.hypot(dxP, dzP));
          dashTimerRef.current = Math.max(dashTimerRef.current, 0.14);
          dashVelRef.current.x = (dxP / dP) * strength * 12;
          dashVelRef.current.z = (dzP / dP) * strength * 12;
        },
        onSummonMinion: (sx, sz, kind, name, color, accent) => {
          if (enemiesRef.current.filter((e) => e.alive).length >= 22) return;
          enemiesRef.current.push({
            id: `bmin_${nextIdRef.current++}`, name, faction: 'Wildlife', kind,
            x: THREE.MathUtils.clamp(sx, -MAP_HALF + 3, MAP_HALF - 3), y: 0,
            z: THREE.MathUtils.clamp(sz, -MAP_HALF + 3, MAP_HALF - 3), rotY: 0,
            hp: 85, maxHp: 85, speed: 5.4, damage: 11, range: 4.5, fireCd: 1.2, attackTimer: 0.7,
            primedElement: null, primedTimer: 0, slowTimer: 0, color, accent, scale: 1.0, alive: true,
          });
          dirtyEnemyListRef.current = true;
        },
        onVfx: pushVfx,
        onScorch: (sx, sz, sr) => stampScorchDecal(sx, sz, sr, elementToDecalKind(getBossSignature(biome.id).element)),
        onShake: (amt) => { screenShakeRef.current = Math.max(screenShakeRef.current, amt); },
      });

      // Sync Boss Hazard Telegraphs & Impact Meshes (ZERO React setState!)
      let brIdx = 0; let bcIdx = 0; let blIdx = 0;
      const hazards = bossRuntimeRef.current.hazards;
      for (let i = 0; i < hazards.length; i++) {
        const h = hazards[i];
        if (!h.active) continue;
        const isWarn = h.telegraph > 0;
        const blink = isWarn ? 0.85 + Math.sin(tClock * 28) * 0.15 : 1.0;
        if (h.kind === 'lane') {
          if (bossLaneMeshRef.current && blIdx < MAX_BOSS_HAZARDS) {
            _dummy.position.set(h.x, h.y, h.z);
            _dummy.rotation.set(0, h.rotY, 0);
            _dummy.scale.set(h.width * (isWarn ? 0.92 : 1.08), isWarn ? 0.12 : 1.15, h.length);
            _dummy.updateMatrix();
            bossLaneMeshRef.current.setMatrixAt(blIdx, _dummy.matrix);
            _color.set(isWarn ? h.color : '#ffffff');
            bossLaneMeshRef.current.setColorAt(blIdx++, _color);
          }
        } else {
          if (bossRingMeshRef.current && brIdx < MAX_BOSS_HAZARDS) {
            _dummy.position.set(h.x, 0.28 + (brIdx % 6) * 0.005, h.z);
            _dummy.rotation.set(-Math.PI / 2, 0, tClock * (h.pulls ? 3.5 : 0.8));
            const rScale = isWarn ? h.radius * (0.45 + 0.55 * (1 - h.telegraph / Math.max(0.1, h.maxTelegraph))) : h.radius * blink;
            _dummy.scale.set(rScale, rScale, 1);
            _dummy.updateMatrix();
            bossRingMeshRef.current.setMatrixAt(brIdx, _dummy.matrix);
            _color.set(h.color);
            bossRingMeshRef.current.setColorAt(brIdx++, _color);
          }
          if (h.kind === 'column' && !isWarn && bossColMeshRef.current && bcIdx < MAX_BOSS_HAZARDS) {
            _dummy.position.set(h.x, 12, h.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(h.radius * 0.68, 24, h.radius * 0.68);
            _dummy.updateMatrix();
            bossColMeshRef.current.setMatrixAt(bcIdx, _dummy.matrix);
            _color.set(h.color);
            bossColMeshRef.current.setColorAt(bcIdx++, _color);
          }
        }
      }
      if (bossRingMeshRef.current) {
        bossRingMeshRef.current.count = brIdx;
        bossRingMeshRef.current.instanceMatrix.needsUpdate = true;
        if (bossRingMeshRef.current.instanceColor) bossRingMeshRef.current.instanceColor.needsUpdate = true;
      }
      if (bossColMeshRef.current) {
        bossColMeshRef.current.count = bcIdx;
        bossColMeshRef.current.instanceMatrix.needsUpdate = true;
        if (bossColMeshRef.current.instanceColor) bossColMeshRef.current.instanceColor.needsUpdate = true;
      }
      if (bossLaneMeshRef.current) {
        bossLaneMeshRef.current.count = blIdx;
        bossLaneMeshRef.current.instanceMatrix.needsUpdate = true;
        if (bossLaneMeshRef.current.instanceColor) bossLaneMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    stealthStateRef.current =
      nearestAggroDist < 24 && cloakTimerRef.current <= 0 && buffRef.current.type !== 'stealth'
        ? 'HUNTED'
        : lastNoiseTimerRef.current > 0 || nearestAggroDist < 36
          ? 'CAUTION'
          : 'HIDDEN';

    // Update dodgeable Enemy Projectiles (pooled ring buffer + bullet-time, time_stop freeze, cryo walls, parry 3x reflect!)
    const boltPool = vfxPoolsRef.current.enemyBolts;
    if (boltMeshRef.current) {
      const boltInst = boltMeshRef.current;
      let bIdx = 0;
      const bDt = isFrozen ? 0 : dt * bulletTimeScale;
      boltPool.forEachActive((b, slotIdx) => {
        b.life -= bDt;
        b.x += b.vx * bDt; b.y += b.vy * bDt; b.z += b.vz * bDt;
        if (b.life <= 0 || b.y < 0.05) { boltPool.release(slotIdx); return; }
        let blocked = false;
        for (let wIdx = 0; wIdx < worldData.buildings.length; wIdx++) {
          const wb = worldData.buildings[wIdx];
          if (b.y <= wb.h && Math.abs(b.x - wb.x) < wb.w * 0.5 && Math.abs(b.z - wb.z) < wb.d * 0.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let pIdx = 0; pIdx < placedBuildsRef.current.length; pIdx++) {
            const pb = placedBuildsRef.current[pIdx];
            if (isPointBlockedByBuild(b.x, b.y, b.z, pb)) {
              blocked = true;
              const dmgRes = applyBuildDamage(pb, b.dmg, 'energy');
              pb.hp = dmgRes.nextHp;
              // Crystal Tier 7 reflects 15% incoming hit damage back to nearest attacker!
              if (dmgRes.reflectedDamage > 0) {
                const attacker = eGrid.queryNearest(pb.x, pb.z, 40, (cand) => cand.alive);
                if (attacker) {
                  spawnTracer(pb.x, pb.y + 1.2, pb.z, attacker.x, attacker.y + 1.1 * attacker.scale, attacker.z, '#e879f9');
                  applyDamageToEnemy(attacker, dmgRes.reflectedDamage, 'Void', false, false, false);
                }
              }
              if (dmgRes.destroyed) {
                const col = resolveCascadeCollapse(placedBuildsRef.current, pb.id, 0);
                placedBuildsRef.current = col.remaining;
                if (col.collapsed.length > 0) {
                  combatAudio.playCascadeCollapse();
                  eventBus.emit('build:collapsed', {
                    rootBuildId: pb.id,
                    collapsedCount: col.collapsed.length,
                    biomeId: biome.id,
                  });
                }
                spawnBurst(pb.x, pb.y + 1.0, pb.z, BUILD_THEMES[pb.theme].accent, 14, 7.5);
              }
              dirtyBuildsListRef.current = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (let cwIdx = 0; cwIdx < cryoWallsRef.current.length; cwIdx++) {
            const cw = cryoWallsRef.current[cwIdx];
            if (b.y >= cw.y && b.y <= cw.y + 3.0) {
              const cdx = b.x - cw.x; const cdz = b.z - cw.z;
              const cc = Math.cos(-cw.rotY); const cs = Math.sin(-cw.rotY);
              const lx = cdx * cc - cdz * cs; const lz = cdx * cs + cdz * cc;
              if (Math.abs(lx) <= 2.8 && Math.abs(lz) <= 0.48) { blocked = true; break; }
            }
          }
        }
        if (blocked) { boltPool.release(slotIdx); spawnBurst(b.x, b.y, b.z, '#38bdf8', 3, 3.5); return; }
        if (Math.hypot(b.x - safeX, b.z - safeZ) < 0.92 && Math.abs(b.y - (curPos.y + 1.1)) < 1.15) {
          const bvx = b.vx; const bvy = b.vy; const bvz = b.vz; const bx = b.x; const by = b.y; const bz = b.z; const bdmg = b.dmg;
          boltPool.release(slotIdx);
          if (parryTimerRef.current > 0) {
            let rVx = -bvx * 2.4;
            let rVy = -bvy * 1.4;
            let rVz = -bvz * 2.4;
            const bestT = eGrid.queryNearest(bx, bz, 44, (cand) => cand.alive);
            if (bestT) {
              const tx = bestT.x - bx;
              const ty = bestT.y + 1.2 * bestT.scale - by;
              const tz = bestT.z - bz;
              const tl = Math.max(0.25, Math.hypot(tx, ty, tz));
              rVx = (tx / tl) * 56;
              rVy = (ty / tl) * 56;
              rVz = (tz / tl) * 56;
            }
            if (!Number.isFinite(rVx)) rVx = 0;
            if (!Number.isFinite(rVy)) rVy = 0;
            if (!Number.isFinite(rVz)) rVz = -40;
            spawnExtraProj({
              kind: 'ricochet', owner: 'player', x: bx, y: by, z: bz,
              vx: rVx, vy: rVy, vz: rVz,
              dmg: Math.max(15, Math.round(bdmg * 3)), elem: 'Shock', color: '#fde047',
              life: 1.8, bounces: 0, targetId: bestT?.id ?? null, stuckEnemyId: null,
            });
            gameAudio.playShieldBlock();
            combatAudio.playWeakpointPing();
            spawnBurst(bx, by, bz, '#fde047', 12, 8.5);
            pushFloatNum(safeX, curPos.y + 1.85, safeZ, 'PARRY 3X!', '#fde047', true);
            return;
          }
          if (phantomTimerRef.current > 0) {
            spawnBurst(bx, by, bz, '#e879f9', 4, 4);
            return;
          }
          shieldRegenDelayRef.current = 2.0; outOfCombatTimerRef.current = 0; damageFlashRef.current = 0.5;
          damageBearingRef.current = Math.atan2(bvx, bvz) - yawRef.current;
          screenShakeRef.current = Math.max(screenShakeRef.current, 0.1);
          let remDmg = bdmg * (1 - armorStats.armorRating) * (1 - armorStats.allResist);
          if (mechTimerRef.current > 0 && mechShieldRef.current > 0) {
            const mAbs = Math.min(mechShieldRef.current, remDmg);
            mechShieldRef.current -= mAbs;
            remDmg -= mAbs;
            gameAudio.playShieldBlock();
          }
          if (remDmg > 0) {
            if (shieldRef.current > 0) {
              const abs = Math.min(shieldRef.current, remDmg);
              shieldRef.current -= abs; hpRef.current -= remDmg - abs;
              gameAudio.playShieldBlock();
            } else hpRef.current -= remDmg;
          }
          return;
        }
        if (bIdx < MAX_ENEMY_BOLTS) {
          _dummy.position.set(b.x, b.y, b.z);
          _dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
          _dummy.scale.set(0.18, 0.18, 1.15);
          _dummy.updateMatrix();
          boltInst.setMatrixAt(bIdx, _dummy.matrix);
          _color.set(b.color); boltInst.setColorAt(bIdx, _color);
          bIdx++;
        }
      });
      boltInst.count = bIdx;
      boltInst.instanceMatrix.needsUpdate = true;
      if (boltInst.instanceColor) boltInst.instanceColor.needsUpdate = true;
    }

    // Update Extra Projectiles (pooled ring buffer: rockets, flak, ricochet, sticky xbow bolts!)
    const projPool = vfxPoolsRef.current.projectiles;
    if (extraProjMeshRef.current) {
      const projInst = extraProjMeshRef.current;
      let epIdx = 0;
      projPool.forEachActive((p, slotIdx) => {
        p.life -= dt;
        let alive = true;
        if (p.kind === 'sticky') {
          if (p.stuckEnemyId) {
            const se = enemiesRef.current.find((e) => e.id === p.stuckEnemyId && e.alive);
            if (se) { p.x = se.x + p.stuckOffX; p.y = se.y + p.stuckOffY; p.z = se.z + p.stuckOffZ; }
          }
          if (p.life <= 0) {
            const px = p.x; const py = p.y; const pz = p.z; const pdmg = p.dmg; const pelem = p.elem; const pcol = p.color;
            projPool.release(slotIdx);
            pushVfx('nova', px, Math.max(0.3, py), pz, pcol, 5.5, 0.4);
            stampScorchDecal(px, pz, 2.0, elementToDecalKind(pelem));
            spawnBurst(px, py, pz, pcol, 12, 8);
            combatAudio.playBarrelExplosion();
            const nearStk = eGrid.queryRadius(px, pz, 5.5, enemyQueryBufRef.current);
            for (let ei = 0; ei < nearStk.length; ei++) {
              if (nearStk[ei].alive) applyDamageToEnemy(nearStk[ei], pdmg, pelem, true);
            }
            damageSalvageInRadius(px, pz, 5.5, pdmg * 0.85);
            return;
          }
        } else {
          if (p.kind === 'rocket') {
            let tgt = p.targetId ? enemiesRef.current.find((e) => e.id === p.targetId && e.alive) : undefined;
            if (!tgt) {
              tgt = eGrid.queryNearest(p.x, p.z, 42, (e) => e.alive) ?? undefined;
              if (tgt) p.targetId = tgt.id;
            }
            if (tgt) {
              const tdx = tgt.x - p.x; const tdy = tgt.y + 1.1 * tgt.scale - p.y; const tdz = tgt.z - p.z;
              const td = Math.max(0.1, Math.hypot(tdx, tdy, tdz));
              const spd = 28;
              p.vx = THREE.MathUtils.lerp(p.vx, (tdx / td) * spd, 6.2 * dt);
              p.vy = THREE.MathUtils.lerp(p.vy, (tdy / td) * spd, 6.2 * dt);
              p.vz = THREE.MathUtils.lerp(p.vz, (tdz / td) * spd, 6.2 * dt);
            }
          } else if (p.kind === 'flak') {
            p.vy -= 14 * dt;
          }

          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;

          let hitWall = false;
          for (let wIdx = 0; wIdx < worldData.buildings.length; wIdx++) {
            const wb = worldData.buildings[wIdx];
            if (p.y <= wb.h && Math.abs(p.x - wb.x) < wb.w * 0.5 && Math.abs(p.z - wb.z) < wb.d * 0.5) {
              hitWall = true; break;
            }
          }
          if (hitWall || p.y <= 0.14) {
            if ((p.kind === 'ricochet' || p.kind === 'flak') && p.bouncesLeft > 0) {
              p.bouncesLeft -= 1;
              if (p.y <= 0.14) { p.y = 0.18; p.vy = Math.abs(p.vy) * (p.kind === 'flak' ? 0.65 : 0.85); }
              else { p.vx *= -0.8; p.vz *= -0.8; }
              if (p.kind === 'ricochet') {
                const near = eGrid.queryNearest(p.x, p.z, 28, (e) => e.alive);
                if (near) {
                  const rx = near.x - p.x; const ry = near.y + 1.1 * near.scale - p.y; const rz = near.z - p.z;
                  const rl = Math.max(0.1, Math.hypot(rx, ry, rz));
                  p.vx = (rx / rl) * 58; p.vy = (ry / rl) * 58; p.vz = (rz / rl) * 58;
                }
              }
              spawnBurst(p.x, p.y, p.z, p.color, 4, 4);
            } else {
              const px = p.x; const py = p.y; const pz = p.z; const pdmg = p.dmg; const pelem = p.elem; const pcol = p.color; const pkind = p.kind;
              projPool.release(slotIdx);
              if (pkind === 'rocket' || pkind === 'flak') {
                const rad = pkind === 'rocket' ? 6.5 : 4.5;
                pushVfx('nova', px, Math.max(0.3, py), pz, pcol, rad, 0.42);
                stampScorchDecal(px, pz, pkind === 'rocket' ? 2.6 : 1.6, elementToDecalKind(pelem));
                combatAudio.playBarrelExplosion();
                const nearExp = eGrid.queryRadius(px, pz, rad, enemyQueryBufRef.current);
                for (let ei = 0; ei < nearExp.length; ei++) {
                  if (nearExp[ei].alive) applyDamageToEnemy(nearExp[ei], pdmg, pelem, pkind === 'rocket');
                }
                damageSalvageInRadius(px, pz, rad, pdmg * 0.8);
              }
              return;
            }
          }

          let hitEnemy = false;
          const hitCands = eGrid.queryRadius(p.x, p.z, 3.6, enemyQueryBufRef.current);
          for (let ci = 0; ci < hitCands.length; ci++) {
            const e = hitCands[ci];
            if (!e.alive) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) < 1.35 * e.scale && Math.abs(e.y + 1.1 * e.scale - p.y) < 1.55 * e.scale) {
              hitEnemy = true;
              if (p.kind === 'rocket' || p.kind === 'flak') {
                const rad = p.kind === 'rocket' ? 6.5 : 4.5;
                const px = p.x; const py = p.y; const pz = p.z; const pdmg = p.dmg; const pelem = p.elem; const pcol = p.color; const pkind = p.kind;
                projPool.release(slotIdx);
                alive = false;
                pushVfx('nova', px, py, pz, pcol, rad, 0.42);
                stampScorchDecal(px, pz, pkind === 'rocket' ? 2.6 : 1.6, elementToDecalKind(pelem));
                combatAudio.playBarrelExplosion();
                const nearExp = eGrid.queryRadius(px, pz, rad, enemySepBufRef.current);
                for (let ei = 0; ei < nearExp.length; ei++) {
                  const other = nearExp[ei];
                  if (other.alive) applyDamageToEnemy(other, pdmg, pelem, other.id === e.id);
                }
                damageSalvageInRadius(px, pz, rad, pdmg * 0.8);
              } else {
                applyDamageToEnemy(e, p.dmg, p.elem, true);
                if (p.kind === 'ricochet' && p.elem === 'Shock' && e.alive) {
                  e.attackTimer = Math.max(e.attackTimer, 0.85);
                }
                if (p.bouncesLeft > 0) {
                  p.bouncesLeft -= 1;
                  const next = eGrid.queryNearest(p.x, p.z, 26, (o) => o.alive && o.id !== e.id);
                  if (next) {
                    const rx = next.x - p.x; const ry = next.y + 1.1 * next.scale - p.y; const rz = next.z - p.z;
                    const rl = Math.max(0.1, Math.hypot(rx, ry, rz));
                    p.vx = (rx / rl) * 58; p.vy = (ry / rl) * 58; p.vz = (rz / rl) * 58;
                  } else { projPool.release(slotIdx); alive = false; }
                } else { projPool.release(slotIdx); alive = false; }
              }
              break;
            }
          }
          if (!hitEnemy && p.life <= 0) {
            const px = p.x; const py = p.y; const pz = p.z; const pdmg = p.dmg; const pelem = p.elem; const pcol = p.color; const pkind = p.kind;
            projPool.release(slotIdx);
            if (pkind === 'rocket' || pkind === 'flak') {
              const rad = pkind === 'rocket' ? 6.0 : 4.2;
              pushVfx('nova', px, Math.max(0.3, py), pz, pcol, rad, 0.36);
              const nearExp = eGrid.queryRadius(px, pz, rad, enemyQueryBufRef.current);
              for (let ei = 0; ei < nearExp.length; ei++) {
                if (nearExp[ei].alive) applyDamageToEnemy(nearExp[ei], pdmg, pelem);
              }
              damageSalvageInRadius(px, pz, rad, pdmg * 0.75);
            }
            return;
          }
        }
        if (!alive || epIdx >= MAX_EXTRA_PROJ) return;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, Math.atan2(p.vx, p.vz), p.kind === 'sticky' ? tClock * 6 : 0);
        const sc = p.kind === 'rocket' ? 0.34 : p.kind === 'sticky' ? 0.24 : 0.22;
        _dummy.scale.set(sc, sc, p.kind === 'rocket' ? sc * 2.4 : sc);
        _dummy.updateMatrix();
        projInst.setMatrixAt(epIdx, _dummy.matrix);
        _color.set(p.color); projInst.setColorAt(epIdx, _color);
        epIdx++;
      });
      projInst.count = epIdx;
      projInst.instanceMatrix.needsUpdate = true;
      if (projInst.instanceColor) projInst.instanceColor.needsUpdate = true;
    }

    // Update Explosive Fuel Barrels InstancedMesh
    if (barrelMeshRef.current) {
      let brIdx = 0;
      for (const bar of barrelsRef.current) {
        if (!bar.alive) continue;
        _dummy.position.set(bar.x, 0.68, bar.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1.05, 1.36, 1.05);
        _dummy.updateMatrix();
        barrelMeshRef.current.setMatrixAt(brIdx++, _dummy.matrix);
      }
      barrelMeshRef.current.count = brIdx;
      barrelMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Ejected Brass Shell Casings (pooled ring buffer!)
    const casingPool = vfxPoolsRef.current.casings;
    if (casingMeshRef.current) {
      const cInst = casingMeshRef.current;
      let cIdx = 0;
      casingPool.forEachActive((c, slotIdx) => {
        c.life -= dt;
        if (c.life <= 0) { casingPool.release(slotIdx); return; }
        c.vy -= 18 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y < 0.04) { c.y = 0.04; c.vy *= -0.35; c.vx *= 0.6; c.vz *= 0.6; }
        c.rx += c.rvx * dt; c.ry += c.rvy * dt;
        if (cIdx < MAX_CASINGS) {
          _dummy.position.set(c.x, c.y, c.z); _dummy.rotation.set(c.rx, c.ry, 0);
          _dummy.scale.set(0.035, 0.035, 0.09); _dummy.updateMatrix();
          cInst.setMatrixAt(cIdx++, _dummy.matrix);
        }
      });
      cInst.count = cIdx;
      cInst.instanceMatrix.needsUpdate = true;
    }

    // Update Elemental Impact & Scorch Decals (pooled ring buffer with per-decal tint & y-stagger!)
    const decalPool = vfxPoolsRef.current.decals;
    if (scorchMeshRef.current) {
      const dInst = scorchMeshRef.current;
      let dIdx = 0;
      decalPool.forEachActive((d, slotIdx) => {
        d.life -= dt;
        if (d.life <= 0) { decalPool.release(slotIdx); return; }
        if (dIdx < MAX_SCORCH) {
          const fade = d.life < 2.0 ? Math.max(0.05, d.life * 0.5) : 1.0;
          _dummy.position.set(d.x, d.y, d.z);
          _dummy.rotation.set(-Math.PI / 2, 0, d.rotY);
          const sc = d.radius * 2 * (0.9 + 0.1 * fade);
          _dummy.scale.set(sc, sc, 1);
          _dummy.updateMatrix();
          dInst.setMatrixAt(dIdx, _dummy.matrix);
          _color.set(d.color);
          dInst.setColorAt(dIdx, _color);
          dIdx++;
        }
      });
      dInst.count = dIdx;
      dInst.instanceMatrix.needsUpdate = true;
      if (dInst.instanceColor) dInst.instanceColor.needsUpdate = true;
    }

    if (worldData.waterPos) {
      const wd = Math.hypot(curPos.x - worldData.waterPos.x, curPos.z - worldData.waterPos.z);
      if (wd < worldData.waterPos.r && curPos.y < 0.3) oxygenRef.current = Math.max(0, oxygenRef.current - 6 * dt);
      else oxygenRef.current = Math.min(100, oxygenRef.current + 28 * dt);
    }

    if (hpRef.current <= 0 && !isCitadel && !finishedRef.current) {
      const diedDuringExtract = extractActiveRef.current;
      finishedRef.current = true; hpRef.current = 0;
      if (durabilityDirtyRef.current) {
        durabilityDirtyRef.current = false;
        cbRef.current.onWeaponWearFlush?.({ ...weaponDurabilityRef.current });
      }
      // Cleanly cancel active extraction holdout siren/dropship, contraption, zipline, drones, potions & boss hazards on death!
      if (inContraptionRef.current && contraptionAssemblyRef.current && contraptionStateRef.current) {
        placedBuildsRef.current = syncContraptionPartsToBuilds(placedBuildsRef.current, contraptionAssemblyRef.current, contraptionStateRef.current);
        setPlacedBuildsState([...placedBuildsRef.current]);
        inContraptionRef.current = false;
        contraptionAssemblyRef.current = null;
        contraptionStateRef.current = null;
        if (cbRef.current.activeSeatIdRef) cbRef.current.activeSeatIdRef.current = null;
        setActiveContraptionAssembly(null);
        setActiveContraptionPartIds(new Set());
      }
      extractActiveRef.current = false;
      extractBeepSecRef.current = 99;
      extractTimerRef.current = getConfig('extractHoldSeconds');
      ziplineRef.current = null;
      climbingLadderRef.current = false;
      collectorDronesRef.current = [];
      collectorDroneGroupRefs.current = {};
      collectorDroneBeamRefs.current = {};
      dirtyDroneListRef.current = true;
      activePotionsRef.current = [];
      writeCombinedPotionMods(activePotionsRef.current, potionModsRef.current);
      resetBossRuntimeState(bossRuntimeRef.current);
      if (bossRingMeshRef.current) bossRingMeshRef.current.count = 0;
      if (bossColMeshRef.current) bossColMeshRef.current.count = 0;
      if (bossLaneMeshRef.current) bossLaneMeshRef.current.count = 0;
      raidStatsRef.current.extracted = false;
      raidStatsRef.current.peakHeat = peakHeatRef.current;
      eventBus.emit('combat:player_death', { biomeId: biome.id, peakHeat: peakHeatRef.current, duringExtract: diedDuringExtract, timeInRaid: raidStatsRef.current.timeInRaid });
      gameAudio.playDefeatMotif();
      cbRef.current.onRaidFinished({ ...raidStatsRef.current });
      return;
    }

    // Subtle adaptive ambient tension pulse tied to Heat (1->5), active Boss, and Extraction countdown!
    if (!isCitadel) {
      const hLvl = computeHeatState(heatScoreRef.current).level;
      const bossNear = Boolean(bossRuntimeRef.current.introShown && enemiesRef.current.some((e) => e.kind === 'boss' && e.alive && Math.hypot(e.x - safeX, e.z - safeZ) < 46));
      const exUrg = extractActiveRef.current ? (extractTimerRef.current <= 6 ? 1.0 : 0.7) : 0;
      const tension = Math.min(1, Math.max(exUrg, bossNear ? 0.78 : 0, (hLvl - 1) * 0.22));
      if (tension >= 0.22) {
        tensionTimerRef.current -= dt;
        if (tensionTimerRef.current <= 0) {
          tensionTimerRef.current = Math.max(0.55, 1.85 - tension * 1.15);
          combatAudio.playTensionPulse(tension);
        }
      }
    }

    const particlePool = vfxPoolsRef.current.particles;
    if (particleMeshRef.current) {
      const inst = particleMeshRef.current;
      let pIdx = 0;
      particlePool.forEachActive((pt, slotIdx) => {
        pt.life -= dt;
        if (pt.life <= 0) { particlePool.release(slotIdx); return; }
        pt.vy -= pt.gravity * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
        if (pIdx < MAX_PARTICLES) {
          const s = pt.size * (pt.life / pt.maxLife);
          _dummy.position.set(pt.x, pt.y, pt.z); _dummy.scale.set(s, s, s); _dummy.updateMatrix();
          inst.setMatrixAt(pIdx, _dummy.matrix);
          _color.set(pt.color); inst.setColorAt(pIdx, _color);
          pIdx++;
        }
      });
      inst.count = pIdx;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }

    const tracerPool = vfxPoolsRef.current.tracers;
    if (tracerGroupRef.current) {
      const children = tracerGroupRef.current.children;
      for (let i = 0; i < children.length; i++) children[i].visible = false;
      let tIdx = 0;
      tracerPool.forEachActive((tr, slotIdx) => {
        tr.life -= dt;
        if (tr.life <= 0) { tracerPool.release(slotIdx); return; }
        if (tIdx < children.length) {
          const mesh = children[tIdx++] as THREE.Mesh;
          mesh.visible = true;
          _vecA.set(tr.sx, tr.sy, tr.sz); _vecB.set(tr.ex, tr.ey, tr.ez);
          mesh.position.copy(_vecA).lerp(_vecB, 0.5); mesh.lookAt(_vecB);
          mesh.scale.set(tr.width, tr.width, Math.max(0.1, _vecA.distanceTo(_vecB)));
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(tr.color); mat.opacity = tr.life / tr.maxLife;
        }
      });
    }

    if (vfxRef.current.length > 0) {
      let expired = false;
      for (const v of vfxRef.current) { v.life -= dt; if (v.life <= 0) expired = true; }
      if (expired) { vfxRef.current = vfxRef.current.filter((v) => v.life > 0); dirtyVfxRef.current = true; }
    }

    // Lightweight Clockwork Tier 4 passive self-repair (+2 HP/s out of combat, 1Hz interval — zero per-frame React setState!)
    clockworkRepairTimerRef.current += dt;
    if (clockworkRepairTimerRef.current >= 1.0) {
      clockworkRepairTimerRef.current = 0;
      if (outOfCombatTimerRef.current > 3.0) {
        let repairedAny = false;
        for (let i = 0; i < placedBuildsRef.current.length; i++) {
          const pb = placedBuildsRef.current[i];
          const tierDef = getBuildThemeTier(pb.theme);
          if (tierDef.selfRepairPerSec > 0 && pb.hp < pb.maxHp) {
            pb.hp = Math.min(pb.maxHp, pb.hp + tierDef.selfRepairPerSec);
            repairedAny = true;
          }
        }
        if (repairedAny) dirtyBuildsListRef.current = true;
      }
    }

    // Throttled durability save flush (~2.5s only when dirty — zero per-frame React setState!)
    durabilityFlushTimerRef.current += dt;
    if (durabilityDirtyRef.current && durabilityFlushTimerRef.current >= 2.5) {
      durabilityFlushTimerRef.current = 0;
      durabilityDirtyRef.current = false;
      cbRef.current.onWeaponWearFlush?.({ ...weaponDurabilityRef.current });
    }

    // Batched & throttled React state flushes (prevents mid-fight re-render storms!)
    stateFlushTimerRef.current += dt;
    if (stateFlushTimerRef.current >= 0.09) {
      stateFlushTimerRef.current = 0;
      if (dirtyEnemyListRef.current) { dirtyEnemyListRef.current = false; setEnemyListVer((v) => v + 1); }
      if (dirtyNodeListRef.current) { dirtyNodeListRef.current = false; setNodeListVer((v) => v + 1); }
      if (dirtySalvageListRef.current) { dirtySalvageListRef.current = false; setSalvageListVer((v) => v + 1); }
      if (dirtyDroneListRef.current) { dirtyDroneListRef.current = false; setCollectorDroneVer((v) => v + 1); }
      if (dirtyLootListRef.current) { dirtyLootListRef.current = false; setLootListVer((v) => v + 1); }
      if (dirtyBuildsListRef.current) { dirtyBuildsListRef.current = false; setPlacedBuildsState([...placedBuildsRef.current]); }
      if (dirtyVfxRef.current) { dirtyVfxRef.current = false; setVfxState([...vfxRef.current]); }
      if (dirtyTempWorldRef.current) {
        dirtyTempWorldRef.current = false;
        setCryoWallsState([...cryoWallsRef.current]);
        setHoloDecoysState([...holoDecoysRef.current]);
        setGravityWellsState([...gravityWellsRef.current]);
      }
    }

    // Throttled 14Hz HUD snapshot + zero-alloc VFX pool & LOD telemetry update
    hudThrottleRef.current += dt;
    if (hudThrottleRef.current >= 0.068) {
      hudThrottleRef.current = 0;
      writeVfxPoolStatsSummary(vfxPoolsRef.current, vfxPoolStatsRef.current);
      writeLodStats(lodStateRef.current, lodStatsRef.current);
      // Only snapshot diagnostics metrics when F9 overlay is actively open (zero overhead when closed!).
      if (diagnosticsRef && diagnosticsOpenRef?.current) {
        const d = diagnosticsRef.current;
        d.fps = fpsAccumRef.current.fps;
        d.frameMs = frameSmootherRef.current.avgMs;
        d.qualityTier = cbRef.current.perfTier;
        d.biomeId = biome.id;
        d.playerX = curPos.x;
        d.playerY = curPos.y;
        d.playerZ = curPos.z;
        d.playerYaw = yawRef.current;
        d.lodScale = lodStateRef.current.effectiveScale;
        d.lod = { ...lodStatsRef.current };
        d.vfx = vfxPoolStatsRef.current;
        d.grids.enemies = enemiesGridRef.current.getStats();
        d.grids.nodes = nodesGridRef.current.getStats();
        d.grids.loot = lootGridRef.current.getStats();
        d.grids.builds = buildsGridRef.current.getStats();
        d.grids.salvage = salvageGridRef.current.getStats();
      }
      const fNums: HudSnapshot['floatingNums'] = [];
      floatingNumsRef.current = floatingNumsRef.current.filter((fn) => {
        fn.life -= 0.068; fn.y += fn.vy * 0.068;
        if (fn.life <= 0) return false;
        _vecA.set(fn.x, fn.y, fn.z).project(camera);
        if (_vecA.z < 1) {
          fNums.push({
            id: fn.id, sx: (_vecA.x * 0.5 + 0.5) * size.width, sy: (-_vecA.y * 0.5 + 0.5) * size.height,
            text: fn.text, color: fn.color, alpha: Math.max(0, fn.life / fn.maxLife), crit: fn.crit,
          });
        }
        return true;
      });

      // Nearest extraction beacon on compass
      let nearestEx = worldData.extracts[0] ?? worldData.extractPos;
      let nearestExD = Infinity;
      for (const ex of worldData.extracts) {
        const d = Math.hypot(ex.x - curPos.x, ex.z - curPos.z);
        if (d < nearestExD) { nearestExD = d; nearestEx = ex; }
      }
      const exDx = nearestEx.x - curPos.x;
      const exDz = nearestEx.z - curPos.z;
      const exAngle = Math.atan2(-exDx, -exDz) - yawRef.current;
      const boss = enemiesRef.current.find((e) => e.kind === 'boss' && e.alive);
      const bossBearing = boss ? Math.atan2(-(boss.x - curPos.x), -(boss.z - curPos.z)) - yawRef.current : 0;
      const airdropBearing = airdropActiveRef.current
        ? Math.atan2(-(airdropPosRef.current.x - curPos.x), -(airdropPosRef.current.z - curPos.z)) - yawRef.current
        : 0;
      let vaultPing: HudSnapshot['vaultPing'] = null;
      if (vaultPingTimerRef.current > 0) {
        let bestVD = Infinity;
        for (const v of interactablesRef.current) {
          if (v.kind === 'vault' && v.locked && !v.used) {
            const vd = Math.hypot(v.x - curPos.x, v.z - curPos.z);
            if (vd < bestVD) {
              bestVD = vd;
              vaultPing = { x: v.x, z: v.z, dist: Math.round(vd), bearing: Math.atan2(-(v.x - curPos.x), -(v.z - curPos.z)) - yawRef.current };
            }
          }
        }
      }

      // Nearest named POI district label
      let curPoiName = isCitadel ? 'Home Citadel' : biome.name;
      let bestPoiD = 95;
      for (const p of worldData.poiDistricts) {
        const d = Math.hypot(p.x - curPos.x, p.z - curPos.z);
        if (d < bestPoiD) { bestPoiD = d; curPoiName = p.name; }
      }

      // Live rangefinder distance when aiming through a scope
      let scopeRangeM = 0;
      if (scopeActiveNow) {
        camera.getWorldDirection(_forward);
        scopeRangeM = Math.round(getLineOfSightMaxDist(
          camera.position.x, camera.position.y, camera.position.z,
          _forward.x, _forward.y, _forward.z, 260, worldData.buildings, placedBuildsRef.current,
        ));
      }

      const eqAb = cbRef.current.saveData.equippedAbilities;
      const actCon = cbRef.current.activeContract;
      const cProg = actCon
        ? actCon.objectiveType === 'kills' ? raidStatsRef.current.kills
          : actCon.objectiveType === 'harvest' ? raidStatsRef.current.nodesHarvested
            : actCon.objectiveType === 'loot' ? raidStatsRef.current.lootValue
              : actCon.objectiveType === 'hack' ? raidStatsRef.current.vaultsHacked
                : actCon.objectiveType === 'boss' ? (raidStatsRef.current.bossDefeated ? 1 : 0)
                  : actCon.objectiveType === 'extract' ? (raidStatsRef.current.extracted ? 1 : 0)
                    : (raidStatsRef.current.buildsPlaced ?? 0)
        : 0;

      // Live Heat State + Multiplier + Crisp Primary/Optional Objectives
      const hSt = computeHeatState(heatScoreRef.current);
      const contractDone = Boolean(actCon && cProg >= actCon.target);
      const multRes = computeExtractionMultiplier({
        heatLevel: hSt.level,
        timeInRaid: raidStatsRef.current.timeInRaid,
        bossDefeated: raidStatsRef.current.bossDefeated,
        contractDone,
        extractType: extractActiveRef.current ? activeExtractTypeRef.current : (nearestEx.kind ?? 'loud'),
        fortified: extractFortifiedRef.current,
        relicCount: raidBagRef.current.relics.length,
      });
      const lockedVault = interactablesRef.current.find((v) => v.kind === 'vault' && v.locked && !v.used);
      let primaryObjective = 'Board Extraction Beacon';
      let objTarget: { x: number; z: number } = nearestEx;
      if (isCitadel) {
        primaryObjective = 'Prep Gear & Deploy Raid';
        objTarget = { x: 0, z: -6 };
      } else if (extractActiveRef.current) {
        primaryObjective = `Hold ${EXTRACT_BEACON_META[activeExtractTypeRef.current].short} Beacon (${Math.ceil(extractTimerRef.current)}s)`;
        objTarget = activeExtractPosRef.current;
      } else if (raidBagRef.current.relics.length > 0 || raidStatsRef.current.bossDefeated) {
        primaryObjective = 'Extract Relic at Beacon (+0.5x Rift!)';
        objTarget = worldData.extracts.find((ex) => ex.kind === 'rift') ?? nearestEx;
      } else if (lockedVault) {
        primaryObjective = 'Crack Vault Data Core → Extract';
        objTarget = lockedVault;
      }
      const secondaryObjective = isCitadel
        ? 'Fish Sky Pond or Cook Meal'
        : airdropActiveRef.current
          ? 'Intercept Golden Airdrop'
          : boss
            ? `Optional: Eliminate ${boss.name}`
            : 'Optional: Reach Heat Lv.4 for Mythic Drops';
      const objDist = Math.round(Math.hypot(objTarget.x - curPos.x, objTarget.z - curPos.z));
      const objBearing = Math.atan2(-(objTarget.x - curPos.x), -(objTarget.z - curPos.z)) - yawRef.current;
      const curWpnDur = ensureWeaponDurability(weaponDurabilityRef.current[activeWeapon.id], activeWeapon.rarity);
      const cargoBonusNow = computeNearbyCargoBonusSlots(
        placedBuildsRef.current,
        curPos.x,
        curPos.z,
        inContraptionRef.current ? (contraptionStateRef.current?.bonusBagSlots ?? 0) : 0,
      );
      if (cbRef.current.cargoBonusSlotsRef) {
        cbRef.current.cargoBonusSlotsRef.current = cargoBonusNow;
      }

      hudRef.current = {
        hp: Math.round(hpRef.current), maxHp: Math.round(maxHpRef.current),
        shield: Math.round(shieldRef.current), maxShield: Math.round(maxShieldRef.current),
        stamina: Math.round(staminaRef.current), oxygen: Math.round(oxygenRef.current),
        ammo: ammoRef.current, maxAmmo: effWeapon.magSize, reloading: reloadingRef.current,
        reloadProgress: reloadingRef.current ? Math.max(0, Math.min(1, 1 - reloadTimerRef.current / Math.max(0.25, reloadTotalRef.current))) : 0,
        weaponName: activeWeapon.name, weaponRarity: activeWeapon.rarity, weaponElement: effWeapon.element,
        weaponIsMelee: activeWeapon.isMelee, weaponCls: activeWeapon.cls, weaponBehavior: activeWeapon.behavior ?? 'standard',
        weaponDurabilityPct: getDurabilityPct(curWpnDur.cur, curWpnDur.max),
        weaponDurabilityState: getDurabilityCondition(curWpnDur.cur, curWpnDur.max),
        weaponTemper: curWpnDur.temper,
        hotbarIndex,
        playerX: curPos.x, playerY: curPos.y, playerZ: curPos.z, playerYaw: yawRef.current,
        speedMs: Math.round(Math.hypot(vx, vz)),
        spreadPx: Math.round((adsRef.current ? 3 : 9) + bloomRef.current * 14 + (sprinting ? 7 : 0) + (slideTimerRef.current > 0 ? 5 : 0)),
        adsActive: adsRef.current && aB > 0.35,
        adsBlend: aB,
        scopeActive: scopeActiveNow,
        scopeZoomLabel: adsCfg.zoomLabel,
        scopeRangeM,
        scopeColor: ELEMENT_COLOR[effWeapon.element],
        poiName: curPoiName,
        slideActive: slideTimerRef.current > 0, gliding: glidingRef.current,
        zipping: Boolean(ziplineRef.current), climbingLadder: climbingLadderRef.current,
        stormRadius: stormRadiusRef.current, stormTimer: stormTimerRef.current, inStorm,
        extractActive: extractActiveRef.current, extractTimer: Math.max(0, extractTimerRef.current),
        extractDist: Math.round(Math.hypot(exDx, exDz)), extractBearing: exAngle,
        promptLabel, promptKind,
        hitMarker: hitMarkerRef.current, isCritHit: isCritHitRef.current,
        killstreak: killstreakRef.current, killstreakText: killstreakTextRef.current,
        comboText: comboRef.current.timer > 0 ? comboRef.current.text : '',
        comboTimer: comboRef.current.timer,
        eventBanner: eventBannerRef.current.timer > 0 ? eventBannerRef.current.text : '',
        abilityCooldowns: { ...abilityCdRef.current },
        abilityMaxCooldowns: {
          movement: (ABILITIES.find((a) => a.id === eqAb.movement)?.cooldown ?? 5) * armorStats.cooldownMult,
          tactical: (ABILITIES.find((a) => a.id === eqAb.tactical)?.cooldown ?? 8) * armorStats.cooldownMult,
          utility: (ABILITIES.find((a) => a.id === eqAb.utility)?.cooldown ?? 10) * armorStats.cooldownMult,
          ultimate: (ABILITIES.find((a) => a.id === eqAb.ultimate)?.cooldown ?? 24) * armorStats.cooldownMult,
        },
        bossName: boss?.name ?? '', bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
        bossMaxHp: boss?.maxHp ?? 1, bossPhase: bossPhaseRef.current,
        bossMaxPhase: getBossMaxPhase(biome.id),
        bossVisible: Boolean(boss && Math.hypot(boss.x - curPos.x, boss.z - curPos.z) < 46),
        bossIntroTitle: getBossSignature(biome.id).bossName,
        bossIntroSub: `${getBossSignature(biome.id).icon} ${biome.name.toUpperCase()} — ${getBossSignature(biome.id).title}`,
        bossIntroTimer: bossRuntimeRef.current.introTimer,
        bossBlindFlash: bossRuntimeRef.current.blindFlash,
        bossSignatureLabel: bossRuntimeRef.current.signatureLabelTimer > 0 ? bossRuntimeRef.current.signatureLabel : '',
        buildMode: cbRef.current.buildMode, buildAffordable,
        buildSubTool: cbRef.current.buildSubTool ?? 'place',
        buildStabilityPct: buildSnapRef.current.stabilityPct,
        buildSnapped: buildSnapRef.current.snapped,
        buildSocketKind: buildSnapRef.current.socketKind,
        buildInvalidReason: buildSnapRef.current.invalidReason,
        buildCanDismantle: buildSnapRef.current.canDismantle,
        buildTargetName: buildTargetRef.current.name,
        buildTargetTheme: buildTargetRef.current.theme,
        buildTargetTier: buildTargetRef.current.tier,
        buildTargetHp: buildTargetRef.current.hp,
        buildTargetMaxHp: buildTargetRef.current.maxHp,
        buildTargetAction: buildTargetRef.current.action,
        buildTargetActionKind: buildTargetRef.current.actionKind,
        buildTargetCost: buildTargetRef.current.cost,
        buildTargetCanAfford: buildTargetRef.current.canAfford,
        buildTargetPowerText: buildTargetRef.current.powerText,
        buildTargetPowerStatus: buildTargetRef.current.powerStatus,
        powerGeneratedW: powerGridRef.current.totalGeneratedW,
        powerConsumedW: powerGridRef.current.totalConsumedW,
        powerStatus: powerGridRef.current.overallStatus,
        blueprintName: bpHudRef.current.name,
        blueprintValid: bpHudRef.current.valid,
        blueprintReason: bpHudRef.current.reason,
        blueprintOverlapCount: bpHudRef.current.overlaps,
        captureClusterCount: bpHudRef.current.clusterCount,
        stealth: crouching || cloakTimerRef.current > 0 || buffRef.current.type === 'stealth' || pMods.silentSteps,
        inVehicle: inVehicleRef.current,
        skiffBoost: Math.round(skiffBoostRef.current),
        skiffBoosting: skiffBoostingRef.current,
        inContraption: inContraptionRef.current,
        contraptionSpeedMs: contraptionStateRef.current ? contraptionStateRef.current.speedMs : 0,
        contraptionBatteryPct: contraptionStateRef.current && contraptionStateRef.current.batteryCapacity > 0
          ? Math.round((contraptionStateRef.current.battery / contraptionStateRef.current.batteryCapacity) * 100)
          : 0,
        contraptionBoosting: Boolean(contraptionStateRef.current?.boosting),
        contraptionBraking: Boolean(contraptionStateRef.current?.braking),
        contraptionWheels: contraptionStateRef.current?.wheelCount ?? 0,
        contraptionThrusters: contraptionStateRef.current?.thrusterCount ?? 0,
        contraptionHeadlightsOn: Boolean(contraptionStateRef.current?.headlightsOn),
        contraptionRamReady: Boolean(contraptionStateRef.current && contraptionStateRef.current.speedMs >= RAM_MIN_SPEED_MS),
        contraptionHasRamBumper: Boolean(contraptionStateRef.current && contraptionStateRef.current.ramBumperCount > 0),
        contraptionCargoBonusSlots: cargoBonusNow,
        contraptionIsAerial: Boolean(contraptionStateRef.current?.isAerialCapable),
        contraptionAltitudeM: contraptionStateRef.current?.altitudeM ?? 0,
        contraptionBalloons: contraptionStateRef.current?.balloonCount ?? 0,
        contraptionWings: contraptionStateRef.current?.wingCount ?? 0,
        contraptionDrills: contraptionStateRef.current?.drillCount ?? 0,
        contraptionTurrets: contraptionStateRef.current?.turretCount ?? 0,
        contraptionDrilling: Boolean(contraptionStateRef.current?.drilling),
        warpFlash: warpFlashRef.current,
        thirdPerson: thirdPersonRef.current,
        activeBuff: buffRef.current.timer > 0 ? `${buffRef.current.type.toUpperCase()} ${Math.ceil(buffRef.current.timer)}s` : berserkTimerRef.current > 0 ? `BERSERK ${Math.ceil(berserkTimerRef.current)}s` : '',
        activePotionBuffs: activePotionsRef.current.map((pb) => ({
          id: pb.id,
          name: pb.shortName,
          color: pb.color,
          remainingSec: pb.remainingSec,
          concentrated: pb.concentrated,
        })),
        activeDrones: collectorDronesRef.current
          .filter((d) => d.alive)
          .map((d) => ({
            id: d.id,
            tierId: d.tierId,
            shortName: d.shortName,
            color: d.accent,
            batteryLeft: d.batteryLeft,
            maxBattery: d.maxBattery,
          })),
        nightVisionActive: pMods.nightVision,
        bulletTimeActive: bulletTimeTimerRef.current > 0,
        parryActive: parryTimerRef.current > 0,
        mechActive: mechTimerRef.current > 0,
        mechTimer: mechTimerRef.current,
        mechShield: Math.round(mechShieldRef.current),
        phantomActive: phantomTimerRef.current > 0,
        beamHeat: beamHeatRef.current,
        telekinesisLabel: telekinesisRef.current?.label ?? '',
        speedLines: speedLinesRef.current,
        vaultPing,
        heatLevel: hSt.level,
        heatProgress: hSt.progress,
        heatLabel: hSt.label,
        stealthState: stealthStateRef.current,
        primaryObjective,
        secondaryObjective,
        objectiveDist: objDist,
        objectiveBearing: objBearing,
        raidBagValue: raidBagRef.current.totalValue,
        raidBagSlots: countBagSlots(raidBagRef.current),
        raidBagMaxSlots: getBackpackSlots(cbRef.current.saveData.backpackTier ?? 1) + armorStats.bonusBagSlots + cargoBonusNow,
        raidBagRelics: raidBagRef.current.relics.length,
        safePocketCount: cbRef.current.saveData.safePocket?.length ?? 0,
        safePocketMax: getSafePocketSlots(cbRef.current.saveData.safePocketTier ?? 1),
        extractMultiplier: Number(Math.min(2.5, multRes.total + armorStats.extractMultBonus).toFixed(2)),
        extractType: extractActiveRef.current ? activeExtractTypeRef.current : '',
        extractFortified: extractFortifiedRef.current,
        shieldBreakFlash: shieldBreakFlashRef.current,
        activeMealBuff: activeMealBuffRef.current,
        pointerLocked: playerPointerLockRef.current,
        damageFlash: damageFlashRef.current, damageBearing: damageBearingRef.current,
        killFlash: killFlashRef.current, fps: fpsAccumRef.current.fps, dayPhase: dayPhaseRef.current,
        airdropActive: airdropActiveRef.current, airdropPos: airdropActiveRef.current ? airdropPosRef.current : null, airdropBearing,
        dronePos: lootDroneAliveRef.current ? { x: lootDronePosRef.current.x, z: lootDronePosRef.current.z } : null,
        minimapEnemies: enemiesRef.current.filter((e) => e.alive).map((e) => ({ x: e.x, z: e.z, boss: e.kind === 'boss' })),
        minimapNodes: nodesRef.current.filter((n) => n.alive).map((n) => ({ x: n.x, z: n.z, kind: n.kind })),
        minimapExtract: nearestEx,
        minimapExtracts: worldData.extracts,
        minimapPois: worldData.poiDistricts,
        minimapRoads: worldData.roads,
        minimapVaults: interactablesRef.current.filter((i) => i.kind === 'vault').map((i) => ({ x: i.x, z: i.z, used: i.used })),
        minimapTurrets: placedBuildsRef.current.filter((p) => p.type === 'turret' || p.type === 'cryo_turret').map((p) => ({ x: p.x, z: p.z })),
        minimapBarrels: barrelsRef.current.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z })),
        minimapBuildings: worldData.buildings.map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d })),
        minimapWater: worldData.waterPos,
        bossBearing, floatingNums: fNums,
        contractProgress: cProg, contractTarget: actCon?.target ?? 1, contractTitle: actCon?.title ?? 'Explore Sector',
        kills: raidStatsRef.current.kills, cratesLooted: raidStatsRef.current.cratesLooted, nodesHarvested: raidStatsRef.current.nodesHarvested,
      };
    }
  });

  useEffect(() => {
    const onAbilityEvent = (ev: Event) => {
      const slot = (ev as CustomEvent<AbilitySlot>).detail;
      if (slot) castAbility(slot);
    };
    gl.domElement.addEventListener('riftbound-ability', onAbilityEvent);
    return () => gl.domElement.removeEventListener('riftbound-ability', onAbilityEvent);
  }, [castAbility, gl.domElement]);

  const compDef = COMPANIONS.find((c) => c.id === saveData.companion);
  const bloodMoon = activeMutators.includes('blood_moon');

  return (
    <group>
      <SkyDome biome={biome} bloodMoon={bloodMoon} />
      <HorizonSilhouetteRing biome={biome} />
      <OrbitalSkyCarrier biome={biome} />
      <BiomeHeroLandmark biome={biome} isCitadel={isCitadel} />

      {/* Transit Highway Network (skipped inside Citadel Hub so it never z-fights with the octagonal deck!) */}
      {!isCitadel && <RoadNetwork roads={worldData.roads} accentColor={biome.accentColor} />}
      <SpawnDropPad x={PLAYER_SPAWN[0]} z={PLAYER_SPAWN[2]} accent={biome.accentColor} />
      <PlazaLightPylons biome={biome} glowTex={glowTex} />
      {!isCitadel && (
        <>
          <TacticalGuideLines start={[PLAYER_SPAWN[0], PLAYER_SPAWN[2]]} end={[0, -10]} color={biome.accentColor} />
          <TacticalGuideLines start={[0, -10]} end={[worldData.extractPos.x, worldData.extractPos.z]} color="#10b981" />
        </>
      )}

      {/* Hand-crafted Home Citadel Sky-Sanctuary (when in hub) */}
      {isCitadel && <CitadelHubWorld trophies={saveData.trophies} accentColor={biome.accentColor} />}

      {/* Hand-crafted Map 1: Shattered Metropolis Central Bank Plaza & Street-Level Props */}
      {!isCitadel && biome.id === 'shattered_metropolis' && (
        <>
          <MetropolisCentralPlaza accentColor={biome.accentColor} hazardColor={biome.hazardColor} />
          <InstancedUrbanCars cars={worldData.urbanCars} />
          <InstancedUrbanCover barriers={worldData.urbanBarriers} rubble={worldData.urbanRubble} />
          <InstancedDistrictDetails hvacs={worldData.rooftopHvacs} signals={worldData.trafficSignals} />
        </>
      )}

      {/* Bespoke High-Craft Biome Kits, Hero Landmarks, District Props & Boss Arenas for Maps 2–12 */}
      {!isCitadel && biome.id !== 'shattered_metropolis' && (
        <BiomeKitWorld biome={biome} poiDistricts={worldData.poiDistricts} glowTex={glowTex} />
      )}

      {/* Lighting + Studio Rim Fill (makes dark gunmetal & clearcoat bevels pop cleanly!) */}
      <ambientLight color={getConfig('ambientColor')} intensity={getConfig('ambientIntensity')} />
      <SunRig biome={biome} targetRef={playerPosRef} dayNightEnabled={props.dayNightEnabled} dayPhaseRef={dayPhaseRef} />
      <directionalLight position={[-32, 22, -28]} intensity={1.15} color={biome.accentColor} castShadow={false} />
      <hemisphereLight color={biome.hemiSkyColor} groundColor={biome.hemiGroundColor} intensity={Math.max(1.2, biome.hemiIntensity)} />
      <pointLight ref={muzzleLightRef} color="#ffdfa0" intensity={0} distance={12} decay={1.5} castShadow={false} />

      {/* Ground (dropped cleanly to y=-0.06 with polygonOffset behind all roads, pads & decals) */}
      <RigidBody type="fixed" friction={0.8} colliders={false}>
        <CuboidCollider args={[MAP_HALF + 8, 2, MAP_HALF + 8]} position={[0, -2, 0]} />
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[WORLD_SIZE + 90, WORLD_SIZE + 90]} />
          <meshStandardMaterial
            map={groundPBR.map}
            normalMap={groundPBR.normalMap}
            roughnessMap={groundPBR.roughnessMap}
            emissiveMap={groundPBR.emissiveMap}
            emissive={groundPBR.emissiveMap ? '#ffffff' : '#000000'}
            emissiveIntensity={groundPBR.emissiveMap ? 0.55 : 0}
            roughness={1.0}
            metalness={biome.style === 'clockwork' ? 0.42 : biome.style === 'cyber' ? 0.25 : 0.1}
            envMapIntensity={biome.style === 'arctic' || biome.style === 'cyber' ? 1.2 : 0.8}
            polygonOffset
            polygonOffsetFactor={2}
            polygonOffsetUnits={2}
          />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[MAP_HALF + 2, 16, 1]} position={[0, 14, -MAP_HALF]} />
        <CuboidCollider args={[MAP_HALF + 2, 16, 1]} position={[0, 14, MAP_HALF]} />
        <CuboidCollider args={[1, 16, MAP_HALF + 2]} position={[-MAP_HALF, 14, 0]} />
        <CuboidCollider args={[1, 16, MAP_HALF + 2]} position={[MAP_HALF, 14, 0]} />
      </RigidBody>

      <WeatherParticles biome={biome} weather={bloodMoon ? 'Blood Moon' : biome.weather} color={biome.accentColor} playerPosRef={playerPosRef} />
      {worldData.waterPos && <AnimatedWater biome={biome} x={worldData.waterPos.x} z={worldData.waterPos.z} r={worldData.waterPos.r} />}

      {/* Buildings (invisible physics-only proxies for CitadelHubWorld & bespoke biomeKit centerpieces!) */}
      {worldData.buildings.map((b, i) => (
        <RigidBody key={`bld_${i}`} type="fixed" colliders={false}>
          <CuboidCollider args={[b.w / 2, b.h / 2, b.d / 2]} position={[b.x, b.h / 2, b.z]} />
          {!isCitadel && !b.isLandmarkProxy && (
            <>
              <mesh position={[b.x, b.h / 2, b.z]} castShadow={i < 10} receiveShadow>
                <boxGeometry args={[b.w, b.h, b.d]} />
                <meshStandardMaterial
                  map={facadePBR.map}
                  normalMap={facadePBR.normalMap}
                  roughnessMap={facadePBR.roughnessMap}
                  emissiveMap={facadePBR.emissiveMap}
                  emissive="#ffffff"
                  emissiveIntensity={0.68}
                  roughness={1.0}
                  metalness={0.38}
                  envMapIntensity={1.15}
                />
              </mesh>
              <mesh position={[b.x, 1.1, b.z]}>
                <boxGeometry args={[b.w + 0.95, 2.28, b.d + 0.95]} />
                <meshStandardMaterial color="#0f172a" roughness={0.7} metalness={0.4} />
              </mesh>
              {biome.style === 'desert' ? (
                <mesh position={[b.x, b.h + 2.45, b.z]} rotation={[0, Math.PI / 4, 0]}>
                  <coneGeometry args={[Math.min(b.w, b.d) * 0.64, 4.8, 4]} />
                  <meshStandardMaterial color="#b48342" roughness={0.8} metalness={0.2} />
                </mesh>
              ) : biome.style === 'arctic' ? (
                <mesh position={[b.x, b.h + 0.2, b.z]}>
                  <sphereGeometry args={[Math.min(b.w, b.d) * 0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color="#7dd3fc" roughness={0.18} metalness={0.5} transparent opacity={0.78} />
                </mesh>
              ) : (
                <>
                  {/* Embedded slightly (-0.08) so penthouse bottom never z-fights with building roof! */}
                  <mesh position={[b.x, b.h + 0.82, b.z]}>
                    <boxGeometry args={[b.w * 0.72, 1.96, b.d * 0.72]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.55} metalness={0.55} />
                  </mesh>
                  {b.h >= 20 && (
                    <>
                      <mesh position={[b.x, b.h + 4.8, b.z]}>
                        <cylinderGeometry args={[0.14, 0.28, 6.2, 6]} />
                        <meshStandardMaterial color="#334155" metalness={0.85} />
                      </mesh>
                      <mesh position={[b.x, b.h + 8.0, b.z]}>
                        <sphereGeometry args={[0.38, 8, 8]} />
                        <meshBasicMaterial color={i % 2 === 0 ? '#fb7185' : biome.accentColor} />
                      </mesh>
                    </>
                  )}
                </>
              )}
              {b.emissive && (
                <mesh position={[b.x, b.h - 0.35, b.z]}>
                  <boxGeometry args={[b.w + 0.2, 0.28, b.d + 0.2]} />
                  <meshBasicMaterial color={b.emissive} />
                </mesh>
              )}
            </>
          )}
        </RigidBody>
      ))}

      {/* Batched Corrugated Industrial Shipping Containers */}
      <InstancedCargoContainers items={worldData.cargos} accentColor={biome.accentColor} />

      <InstancedPropField props={worldData.props} shadowTex={shadowTex} accentColor={biome.accentColor} />

      {/* Explosive Ribbed Red Fuel Drums w/ Hazard Warning Bands (1 draw call!) */}
      <instancedMesh ref={barrelMeshRef} args={[SHARED_GEOM.barrelCyl, undefined, MAX_BARRELS]} frustumCulled={false}>
        <meshPhysicalMaterial
          map={barrelPBR.map}
          normalMap={barrelPBR.normalMap}
          roughnessMap={barrelPBR.roughnessMap}
          emissive="#7f1d1d"
          emissiveIntensity={0.24}
          metalness={0.58}
          roughness={1.0}
          clearcoat={0.45}
          clearcoatRoughness={0.2}
          envMapIntensity={1.3}
        />
      </instancedMesh>

      {/* Roving Golden Loot Drone */}
      <group ref={lootDroneRef} visible={!isCitadel} position={[26, 12, 0]}>
        <mesh geometry={SHARED_GEOM.crystalOcta} scale={[1.2, 0.8, 1.2]}>
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.8, 0.12, 6, 16]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      </group>

      {/* Dynamic Airdrop Crate Event */}
      <AirdropCrateEvent activeRef={airdropActiveRef} posRef={airdropPosRef} dropYRef={airdropYRef} />

      {/* Resource Nodes — Multi-Part Clusters */}
      {nodeListVer >= 0 &&
        nodesRef.current.filter((n) => n.alive).map((n) => {
          const mDef = MATERIALS[n.material];
          return (
            <group key={n.id} ref={(el) => { nodeRefs.current[n.id] = el; }} position={[n.x, 0, n.z]} scale={n.scale}>
              <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[2.7, 2.7]} />
                <meshBasicMaterial map={shadowTex} transparent opacity={0.58} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
              </mesh>
              {n.kind === 'tree' ? (
                <>
                  <mesh position={[0, 1.2, 0]} geometry={SHARED_GEOM.trunkCyl} scale={[0.92, 2.4, 0.92]}>
                    <meshStandardMaterial color="#5c3a21" roughness={0.92} />
                  </mesh>
                  <mesh position={[0, 2.35, 0]} geometry={SHARED_GEOM.canopyCone} scale={[1.38, 1.4, 1.38]}>
                    <meshStandardMaterial color="#2f6627" flatShading roughness={0.86} />
                  </mesh>
                  <mesh position={[0, 3.25, 0]} geometry={SHARED_GEOM.canopyCone} scale={[0.95, 1.3, 0.95]}>
                    <meshStandardMaterial color="#438736" flatShading roughness={0.82} />
                  </mesh>
                </>
              ) : n.kind === 'crystal' ? (
                <>
                  <mesh position={[0, 0.25, 0]} geometry={SHARED_GEOM.rockDodeca} scale={[0.85, 0.35, 0.85]}>
                    <meshStandardMaterial color="#334155" roughness={0.9} flatShading />
                  </mesh>
                  <mesh position={[0, 1.08, 0]} geometry={SHARED_GEOM.crystalOcta} scale={[0.62, 1.22, 0.62]}>
                    <meshStandardMaterial color={mDef.color} emissive={mDef.emissive ?? mDef.color} emissiveIntensity={1.15} roughness={0.18} metalness={0.42} />
                  </mesh>
                  <mesh position={[0.45, 0.65, 0.22]} rotation={[0.35, 0.4, -0.3]} geometry={SHARED_GEOM.crystalOcta} scale={[0.36, 0.72, 0.36]}>
                    <meshStandardMaterial color={mDef.color} emissive={mDef.emissive ?? mDef.color} emissiveIntensity={1.25} roughness={0.15} metalness={0.45} />
                  </mesh>
                </>
              ) : n.kind === 'scrap' ? (
                <>
                  <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.38, 0]} rotation={[0, 0.25, 0]} scale={[1.3, 0.76, 0.9]}>
                    <meshPhysicalMaterial color="#334155" metalness={0.88} roughness={0.28} clearcoat={0.35} envMapIntensity={1.4} />
                  </mesh>
                  <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.25, 0.82, -0.1]} rotation={[0.2, -0.5, 0.1]} scale={[0.85, 0.26, 0.55]}>
                    <meshPhysicalMaterial color={mDef.color} emissive={mDef.emissive ?? mDef.color} emissiveIntensity={0.42} metalness={0.92} roughness={0.2} clearcoat={0.55} envMapIntensity={1.55} />
                  </mesh>
                </>
              ) : (
                <>
                  <mesh position={[0, 0.56, 0]} geometry={SHARED_GEOM.rockDodeca} scale={[0.92, 0.74, 0.92]}>
                    <meshStandardMaterial color="#475569" roughness={0.88} flatShading />
                  </mesh>
                  <mesh position={[0.48, 0.62, 0.36]} geometry={SHARED_GEOM.crystalOcta} scale={[0.34, 0.4, 0.34]}>
                    <meshStandardMaterial color={mDef.color} emissive={mDef.emissive ?? mDef.color} emissiveIntensity={0.85} metalness={0.55} roughness={0.3} />
                  </mesh>
                  <mesh position={[-0.42, 0.78, -0.26]} geometry={SHARED_GEOM.crystalOcta} scale={[0.28, 0.34, 0.28]}>
                    <meshStandardMaterial color={mDef.color} emissive={mDef.emissive ?? mDef.color} emissiveIntensity={0.85} metalness={0.55} roughness={0.3} />
                  </mesh>
                </>
              )}
            </group>
          );
        })}

      {/* Destructible World Salvage Props (3-stage fracture, spatial-grid indexed, LOD culled, strictly assetKit.ts!) */}
      {salvageListVer >= 0 &&
        salvagePropsRef.current.filter((sp) => sp.alive).map((sp) => {
          const def = SALVAGE_ARCHETYPES[sp.archetype];
          return (
            <group
              key={sp.id}
              ref={(el) => { salvageRefs.current[sp.id] = el; }}
              position={[sp.x, 0, sp.z]}
              rotation={[0, sp.rotY, 0]}
              scale={sp.scale}>
              <SalvagePropVisual archetype={sp.archetype} seamColor={def.seamColor} />
            </group>
          );
        })}

      {/* Placed Modular Builds (authored multi-part silhouettes + interactive blast doors, ladders, stairs & ziplines!) */}
      {placedBuildsState.map((b) => {
        if (b.id === activeSkiffIdState || activeContraptionPartIds.has(b.id)) return null;
        const pd = BUILD_PIECES.find((p) => p.id === b.type) ?? BUILD_PIECES[0];
        return (
          <RigidBody key={b.id} type="fixed" colliders={false} position={[b.x, b.y, b.z]} rotation={[0, b.rotY, 0]}>
            {b.type === 'doorway' ? (
              <>
                <CuboidCollider args={[0.6, pd.size[1] / 2, pd.size[2] / 2]} position={[-1.4, pd.size[1] / 2, 0]} />
                <CuboidCollider args={[0.6, pd.size[1] / 2, pd.size[2] / 2]} position={[1.4, pd.size[1] / 2, 0]} />
              </>
            ) : b.type === 'blast_door' ? (
              <>
                <CuboidCollider args={[0.48, pd.size[1] / 2, pd.size[2] / 2]} position={[-1.56, pd.size[1] / 2, 0]} />
                <CuboidCollider args={[0.48, pd.size[1] / 2, pd.size[2] / 2]} position={[1.56, pd.size[1] / 2, 0]} />
                {!b.doorOpen && (
                  <CuboidCollider args={[1.15, 1.32, 0.22]} position={[0, 1.32, 0]} />
                )}
              </>
            ) : b.type === 'glass_dome' ? (
              <CuboidCollider args={[2.0, 0.16, 2.0]} position={[0, 0.16, 0]} />
            ) : b.type !== 'teleporter' && b.type !== 'hover_skiff' && b.type !== 'power_wheel' && b.type !== 'rocket_thruster' && b.type !== 'driver_seat' && b.type !== 'ram_bumper' && b.type !== 'mining_drill' && b.type !== 'lift_balloon' && b.type !== 'glider_wing' && b.type !== 'ramp' && b.type !== 'stairs' && b.type !== 'ladder' && b.type !== 'zip_anchor' && b.type !== 'campfire' && b.type !== 'laser_tripwire' ? (
              <CuboidCollider args={[pd.size[0] / 2, pd.size[1] / 2, pd.size[2] / 2]} position={[0, pd.size[1] / 2, 0]} />
            ) : null}
            <BuildPieceVisual
              type={b.type}
              theme={b.theme}
              size={pd.size}
              doorOpen={b.doorOpen}
              hpRatio={b.hp / Math.max(1, b.maxHp)}
              powerStatus={powerGridRef.current.nodeStates.get(b.id)?.status}
              turretRef={b.type === 'turret' || b.type === 'cryo_turret' ? (el) => { turretRefs.current[b.id] = el; } : undefined}
            />
          </RigidBody>
        );
      })}
      {/* Tensioned Glowing Zipline Cables pairing nearby Zip Anchors (<= 85m) */}
      <ZiplineCables builds={placedBuildsState} />
      {/* Animated BFS Power Conduit Cables linking generators, relays & consumers */}
      <PowerConduitLines links={powerLinksState} />

      {/* Live Piloted Hover-Skiff Hull + Twin Cannons + Turbo Exhaust Plumes */}
      <PilotedSkiffRig
        groupRef={pilotedSkiffRef}
        plumeLRef={skiffPlumeLRef}
        plumeRRef={skiffPlumeRRef}
        theme={activeSkiffTheme}
      />

      {/* Live Driven Multi-Block Contraption Rig (wheels spin/steer, thrusters ignite, headlights beam, aux modules ride!) */}
      {activeContraptionAssembly && (
        <ActiveContraptionRig
          assembly={activeContraptionAssembly}
          groupRef={contraptionRigRef}
          stateRef={contraptionStateRef}
          renderAuxPart={(part) => {
            const pd = BUILD_PIECE_MAP.get(part.type) ?? BUILD_PIECES[0];
            return (
              <BuildPieceVisual
                type={part.type}
                theme={part.theme}
                size={pd.size}
                hpRatio={part.hp / Math.max(1, part.maxHp)}
              />
            );
          }}
        />
      )}

      {/* Build Ghost with color-coded stability (Cyan=anchored, Amber=overhang, Rose=invalid/unaffordable) */}
      <mesh ref={ghostRef} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial ref={ghostMatRef} color="#22d3ee" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      {/* 3D Holographic Target Highlight Box for Upgrade / Repair / Dismantle sub-tools */}
      <mesh ref={targetHighlightRef} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial ref={targetHighlightMatRef} color="#22d3ee" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      {/* Multi-Piece Blueprint Ghost Stamp Preview (pooled InstancedMesh, zero allocations!) */}
      <instancedMesh ref={bpGhostMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_BLUEPRINT_PIECES]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
      {/* Multi-Piece Blueprint Capture Cluster Highlight (pooled InstancedMesh wireframe!) */}
      <instancedMesh ref={bpCaptureMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_BLUEPRINT_PIECES]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.55} wireframe depthWrite={false} />
      </instancedMesh>
      {/* Glowing Snap-Socket Attachment Indicator */}
      <mesh ref={socketRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.44, 18]} />
        <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} transparent opacity={0.92} depthWrite={false} />
      </mesh>
      <mesh ref={socketDotRef} visible={false}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>

      {!isCitadel && (
        <ExtractionDropship posRef={activeExtractPosRef} activeRef={extractActiveRef} timerRef={extractTimerRef} holdSeconds={extractHoldTotalRef.current} accentColor={biome.accentColor} />
      )}

      {/* Interactables with Hand-Crafted 3D Models & Differentiated Extraction Beacon Colors */}
      {worldData.interactables.map((obj) => (
        <group key={obj.id} position={[obj.x, 0, obj.z]}>
          {obj.kind === 'extract' ? (() => {
            const bCol = EXTRACT_BEACON_META[obj.extractType ?? 'loud'].color;
            const isPrimary = obj.extractType === 'loud' || !obj.extractType;
            return (
              <>
                <mesh position={[0, 0.25, 0]} receiveShadow><cylinderGeometry args={[5.8, 6.5, 0.5, 24]} /><meshPhysicalMaterial color="#1e293b" metalness={0.86} roughness={0.22} clearcoat={0.45} envMapIntensity={1.4} /></mesh>
                <mesh position={[-1.1, 0.54, 0]}><boxGeometry args={[0.45, 0.06, 3.2]} /><meshBasicMaterial color="#e2e8f0" polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
                <mesh position={[1.1, 0.54, 0]}><boxGeometry args={[0.45, 0.06, 3.2]} /><meshBasicMaterial color="#e2e8f0" polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
                <mesh position={[0, 0.535, 0]}><boxGeometry args={[1.76, 0.05, 0.45]} /><meshBasicMaterial color="#e2e8f0" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>
                <mesh ref={isPrimary ? extractRingRef : undefined} position={[0, 0.59, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[3.7, 4.6, 24]} /><meshBasicMaterial color={bCol} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} /></mesh>
                <mesh ref={isPrimary ? extractColRef : undefined} position={[0, 48, 0]}><cylinderGeometry args={[obj.extractType === 'stealth' ? 0.45 : 0.85, obj.extractType === 'stealth' ? 0.78 : 1.5, 96, 14, 1, true]} /><meshBasicMaterial color={bCol} transparent opacity={obj.extractType === 'stealth' ? 0.14 : 0.28} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} /></mesh>
              </>
            );
          })() : obj.kind === 'drop_pod' ? (
            /* Rendered by CitadelHubWorld in hub mode */
            null
          ) : obj.kind === 'vault' ? (
            <group>
              <BankVaultModel locked={obj.locked} />
              <mesh position={[0, 3.2, 0]}><planeGeometry args={[2.4, 2.4]} /><meshBasicMaterial map={glowTex} color={obj.locked ? '#a855f7' : '#4ade80'} transparent blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
            </group>
          ) : obj.kind === 'crate' ? (
            <SupplyCrateModel used={obj.used} />
          ) : obj.kind === 'jump_pad' ? (
            <LaunchPadModel accent="#22d3ee" />
          ) : obj.kind === 'campfire' ? (
            <BuildPieceVisual type="campfire" theme="Timber" size={[1.4, 0.6, 1.4]} />
          ) : obj.kind === 'lore' && isCitadel ? (
            /* Rendered by CitadelHubWorld */
            null
          ) : (
            <mesh position={[0, 0.9, 0]}><octahedronGeometry args={[0.6, 0]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          )}
        </group>
      ))}

      {/* Loot Drops with Holographic Rarity Halo Ring (+ towering Data Core Relic beacons!) */}
      {lootListVer >= 0 &&
        lootRef.current.filter((l) => !l.collected).map((l) => {
          const col = l.kind === 'relic' ? '#e879f9' : RARITY_COLOR[l.rarity];
          const isRelic = l.kind === 'relic';
          return (
            <group key={l.id} ref={(el) => { lootRefs.current[l.id] = el; }} position={[l.x, l.y, l.z]}>
              <mesh geometry={SHARED_GEOM.crystalOcta} scale={isRelic ? 0.62 : 0.36}>
                <meshPhysicalMaterial color={col} emissive={col} emissiveIntensity={isRelic ? 1.5 : 0.9} metalness={0.85} roughness={0.12} clearcoat={1.0} envMapIntensity={1.6} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} geometry={SHARED_GEOM.ringUnit} scale={isRelic ? 1.05 : 0.62}>
                <meshBasicMaterial color={col} transparent opacity={0.88} side={THREE.DoubleSide} />
              </mesh>
              {isRelic && (
                <mesh rotation={[0, 0, Math.PI / 2]} geometry={SHARED_GEOM.ringUnit} scale={0.85}>
                  <meshBasicMaterial color="#fde047" transparent opacity={0.78} side={THREE.DoubleSide} />
                </mesh>
              )}
              <mesh position={[0, isRelic ? 4.5 : 2.0, 0]}>
                <cylinderGeometry args={[isRelic ? 0.08 : 0.04, isRelic ? 0.22 : 0.1, isRelic ? 9.0 : 4.0, 6]} />
                <meshBasicMaterial color={col} transparent opacity={isRelic ? 0.45 : 0.34} blending={THREE.AdditiveBlending} depthWrite={false} />
              </mesh>
            </group>
          );
        })}

      {/* Enemies */}
      {enemyListVer >= 0 &&
        enemiesRef.current.filter((e) => e.alive).map((e) => (
          <group key={e.id} ref={(el) => { enemyRefs.current[e.id] = el; }} position={[e.x, e.y, e.z]} scale={e.scale}>
            <EnemyVisual kind={e.kind} factionColor={e.color} accentColor={e.accent} />
          </group>
        ))}

      {/* Batched Dodgeable Enemy Bolts (1 draw call!) */}
      <instancedMesh ref={boltMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_ENEMY_BOLTS]} frustumCulled={false}>
        <meshBasicMaterial />
      </instancedMesh>

      {/* Batched Sniper Laser Sightline Telegraphs (0.8s fair dodge/parry window!) */}
      <instancedMesh ref={sniperLaserMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_SNIPER_LASERS]} frustumCulled={false}>
        <meshBasicMaterial color="#fb7185" transparent opacity={0.82} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Batched Signature Apex Boss Hazard Telegraphs & Impacts (100% pure InstancedMesh!) */}
      <instancedMesh ref={bossRingMeshRef} args={[SHARED_GEOM.ringUnit, undefined, MAX_BOSS_HAZARDS]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.82} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </instancedMesh>
      <instancedMesh ref={bossColMeshRef} args={[SHARED_GEOM.barrelCyl, undefined, MAX_BOSS_HAZARDS]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={bossLaneMeshRef} args={[SHARED_GEOM.roundedUnit, undefined, MAX_BOSS_HAZARDS]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.68} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Batched Expansion Projectiles: Homing Rockets, Flak, Ricochet & Sticky Bolts */}
      <instancedMesh ref={extraProjMeshRef} args={[SHARED_GEOM.crystalOcta, undefined, MAX_EXTRA_PROJ]} frustumCulled={false}>
        <meshBasicMaterial />
      </instancedMesh>

      {/* Deployable Cryo Walls (beveled clearcoat glacial barrier!) */}
      {cryoWallsState.map((cw) => (
        <group key={cw.id} position={[cw.x, cw.y, cw.z]} rotation={[0, cw.rotY, 0]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 1.45, 0]} scale={[5.4, 2.9, 0.55]}>
            <meshPhysicalMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.58} transparent opacity={0.74} roughness={0.1} metalness={0.2} clearcoat={1.0} clearcoatRoughness={0.05} envMapIntensity={1.7} />
          </mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 2.92, 0]} scale={[5.6, 0.14, 0.65]}>
            <meshBasicMaterial color="#e0f2fe" />
          </mesh>
        </group>
      ))}

      {/* Taunting Holo Decoys */}
      {holoDecoysState.map((dc) => (
        <group key={dc.id} position={[dc.x, 0, dc.z]}>
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.7, 1.15, 20]} />
            <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} transparent opacity={0.8} />
          </mesh>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.36, 0.42, 1.4, 8]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.5} wireframe />
          </mesh>
          <mesh position={[0, 1.95, 0]}>
            <sphereGeometry args={[0.26, 10, 10]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.75} />
          </mesh>
        </group>
      ))}

      {/* Gravity Well Black-Hole Singularities */}
      {gravityWellsState.map((gw) => (
        <group key={gw.id} position={[gw.x, gw.y, gw.z]}>
          <mesh>
            <sphereGeometry args={[1.45, 16, 16]} />
            <meshBasicMaterial color="#090314" />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.8, 0.16, 8, 28]} />
            <meshBasicMaterial color="#c084fc" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh rotation={[0.45, 0.25, 0]}>
            <torusGeometry args={[4.2, 0.09, 6, 28]} />
            <meshBasicMaterial color="#a855f7" transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Pooled Elemental Impact & Scorch Crater Decals (white radial mask so instanceColor tints cleanly!) */}
      <instancedMesh ref={scorchMeshRef} args={[SHARED_GEOM.unitPlane, undefined, MAX_SCORCH]} frustumCulled={false}>
        <meshBasicMaterial map={glowTex} transparent opacity={0.72} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </instancedMesh>

      {/* Batched Enemy Shadows, 3D Health Bars & Elemental Rings */}
      <instancedMesh ref={enemyShadowMeshRef} args={[SHARED_GEOM.unitPlane, undefined, MAX_ENEMY_BARS]} frustumCulled={false}>
        <meshBasicMaterial map={shadowTex} transparent opacity={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </instancedMesh>
      <instancedMesh ref={hpBgMeshRef} args={[SHARED_GEOM.unitPlane, undefined, MAX_ENEMY_BARS]} frustumCulled={false}>
        <meshBasicMaterial color="#0f172a" transparent opacity={0.85} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={hpFillMeshRef} args={[SHARED_GEOM.unitPlane, undefined, MAX_ENEMY_BARS]} frustumCulled={false}>
        <meshBasicMaterial color="#f43f5e" depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={haloMeshRef} args={[SHARED_GEOM.ringUnit, undefined, MAX_ENEMY_BARS]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.78} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Deployed Auto-Harvest Collector Drones + Live Mining Laser Beams (max 2 active!) */}
      {collectorDroneVer >= 0 &&
        collectorDronesRef.current.filter((d) => d.alive).map((d) => (
          <React.Fragment key={d.id}>
            <group ref={(el) => { collectorDroneGroupRefs.current[d.id] = el; }} position={[d.x, d.y, d.z]}>
              <CollectorDroneVisual color={d.color} accent={d.accent} />
            </group>
            <mesh ref={(el) => { collectorDroneBeamRefs.current[d.id] = el; }} visible={false} geometry={SHARED_GEOM.tracerCyl}>
              <meshBasicMaterial color={d.laserColor} transparent opacity={0.92} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
          </React.Fragment>
        ))}

      {/* Distinct 3D Companion Pet */}
      {saveData.companion !== 'None' && (
        <group ref={companionGroupRef} position={[PLAYER_SPAWN[0] + 2, 1.3, PLAYER_SPAWN[2]]}>
          <CompanionVisual type={saveData.companion} color={compDef?.color ?? '#38bdf8'} />
        </group>
      )}

      {/* Ability VFX */}
      {vfxState.map((v) => (
        <group key={v.id} position={[v.x, v.y, v.z]}>
          {v.kind === 'beam' ? (
            <mesh position={[0, 26, 0]}><cylinderGeometry args={[2.2, 3.2, 52, 16]} /><meshBasicMaterial color={v.color} transparent opacity={0.68} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
          ) : v.kind === 'dome' ? (
            <mesh><sphereGeometry args={[v.radius, 18, 12]} /><meshBasicMaterial color={v.color} transparent opacity={0.22} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
          ) : (
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[v.radius * 0.4, v.radius, 24]} /><meshBasicMaterial color={v.color} transparent opacity={0.62} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
          )}
        </group>
      ))}

      <RiftStormWall visible={!isCitadel} radiusRef={stormRadiusRef} />

      <instancedMesh ref={particleMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_PARTICLES]} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      {/* Ejected Brass Shell Casings (1 draw call!) */}
      <instancedMesh ref={casingMeshRef} args={[SHARED_GEOM.box1, undefined, MAX_CASINGS]} frustumCulled={false}>
        <meshBasicMaterial color="#fbbf24" />
      </instancedMesh>

      <group ref={tracerGroupRef}>
        {Array.from({ length: MAX_TRACERS }).map((_, idx) => (
          <mesh key={idx} visible={false} geometry={SHARED_GEOM.tracerCyl}>
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.92} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </group>

      <WeaponViewmodelRig
        handlesRef={weaponRigRef}
        weapon={activeWeapon}
        accentColor={ELEMENT_COLOR[effWeapon.element]}
        hasOptic={Boolean(effWeapon.attachments.optic)}
        opticKind={effWeapon.attachments.optic}
        hasBarrel={Boolean(effWeapon.attachments.barrel)}
        barrelKind={effWeapon.attachments.barrel}
        hasMag={Boolean(effWeapon.attachments.mag)}
        muzzleTex={muzzleTex}
        buildMode={buildMode}
        mechMode={mechActiveState}
        toolTier={saveData.toolTier ?? 1}
        enchantTier={effWeapon.enchantTier}
        armorPrimaryColor={armorStats.primaryColor}
        armorTrimColor={armorStats.accentColor}
      />

      <RigidBody ref={bodyRef} colliders={false} mass={1} type="dynamic" position={PLAYER_SPAWN} lockRotations linearDamping={0}>
        <CapsuleCollider args={[0.45, 0.4]} position={[0, 0.85, 0]} friction={0} />
        <group ref={playerMeshRef} visible={isThirdPerson}>
          <PlayerExoModel
            handlesRef={playerRigRef}
            weaponCls={activeWeapon.cls}
            weaponBehavior={activeWeapon.behavior ?? 'standard'}
            isMelee={activeWeapon.isMelee}
            armorColor={armorStats.primaryColor}
            suitColor={armorStats.suitColor}
            accentColor={armorStats.accentColor}
            mechActive={mechActiveState}
          />
        </group>
      </RigidBody>
    </group>
  );
}

function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas'); c.width = 1; c.height = 1;
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

class CanvasErrorBoundary extends Component {
  declare readonly props: { children: React.ReactNode };
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-300 p-6 text-center text-sm">
          3D graphics unavailable on this device or browser tab.
        </div>
      );
    }
    return this.props.children;
  }
}

export const Game = React.memo(function Game(props: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useInput(containerRef, { enabled: true, externalInputRef: props.externalInputRef });
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);
  const isPageVisible = usePageVisibility();
  const pgWindow = typeof window !== 'undefined' ? (window as PlaygroundWindow) : undefined;
  const isHeadless =
    pgWindow?.__PLAYGROUND_RENDER_ON_CAPTURE__ === true ||
    typeof pgWindow?.__PLAYGROUND_WRAP_WEBGL_RENDERER__ === 'function';

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onPointerLockChange = () => {
      props.playerPointerLockRef.current =
        document.pointerLockElement === el || document.pointerLockElement?.tagName === 'CANVAS';
    };
    const onClick = (ev: MouseEvent) => {
      if (ev.button !== 0) return;
      if (props.isPaused || props.gameState.status !== 'PLAYING' || props.touchRef.current.usingTouch) return;
      if (ev.target === el || ev.target instanceof HTMLCanvasElement) {
        if (document.pointerLockElement !== el && typeof el.requestPointerLock === 'function') {
          try { Promise.resolve(el.requestPointerLock()).catch(() => {}); } catch {}
        }
      }
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);
    el.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      el.removeEventListener('mousedown', onClick);
    };
  }, [props.isPaused, props.gameState.status, props.playerPointerLockRef, props.touchRef]);

  const createGlRenderer = useCallback((canvas: HTMLCanvasElement) => {
    try {
      const context = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }) ?? undefined;
      const renderer = new THREE.WebGLRenderer({
        canvas, ...(context ? { context } : {}),
        alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false,
      });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      return renderer;
    } catch (err) {
      console.error(err);
      setWebGlAvailable(false);
      throw err;
    }
  }, []);

  const effBiome = props.isCitadel ? HOME_CITADEL_BIOME : props.biome;
  const effGravity = getConfig('gravity') * effBiome.gravityScale * (props.activeMutators.includes('low_grav') ? 0.55 : 1);
  const dprSetting: [number, number] = props.perfTier === 'ultra' ? [1, 1.5] : props.perfTier === 'balanced' ? [1, 1.2] : [1, 1.0];

  return (
    <div ref={containerRef} className="w-full h-full canvas-wrapper relative">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            frameloop={!isPageVisible ? 'never' : props.isPaused && !isHeadless ? 'demand' : 'always'}
            shadows
            dpr={dprSetting}
            gl={createGlRenderer}>
            <Suspense fallback={null}>
              <Physics key={`${effBiome.id}_${props.isCitadel ? 'hub' : 'raid'}`} gravity={[0, effGravity, 0]} paused={props.isPaused || props.gameState.status !== 'PLAYING'} timeStep={1 / 60} interpolate={true}>
                <Scene {...props} biome={effBiome} externalInputRef={inputRef} />
              </Physics>
              <KloppenheimEnvironment />
              {props.perfTier === 'ultra' && (
                <EffectComposer multisampling={0} resolutionScale={0.5}>
                  <Bloom luminanceThreshold={1.12} luminanceSmoothing={0.85} intensity={0.36} mipmapBlur />
                </EffectComposer>
              )}
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <div role="alert" className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-300 p-6 text-center text-sm">
          3D graphics unavailable on this device or browser tab.
        </div>
      )}
    </div>
  );
});
