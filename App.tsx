// tslint:disable
/* eslint-disable */
import {
  Activity,
  Gamepad,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { combatAudio } from './audio/combatAudio';
import { AnvilModal } from './components/AnvilModal';
import { BlueprintModal } from './components/BlueprintModal';
import { BrewingModal } from './components/BrewingModal';
import { ContraptionGarageModal } from './components/ContraptionGarageModal';
import { CookingModal } from './components/CookingModal';
import {
  type CodexStationTarget,
  CraftingCodexModal,
} from './components/CraftingCodexModal';
import { CraftingGridModal } from './components/CraftingGridModal';
import {
  createEmptyDiagnosticsSnapshot,
  DiagnosticsOverlay,
  type DiagnosticsSnapshot,
} from './components/DiagnosticsOverlay';
import { ElectronicsModal } from './components/ElectronicsModal';
import { EnchantingModal } from './components/EnchantingModal';
import { FishingMinigame } from './components/FishingMinigame';
import { FurnaceModal } from './components/FurnaceModal';
import { blurBtn, HudLayer, TacticalMapModal } from './components/HudUI';
import { LoomModal } from './components/LoomModal';
import { NextGoalWidget } from './components/NextGoalWidget';
import { PostRaidModal } from './components/PostRaidModal';
import {
  addCreditsToBag,
  addMaterialToBag,
  addRelicToBag,
  BACKPACK_TIERS,
  bagMaterialEntries,
  computeBagValue,
  computeExtractGrade,
  computeExtractionMultiplier,
  computeTrophyPerks,
  countBagSlots,
  createEmptyRaidBag,
  getBackpackSlots,
  getSafePocketSlots,
  getSafePocketValue,
  SAFE_POCKET_TIERS,
} from './systems/raidLoop';
import {
  ABILITIES,
  ATTACHMENTS,
  AVAILABLE_MUSIC_TRACKS,
  BIOMES,
  CITADEL_NPCS,
  COMPANIONS,
  CONTRACTS,
  DAILY_DEALS,
  DIFFICULTY_MODS,
  ELEMENT_COLOR,
  FACTIONS,
  getConfig,
  HOME_CITADEL_BIOME,
  INSURE_COST,
  MATERIAL_LIST,
  MUTATORS,
  MYSTERY_CRATE_COST,
  OUTPOST_PREFABS,
  RARITY_COLOR,
  RECIPES,
  SKILL_TRACKS,
  THEME,
  WEAPONS,
} from './constants';
import { getItemMeta } from './data/registry';
import { Game } from './Game';
import { clearHeldInput, createInitialInputSnapshot, type InputSnapshot } from './input';
import { CONTROLS_REFERENCE } from './keybinds';
import { addSkillXp, loadSaveData, persistSaveData } from './storage';
import {
  computeArmorStats,
  craftArmorPiece,
  equipArmorPiece,
  unequipArmorSlot,
} from './systems/armorEngine';
import { captureConnectedBlueprint, MAX_BLUEPRINT_PIECES, MAX_CUSTOM_BLUEPRINTS } from './systems/blueprintEngine';
import { upgradeOrRepairBuild } from './systems/buildingEngine';
import {
  computeRigRepairAllCost,
  computeRigRepaintCost,
  type DiscoveredContraption,
  recallContraptionToPad,
} from './systems/contraptionEngine';
import {
  advanceBrewingState,
  canQueueBrew,
  claimReadyBrewOutputs,
  createEmptyBrewingState,
  enqueueBrewJob,
  getBrewRecipeCost,
  getPotionConsumableKey,
  getPotionDef,
  parsePotionConsumableKey,
  POTION_DEFS,
  type PotionDef,
} from './systems/brewingEngine';
import {
  COLLECTOR_DRONE_DEFS,
  type CollectorDroneTierId,
  consumeTechItem,
  craftTechItem,
  getTechGadgetDef,
  type TechGadgetId,
} from './systems/droneEngine';
import {
  applyRepair,
  applyTemper,
  ensureWeaponDurability,
  getTemperUpgradeSpec,
  repairAllCost,
  repairWeaponCost,
} from './systems/durabilityEngine';
import {
  applyEnchantOffer,
  disenchantWeaponEnchant,
  type EnchantOffer,
  ESSENCE_REROLL_COST,
  getEnchantModifiers,
  toRomanLevel,
  upgradeWeaponEnchant,
} from './systems/enchantingEngine';
import { eventBus } from './systems/eventBus';
import {
  getMultitoolTierDef,
  getToolUpgradeSpec,
} from './systems/harvestingEngine';
import {
  filterContainer,
  type InventorySortMode,
  sortContainer,
  stashToContainer,
} from './systems/inventoryEngine';
import {
  getMaxCraftableCount,
  getRecipeIngredients,
  GRID_CONSUMABLE_EFFECTS,
  type ShapedGridRecipe,
} from './systems/shapedCrafting';
import {
  addFuelToFurnace,
  advanceSmeltingState,
  canQueueSmelt,
  claimReadySmeltOutputs,
  createEmptySmeltingState,
  enqueueSmeltJob,
  type SmeltRecipeDef,
} from './systems/smeltingEngine';
import {
  createTouchState,
  FloatingStick,
  HoldButton,
  LookPad,
  TapButton,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import type {
  AbilitySlot,
  ActivePromptEvent,
  ArmorSlot,
  BuildPieceType,
  BuildSubTool,
  BuildTheme,
  ContractDef,
  CustomBlueprint,
  DifficultyTier,
  FishCatchDef,
  HudSnapshot,
  InfusionId,
  MaterialId,
  MutatorId,
  PerfTier,
  PersistentSaveData,
  PlacedBuild,
  RaidBagState,
  RaidRelicItem,
  RaidStats,
  RecipeDef,
  SafePocketItem,
  WeaponDurabilityEntry,
} from './types';
import type { ItemCategory } from './types/omni';
import { formatTime } from './utils';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  GameState,
  gameAudio,
  MenuOverlay,
  useAutoFocus,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

type HubTab = 'sectors' | 'crafting' | 'arsenal' | 'abilities' | 'contracts' | 'skills';

const INITIAL_HUD: HudSnapshot = {
  hp: 160, maxHp: 160, shield: 110, maxShield: 110, stamina: 100, oxygen: 100,
  ammo: 36, maxAmmo: 36, reloading: false, reloadProgress: 0,
  weaponName: 'Vanguard Pulse AR', weaponRarity: 'Common', weaponElement: 'Kinetic', weaponIsMelee: false, weaponCls: 'Rifle', weaponBehavior: 'standard',
  weaponDurabilityPct: 100, weaponDurabilityState: 'PRISTINE', weaponTemper: 0,
  hotbarIndex: 0, playerX: 0, playerY: 0, playerZ: 22, playerYaw: 0, speedMs: 0,
  spreadPx: 9, adsActive: false, adsBlend: 0, scopeActive: false, scopeZoomLabel: '1.5x', scopeRangeM: 0, scopeColor: '#38bdf8', poiName: 'Central Sector',
  slideActive: false, gliding: false, zipping: false, climbingLadder: false,
  stormRadius: 874, stormTimer: 420, inStorm: false,
  extractActive: false, extractTimer: 12, extractDist: 115, extractBearing: 0,
  promptLabel: '', promptKind: '',
  hitMarker: 0, isCritHit: false, killstreak: 0, killstreakText: '',
  comboText: '', comboTimer: 0, eventBanner: '',
  abilityCooldowns: { movement: 0, tactical: 0, utility: 0, ultimate: 0 },
  abilityMaxCooldowns: { movement: 5, tactical: 8, utility: 10, ultimate: 24 },
  bossName: '', bossHp: 0, bossMaxHp: 1, bossPhase: 1, bossMaxPhase: 2, bossVisible: false,
  bossIntroTitle: '', bossIntroSub: '', bossIntroTimer: 0, bossBlindFlash: 0, bossSignatureLabel: '',
  buildMode: false, buildAffordable: true, buildSubTool: 'place', buildStabilityPct: 100, buildSnapped: false, buildSocketKind: 'ground', buildInvalidReason: '', buildCanDismantle: false,
  buildTargetName: '', buildTargetTheme: '', buildTargetTier: 1, buildTargetHp: 0, buildTargetMaxHp: 0, buildTargetAction: '', buildTargetActionKind: '', buildTargetCost: {}, buildTargetCanAfford: false,
  buildTargetPowerText: '', buildTargetPowerStatus: '', powerGeneratedW: 0, powerConsumedW: 0, powerStatus: 'offline',
  blueprintName: '', blueprintValid: true, blueprintReason: '', blueprintOverlapCount: 0, captureClusterCount: 0,
  stealth: false, inVehicle: false, skiffBoost: 100, skiffBoosting: false, warpFlash: 0, thirdPerson: false,
  inContraption: false, contraptionSpeedMs: 0, contraptionBatteryPct: 100, contraptionBoosting: false, contraptionBraking: false, contraptionWheels: 0, contraptionThrusters: 0,
  contraptionHeadlightsOn: true, contraptionRamReady: false, contraptionHasRamBumper: false, contraptionCargoBonusSlots: 0,
  contraptionIsAerial: false, contraptionAltitudeM: 0, contraptionBalloons: 0, contraptionWings: 0,
  contraptionDrills: 0, contraptionTurrets: 0, contraptionDrilling: false,
  activeBuff: '',
  bulletTimeActive: false, parryActive: false, mechActive: false, mechTimer: 0, mechShield: 0,
  phantomActive: false, beamHeat: 0, telekinesisLabel: '', speedLines: 0, vaultPing: null,
  heatLevel: 1, heatProgress: 0, heatLabel: 'CALM', stealthState: 'HIDDEN',
  primaryObjective: 'Crack Vault Data Core → Extract', secondaryObjective: 'Optional: Eliminate Apex Boss',
  objectiveDist: 0, objectiveBearing: 0,
  raidBagValue: 0, raidBagSlots: 0, raidBagMaxSlots: 12, raidBagRelics: 0,
  safePocketCount: 0, safePocketMax: 1, extractMultiplier: 1.0, extractType: '', extractFortified: false,
  shieldBreakFlash: 0, activeMealBuff: '', activePotionBuffs: [], activeDrones: [], nightVisionActive: false,
  pointerLocked: false, damageFlash: 0, damageBearing: 0, killFlash: 0,
  fps: 60, dayPhase: 0.38,
  airdropActive: false, airdropPos: null, airdropBearing: 0, dronePos: null,
  minimapEnemies: [], minimapNodes: [], minimapExtract: { x: 0, z: -40 },
  minimapVaults: [], minimapTurrets: [], minimapBarrels: [], minimapBuildings: [], minimapWater: null,
  minimapExtracts: [], minimapPois: [], minimapRoads: [], bossBearing: 0,
  floatingNums: [], contractProgress: 0, contractTarget: 6, contractTitle: 'Eliminate 6 Hostiles',
  kills: 0, cratesLooted: 0, nodesHarvested: 0,
};

function createEmptyRaidStats(biomeId: string, mode: 'citadel' | 'raid'): RaidStats {
  return {
    biomeId, mode, kills: 0, crits: 0, maxStreak: 0, nodesHarvested: 0, lootValue: 0,
    cratesLooted: 0, airdropsLooted: 0, barrelsDetonated: 0, dronesShot: 0, vaultsHacked: 0,
    buildsPlaced: 0,
    damageDealt: 0, timeInRaid: 0, bossDefeated: false, extracted: false,
    newBlueprints: [], contractCompleted: null,
  };
}

function computeGrade(stats: RaidStats | null): 'S' | 'A' | 'B' | 'C' {
  return computeExtractGrade(stats);
}

export default function App() {
  const { sdk, isReady } = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  useEffect(() => {
    const id = 'riftbound-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;600;700&family=Orbitron:wght@600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Do not remove: Playground save/resume
  const { initialLevel, initialScore, persistenceEnabled, autoStartPending } =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') initGame();
      },
    });

  const startLevel = Math.min(Math.max(1, initialLevel), BIOMES.length);
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({ status: 'START', score: startScore, level: startLevel });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const [gameKey, setGameKey] = useState(0);

  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<HubTab>('sectors');
  const [invOpen, setInvOpen] = useState(false);
  const [invFilter, setInvFilter] = useState<ItemCategory | 'all'>('all');
  const [invSort, setInvSort] = useState<InventorySortMode>('rarity');
  const [mapOpen, setMapOpen] = useState(false);
  const [hackingVaultId, setHackingVaultId] = useState<string | null>(null);
  const [hackSeq, setHackSeq] = useState<number[]>([1, 3, 2, 0]);
  const [hackProgress, setHackProgress] = useState(0);
  const [fishingSpotId, setFishingSpotId] = useState<string | null>(null);
  const [cookingSpotId, setCookingSpotId] = useState<string | null>(null);
  const [craftingGridMode, setCraftingGridMode] = useState<null | 'field' | 'workbench'>(null);
  const [furnaceOpen, setFurnaceOpen] = useState(false);
  const [anvilOpen, setAnvilOpen] = useState(false);
  const [brewingOpen, setBrewingOpen] = useState(false);
  const [enchantOpen, setEnchantOpen] = useState(false);
  const [loomOpen, setLoomOpen] = useState(false);
  const [electronicsOpen, setElectronicsOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [blueprintModalOpen, setBlueprintModalOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageBuildsSnap, setGarageBuildsSnap] = useState<PlacedBuild[]>([]);
  const [garageSyncVer, setGarageSyncVer] = useState(0);
  const [activeBlueprint, setActiveBlueprint] = useState<CustomBlueprint | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const diagnosticsOpenRef = useRef(false);
  diagnosticsOpenRef.current = diagnosticsOpen;
  const diagnosticsRef = useRef<DiagnosticsSnapshot>(createEmptyDiagnosticsSnapshot('max_fps'));

  const [saveData, setSaveData] = useState<PersistentSaveData>(() => loadSaveData());
  const [selectedBiomeId, setSelectedBiomeId] = useState<string>(BIOMES[(startLevel - 1) % BIOMES.length].id);
  const [isCitadel, setIsCitadel] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyTier>('Standard');
  const [activeMutators, setActiveMutators] = useState<MutatorId[]>([]);
  const [activeContract, setActiveContract] = useState<ContractDef | null>(CONTRACTS[0]);
  const [buildMode, setBuildMode] = useState(false);
  const [buildSubTool, setBuildSubTool] = useState<BuildSubTool>('place');
  const [selectedBuildPiece, setSelectedBuildPiece] = useState<BuildPieceType>('wall');
  const [selectedBuildTheme, setSelectedBuildTheme] = useState<BuildTheme>('Concrete');
  const [hotbarIndex, setHotbarIndex] = useState(0);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const [perfTier, setPerfTier] = useState<PerfTier>('max_fps');
  const [dayNightEnabled, setDayNightEnabled] = useState(true);
  const [mouseSensMult, setMouseSensMult] = useState(1.0);
  const [toast, setToast] = useState<string>('');
  const [lastSummary, setLastSummary] = useState<RaidStats | null>(null);
  const [musicIntensity, setMusicIntensity] = useState(0);
  const [raidBag, setRaidBag] = useState<RaidBagState>(() => createEmptyRaidBag());
  const raidBagRef = useRef<RaidBagState>(raidBag);
  raidBagRef.current = raidBag;
  const newTrophiesRef = useRef<string[]>([]);

  const hudRef = useRef<HudSnapshot>(INITIAL_HUD);
  const cargoBonusSlotsRef = useRef(0);
  const liveBuildsRef = useRef<PlacedBuild[]>([]);
  const activeSeatIdRef = useRef<string | null>(null);
  const garageSyncRef = useRef<{ builds: PlacedBuild[]; dismountSeatId?: string | null; burstX?: number; burstY?: number; burstZ?: number; burstColor?: string } | null>(null);
  const consumeHealRef = useRef<{ hp: number; shield: number; buff?: string; buffSec?: number; potionId?: string; potionConc?: boolean } | null>(null);
  const vaultUnlockRef = useRef<string | null>(null);
  const sideActivityCdRef = useRef<{ id: string; sec: number } | null>(null);
  const droneDeployQueueRef = useRef<{ tierId: CollectorDroneTierId; onAccepted?: () => void } | null>(null);
  const signalFlareQueueRef = useRef(false);
  const prefabQueueRef = useRef<{ name: string; pieces: Array<{ type: BuildPieceType; dx: number; dz: number; rotY: number }>; cost: Partial<Record<MaterialId, number>>; theme: BuildTheme } | null>(null);
  const raidStatsRef = useRef<RaidStats>(createEmptyRaidStats(selectedBiomeId, 'raid'));
  const playerPointerLockRef = useRef(false);

  const isOverlayBlocking = isGameMenuOpen || isHowToPlayOpen || hubOpen || invOpen || mapOpen || Boolean(hackingVaultId) || Boolean(fishingSpotId) || Boolean(cookingSpotId) || Boolean(craftingGridMode) || furnaceOpen || anvilOpen || brewingOpen || enchantOpen || loomOpen || electronicsOpen || codexOpen || blueprintModalOpen || garageOpen;
  useTouchReset(touchRef, gameState.status, showTouchControls, isOverlayBlocking);

  const updateSave = useCallback((updater: (prev: PersistentSaveData) => PersistentSaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => setToast(msg), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const applyConsumable = useCallback(
    (recipeId: string) => {
      const cnt = saveData.consumables[recipeId] ?? 0;
      const potionParsed = parsePotionConsumableKey(recipeId);
      if (potionParsed) {
        const pDef = getPotionDef(potionParsed.potionId);
        if (cnt <= 0 || !pDef) return;
        consumeHealRef.current = {
          hp: 0,
          shield: pDef.instantShield ?? 0,
          potionId: pDef.id,
          potionConc: potionParsed.concentrated,
        };
        updateSave((prev) => ({
          ...prev,
          consumables: { ...prev.consumables, [recipeId]: Math.max(0, cnt - 1) },
        }));
        showToast(`Drank ${pDef.name}${potionParsed.concentrated ? ' (II)' : ''}!`);
        return;
      }
      const r = RECIPES.find((x) => x.id === recipeId);
      const gridFx = !r ? GRID_CONSUMABLE_EFFECTS[recipeId] : undefined;
      if (cnt <= 0 || (!r && !gridFx)) return;
      consumeHealRef.current = {
        hp: r?.healHp ?? gridFx?.healHp ?? 0,
        shield: r?.healShield ?? gridFx?.healShield ?? 0,
        buff: r?.buffType ?? gridFx?.buffType,
        buffSec: r?.buffDuration ?? gridFx?.buffDuration,
      };
      updateSave((prev) => ({
        ...prev,
        consumables: { ...prev.consumables, [recipeId]: Math.max(0, cnt - 1) },
      }));
      showToast(`Used ${r?.name ?? getItemMeta(recipeId).name}!`);
    },
    [saveData.consumables, showToast, updateSave],
  );

  // Cleanly release/restore Pointer Lock and clear stuck held movement/fire keys across ALL overlays!
  const prevOverlayBlockingRef = useRef(false);
  useEffect(() => {
    const wasBlocking = prevOverlayBlockingRef.current;
    prevOverlayBlockingRef.current = isOverlayBlocking;

    if (isOverlayBlocking || gameState.status !== 'PLAYING') {
      clearHeldInput(sharedInputRef);
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch {}
      }
    } else if (wasBlocking && gameState.status === 'PLAYING') {
      clearHeldInput(sharedInputRef);
      if (!showTouchControls) {
        const el = document.querySelector('.canvas-wrapper') as HTMLElement | null;
        if (el && document.pointerLockElement !== el && typeof el.requestPointerLock === 'function') {
          try {
            Promise.resolve(el.requestPointerLock()).catch(() => {});
          } catch {}
        }
      }
    }
  }, [isOverlayBlocking, gameState.status, showTouchControls]);

  // Smooth adaptive music volume scaling driven by Heat (1->5), active Boss, and Extraction holdout!
  useEffect(() => {
    if (gameState.status !== 'PLAYING' || isCitadel || musicMuted) {
      setMusicIntensity(0);
      return;
    }
    const id = window.setInterval(() => {
      const h = hudRef.current;
      const heatK = Math.max(0, (h.heatLevel - 1) * 0.14);
      const bossK = h.bossVisible ? 0.35 : 0;
      const exK = h.extractActive ? (h.extractTimer <= 6 ? 0.45 : 0.28) : 0;
      const target = Math.min(1, Math.max(heatK, bossK, exK));
      setMusicIntensity((prev) => (Math.abs(prev - target) > 0.04 ? prev + (target - prev) * 0.35 : target));
    }, 320);
    return () => window.clearInterval(id);
  }, [gameState.status, isCitadel, musicMuted]);

  // Live wall-clock smelting progression (ticks faster while FurnaceModal is open, catches up automatically after raids!)
  const hasPendingSmelt = (saveData.smelting?.jobs.some((j) => !j.completed) ?? false);
  useEffect(() => {
    if (!hasPendingSmelt && !furnaceOpen) return;
    const tickNow = () => {
      updateSave((prev) => {
        const cur = prev.smelting ?? createEmptySmeltingState();
        const res = advanceSmeltingState(cur, Date.now());
        if (res.state === cur) return prev;
        if (res.newlyCompleted > 0) {
          gameAudio.playCoinPickup();
        }
        return { ...prev, smelting: res.state };
      });
    };
    tickNow();
    const id = window.setInterval(tickNow, furnaceOpen ? 250 : 1000);
    return () => window.clearInterval(id);
  }, [hasPendingSmelt, furnaceOpen, updateSave]);

  // Live wall-clock brewing progression (ticks faster while BrewingModal is open, catches up automatically after raids!)
  const hasPendingBrew = (saveData.brewing?.jobs.some((j) => !j.completed) ?? false);
  useEffect(() => {
    if (!hasPendingBrew && !brewingOpen) return;
    const tickNow = () => {
      updateSave((prev) => {
        const cur = prev.brewing ?? createEmptyBrewingState();
        const res = advanceBrewingState(cur, Date.now());
        if (res.state === cur) return prev;
        if (res.newlyCompleted > 0) {
          combatAudio.playBrewingClink(true);
        }
        return { ...prev, brewing: res.state };
      });
    };
    tickNow();
    const id = window.setInterval(tickNow, brewingOpen ? 250 : 1000);
    return () => window.clearInterval(id);
  }, [hasPendingBrew, brewingOpen, updateSave]);

  // Unified UI keybind consumer reading edge-triggered counters from useInput (NO duplicate listeners, NO repeat flicker!)
  const uiStateRef = useRef({ isHowToPlayOpen, hackingVaultId, fishingSpotId, cookingSpotId, craftingGridMode, furnaceOpen, anvilOpen, brewingOpen, enchantOpen, loomOpen, electronicsOpen, codexOpen, blueprintModalOpen, garageOpen, hubOpen, invOpen, mapOpen, isGameMenuOpen, diagnosticsOpen, consumables: saveData.consumables });
  uiStateRef.current = { isHowToPlayOpen, hackingVaultId, fishingSpotId, cookingSpotId, craftingGridMode, furnaceOpen, anvilOpen, brewingOpen, enchantOpen, loomOpen, electronicsOpen, codexOpen, blueprintModalOpen, garageOpen, hubOpen, invOpen, mapOpen, isGameMenuOpen, diagnosticsOpen, consumables: saveData.consumables };

  useEffect(() => {
    const id = window.setInterval(() => {
      const taps = sharedInputRef.current.uiTaps;
      const st = uiStateRef.current;

      if (taps.diagnostics > 0) {
        taps.diagnostics = 0;
        setDiagnosticsOpen((v) => !v);
      }

      if (taps.pause > 0) {
        taps.pause = 0;
        if (st.isHowToPlayOpen) setIsHowToPlayOpen(false);
        else if (st.garageOpen) setGarageOpen(false);
        else if (st.blueprintModalOpen) setBlueprintModalOpen(false);
        else if (st.codexOpen) setCodexOpen(false);
        else if (st.electronicsOpen) setElectronicsOpen(false);
        else if (st.loomOpen) setLoomOpen(false);
        else if (st.enchantOpen) setEnchantOpen(false);
        else if (st.brewingOpen) setBrewingOpen(false);
        else if (st.anvilOpen) setAnvilOpen(false);
        else if (st.furnaceOpen) setFurnaceOpen(false);
        else if (st.craftingGridMode) setCraftingGridMode(null);
        else if (st.fishingSpotId) {
          sideActivityCdRef.current = { id: st.fishingSpotId, sec: 6 };
          setFishingSpotId(null);
        } else if (st.cookingSpotId) setCookingSpotId(null);
        else if (st.hackingVaultId) setHackingVaultId(null);
        else if (st.hubOpen) setHubOpen(false);
        else if (st.invOpen) setInvOpen(false);
        else if (st.mapOpen) setMapOpen(false);
        else if (st.diagnosticsOpen) setDiagnosticsOpen(false);
        else if (gameStateRef.current.status === 'PLAYING') setIsGameMenuOpen((v) => !v);
      }

      if (gameStateRef.current.status !== 'PLAYING') {
        taps.build = 0; taps.inventory = 0; taps.map = 0; taps.hub = 0; taps.heal = 0;
        return;
      }

      const anyStationOpen = Boolean(st.hackingVaultId || st.fishingSpotId || st.cookingSpotId || st.craftingGridMode || st.furnaceOpen || st.anvilOpen || st.brewingOpen || st.enchantOpen || st.loomOpen || st.electronicsOpen || st.codexOpen || st.blueprintModalOpen || st.garageOpen);

      if (taps.build > 0) {
        taps.build = 0;
        if (!st.isGameMenuOpen && !st.hubOpen && !st.invOpen && !st.mapOpen && !anyStationOpen) {
          sharedInputRef.current.pointer.down = false;
          sharedInputRef.current.pointer.pendingFire = false;
          sharedInputRef.current.pointer.rightDown = false;
          setBuildMode((v) => {
            if (v) setBuildSubTool('place');
            return !v;
          });
          gameAudio.playCrispClick();
        }
      }
      if (taps.inventory > 0) {
        taps.inventory = 0;
        if (!st.isGameMenuOpen && !anyStationOpen) {
          setHubOpen(false); setMapOpen(false);
          setInvOpen((v) => !v);
          gameAudio.playCrispClick();
        }
      }
      if (taps.map > 0) {
        taps.map = 0;
        if (!st.isGameMenuOpen && !anyStationOpen) {
          setHubOpen(false); setInvOpen(false);
          setMapOpen((v) => !v);
          gameAudio.playCrispClick();
        }
      }
      if (taps.hub > 0) {
        taps.hub = 0;
        if (!st.isGameMenuOpen && !anyStationOpen) {
          setInvOpen(false); setMapOpen(false);
          setHubTab('abilities');
          setHubOpen((v) => !v);
          gameAudio.playCrispClick();
        }
      }
      if (taps.heal > 0) {
        taps.heal = 0;
        if (!st.isGameMenuOpen && !anyStationOpen) {
          const mealKey = RECIPES.find((r) => r.category === 'meal' && (st.consumables[r.id] ?? 0) > 0)?.id;
          if ((st.consumables.medkit ?? 0) > 0) applyConsumable('medkit');
          else if ((st.consumables.bandage_roll ?? 0) > 0) applyConsumable('bandage_roll');
          else if (mealKey) applyConsumable(mealKey);
          else if ((st.consumables.shield_cell ?? 0) > 0) applyConsumable('shield_cell');
          else if ((st.consumables.potion_chrono_shield ?? 0) > 0) applyConsumable('potion_chrono_shield');
          else if ((st.consumables.flare_beacon ?? 0) > 0) applyConsumable('flare_beacon');
          else showToast('No medkits, cooked meals, or shield cells!');
        }
      }
    }, 32);
    return () => window.clearInterval(id);
  }, [applyConsumable, showToast]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') runWonRef.current = true;
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status);
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY', value: canHandleBackKey }, '*');
    }
  }, [gameState.status]);

  const startRun = useCallback(
    (level: number, score: number, hubMode = false, biomeOverride?: string) => {
      levelStartScoreRef.current = score; prevLevelRef.current = level; runWonRef.current = false;
      const bId = biomeOverride ?? BIOMES[(Math.max(1, level) - 1) % BIOMES.length].id;
      setSelectedBiomeId(bId); setIsCitadel(hubMode); setBuildMode(false); setBuildSubTool('place');
      setIsGameMenuOpen(false); setIsHowToPlayOpen(false); setHubOpen(false); setInvOpen(false); setMapOpen(false); setHackingVaultId(null); setFishingSpotId(null); setCookingSpotId(null); setCraftingGridMode(null); setFurnaceOpen(false); setAnvilOpen(false); setBrewingOpen(false); setEnchantOpen(false); setLoomOpen(false); setElectronicsOpen(false); setCodexOpen(false); setBlueprintModalOpen(false); setGarageOpen(false); setActiveBlueprint(null);
      garageSyncRef.current = null;
      activeSeatIdRef.current = null;
      droneDeployQueueRef.current = null;
      signalFlareQueueRef.current = false;
      raidStatsRef.current = createEmptyRaidStats(bId, hubMode ? 'citadel' : 'raid');
      const freshBag = createEmptyRaidBag();
      raidBagRef.current = freshBag;
      setRaidBag(freshBag);
      newTrophiesRef.current = [];
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      setGameState((prev) => ({ ...prev, status: 'PLAYING', level, score }));
      setGameKey((prev) => prev + 1);
      if (sdk) sdk.startGame();
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) startRun(gameStateRef.current.level, levelStartScoreRef.current, false, selectedBiomeId);
    else startRun(1, 0, false, selectedBiomeId);
  }, [startRun, persistenceEnabled, selectedBiomeId]);

  const resetGame = useCallback(() => startRun(1, 0, false, BIOMES[0].id), [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (!hasAutoplayed.current && new URLSearchParams(window.location.search).has('autoplay')) {
      hasAutoplayed.current = true; initGame();
    }
  }, [initGame]);

  const activeBiome = useMemo(
    () => (isCitadel ? HOME_CITADEL_BIOME : BIOMES.find((b) => b.id === selectedBiomeId) ?? BIOMES[0]),
    [isCitadel, selectedBiomeId],
  );

  const handleBuildPlaced = useCallback((build: PlacedBuild, cost: Partial<Record<MaterialId, number>>) => {
    updateSave((prev) => {
      const nextStash = { ...prev.stash };
      for (const [m, amt] of Object.entries(cost)) nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - (amt ?? 0));
      return addSkillXp({ ...prev, stash: nextStash, citadelBuilds: isCitadel ? [...prev.citadelBuilds, build] : prev.citadelBuilds }, 'Engineering', 35);
    });
    eventBus.emit('build:placed', { buildId: build.id, type: build.type, theme: build.theme, x: build.x, y: build.y, z: build.z, isCitadel });
  }, [isCitadel, updateSave]);

  const handleBuildRefund = useCallback((refund: Partial<Record<MaterialId, number>>, removedIds: string[], inCitadel: boolean) => {
    const idSet = new Set(removedIds);
    updateSave((prev) => {
      const nextStash = { ...prev.stash };
      for (const [m, amt] of Object.entries(refund)) {
        if (amt && amt > 0) nextStash[m as MaterialId] = (nextStash[m as MaterialId] ?? 0) + amt;
      }
      return {
        ...prev,
        stash: nextStash,
        citadelBuilds: inCitadel ? prev.citadelBuilds.filter((b) => !idSet.has(b.id)) : prev.citadelBuilds,
      };
    });
    const total = Object.values(refund).reduce((acc, n) => acc + (n ?? 0), 0);
    if (total > 0) showToast(`Refunded ${total} material${total === 1 ? '' : 's'} (${inCitadel ? '100%' : '75%'})`);
  }, [showToast, updateSave]);

  const handleBuildDoorToggle = useCallback((buildId: string, open: boolean, inCitadel: boolean) => {
    if (!inCitadel) return;
    updateSave((prev) => ({
      ...prev,
      citadelBuilds: prev.citadelBuilds.map((b) => (b.id === buildId ? { ...b, doorOpen: open } : b)),
    }));
  }, [updateSave]);

  const handleBuildUpgraded = useCallback(
    (updated: PlacedBuild, cost: Partial<Record<MaterialId, number>>, action: 'upgrade' | 'repair' | 'repaint', inCitadel: boolean) => {
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [m, amt] of Object.entries(cost)) {
          if (amt && amt > 0) nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - amt);
        }
        return addSkillXp(
          {
            ...prev,
            stash: nextStash,
            citadelBuilds: inCitadel
              ? prev.citadelBuilds.map((b) => (b.id === updated.id ? { ...updated } : b))
              : prev.citadelBuilds,
          },
          'Engineering',
          action === 'upgrade' ? 45 : action === 'repair' ? 18 : 10,
        );
      });
      if (action === 'upgrade') showToast(`Upgraded to ${updated.theme} (${updated.maxHp} Max HP)!`);
      else if (action === 'repair') showToast(`Repaired ${updated.theme} to full HP!`);
      else showToast(`Repainted to ${updated.theme}!`);
    },
    [showToast, updateSave],
  );

  const handleBlueprintCaptured = useCallback(
    (bp: CustomBlueprint) => {
      const existing = saveData.customBlueprints ?? [];
      if (existing.length >= MAX_CUSTOM_BLUEPRINTS) {
        gameAudio.playErrorBuzz();
        showToast(`Blueprint library full (${MAX_CUSTOM_BLUEPRINTS}/${MAX_CUSTOM_BLUEPRINTS}) — delete one first!`);
        return;
      }
      updateSave((prev) => ({
        ...prev,
        customBlueprints: [...(prev.customBlueprints ?? []), bp].slice(0, MAX_CUSTOM_BLUEPRINTS),
      }));
      setActiveBlueprint(bp);
      setBuildSubTool('place');
      setBlueprintModalOpen(true);
      showToast(`Captured "${bp.name}" (${bp.pieceCount} pcs)!`);
    },
    [saveData.customBlueprints, showToast, updateSave],
  );

  const handleBlueprintStamped = useCallback(
    (bp: CustomBlueprint, placed: PlacedBuild[], costPaid: Partial<Record<MaterialId, number>>) => {
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [m, amt] of Object.entries(costPaid)) {
          if (amt && amt > 0) nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - amt);
        }
        return addSkillXp(
          {
            ...prev,
            stash: nextStash,
            citadelBuilds: isCitadel ? [...prev.citadelBuilds, ...placed] : prev.citadelBuilds,
          },
          'Engineering',
          25 + placed.length * 10,
        );
      });
      showToast(`Stamped "${bp.name}" (${placed.length} pcs)!`);
    },
    [isCitadel, showToast, updateSave],
  );

  const handleOpenBlueprintModal = useCallback(() => {
    setBlueprintModalOpen(true);
  }, []);

  const handleOpenGarage = useCallback(() => {
    const src = liveBuildsRef.current.length > 0 ? liveBuildsRef.current : (isCitadel ? saveData.citadelBuilds : []);
    setGarageBuildsSnap([...src]);
    setHubOpen(false);
    setBlueprintModalOpen(false);
    setGarageOpen(true);
    gameAudio.playCrispClick();
  }, [isCitadel, saveData.citadelBuilds]);

  const applyGarageMutation = useCallback(
    (
      nextBuilds: PlacedBuild[],
      costPaid: Partial<Record<MaterialId, number>>,
      dismountSeatId: string | null,
      burstPos?: { x: number; y: number; z: number; color: string },
    ) => {
      liveBuildsRef.current = nextBuilds;
      setGarageBuildsSnap([...nextBuilds]);
      garageSyncRef.current = {
        builds: nextBuilds,
        dismountSeatId,
        burstX: burstPos?.x,
        burstY: burstPos?.y,
        burstZ: burstPos?.z,
        burstColor: burstPos?.color,
      };
      setGarageSyncVer((v) => v + 1);
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [m, amt] of Object.entries(costPaid)) {
          if (amt && amt > 0) nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - amt);
        }
        return {
          ...prev,
          stash: nextStash,
          citadelBuilds: isCitadel
            ? nextBuilds.filter((b) => b.id !== 'hub_skiff' && b.id !== 'starter_skiff')
            : prev.citadelBuilds,
        };
      });
    },
    [isCitadel, updateSave],
  );

  const handleGarageRepairRig = useCallback(
    (rig: DiscoveredContraption) => {
      const current = liveBuildsRef.current.length > 0 ? liveBuildsRef.current : garageBuildsSnap;
      const cost = computeRigRepairAllCost(current, rig.assembly.partIds, isCitadel);
      if (!isCitadel && !Object.entries(cost).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0))) {
        gameAudio.playErrorBuzz();
        showToast('Missing materials to repair rig!');
        return;
      }
      const idSet = new Set(rig.assembly.partIds);
      const nextBuilds = current.map((b) => (idSet.has(b.id) ? { ...b, hp: b.maxHp } : b));
      applyGarageMutation(nextBuilds, cost, null, {
        x: rig.assembly.originX,
        y: rig.assembly.originY + 1.2,
        z: rig.assembly.originZ,
        color: '#34d399',
      });
      combatAudio.playGarageAction('repair');
      eventBus.emit('contraption:garage_action', {
        action: 'repair',
        seatId: rig.seatId,
        role: rig.role,
        pieceCount: rig.assembly.parts.length,
        isCitadel,
      });
      showToast(`Repaired ${rig.role} to 100% hull integrity!`);
    },
    [applyGarageMutation, garageBuildsSnap, isCitadel, saveData.stash, showToast],
  );

  const handleGarageRepaintRig = useCallback(
    (rig: DiscoveredContraption, targetTheme: BuildTheme) => {
      const current = liveBuildsRef.current.length > 0 ? liveBuildsRef.current : garageBuildsSnap;
      const totalCost = computeRigRepaintCost(current, rig.assembly.partIds, targetTheme, isCitadel);
      if (!isCitadel && !Object.entries(totalCost).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0))) {
        gameAudio.playErrorBuzz();
        showToast(`Missing materials to repaint rig to ${targetTheme}!`);
        return;
      }
      let nextBuilds = [...current];
      const workingInv: Partial<Record<MaterialId, number>> = { ...saveData.stash };
      const paidTotal: Partial<Record<MaterialId, number>> = {};
      for (let i = 0; i < rig.assembly.partIds.length; i++) {
        const pid = rig.assembly.partIds[i];
        const part = nextBuilds.find((b) => b.id === pid);
        if (!part || part.theme === targetTheme) continue;
        const res = upgradeOrRepairBuild(nextBuilds, pid, targetTheme, workingInv, isCitadel);
        if (!res.ok) continue;
        nextBuilds = res.builds;
        for (const [m, amt] of Object.entries(res.costPaid)) {
          if (amt && amt > 0) {
            workingInv[m as MaterialId] = Math.max(0, (workingInv[m as MaterialId] ?? 0) - amt);
            paidTotal[m as MaterialId] = (paidTotal[m as MaterialId] ?? 0) + amt;
          }
        }
      }
      applyGarageMutation(nextBuilds, paidTotal, null, {
        x: rig.assembly.originX,
        y: rig.assembly.originY + 1.4,
        z: rig.assembly.originZ,
        color: '#22d3ee',
      });
      combatAudio.playGarageAction('repaint');
      eventBus.emit('contraption:garage_action', {
        action: 'repaint',
        seatId: rig.seatId,
        role: rig.role,
        pieceCount: rig.assembly.parts.length,
        theme: targetTheme,
        isCitadel,
      });
      showToast(`Applied ${targetTheme} armor finish across ${rig.role}!`);
    },
    [applyGarageMutation, garageBuildsSnap, isCitadel, saveData.stash, showToast],
  );

  const handleGarageRecallRig = useCallback(
    (rig: DiscoveredContraption) => {
      const current = liveBuildsRef.current.length > 0 ? liveBuildsRef.current : garageBuildsSnap;
      const pX = hudRef.current.playerX;
      const pZ = hudRef.current.playerZ;
      const pYaw = hudRef.current.playerYaw;
      const target = isCitadel
        ? { x: 8, y: 0, z: 18, rotY: 0 }
        : {
            x: pX - Math.sin(pYaw) * 8,
            y: 0,
            z: pZ - Math.cos(pYaw) * 8,
            rotY: pYaw,
          };
      const nextBuilds = recallContraptionToPad(current, rig.assembly, target);
      const dismountId = activeSeatIdRef.current === rig.seatId ? rig.seatId : null;
      applyGarageMutation(nextBuilds, {}, dismountId, {
        x: target.x,
        y: 1.2,
        z: target.z,
        color: '#22d3ee',
      });
      combatAudio.playGarageAction('recall');
      eventBus.emit('contraption:garage_action', {
        action: 'recall',
        seatId: rig.seatId,
        role: rig.role,
        pieceCount: rig.assembly.parts.length,
        isCitadel,
      });
      showToast(`Recalled ${rig.role} to ${isCitadel ? 'Citadel Launch Pad' : 'your position'}!`);
    },
    [applyGarageMutation, garageBuildsSnap, isCitadel, showToast],
  );

  const handleGarageSaveBlueprint = useCallback(
    (rig: DiscoveredContraption) => {
      const existing = saveData.customBlueprints ?? [];
      if (existing.length >= MAX_CUSTOM_BLUEPRINTS) {
        gameAudio.playErrorBuzz();
        showToast(`Blueprint library full (${MAX_CUSTOM_BLUEPRINTS}/${MAX_CUSTOM_BLUEPRINTS})!`);
        return;
      }
      const current = liveBuildsRef.current.length > 0 ? liveBuildsRef.current : garageBuildsSnap;
      const rigParts = current.filter((b) => rig.assembly.partIds.includes(b.id));
      const captured = captureConnectedBlueprint(
        rigParts,
        rig.seatId,
        `${rig.role} #${existing.length + 1}`,
        MAX_BLUEPRINT_PIECES,
      );
      if (!captured) {
        gameAudio.playErrorBuzz();
        return;
      }
      const tagged: CustomBlueprint = {
        ...captured,
        subCategory: rig.assembly.isAerialCapable ? 'aerial' : 'vehicle',
      };
      updateSave((prev) => ({
        ...prev,
        customBlueprints: [...(prev.customBlueprints ?? []), tagged].slice(0, MAX_CUSTOM_BLUEPRINTS),
      }));
      combatAudio.playBlueprintCapture();
      eventBus.emit('contraption:garage_action', {
        action: 'save_blueprint',
        seatId: rig.seatId,
        role: rig.role,
        pieceCount: tagged.pieceCount,
        isCitadel,
      });
      showToast(`Saved "${tagged.name}" to Blueprint Library!`);
    },
    [garageBuildsSnap, isCitadel, saveData.customBlueprints, showToast, updateSave],
  );

  const handleSelectBlueprintToStamp = useCallback((bp: CustomBlueprint) => {
    setActiveBlueprint(bp);
    setBuildMode(true);
    setBuildSubTool('stamp');
    setBlueprintModalOpen(false);
    setGarageOpen(false);
    gameAudio.playCrispClick();
  }, []);

  const handleStartCaptureMode = useCallback(() => {
    setBlueprintModalOpen(false);
    setBuildMode(true);
    setBuildSubTool('capture');
    gameAudio.playCrispClick();
  }, []);

  const handleRenameBlueprint = useCallback(
    (id: string, name: string) => {
      updateSave((prev) => ({
        ...prev,
        customBlueprints: (prev.customBlueprints ?? []).map((b) => (b.id === id ? { ...b, name } : b)),
      }));
      setActiveBlueprint((cur) => (cur && cur.id === id ? { ...cur, name } : cur));
      showToast(`Renamed blueprint to "${name}"`);
    },
    [showToast, updateSave],
  );

  const handleDeleteBlueprint = useCallback(
    (id: string) => {
      updateSave((prev) => ({
        ...prev,
        customBlueprints: (prev.customBlueprints ?? []).filter((b) => b.id !== id),
      }));
      setActiveBlueprint((cur) => (cur && cur.id === id ? null : cur));
      gameAudio.playCrispClick();
      showToast('Deleted custom blueprint');
    },
    [showToast, updateSave],
  );

  const handleImportBlueprint = useCallback(
    (bp: CustomBlueprint): { ok: boolean; error?: string } => {
      if ((saveData.customBlueprints?.length ?? 0) >= MAX_CUSTOM_BLUEPRINTS) {
        return { ok: false, error: `Library full (${MAX_CUSTOM_BLUEPRINTS}/${MAX_CUSTOM_BLUEPRINTS}). Delete one first.` };
      }
      updateSave((prev) => ({
        ...prev,
        customBlueprints: [...(prev.customBlueprints ?? []), bp].slice(0, MAX_CUSTOM_BLUEPRINTS),
      }));
      gameAudio.playConfirmSelect();
      return { ok: true };
    },
    [saveData.customBlueprints, updateSave],
  );

  const handleLootCollected = useCallback((drop: { material?: MaterialId; amount: number; credits: number; essence: number; value: number; relic?: RaidRelicItem }) => {
    raidStatsRef.current.lootValue += drop.value;
    setGameState((prev) => ({ ...prev, score: prev.score + Math.round(drop.value) }));
    if (isCitadel) {
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        if (drop.material) nextStash[drop.material] = (nextStash[drop.material] ?? 0) + drop.amount;
        return addSkillXp({ ...prev, credits: prev.credits + drop.credits, essence: prev.essence + drop.essence, stash: nextStash }, 'Exploration', 20);
      });
      if (drop.material) eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: drop.material, qty: drop.amount, overflow: 0 });
      return;
    }
    // Inside a Raid: ALL haul goes into the AT-RISK RAID BAG first!
    const maxSlots = getBackpackSlots(saveData.backpackTier ?? 1) + computeArmorStats(saveData.equippedArmor).bonusBagSlots + cargoBonusSlotsRef.current;
    let next = raidBagRef.current;
    if (drop.relic) {
      next = addRelicToBag(next, drop.relic);
      eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: drop.relic.name, qty: 1, overflow: 0 });
    }
    if (drop.credits > 0 || drop.essence > 0) next = addCreditsToBag(next, drop.credits, drop.essence);
    if (drop.material) {
      const res = addMaterialToBag(next, drop.material, drop.amount, maxSlots);
      next = res.bag;
      eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: drop.material, qty: res.accepted ? drop.amount : 0, overflow: res.full ? drop.amount : 0 });
      if (res.full) showToast('Raid Bag full! Upgrade Pack or Extract!');
    }
    raidBagRef.current = next;
    setRaidBag(next);
    updateSave((prev) => addSkillXp(prev, 'Exploration', 18));
  }, [isCitadel, saveData.backpackTier, saveData.equippedArmor, showToast, updateSave]);

  const handleEnemyKilled = useCallback((enemy: { kind: string; name: string }) => {
    raidStatsRef.current.kills += 1;
    const pts = enemy.kind === 'boss' ? 850 : 120;
    setGameState((prev) => ({ ...prev, score: prev.score + pts }));
    // Boss Trophy Relics drop physically into the Raid Bag and unlock in the Trophy Hall once extracted!
    updateSave((prev) =>
      addSkillXp(
        {
          ...prev,
          totalKills: prev.totalKills + 1,
          bossKills: prev.bossKills + (enemy.kind === 'boss' ? 1 : 0),
        },
        'Combat',
        enemy.kind === 'boss' ? 220 : 45,
      ),
    );
  }, [updateSave]);

  const handleNodeHarvested = useCallback((material: MaterialId, amount: number) => {
    raidStatsRef.current.nodesHarvested += 1;
    if (isCitadel) {
      updateSave((prev) => addSkillXp({ ...prev, stash: { ...prev.stash, [material]: (prev.stash[material] ?? 0) + amount } }, 'Survival', 28));
      eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: material, qty: amount, overflow: 0 });
      return;
    }
    const res = addMaterialToBag(raidBagRef.current, material, amount, getBackpackSlots(saveData.backpackTier ?? 1) + computeArmorStats(saveData.equippedArmor).bonusBagSlots + cargoBonusSlotsRef.current);
    eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: material, qty: res.accepted ? amount : 0, overflow: res.full ? amount : 0 });
    if (res.full) showToast('Raid Bag full! Tuck items in Safe Pocket [Tab]!');
    raidBagRef.current = res.bag;
    setRaidBag(res.bag);
    updateSave((prev) => addSkillXp(prev, 'Survival', 24));
  }, [isCitadel, saveData.backpackTier, saveData.equippedArmor, showToast, updateSave]);

  const handleSalvageReward = useCallback(
    (xp: number, bonusConsumableId?: string) => {
      const half = Math.max(1, Math.round(xp * 0.5));
      updateSave((prev) => {
        const nextConsumables = bonusConsumableId
          ? { ...prev.consumables, [bonusConsumableId]: (prev.consumables[bonusConsumableId] ?? 0) + 1 }
          : prev.consumables;
        const withSurv = addSkillXp({ ...prev, consumables: nextConsumables }, 'Survival', half);
        return addSkillXp(withSurv, 'Crafting', Math.max(1, xp - half));
      });
      if (bonusConsumableId) {
        eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: bonusConsumableId, qty: 1, overflow: 0 });
      }
    },
    [updateSave],
  );

  const handlePromptEvent = useCallback((evt: ActivePromptEvent) => {
    if (evt.type === 'hack' && evt.id) {
      setHackingVaultId(evt.id);
      setHackSeq([0, 1, 2, 3].sort(() => Math.random() - 0.5));
      setHackProgress(0);
    } else if (evt.type === 'fish' && evt.id) {
      setFishingSpotId(evt.id);
    } else if (evt.type === 'cook' && evt.id) {
      setCookingSpotId(evt.id);
    } else if (evt.type === 'workbench') {
      setCraftingGridMode('workbench');
    } else if (evt.type === 'furnace') {
      setFurnaceOpen(true);
    } else if (evt.type === 'anvil') {
      setAnvilOpen(true);
    } else if (evt.type === 'brewing') {
      setBrewingOpen(true);
    } else if (evt.type === 'arcane_table') {
      setEnchantOpen(true);
    } else if (evt.type === 'loom') {
      setLoomOpen(true);
    } else if (evt.type === 'electronics') {
      setElectronicsOpen(true);
    } else if (evt.type === 'open_stash') {
      setInvOpen(true);
    } else if (evt.text) showToast(evt.text);
  }, [showToast]);

  const handleFishingFinish = useCallback(
    ({ catchItem, perfect }: { catchItem: FishCatchDef | null; perfect: boolean }) => {
      const spotId = fishingSpotId;
      setFishingSpotId(null);
      if (spotId) sideActivityCdRef.current = { id: spotId, sec: 8 };
      if (catchItem) {
        const cr = catchItem.credits + (perfect ? 60 : 0);
        const es = catchItem.essence + (perfect ? 2 : 0);
        raidStatsRef.current.lootValue += cr;
        setGameState((prev) => ({ ...prev, score: prev.score + Math.round(cr) }));
        if (isCitadel) {
          updateSave((prev) => {
            const nextStash = { ...prev.stash };
            if (catchItem.material) nextStash[catchItem.material] = (nextStash[catchItem.material] ?? 0) + (catchItem.amount ?? 1);
            const trophies = catchItem.trophy && !prev.trophies.includes(catchItem.trophy) ? [...prev.trophies, catchItem.trophy] : prev.trophies;
            return addSkillXp({ ...prev, credits: prev.credits + cr, essence: prev.essence + es, stash: nextStash, trophies }, 'Exploration', perfect ? 60 : 40);
          });
        } else {
          // Raid fishing loot goes into the at-risk Raid Bag; trophies unlock immediately for permanent Citadel perk!
          const maxSlots = getBackpackSlots(saveData.backpackTier ?? 1) + computeArmorStats(saveData.equippedArmor).bonusBagSlots + cargoBonusSlotsRef.current;
          let next = addCreditsToBag(raidBagRef.current, cr, es);
          let overflowMat: MaterialId | null = null;
          if (catchItem.material) {
            const addRes = addMaterialToBag(next, catchItem.material, catchItem.amount ?? 1, maxSlots);
            next = addRes.bag;
            if (!addRes.accepted) overflowMat = catchItem.material;
          }
          if (catchItem.trophy) {
            next = addRelicToBag(next, { id: `fish_${Date.now()}`, name: catchItem.trophy, value: Math.round(cr * 0.6), rarity: catchItem.rarity, kind: 'fish_trophy', trophy: catchItem.trophy });
          }
          raidBagRef.current = next;
          setRaidBag(next);
          updateSave((prev) => {
            const nextStash = overflowMat
              ? { ...prev.stash, [overflowMat]: (prev.stash[overflowMat] ?? 0) + (catchItem.amount ?? 1) }
              : prev.stash;
            const isNewT = catchItem.trophy && !prev.trophies.includes(catchItem.trophy);
            if (isNewT && catchItem.trophy && !newTrophiesRef.current.includes(catchItem.trophy)) newTrophiesRef.current.push(catchItem.trophy);
            const trophies = isNewT && catchItem.trophy ? [...prev.trophies, catchItem.trophy] : prev.trophies;
            return addSkillXp({ ...prev, stash: nextStash, trophies }, 'Exploration', perfect ? 60 : 40);
          });
        }
        showToast(`Caught ${catchItem.name}! +${cr} CR & +${es} Essence${catchItem.trophy ? ' (Trophy!)' : ''}`);
      } else {
        showToast('Line pulled empty — try again in 8s.');
      }
    },
    [fishingSpotId, isCitadel, saveData.backpackTier, saveData.equippedArmor, showToast, updateSave],
  );

  const handleCookMeal = useCallback(
    (recipe: RecipeDef, eatNow: boolean) => {
      const ok =
        isCitadel ||
        Object.entries(recipe.inputs).every(
          ([mat, need]) => (saveData.stash[mat as MaterialId] ?? 0) >= (need ?? 0),
        );
      if (!ok) {
        gameAudio.playErrorBuzz();
        return showToast('Not enough ingredients!');
      }
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        if (!isCitadel) {
          for (const [mat, need] of Object.entries(recipe.inputs)) {
            nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0));
          }
        }
        const nextConsumables = { ...prev.consumables };
        if (!eatNow) {
          nextConsumables[recipe.id] = (nextConsumables[recipe.id] ?? 0) + 1;
        }
        return addSkillXp({ ...prev, stash: nextStash, consumables: nextConsumables }, 'Survival', 40);
      });
      if (eatNow) {
        consumeHealRef.current = {
          hp: recipe.healHp ?? 0,
          shield: recipe.healShield ?? 0,
          buff: recipe.buffType,
          buffSec: recipe.buffDuration,
        };
        if (cookingSpotId) sideActivityCdRef.current = { id: cookingSpotId, sec: 20 };
        setCookingSpotId(null);
        gameAudio.playPowerupChime();
        showToast(`Ate ${recipe.name}! Field buff active!`);
      } else {
        gameAudio.playConfirmSelect();
        showToast(`Packed ${recipe.name} for [H] quick-use!`);
      }
    },
    [cookingSpotId, isCitadel, saveData.stash, showToast, updateSave],
  );

  const handlePassiveCredits = useCallback(
    (amt: number) => {
      updateSave((prev) => ({ ...prev, credits: prev.credits + amt }));
      showToast(`Solar Array +${amt} CR & Shield`);
    },
    [showToast, updateSave],
  );

  const handleRaidFinished = useCallback((stats: RaidStats) => {
    const bag = raidBagRef.current;
    const pocket = saveData.safePocket ?? [];
    const perks = computeTrophyPerks(saveData.trophies);

    if (stats.extracted) {
      let contractBonus = 0; let contractName: string | null = null;
      if (activeContract) {
        const hit =
          (activeContract.objectiveType === 'kills' && stats.kills >= activeContract.target) ||
          (activeContract.objectiveType === 'harvest' && stats.nodesHarvested >= activeContract.target) ||
          (activeContract.objectiveType === 'loot' && stats.lootValue >= activeContract.target) ||
          (activeContract.objectiveType === 'hack' && stats.vaultsHacked >= activeContract.target) ||
          (activeContract.objectiveType === 'build' && (stats.buildsPlaced ?? 0) >= activeContract.target) ||
          (activeContract.objectiveType === 'extract' && stats.extracted) ||
          (activeContract.objectiveType === 'boss' && stats.bossDefeated);
        if (hit) { contractBonus = activeContract.rewardCredits; contractName = activeContract.title; }
      }
      const armorExtractBonus = computeArmorStats(saveData.equippedArmor).extractMultBonus;
      const multRes = computeExtractionMultiplier({
        heatLevel: stats.peakHeat ?? 1,
        timeInRaid: stats.timeInRaid,
        bossDefeated: stats.bossDefeated,
        contractDone: Boolean(contractName),
        extractType: stats.extractType ?? 'loud',
        fortified: Boolean(stats.fortifiedExtract),
        relicCount: bag.relics.length,
      });
      const effExtractMult = Number(Math.min(2.5, multRes.total + armorExtractBonus).toFixed(2));
      const effBreakdown = armorExtractBonus > 0
        ? [...multRes.breakdown, { label: 'Chrono-Aegis 3pc', mult: armorExtractBonus }]
        : multRes.breakdown;
      const relicsValue = bag.relics.reduce((s, r) => s + r.value, 0);
      const bankedCredits = Math.round((bag.credits + relicsValue + 180) * effExtractMult) + contractBonus;
      const bankedValue = Math.round((bag.totalValue + getSafePocketValue(pocket)) * effExtractMult);
      const activeWpn = WEAPONS.find((w) => w.id === saveData.equippedWeaponId);
      const soulXpMult = activeWpn ? getEnchantModifiers(activeWpn.id, saveData, activeWpn.infusions).soulboundXpMult : 1;
      const bonusXp = Math.round((160 + bag.relics.length * 90 + (stats.peakHeat ?? 1) * 45) * perks.xpMult * soulXpMult);
      const finalStats: RaidStats = {
        ...stats,
        contractCompleted: contractName,
        extractMultiplier: effExtractMult,
        multiplierBreakdown: effBreakdown,
        bankedCredits,
        bankedValue,
        bankedMaterials: { ...bag.materials },
        relicsExtracted: bag.relics.length,
        bonusXp,
        newTrophies: [...newTrophiesRef.current],
      };
      finalStats.grade = computeGrade(finalStats);
      setLastSummary(finalStats);

      // Collect extracted Trophy Relic unlocks from BOTH Raid Bag & Safe Pocket!
      const extractedTrophies: string[] = [];
      for (const r of bag.relics) {
        if (r.trophy && !saveData.trophies.includes(r.trophy) && !extractedTrophies.includes(r.trophy)) {
          extractedTrophies.push(r.trophy);
        }
      }
      for (const pk of pocket) {
        if (pk.relic?.trophy && !saveData.trophies.includes(pk.relic.trophy) && !extractedTrophies.includes(pk.relic.trophy)) {
          extractedTrophies.push(pk.relic.trophy);
        }
      }
      if (extractedTrophies.length > 0) {
        finalStats.newTrophies = Array.from(new Set([...(finalStats.newTrophies ?? []), ...extractedTrophies]));
        setLastSummary({ ...finalStats });
      }
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [m, amt] of bagMaterialEntries(bag)) {
          nextStash[m] = (nextStash[m] ?? 0) + amt;
        }
        for (const pk of prev.safePocket ?? []) {
          if (pk.kind === 'material' && pk.material) nextStash[pk.material] = (nextStash[pk.material] ?? 0) + pk.amount;
        }
        const mergedTrophies = Array.from(new Set([...prev.trophies, ...extractedTrophies]));
        let next = addSkillXp(
          {
            ...prev,
            credits: prev.credits + bankedCredits,
            essence: prev.essence + bag.essence + 8 + bag.relics.length * 6,
            stash: nextStash,
            trophies: mergedTrophies,
            safePocket: [],
            totalExtractions: prev.totalExtractions + 1,
            bestExtractValue: Math.max(prev.bestExtractValue, bankedValue),
            factionRep: activeContract && contractName
              ? { ...prev.factionRep, [activeContract.faction]: (prev.factionRep[activeContract.faction] ?? 0) + activeContract.rewardRep + bag.relics.length * 10 }
              : prev.factionRep,
          },
          'Exploration',
          bonusXp,
        );
        next = addSkillXp(next, 'Survival', Math.round(bonusXp * 0.5));
        return next;
      });
      const cleared = createEmptyRaidBag();
      raidBagRef.current = cleared;
      setRaidBag(cleared);
      setGameState((prev) => ({ ...prev, status: 'VICTORY', score: prev.score + 500 + contractBonus + Math.round(bankedCredits * 0.5) }));
    } else {
      // DEATH: drop uninsured Raid Bag, keep Safe Pocket + insured weapon + Citadel progress!
      const savedPocketVal = getSafePocketValue(pocket);
      const savedSnap = [...pocket];
      const finalStats: RaidStats = {
        ...stats,
        lostBagValue: bag.totalValue,
        lostCredits: bag.credits,
        lostMaterials: { ...bag.materials },
        savedPocketValue: savedPocketVal,
        savedItems: savedSnap,
        newTrophies: [...newTrophiesRef.current],
      };
      finalStats.grade = 'C';
      setLastSummary(finalStats);
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        let pocketCredits = 0;
        const pocketTrophies: string[] = [];
        for (const pk of prev.safePocket ?? []) {
          if (pk.kind === 'material' && pk.material) nextStash[pk.material] = (nextStash[pk.material] ?? 0) + pk.amount;
          else if (pk.kind === 'credits') pocketCredits += pk.amount;
          else if (pk.kind === 'relic') {
            pocketCredits += pk.value;
            if (pk.relic?.trophy) pocketTrophies.push(pk.relic.trophy);
          }
        }
        return {
          ...prev,
          credits: prev.credits + pocketCredits,
          stash: nextStash,
          trophies: Array.from(new Set([...prev.trophies, ...pocketTrophies])),
          safePocket: [],
        };
      });
      const cleared = createEmptyRaidBag();
      raidBagRef.current = cleared;
      setRaidBag(cleared);
      setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }));
    }
  }, [activeContract, saveData.equippedArmor, saveData.equippedWeaponId, saveData.safePocket, saveData.trophies, updateSave]);

  const handleToggleBuildMode = useCallback(() => {
    sharedInputRef.current.pointer.down = false;
    sharedInputRef.current.pointer.pendingFire = false;
    sharedInputRef.current.pointer.rightDown = false;
    setBuildMode((v) => {
      if (v) setBuildSubTool('place');
      return !v;
    });
  }, []);
  const handleOpenInv = useCallback(() => setInvOpen((v) => !v), []);
  const handleOpenHub = useCallback(() => { setHubTab('sectors'); setHubOpen(true); }, []);
  const handleOpenMenu = useCallback(() => setIsGameMenuOpen(true), []);
  const handleTriggerAbility = useCallback((slot: AbilitySlot) => {
    const canvas = document.querySelector('canvas');
    if (canvas) canvas.dispatchEvent(new CustomEvent('riftbound-ability', { detail: slot }));
  }, []);
  const handleSpawnPrefab = useCallback((prefabId: string) => {
    const pf = OUTPOST_PREFABS.find((p) => p.id === prefabId);
    if (!pf) return;
    prefabQueueRef.current = {
      name: pf.name,
      pieces: pf.pieces,
      cost: pf.cost,
      theme: selectedBuildTheme,
    };
  }, [selectedBuildTheme]);

  const moveMatToSafePocket = useCallback((mat: MaterialId) => {
    const maxSlots = getSafePocketSlots(saveData.safePocketTier ?? 1);
    if ((saveData.safePocket?.length ?? 0) >= maxSlots) {
      gameAudio.playErrorBuzz();
      return showToast('Safe Pocket full! Upgrade in Citadel Hub.');
    }
    const amt = raidBagRef.current.materials[mat] ?? 0;
    if (amt <= 0) return;
    const val = (MATERIAL_LIST.find((m) => m.id === mat)?.value ?? 20) * amt;
    const item: SafePocketItem = { id: `sp_${mat}_${Date.now()}`, kind: 'material', material: mat, label: `${mat} x${amt}`, amount: amt, value: val, rarity: MATERIAL_LIST.find((m) => m.id === mat)?.rarity ?? 'Common' };
    setRaidBag((prev) => {
      const nextMats = { ...prev.materials };
      delete nextMats[mat];
      const next: RaidBagState = { ...prev, materials: nextMats };
      next.totalValue = computeBagValue(next);
      raidBagRef.current = next;
      return next;
    });
    updateSave((prev) => ({ ...prev, safePocket: [...(prev.safePocket ?? []), item] }));
    eventBus.emit('inventory:transfer', { srcId: 'raid_bag', dstId: 'safe_pocket', itemId: mat, qty: amt, overflow: 0 });
    gameAudio.playConfirmSelect();
    showToast(`Protected ${item.label} in Safe Pocket!`);
  }, [saveData.safePocket, saveData.safePocketTier, showToast, updateSave]);

  const moveRelicToSafePocket = useCallback((relic: RaidRelicItem) => {
    const maxSlots = getSafePocketSlots(saveData.safePocketTier ?? 1);
    if ((saveData.safePocket?.length ?? 0) >= maxSlots) {
      gameAudio.playErrorBuzz();
      return showToast('Safe Pocket full!');
    }
    const item: SafePocketItem = { id: `sp_${relic.id}`, kind: 'relic', label: relic.name, amount: 1, value: relic.value, rarity: relic.rarity, relic };
    setRaidBag((prev) => {
      const next: RaidBagState = { ...prev, relics: prev.relics.filter((r) => r.id !== relic.id) };
      next.totalValue = computeBagValue(next);
      raidBagRef.current = next;
      return next;
    });
    updateSave((prev) => ({ ...prev, safePocket: [...(prev.safePocket ?? []), item] }));
    eventBus.emit('inventory:transfer', { srcId: 'raid_bag', dstId: 'safe_pocket', itemId: relic.name, qty: 1, overflow: 0 });
    gameAudio.playConfirmSelect();
    showToast(`Protected ${relic.name} in Safe Pocket!`);
  }, [saveData.safePocket, saveData.safePocketTier, showToast, updateSave]);

  const handleUpgradeBackpack = useCallback(() => {
    const next = BACKPACK_TIERS.find((t) => t.tier === (saveData.backpackTier ?? 1) + 1);
    if (!next) return;
    const ok = saveData.credits >= next.credits && Object.entries(next.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
    if (!ok) { gameAudio.playErrorBuzz(); return showToast('Missing Credits or materials!'); }
    updateSave((prev) => {
      const ns = { ...prev.stash };
      for (const [m, n] of Object.entries(next.mats)) ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
      return { ...prev, credits: prev.credits - next.credits, stash: ns, backpackTier: next.tier };
    });
    eventBus.emit('progression:unlocked', { nodeId: `bp_${next.tier}`, kind: 'upgrade', title: `Backpack Lv.${next.tier}: ${next.label}`, tier: next.tier });
    gameAudio.playLevelUpStinger();
    showToast(`Upgraded Backpack to Lv.${next.tier} (${next.slots} slots)!`);
  }, [saveData.backpackTier, saveData.credits, saveData.stash, showToast, updateSave]);

  const handleUpgradeSafePocket = useCallback(() => {
    const next = SAFE_POCKET_TIERS.find((t) => t.tier === (saveData.safePocketTier ?? 1) + 1);
    if (!next) return;
    const ok = saveData.credits >= next.credits && Object.entries(next.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
    if (!ok) { gameAudio.playErrorBuzz(); return showToast('Missing Credits or materials!'); }
    updateSave((prev) => {
      const ns = { ...prev.stash };
      for (const [m, n] of Object.entries(next.mats)) ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
      return { ...prev, credits: prev.credits - next.credits, stash: ns, safePocketTier: next.tier };
    });
    eventBus.emit('progression:unlocked', { nodeId: `sp_${next.tier}`, kind: 'upgrade', title: `Safe Pocket Lv.${next.tier}: ${next.label}`, tier: next.tier });
    gameAudio.playLevelUpStinger();
    showToast(`Upgraded Safe Pocket to Lv.${next.tier} (${next.slots} slots)!`);
  }, [saveData.safePocketTier, saveData.credits, saveData.stash, showToast, updateSave]);

  const handleUpgradeTool = useCallback(() => {
    const spec = getToolUpgradeSpec(saveData.toolTier ?? 1);
    if (!spec) return;
    const ok = saveData.credits >= spec.credits && Object.entries(spec.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
    if (!ok) { gameAudio.playErrorBuzz(); return showToast('Missing Credits or materials for Multitool!'); }
    updateSave((prev) => {
      const ns = { ...prev.stash };
      for (const [m, n] of Object.entries(spec.mats)) ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
      return { ...prev, credits: prev.credits - spec.credits, stash: ns, toolTier: spec.toTier };
    });
    eventBus.emit('progression:unlocked', { nodeId: `tool_${spec.toTier}`, kind: 'upgrade', title: `Multitool T${spec.toTier}: ${spec.name}`, tier: spec.toTier });
    gameAudio.playLevelUpStinger();
    showToast(`Upgraded Multitool to T${spec.toTier}: ${spec.name}!`);
  }, [saveData.toolTier, saveData.credits, saveData.stash, showToast, updateSave]);

  const handleQuickBuyGoal = useCallback((goalId: string) => {
    if (goalId.startsWith('bp_')) return handleUpgradeBackpack();
    if (goalId.startsWith('sp_')) return handleUpgradeSafePocket();
    if (goalId.startsWith('tool_')) return handleUpgradeTool();
    if (goalId.startsWith('wpn_')) {
      const w = WEAPONS.find((x) => `wpn_${x.id}` === goalId);
      if (w && saveData.credits >= w.cost) {
        updateSave((prev) => ({ ...prev, credits: prev.credits - w.cost, unlockedWeapons: [...prev.unlockedWeapons, w.id], equippedWeaponId: w.id }));
        eventBus.emit('progression:unlocked', { nodeId: goalId, kind: 'goal', title: w.name });
        gameAudio.playLevelUpStinger(); showToast(`Unlocked ${w.name}!`);
      }
    } else if (goalId.startsWith('ab_')) {
      const ab = ABILITIES.find((x) => `ab_${x.id}` === goalId);
      if (ab && saveData.credits >= ab.unlockCost) {
        updateSave((prev) => ({ ...prev, credits: prev.credits - ab.unlockCost, unlockedAbilities: [...prev.unlockedAbilities, ab.id], equippedAbilities: { ...prev.equippedAbilities, [ab.slot]: ab.id } }));
        eventBus.emit('progression:unlocked', { nodeId: goalId, kind: 'goal', title: ab.name });
        gameAudio.playLevelUpStinger(); showToast(`Unlocked ${ab.name}!`);
      }
    }
  }, [handleUpgradeBackpack, handleUpgradeSafePocket, handleUpgradeTool, saveData.credits, showToast, updateSave]);

  const craftRecipe = (recipeId: string) => {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return;
    if (!Object.entries(r.inputs).every(([mat, need]) => (saveData.stash[mat as MaterialId] ?? 0) >= (need ?? 0))) {
      gameAudio.playErrorBuzz(); return showToast('Insufficient materials!');
    }
    updateSave((prev) => {
      const nextStash = { ...prev.stash };
      for (const [mat, need] of Object.entries(r.inputs)) nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0));
      if (r.materialGain) for (const [mat, gain] of Object.entries(r.materialGain)) nextStash[mat as MaterialId] = (nextStash[mat as MaterialId] ?? 0) + (gain ?? 0);
      const nextConsumables = { ...prev.consumables };
      if (r.category === 'consumable' || r.category === 'meal') nextConsumables[r.id] = (nextConsumables[r.id] ?? 0) + 1;
      const nextWeapons = r.weaponId && !prev.unlockedWeapons.includes(r.weaponId) ? [...prev.unlockedWeapons, r.weaponId] : prev.unlockedWeapons;
      const nextInfusions = { ...prev.weaponInfusions };
      const nextEnchLevels = { ...(prev.weaponEnchantLevels ?? {}) };
      if (r.infusionId) {
        const cur = nextInfusions[prev.equippedWeaponId] ?? [];
        if (!cur.includes(r.infusionId)) nextInfusions[prev.equippedWeaponId] = [...cur, r.infusionId];
        const curLvMap = { ...(nextEnchLevels[prev.equippedWeaponId] ?? {}) };
        if (!curLvMap[r.infusionId]) curLvMap[r.infusionId] = 1;
        nextEnchLevels[prev.equippedWeaponId] = curLvMap;
      }
      return addSkillXp({ ...prev, stash: nextStash, consumables: nextConsumables, unlockedWeapons: nextWeapons, weaponInfusions: nextInfusions, weaponEnchantLevels: nextEnchLevels }, 'Crafting', 55);
    });
    for (const [mat, need] of Object.entries(r.inputs)) {
      if (need) eventBus.emit('inventory:remove', { containerId: 'citadel_stash', itemId: mat, qty: need });
    }
    if (r.category === 'consumable' || r.category === 'meal') {
      eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: r.id, qty: 1, overflow: 0 });
    }
    gameAudio.playPowerupChime(); showToast(`Crafted ${r.name}!`);
  };

  const handleGridCraft = useCallback(
    (recipe: ShapedGridRecipe, qty: number) => {
      const req = getRecipeIngredients(recipe);
      const sourcePool: Partial<Record<MaterialId, number>> = isCitadel
        ? saveData.stash
        : raidBagRef.current.materials;
      const maxCraft = getMaxCraftableCount(recipe, sourcePool);
      const count = Math.min(qty, maxCraft);
      if (count <= 0) {
        gameAudio.playErrorBuzz();
        showToast('Insufficient materials!');
        return;
      }

      const sourceId = isCitadel ? 'citadel_stash' : 'raid_bag';
      if (isCitadel) {
        updateSave((prev) => {
          const nextStash = { ...prev.stash };
          for (const [mat, need] of Object.entries(req)) {
            nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0) * count);
          }
          if (recipe.materialGain) {
            for (const [mat, gain] of Object.entries(recipe.materialGain)) {
              nextStash[mat as MaterialId] = (nextStash[mat as MaterialId] ?? 0) + (gain ?? 0) * count;
            }
          }
          const nextConsumables = { ...prev.consumables };
          if (recipe.consumableId) {
            nextConsumables[recipe.consumableId] = (nextConsumables[recipe.consumableId] ?? 0) + recipe.outputQty * count;
          }
          return addSkillXp(
            {
              ...prev,
              credits: prev.credits + (recipe.bonusCredits ?? 0) * count,
              essence: prev.essence + (recipe.bonusEssence ?? 0) * count,
              stash: nextStash,
              consumables: nextConsumables,
            },
            'Crafting',
            recipe.xp * count,
          );
        });
      } else {
        // In-raid crafting spends from Raid Bag & deposits material gains into Raid Bag!
        let nextBag = {
          ...raidBagRef.current,
          materials: { ...raidBagRef.current.materials },
        };
        for (const [mat, need] of Object.entries(req)) {
          const mId = mat as MaterialId;
          const rem = Math.max(0, (nextBag.materials[mId] ?? 0) - (need ?? 0) * count);
          if (rem > 0) nextBag.materials[mId] = rem;
          else delete nextBag.materials[mId];
        }
        nextBag.totalValue = computeBagValue(nextBag);
        const overflowToStash: Partial<Record<MaterialId, number>> = {};
        let overflowCount = 0;
        if (recipe.materialGain) {
          const maxSlots = getBackpackSlots(saveData.backpackTier ?? 1) + computeArmorStats(saveData.equippedArmor).bonusBagSlots + cargoBonusSlotsRef.current;
          for (const [mat, gain] of Object.entries(recipe.materialGain)) {
            const gQty = (gain ?? 0) * count;
            if (gQty <= 0) continue;
            const added = addMaterialToBag(nextBag, mat as MaterialId, gQty, maxSlots);
            nextBag = added.bag;
            if (added.accepted) {
              eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: mat, qty: gQty, overflow: 0 });
            } else {
              overflowToStash[mat as MaterialId] = (overflowToStash[mat as MaterialId] ?? 0) + gQty;
              overflowCount += gQty;
              eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: mat, qty: gQty, overflow: gQty });
            }
          }
        }
        if (recipe.bonusCredits || recipe.bonusEssence) {
          nextBag = addCreditsToBag(nextBag, (recipe.bonusCredits ?? 0) * count, (recipe.bonusEssence ?? 0) * count);
        }
        raidBagRef.current = nextBag;
        setRaidBag(nextBag);

        updateSave((prev) => {
          const nextStash = { ...prev.stash };
          for (const [mat, amt] of Object.entries(overflowToStash)) {
            nextStash[mat as MaterialId] = (nextStash[mat as MaterialId] ?? 0) + (amt ?? 0);
          }
          const nextConsumables = { ...prev.consumables };
          if (recipe.consumableId) {
            nextConsumables[recipe.consumableId] = (nextConsumables[recipe.consumableId] ?? 0) + recipe.outputQty * count;
          }
          return addSkillXp({ ...prev, stash: nextStash, consumables: nextConsumables }, 'Crafting', recipe.xp * count);
        });
        for (const [mat, need] of Object.entries(req)) {
          if (need) eventBus.emit('inventory:remove', { containerId: sourceId, itemId: mat, qty: need * count });
        }
        if (recipe.consumableId && !recipe.materialGain) {
          eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: recipe.consumableId, qty: recipe.outputQty * count, overflow: 0 });
        }
        eventBus.emit('craft:complete', {
          recipeId: recipe.id,
          recipeName: recipe.name,
          station: recipe.gridSize === 3 ? 'Workbench 3x3' : 'Field 2x2',
          category: recipe.category,
          gridSize: recipe.gridSize,
          qty: count,
          source: 'raid',
        });
        gameAudio.playPowerupChime();
        showToast(
          overflowCount > 0
            ? `Crafted ${count}× ${recipe.name} (${overflowCount} sent to Stash)! (+${recipe.xp * count} XP)`
            : `Crafted ${count}× ${recipe.name}! (+${recipe.xp * count} XP)`,
        );
        return;
      }

      for (const [mat, need] of Object.entries(req)) {
        if (need) eventBus.emit('inventory:remove', { containerId: sourceId, itemId: mat, qty: need * count });
      }
      if (recipe.materialGain) {
        for (const [mat, gain] of Object.entries(recipe.materialGain)) {
          if (gain) eventBus.emit('inventory:add', { containerId: sourceId, itemId: mat, qty: gain * count, overflow: 0 });
        }
      } else if (recipe.consumableId) {
        eventBus.emit('inventory:add', { containerId: sourceId, itemId: recipe.consumableId, qty: recipe.outputQty * count, overflow: 0 });
      }
      eventBus.emit('craft:complete', {
        recipeId: recipe.id,
        recipeName: recipe.name,
        station: recipe.gridSize === 3 ? 'Workbench 3x3' : 'Field 2x2',
        category: recipe.category,
        gridSize: recipe.gridSize,
        qty: count,
        source: isCitadel ? 'citadel' : 'raid',
      });
      gameAudio.playPowerupChime();
      showToast(`Crafted ${count}× ${recipe.name}! (+${recipe.xp * count} XP)`);
    },
    [isCitadel, saveData.backpackTier, saveData.equippedArmor, saveData.stash, showToast, updateSave],
  );

  const handleAddFuel = useCallback(
    (fuelId: MaterialId) => {
      const avail = isCitadel ? (saveData.stash[fuelId] ?? 0) : (raidBagRef.current.materials[fuelId] ?? 0);
      if (avail <= 0) {
        gameAudio.playErrorBuzz();
        return showToast(`No ${fuelId} available for fuel!`);
      }
      const curSmelt = saveData.smelting ?? createEmptySmeltingState();
      const fuelRes = addFuelToFurnace(curSmelt, fuelId, Date.now());
      if (!fuelRes.ok || !fuelRes.fuel) return;

      if (isCitadel) {
        updateSave((prev) => ({
          ...prev,
          stash: { ...prev.stash, [fuelId]: Math.max(0, (prev.stash[fuelId] ?? 0) - 1) },
          smelting: fuelRes.state,
        }));
      } else {
        const nextBag = { ...raidBagRef.current, materials: { ...raidBagRef.current.materials } };
        const rem = Math.max(0, (nextBag.materials[fuelId] ?? 0) - 1);
        if (rem > 0) nextBag.materials[fuelId] = rem;
        else delete nextBag.materials[fuelId];
        nextBag.totalValue = computeBagValue(nextBag);
        raidBagRef.current = nextBag;
        setRaidBag(nextBag);
        updateSave((prev) => ({ ...prev, smelting: fuelRes.state }));
      }
      eventBus.emit('inventory:remove', { containerId: isCitadel ? 'citadel_stash' : 'raid_bag', itemId: fuelId, qty: 1 });
      eventBus.emit('smelt:fuel_added', { fuelId, burnSec: fuelRes.fuel.burnSec, speedMult: fuelRes.fuel.speedMult, highTemp: fuelRes.fuel.highTemp });
      gameAudio.playConfirmSelect();
      showToast(`Loaded ${fuelId} (${fuelRes.fuel.speedMult.toFixed(2)}× · ${fuelRes.fuel.burnSec}s)!`);
    },
    [isCitadel, saveData.smelting, saveData.stash, showToast, updateSave],
  );

  const handleQueueSmelt = useCallback(
    (recipe: SmeltRecipeDef, qty: number) => {
      const curSmelt = saveData.smelting ?? createEmptySmeltingState();
      const pool = isCitadel ? saveData.stash : raidBagRef.current.materials;
      const check = canQueueSmelt(curSmelt, recipe, pool, qty);
      if (!check.ok) {
        gameAudio.playErrorBuzz();
        return showToast(check.reason ?? 'Cannot queue smelt job');
      }
      const enq = enqueueSmeltJob(curSmelt, recipe, qty, Date.now());
      if (enq.queued <= 0) return;

      const sourceId = isCitadel ? 'citadel_stash' : 'raid_bag';
      if (isCitadel) {
        updateSave((prev) => {
          const nextStash = { ...prev.stash };
          for (const [mat, need] of Object.entries(recipe.inputs)) {
            nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0) * enq.queued);
          }
          return { ...prev, stash: nextStash, smelting: enq.state };
        });
      } else {
        const nextBag = { ...raidBagRef.current, materials: { ...raidBagRef.current.materials } };
        for (const [mat, need] of Object.entries(recipe.inputs)) {
          const mId = mat as MaterialId;
          const rem = Math.max(0, (nextBag.materials[mId] ?? 0) - (need ?? 0) * enq.queued);
          if (rem > 0) nextBag.materials[mId] = rem;
          else delete nextBag.materials[mId];
        }
        nextBag.totalValue = computeBagValue(nextBag);
        raidBagRef.current = nextBag;
        setRaidBag(nextBag);
        updateSave((prev) => ({ ...prev, smelting: enq.state }));
      }
      for (const [mat, need] of Object.entries(recipe.inputs)) {
        if (need) eventBus.emit('inventory:remove', { containerId: sourceId, itemId: mat, qty: need * enq.queued });
      }
      eventBus.emit('smelt:queued', { recipeId: recipe.id, recipeName: recipe.name, qty: enq.queued, fuelId: enq.state.activeFuelId, source: isCitadel ? 'citadel' : 'raid' });
      gameAudio.playCrispClick();
      showToast(`Queued ${enq.queued}× ${recipe.name}!`);
    },
    [isCitadel, saveData.smelting, saveData.stash, showToast, updateSave],
  );

  const handleClaimSmelt = useCallback(() => {
    const curSmelt = saveData.smelting ?? createEmptySmeltingState();
    const res = claimReadySmeltOutputs(curSmelt);
    if (res.claimedCount <= 0) return;

    const sourceId = isCitadel ? 'citadel_stash' : 'raid_bag';
    if (isCitadel) {
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [mat, amt] of Object.entries(res.materials)) {
          nextStash[mat as MaterialId] = (nextStash[mat as MaterialId] ?? 0) + (amt ?? 0);
        }
        const nextConsumables = { ...prev.consumables };
        for (const [id, amt] of Object.entries(res.ingots)) {
          nextConsumables[id] = (nextConsumables[id] ?? 0) + amt;
        }
        return addSkillXp({ ...prev, stash: nextStash, consumables: nextConsumables, smelting: res.state }, 'Crafting', res.totalXp);
      });
    } else {
      let nextBag = raidBagRef.current;
      const maxSlots = getBackpackSlots(saveData.backpackTier ?? 1) + computeArmorStats(saveData.equippedArmor).bonusBagSlots + cargoBonusSlotsRef.current;
      const overflowToStash: Partial<Record<MaterialId, number>> = {};
      let overflowCount = 0;
      for (const [mat, amt] of Object.entries(res.materials)) {
        if (!amt) continue;
        const addRes = addMaterialToBag(nextBag, mat as MaterialId, amt, maxSlots);
        nextBag = addRes.bag;
        if (addRes.accepted) {
          eventBus.emit('inventory:add', { containerId: 'raid_bag', itemId: mat, qty: amt, overflow: 0 });
        } else {
          overflowToStash[mat as MaterialId] = (overflowToStash[mat as MaterialId] ?? 0) + amt;
          overflowCount += amt;
          eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: mat, qty: amt, overflow: amt });
        }
      }
      raidBagRef.current = nextBag;
      setRaidBag(nextBag);
      updateSave((prev) => {
        const nextStash = { ...prev.stash };
        for (const [mat, amt] of Object.entries(overflowToStash)) {
          nextStash[mat as MaterialId] = (nextStash[mat as MaterialId] ?? 0) + (amt ?? 0);
        }
        const nextConsumables = { ...prev.consumables };
        for (const [id, amt] of Object.entries(res.ingots)) {
          nextConsumables[id] = (nextConsumables[id] ?? 0) + amt;
        }
        return addSkillXp({ ...prev, stash: nextStash, consumables: nextConsumables, smelting: res.state }, 'Crafting', res.totalXp);
      });
      for (const [id, qty] of Object.entries(res.ingots)) {
        eventBus.emit('inventory:add', { containerId: 'citadel_stash', itemId: id, qty, overflow: 0 });
      }
      eventBus.emit('smelt:claimed', { totalItems: res.totalItems, items: res.allOutputs, source: 'raid', xp: res.totalXp });
      gameAudio.playLevelUpStinger();
      showToast(
        overflowCount > 0
          ? `Claimed ${res.totalItems} item(s) (${overflowCount} sent to Stash)! (+${res.totalXp} XP)`
          : `Claimed ${res.totalItems} refined item(s)! (+${res.totalXp} XP)`,
      );
      return;
    }
    for (const [id, qty] of Object.entries(res.allOutputs)) {
      eventBus.emit('inventory:add', { containerId: sourceId, itemId: id, qty, overflow: 0 });
    }
    eventBus.emit('smelt:claimed', { totalItems: res.totalItems, items: res.allOutputs, source: 'citadel', xp: res.totalXp });
    gameAudio.playLevelUpStinger();
    showToast(`Claimed ${res.totalItems} refined item(s)! (+${res.totalXp} XP)`);
  }, [isCitadel, saveData.backpackTier, saveData.equippedArmor, saveData.smelting, showToast, updateSave]);

  const handleWeaponWearFlush = useCallback(
    (wearMap: Record<string, WeaponDurabilityEntry>) => {
      updateSave((prev) => ({
        ...prev,
        weaponDurability: { ...(prev.weaponDurability ?? {}), ...wearMap },
      }));
    },
    [updateSave],
  );

  const handleRepairWeapon = useCallback(
    (weaponId: string) => {
      const w = WEAPONS.find((x) => x.id === weaponId);
      if (!w) return;
      const cur = ensureWeaponDurability(saveData.weaponDurability?.[w.id], w.rarity);
      const rc = repairWeaponCost(cur, w.rarity);
      if (rc.missing <= 0) return;
      const ok =
        saveData.credits >= rc.credits &&
        Object.entries(rc.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
      if (!ok) {
        gameAudio.playErrorBuzz();
        return showToast('Missing Credits or repair materials!');
      }
      const nextEntry = applyRepair(cur, w.rarity);
      updateSave((prev) => {
        const ns = { ...prev.stash };
        for (const [m, n] of Object.entries(rc.mats)) {
          ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
        }
        return {
          ...prev,
          credits: prev.credits - rc.credits,
          stash: ns,
          weaponDurability: { ...(prev.weaponDurability ?? {}), [w.id]: nextEntry },
        };
      });
      eventBus.emit('anvil:repair', { weaponId: w.id, amount: rc.missing, costCredits: rc.credits });
      combatAudio.playAnvilStrike(false);
      showToast(`Repaired ${w.name} to 100%!`);
    },
    [saveData.credits, saveData.stash, saveData.weaponDurability, showToast, updateSave],
  );

  const handleRepairAllWeapons = useCallback(() => {
    const owned = WEAPONS.filter((w) => saveData.unlockedWeapons.includes(w.id));
    const bulk = repairAllCost(saveData.weaponDurability, owned);
    if (bulk.damagedCount <= 0) return;
    const ok =
      saveData.credits >= bulk.credits &&
      Object.entries(bulk.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
    if (!ok) {
      gameAudio.playErrorBuzz();
      return showToast('Missing Credits or materials to repair all!');
    }
    updateSave((prev) => {
      const ns = { ...prev.stash };
      for (const [m, n] of Object.entries(bulk.mats)) {
        ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
      }
      const nextDur = { ...(prev.weaponDurability ?? {}) };
      for (const id of bulk.weaponIds) {
        const w = WEAPONS.find((x) => x.id === id);
        if (w) nextDur[id] = applyRepair(nextDur[id], w.rarity);
      }
      return {
        ...prev,
        credits: prev.credits - bulk.credits,
        stash: ns,
        weaponDurability: nextDur,
      };
    });
    eventBus.emit('anvil:repair', { weaponId: 'ALL', amount: bulk.damagedCount, costCredits: bulk.credits, bulk: true });
    combatAudio.playAnvilStrike(false);
    showToast(`Repaired ${bulk.damagedCount} weapon(s) to 100%!`);
  }, [saveData.credits, saveData.stash, saveData.unlockedWeapons, saveData.weaponDurability, showToast, updateSave]);

  const handleTemperWeapon = useCallback(
    (weaponId: string, useRawFallback: boolean) => {
      const w = WEAPONS.find((x) => x.id === weaponId);
      if (!w) return;
      const cur = ensureWeaponDurability(saveData.weaponDurability?.[w.id], w.rarity);
      const spec = getTemperUpgradeSpec(cur.temper, w.rarity);
      if (!spec) return showToast(`${w.name} is already Masterwork [+5]!`);
      if (saveData.credits < spec.credits) {
        gameAudio.playErrorBuzz();
        return showToast(`Need ${spec.credits} CR to temper!`);
      }
      if (useRawFallback) {
        const okRaw = Object.entries(spec.rawFallback).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0));
        if (!okRaw) {
          gameAudio.playErrorBuzz();
          return showToast('Missing raw ores for fallback temper!');
        }
      } else {
        const okIngot = Object.entries(spec.ingots).every(([id, n]) => (saveData.consumables[id] ?? 0) >= n);
        if (!okIngot) {
          gameAudio.playErrorBuzz();
          return showToast('Missing Blast Furnace alloys — smelt them or use Raw Ore!');
        }
      }
      const nextEntry = applyTemper(cur, w.rarity);
      updateSave((prev) => {
        const ns = { ...prev.stash };
        const nc = { ...prev.consumables };
        if (useRawFallback) {
          for (const [m, n] of Object.entries(spec.rawFallback)) {
            ns[m as MaterialId] = Math.max(0, (ns[m as MaterialId] ?? 0) - (n ?? 0));
          }
        } else {
          for (const [id, n] of Object.entries(spec.ingots)) {
            nc[id] = Math.max(0, (nc[id] ?? 0) - n);
          }
        }
        return addSkillXp(
          {
            ...prev,
            credits: prev.credits - spec.credits,
            stash: ns,
            consumables: nc,
            weaponDurability: { ...(prev.weaponDurability ?? {}), [w.id]: nextEntry },
          },
          'Crafting',
          75 + spec.toTier * 20,
        );
      });
      eventBus.emit('anvil:temper', { weaponId: w.id, fromTier: spec.fromTier, toTier: spec.toTier, credits: spec.credits });
      combatAudio.playAnvilStrike(true);
      showToast(`Tempered ${w.name} to [+${spec.toTier}]!`);
    },
    [saveData.consumables, saveData.credits, saveData.stash, saveData.weaponDurability, showToast, updateSave],
  );

  const handleQueueBrew = useCallback(
    (potion: PotionDef, qty: number, concentrated: boolean) => {
      const curBrew = saveData.brewing ?? createEmptyBrewingState();
      const pool = isCitadel ? saveData.stash : raidBagRef.current.materials;
      const check = canQueueBrew(curBrew, potion, pool, qty, concentrated);
      if (!check.ok) {
        gameAudio.playErrorBuzz();
        return showToast(check.reason ?? 'Cannot queue brew batch');
      }
      const enq = enqueueBrewJob(curBrew, potion, qty, concentrated, Date.now());
      if (enq.queued <= 0) return;

      const cost = getBrewRecipeCost(potion, concentrated);
      const sourceId = isCitadel ? 'citadel_stash' : 'raid_bag';
      if (isCitadel) {
        updateSave((prev) => {
          const nextStash = { ...prev.stash };
          for (const [mat, need] of Object.entries(cost)) {
            nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0) * enq.queued);
          }
          return { ...prev, stash: nextStash, brewing: enq.state };
        });
      } else {
        const nextBag = { ...raidBagRef.current, materials: { ...raidBagRef.current.materials } };
        for (const [mat, need] of Object.entries(cost)) {
          const mId = mat as MaterialId;
          const rem = Math.max(0, (nextBag.materials[mId] ?? 0) - (need ?? 0) * enq.queued);
          if (rem > 0) nextBag.materials[mId] = rem;
          else delete nextBag.materials[mId];
        }
        nextBag.totalValue = computeBagValue(nextBag);
        raidBagRef.current = nextBag;
        setRaidBag(nextBag);
        updateSave((prev) => ({ ...prev, brewing: enq.state }));
      }
      for (const [mat, need] of Object.entries(cost)) {
        if (need) eventBus.emit('inventory:remove', { containerId: sourceId, itemId: mat, qty: need * enq.queued });
      }
      eventBus.emit('brew:queued', {
        recipeId: potion.id,
        potionName: potion.name,
        qty: enq.queued,
        concentrated,
        source: isCitadel ? 'citadel' : 'raid',
      });
      combatAudio.playBrewingClink(false);
      showToast(`Brewing ${enq.queued}× ${potion.name}${concentrated ? ' (II)' : ''}!`);
    },
    [isCitadel, saveData.brewing, saveData.stash, showToast, updateSave],
  );

  const handleClaimBrew = useCallback(() => {
    const curBrew = saveData.brewing ?? createEmptyBrewingState();
    const res = claimReadyBrewOutputs(curBrew);
    if (res.claimedCount <= 0) return;

    const sourceId = isCitadel ? 'citadel_stash' : 'raid_bag';
    updateSave((prev) => {
      const nextConsumables = { ...prev.consumables };
      for (const [id, amt] of Object.entries(res.items)) {
        nextConsumables[id] = (nextConsumables[id] ?? 0) + amt;
      }
      return addSkillXp({ ...prev, consumables: nextConsumables, brewing: res.state }, 'Crafting', res.totalXp);
    });
    for (const [id, qty] of Object.entries(res.items)) {
      eventBus.emit('inventory:add', { containerId: sourceId, itemId: id, qty, overflow: 0 });
    }
    eventBus.emit('brew:claimed', {
      totalItems: res.totalItems,
      items: res.items,
      source: isCitadel ? 'citadel' : 'raid',
      xp: res.totalXp,
    });
    combatAudio.playBrewingClink(true);
    showToast(`Claimed ${res.totalItems} brewed elixir(s)! (+${res.totalXp} XP)`);
  }, [isCitadel, saveData.brewing, showToast, updateSave]);

  const handleDrinkPotion = useCallback(
    (potionId: string, concentrated: boolean) => {
      const key = getPotionConsumableKey(potionId, concentrated);
      applyConsumable(key);
    },
    [applyConsumable],
  );

  const handleApplyEnchantOffer = useCallback(
    (weaponId: string, offer: EnchantOffer) => {
      const w = WEAPONS.find((x) => x.id === weaponId);
      if (!w) return;
      const res = applyEnchantOffer(saveData, w, offer);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot apply enchantment');
      }
      updateSave(() => addSkillXp(res.save, 'Crafting', 65 + (res.appliedLevel ?? 1) * 20));
      eventBus.emit('enchant:applied', {
        weaponId: w.id,
        infusionId: offer.primaryId,
        level: res.appliedLevel ?? offer.primaryLevel,
        bonusInfusion: res.bonusId,
        essenceCost: offer.cost.essence,
        tier: offer.tierId,
      });
      combatAudio.playArcaneChime('apply');
      showToast(
        `Enchanted ${w.name}: ${offer.primaryId} ${toRomanLevel(res.appliedLevel ?? offer.primaryLevel)}${res.bonusId ? ` + ${res.bonusId}!` : '!'}`,
      );
    },
    [saveData, showToast, updateSave],
  );

  const handleUpgradeEnchant = useCallback(
    (weaponId: string, infusionId: InfusionId) => {
      const w = WEAPONS.find((x) => x.id === weaponId);
      if (!w) return;
      const res = upgradeWeaponEnchant(saveData, w, infusionId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot upgrade enchantment');
      }
      const nextLv = res.appliedLevel ?? 2;
      const costEss = Math.max(0, saveData.essence - res.save.essence);
      updateSave(() => addSkillXp(res.save, 'Crafting', 80));
      eventBus.emit('enchant:upgraded', {
        weaponId: w.id,
        infusionId,
        fromLevel: nextLv - 1,
        toLevel: nextLv,
        essenceCost: costEss,
      });
      combatAudio.playArcaneChime('upgrade');
      showToast(`Upgraded ${infusionId} to ${toRomanLevel(nextLv)} on ${w.name}!`);
    },
    [saveData, showToast, updateSave],
  );

  const handleDisenchant = useCallback(
    (weaponId: string, infusionId: InfusionId) => {
      const w = WEAPONS.find((x) => x.id === weaponId);
      if (!w) return;
      const prevLv = getEnchantModifiers(w.id, saveData, w.infusions).active[infusionId] ?? 1;
      const res = disenchantWeaponEnchant(saveData, w, infusionId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot disenchant');
      }
      updateSave(() => res.save);
      eventBus.emit('enchant:disenchanted', {
        weaponId: w.id,
        infusionId,
        level: prevLv,
        refundEssence: res.refundEssence ?? 0,
      });
      combatAudio.playArcaneChime('disenchant');
      showToast(`Stripped ${infusionId} (+${res.refundEssence ?? 0} Essence refunded)`);
    },
    [saveData, showToast, updateSave],
  );

  const handleRerollEnchants = useCallback(
    (weaponId: string) => {
      if (saveData.essence < ESSENCE_REROLL_COST) {
        gameAudio.playErrorBuzz();
        return showToast(`Need ${ESSENCE_REROLL_COST} Rift Essence to reroll!`);
      }
      const nextRoll = (saveData.enchantRollCounts?.[weaponId] ?? 0) + 1;
      updateSave((prev) => ({
        ...prev,
        essence: Math.max(0, prev.essence - ESSENCE_REROLL_COST),
        enchantRollCounts: { ...(prev.enchantRollCounts ?? {}), [weaponId]: nextRoll },
      }));
      eventBus.emit('enchant:rerolled', { weaponId, rollCount: nextRoll, essenceCost: ESSENCE_REROLL_COST });
      combatAudio.playArcaneChime('reroll');
      showToast(`Rerolled Rift Altar offers (-${ESSENCE_REROLL_COST} Essence)`);
    },
    [saveData.enchantRollCounts, saveData.essence, showToast, updateSave],
  );

  const handleCraftArmor = useCallback(
    (pieceId: string) => {
      const res = craftArmorPiece(saveData, pieceId);
      if (!res.ok || !res.piece) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot craft armor piece');
      }
      updateSave(() => addSkillXp(res.save, 'Crafting', 70));
      eventBus.emit('armor:crafted', {
        pieceId: res.piece.id,
        setId: res.piece.setId,
        slot: res.piece.slot,
        name: res.piece.name,
        credits: res.piece.credits,
      });
      combatAudio.playFabricWeave('craft');
      showToast(`Crafted ${res.piece.name}!`);
    },
    [saveData, showToast, updateSave],
  );

  const handleEquipArmor = useCallback(
    (pieceId: string) => {
      const res = equipArmorPiece(saveData, pieceId);
      if (!res.ok || !res.piece) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot equip armor piece');
      }
      const nextStats = computeArmorStats(res.save.equippedArmor);
      updateSave(() => res.save);
      eventBus.emit('armor:equipped', {
        pieceId: res.piece.id,
        slot: res.piece.slot,
        setBonusActive: nextStats.activeSetBonus,
      });
      combatAudio.playFabricWeave('equip');
      showToast(
        nextStats.activeSetId === res.piece.setId
          ? `Equipped ${res.piece.name} — 3PC SET BONUS ACTIVE!`
          : `Equipped ${res.piece.name}`,
      );
    },
    [saveData, showToast, updateSave],
  );

  const handleUnequipArmor = useCallback(
    (slot: ArmorSlot) => {
      const nextSave = unequipArmorSlot(saveData, slot);
      updateSave(() => nextSave);
      eventBus.emit('armor:equipped', {
        pieceId: null,
        slot,
        setBonusActive: computeArmorStats(nextSave.equippedArmor).activeSetBonus,
      });
      combatAudio.playFabricWeave('unequip');
      showToast(`Removed ${slot.toUpperCase()} armor piece`);
    },
    [saveData, showToast, updateSave],
  );

  const handleCraftTechItem = useCallback(
    (itemId: string) => {
      const res = craftTechItem(saveData, itemId);
      if (!res.ok || !res.item) {
        gameAudio.playErrorBuzz();
        return showToast(res.reason ?? 'Cannot craft tech item');
      }
      updateSave(() => addSkillXp(res.save, 'Engineering', 65));
      eventBus.emit('drone:crafted', {
        itemId: res.item.id,
        name: res.item.name,
        kind: res.item.kind,
        credits: res.item.cost.credits,
      });
      combatAudio.playDroneServo('craft');
      showToast(`Fabricated ${res.item.name}!`);
    },
    [saveData, showToast, updateSave],
  );

  const handleDeployDrone = useCallback(
    (tierId: CollectorDroneTierId) => {
      if (isCitadel) {
        gameAudio.playErrorBuzz();
        return showToast('Collector Drones deploy inside Raid sectors!');
      }
      const owned = saveData.droneInventory?.[tierId] ?? 0;
      if (owned <= 0) {
        gameAudio.playErrorBuzz();
        return showToast('Craft a drone first at the Electronics Bench!');
      }
      if ((hudRef.current.activeDrones?.length ?? 0) >= 2) {
        gameAudio.playErrorBuzz();
        return showToast('Max 2 active collector drones deployed!');
      }
      droneDeployQueueRef.current = {
        tierId,
        onAccepted: () => {
          updateSave((prev) => consumeTechItem(prev, tierId).save);
        },
      };
      setElectronicsOpen(false);
      setInvOpen(false);
    },
    [isCitadel, saveData.droneInventory, showToast, updateSave],
  );

  const handleUseGadget = useCallback(
    (gadgetId: TechGadgetId) => {
      const def = getTechGadgetDef(gadgetId);
      if (!def) return;
      if (gadgetId === 'gadget_signal_flare') {
        if (isCitadel) {
          gameAudio.playErrorBuzz();
          return showToast('Signal Flare launches inside Raid sectors!');
        }
        const consumed = consumeTechItem(saveData, gadgetId);
        if (!consumed.ok) {
          gameAudio.playErrorBuzz();
          return showToast('Craft a Signal Flare first!');
        }
        updateSave(() => consumed.save);
        signalFlareQueueRef.current = true;
        eventBus.emit('gadget:used', { gadgetId, name: def.name, biomeId: selectedBiomeId });
        combatAudio.playExtractSiren();
        setElectronicsOpen(false);
        setInvOpen(false);
        showToast('Signal Flare fired — Supply Drop inbound!');
      }
    },
    [isCitadel, saveData, selectedBiomeId, showToast, updateSave],
  );

  const handleUseVaultKeycard = useCallback(() => {
    if (!hackingVaultId) return;
    const consumed = consumeTechItem(saveData, 'gadget_vault_keycard');
    if (!consumed.ok) {
      gameAudio.playErrorBuzz();
      return showToast('No Vault Bypass Keycard owned!');
    }
    updateSave(() => consumed.save);
    eventBus.emit('gadget:used', {
      gadgetId: 'gadget_vault_keycard',
      name: 'Vault Bypass Keycard',
      biomeId: selectedBiomeId,
    });
    vaultUnlockRef.current = hackingVaultId;
    setHackingVaultId(null);
    gameAudio.playLevelUpStinger();
    showToast('Vault bypassed instantly with Keycard!');
  }, [hackingVaultId, saveData, selectedBiomeId, showToast, updateSave]);

  const handleCodexOpenStation = useCallback(
    (target: CodexStationTarget) => {
      setCodexOpen(false);
      if (target === 'field_2x2') setCraftingGridMode('field');
      else if (target === 'workbench_3x3') setCraftingGridMode('workbench');
      else if (target === 'blast_furnace') setFurnaceOpen(true);
      else if (target === 'anvil_reforger') setAnvilOpen(true);
      else if (target === 'brewing_lab') setBrewingOpen(true);
      else if (target === 'arcane_table') setEnchantOpen(true);
      else if (target === 'loom_tailor') setLoomOpen(true);
      else if (target === 'electronics_bench') setElectronicsOpen(true);
      else if (target === 'cooking_pot') setCookingSpotId('citadel_fire');
    },
    [],
  );

  const armorStats = useMemo(() => computeArmorStats(saveData.equippedArmor), [saveData.equippedArmor]);

  const musicUrl = isCitadel ? AVAILABLE_MUSIC_TRACKS[2].url : activeBiome.index >= 9 ? AVAILABLE_MUSIC_TRACKS[1].url : AVAILABLE_MUSIC_TRACKS[0].url;
  const isMusicPlaying = ['PLAYING', 'PAUSED'].includes(gameState.status);
  const baseMusicVol = getConfig('defaultMusicVolume');
  const adaptiveMusicVol = Math.min(0.28, baseMusicVol * (isCitadel ? 0.85 : isOverlayBlocking ? 0.65 : 0.92 + musicIntensity * 0.55));
  const startBtnRef = useAutoFocus<HTMLButtonElement>(gameState.status === 'START' && !hubOpen);
  const ownedWeapons = useMemo(() => WEAPONS.filter((w) => saveData.unlockedWeapons.includes(w.id)), [saveData.unlockedWeapons]);
  const stashViewItems = useMemo(() => {
    const container = sortContainer(stashToContainer(saveData, 160), invSort);
    return filterContainer(container, invFilter);
  }, [saveData, invSort, invFilter]);

  return (
    <div className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#08101a] text-slate-100 select-none" style={{ fontFamily: THEME.fontFamily }}>
      <BackgroundMusic url={musicUrl} isPlaying={isMusicPlaying} isMuted={musicMuted} volume={adaptiveMusicVol} />

      {/* Full-viewport 3D Engine */}
      <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState} setGameState={setGameState} exitChat={exitChat} gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef} touchRef={touchRef} isPaused={isOverlayBlocking}
          assistEnabled={assistOn} perfTier={perfTier} mouseSensMult={mouseSensMult} dayNightEnabled={dayNightEnabled}
          biome={activeBiome} isCitadel={isCitadel} difficulty={difficulty} activeMutators={activeMutators}
          activeContract={activeContract} saveData={saveData} buildMode={buildMode} buildSubTool={buildSubTool}
          onSetBuildSubTool={setBuildSubTool}
          selectedBuildPiece={selectedBuildPiece} selectedBuildTheme={selectedBuildTheme} hotbarIndex={hotbarIndex}
          onHotbarChange={setHotbarIndex} onToggleBuildMode={handleToggleBuildMode} onBuildPlaced={handleBuildPlaced} onBuildRefund={handleBuildRefund} onBuildDoorToggle={handleBuildDoorToggle} onBuildUpgraded={handleBuildUpgraded}
          activeBlueprint={activeBlueprint} onBlueprintCaptured={handleBlueprintCaptured} onBlueprintStamped={handleBlueprintStamped} onOpenBlueprintModal={handleOpenBlueprintModal}
          onLootCollected={handleLootCollected} onEnemyKilled={handleEnemyKilled} onNodeHarvested={handleNodeHarvested}
          onPromptEvent={handlePromptEvent} onRaidFinished={handleRaidFinished}
          hudRef={hudRef} cargoBonusSlotsRef={cargoBonusSlotsRef} liveBuildsRef={liveBuildsRef} activeSeatIdRef={activeSeatIdRef} garageSyncRef={garageSyncRef} garageSyncVer={garageSyncVer} raidBagRef={raidBagRef} consumeHealRef={consumeHealRef} vaultUnlockRef={vaultUnlockRef} sideActivityCdRef={sideActivityCdRef}
          onPassiveCredits={handlePassiveCredits} onWeaponWearFlush={handleWeaponWearFlush} onSalvageReward={handleSalvageReward}
          droneDeployQueueRef={droneDeployQueueRef} signalFlareQueueRef={signalFlareQueueRef} prefabQueueRef={prefabQueueRef}
          raidStatsRef={raidStatsRef} playerPointerLockRef={playerPointerLockRef}
          diagnosticsRef={diagnosticsRef} diagnosticsOpenRef={diagnosticsOpenRef}
        />
      </div>

      {/* Modular Glassmorphic 14Hz HUD */}
      <HudLayer
        hudRef={hudRef} initialHud={INITIAL_HUD} isPlaying={gameState.status === 'PLAYING'} isOverlayBlocking={isOverlayBlocking}
        isCitadel={isCitadel} showTouchControls={showTouchControls} activeBiomeName={activeBiome.name}
        credits={saveData.credits} score={gameState.score} stash={saveData.stash} activeContract={activeContract}
        buildMode={buildMode} buildSubTool={buildSubTool} selectedBuildPiece={selectedBuildPiece} selectedBuildTheme={selectedBuildTheme}
        hotbarIndex={hotbarIndex} ownedWeapons={ownedWeapons} equippedAbilities={saveData.equippedAbilities}
        onSetBuildMode={handleToggleBuildMode} onSetBuildSubTool={setBuildSubTool} onSetBuildPiece={setSelectedBuildPiece}
        onSetBuildTheme={setSelectedBuildTheme} onSetHotbarIndex={setHotbarIndex} onSpawnPrefab={handleSpawnPrefab} onOpenBlueprints={handleOpenBlueprintModal} onOpenGarage={handleOpenGarage}
        onOpenInv={handleOpenInv} onOpenHub={handleOpenHub} onOpenMenu={handleOpenMenu}
        onTriggerAbility={handleTriggerAbility} toast={toast}
      />

      {/* Two-Thumb Touch Controls */}
      {showTouchControls && gameState.status === 'PLAYING' && !isOverlayBlocking && (
        <div className="fixed inset-0 z-30 pointer-events-none">
          <LookPad touch={touchRef} className="inset-0 left-[38%]" />
          <FloatingStick touch={touchRef} radius={getConfig('stickRadiusPx')} axis="xy"
            className="left-8 w-[calc(50%-40px)] max-w-[200px] h-[45%] max-h-[190px] min-h-[120px]"
            style={{ bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))' }} />
          <div className="absolute right-8 flex flex-wrap justify-end items-end gap-3 max-w-[calc(50%-40px)]"
            style={{ bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))' }}>
            <TapButton touch={touchRef} name="act" className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-cyan-200 bg-cyan-600/70 text-white text-[11px] font-black shrink-0 flex items-center justify-center">ACT</TapButton>
            <TapButton touch={touchRef} name="jump" className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-amber-200 bg-amber-600/70 text-white text-[11px] font-black shrink-0 flex items-center justify-center">JUMP</TapButton>
            <HoldButton touch={touchRef} name="fire" className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-rose-200 bg-rose-600/75 text-white text-xs font-black shrink-0 flex items-center justify-center">FIRE</HoldButton>
          </div>
        </div>
      )}

      {/* START SCREEN */}
      {gameState.status === 'START' && !autoStartPending && !hubOpen && !isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={40} backdropClassName="bg-[#040a14]/38">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#071120]/82 backdrop-blur-xl border border-sky-400/40 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            <div className="[@media(max-height:450px)]:hidden px-3 py-0.5 rounded-full bg-sky-500/18 border border-sky-400/40 text-[10px] font-extrabold tracking-[0.2em] text-sky-300 uppercase">
              Map 1 Vertical Slice · Home Citadel
            </div>
            <h1 className="text-4xl [@media(max-height:450px)]:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-white to-amber-300 text-center leading-none tracking-tight" style={{ fontFamily: THEME.displayFont }}>
              RIFTBOUND
            </h1>
            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 border border-slate-700/70 [@media(max-height:450px)]:hidden">
              <button type="button" onClick={(e) => blurBtn(e, () => { const idx = BIOMES.findIndex((b) => b.id === selectedBiomeId); setSelectedBiomeId(BIOMES[(idx - 1 + BIOMES.length) % BIOMES.length].id); })} className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black">&lt;</button>
              <div className="text-center">
                <div className="text-xs font-black tracking-wide" style={{ color: activeBiome.accentColor }}>{activeBiome.name}</div>
                <div className="text-[10px] text-slate-300">{activeBiome.weather} · {activeBiome.extractionMethod}</div>
              </div>
              <button type="button" onClick={(e) => blurBtn(e, () => { const idx = BIOMES.findIndex((b) => b.id === selectedBiomeId); setSelectedBiomeId(BIOMES[(idx + 1) % BIOMES.length].id); })} className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black">&gt;</button>
            </div>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button ref={startBtnRef} type="button" data-testid="start-button" onClick={(e) => blurBtn(e, initGame)}
                className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300 hover:brightness-110 text-slate-950 font-black text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(56,189,248,0.35)]">
                <Play size={20} /> DEPLOY RAID
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => startRun(1, 0, true, 'citadel_hub'))}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-900/85 hover:bg-slate-800 text-sky-200 border border-sky-400/40 font-bold text-sm flex items-center justify-center gap-2">
                <Home size={18} /> HOME CITADEL
              </button>
            </div>
            <div className="w-full grid grid-cols-2 gap-2">
              <button type="button" onClick={(e) => blurBtn(e, () => { setHubTab('sectors'); setHubOpen(true); })}
                className="min-h-[46px] rounded-2xl bg-slate-900/85 hover:bg-slate-800 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5">
                <Settings size={15} /> LOADOUT &amp; MAPS
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setIsHowToPlayOpen(true))}
                className="min-h-[46px] rounded-2xl bg-slate-900/85 hover:bg-slate-800 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5">
                <Info size={15} /> CONTROLS
              </button>
            </div>
            <div className="[@media(max-height:450px)]:hidden w-full flex justify-between text-[10px] text-slate-300/90 pt-1.5 border-t border-slate-700/60">
              <span>Boss: {activeBiome.bossName}</span>
              <span>Extracts: {saveData.totalExtractions} · Best: {saveData.bestExtractValue}</span>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* PAUSE MENU */}
      {isGameMenuOpen && !isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={45} backdropClassName="bg-black/78 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#091322]/95 border border-sky-400/40 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-2.5 shadow-2xl">
            <h2 className="text-2xl [@media(max-height:450px)]:text-xl font-black text-sky-300 tracking-wide" style={{ fontFamily: THEME.displayFont }}>PAUSED</h2>
            <button type="button" autoFocus onClick={(e) => blurBtn(e, () => setIsGameMenuOpen(false))}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 font-black text-base flex items-center justify-center gap-2">
              <Play size={18} /> Resume
            </button>
            <div className="w-full grid grid-cols-2 gap-2">
              <button type="button" onClick={(e) => blurBtn(e, () => { setIsGameMenuOpen(false); startRun(gameStateRef.current.level, levelStartScoreRef.current, isCitadel, selectedBiomeId); })}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1">
                <RotateCw size={14} /> Try Level Again
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => { setIsGameMenuOpen(false); setHubOpen(true); })}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-1">
                <Settings size={14} /> Citadel Hub
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setSfxMuted(gameAudio.toggleMute()))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1">
                {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />} SFX: {sfxMuted ? 'Off' : 'On'}
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setMusicMuted((v) => !v))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1">
                {musicMuted ? <VolumeX size={14} /> : <Volume2 size={14} />} Music: {musicMuted ? 'Off' : 'On'}
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setAssistOn((v) => !v))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-emerald-400/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1">
                <Activity size={14} /> Assist: {assistOn ? 'On' : 'Off'}
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setPerfTier((p) => p === 'max_fps' ? 'balanced' : p === 'balanced' ? 'ultra' : 'max_fps'))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-cyan-400/40 text-cyan-200 font-bold text-xs flex items-center justify-center gap-1">
                <Zap size={14} /> FX: {perfTier === 'max_fps' ? 'Max FPS' : perfTier === 'balanced' ? 'Balanced' : 'Ultra'}
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setDayNightEnabled((v) => !v))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-amber-200 font-bold text-xs">
                Day/Night: {dayNightEnabled ? 'On' : 'Off'}
              </button>
              <button type="button" onClick={(e) => blurBtn(e, () => setIsHowToPlayOpen(true))}
                className="min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1">
                <Info size={14} /> Controls
              </button>
            </div>
            <div className="w-full flex items-center gap-2 text-[10px] text-slate-300 px-1 [@media(max-height:450px)]:hidden">
              <span>Mouse Sens</span>
              <input type="range" min="0.5" max="2.0" step="0.1" value={mouseSensMult} onChange={(e) => setMouseSensMult(Number(e.target.value))} className="flex-1" />
              <span className="w-8 text-right tabular-nums">{mouseSensMult.toFixed(1)}x</span>
            </div>
            <button type="button" onClick={(e) => blurBtn(e, () => { setIsGameMenuOpen(false); setIsHowToPlayOpen(false); setHubOpen(false); setInvOpen(false); setMapOpen(false); setBlueprintModalOpen(false); setGarageOpen(false); setBuildMode(false); setBuildSubTool('place'); setActiveBlueprint(null); setGameState((prev) => ({ ...prev, status: 'START' })); })}
              className="w-full min-h-[44px] rounded-xl bg-rose-950/75 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 font-bold text-xs">
              Quit to Menu
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* CONTROLS & HOW TO PLAY (single-source-of-truth from keybinds.ts!) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60} backdropClassName="bg-black/90 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#091322] border border-sky-400/50 rounded-3xl p-5 flex flex-col gap-3 shadow-2xl">
            <h2 className="text-2xl font-black text-sky-300" style={{ fontFamily: THEME.displayFont }}>CONTROLS</h2>
            <div className="space-y-1.5">
              {CONTROLS_REFERENCE.map((row) => (
                <div key={row.group} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/85 border border-slate-800 text-xs">
                  <div>
                    <div className="font-bold text-white">{row.group}</div>
                    <div className="text-[10px] text-slate-400">{row.desc}</div>
                  </div>
                  <span className="px-2 py-1 rounded-md bg-slate-800 border border-sky-400/35 text-sky-300 font-black text-[10px] whitespace-nowrap">
                    {row.keys}
                  </span>
                </div>
              ))}
            </div>
            <button type="button" onClick={(e) => blurBtn(e, () => setIsHowToPlayOpen(false))} className="w-full min-h-[48px] rounded-2xl bg-sky-400 text-slate-950 font-black text-sm">CLOSE</button>
          </div>
        </MenuOverlay>
      )}

      {/* CITADEL COMMAND HUB */}
      {hubOpen && (
        <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-[#040a14]/90 backdrop-blur-md">
          <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#091322]/96 border border-sky-400/40 rounded-3xl p-4 flex flex-col gap-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
              <div>
                <h2 className="text-lg font-black text-sky-300 tracking-wide" style={{ fontFamily: THEME.displayFont }}>CITADEL COMMAND</h2>
                <div className="text-[11px] text-amber-300 font-bold">Credits: {saveData.credits.toLocaleString()} · Essence: {saveData.essence} · Companion: {saveData.companion}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => blurBtn(e, handleOpenGarage)}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
                  GARAGE
                </button>
                <button type="button" onClick={(e) => blurBtn(e, () => setHubOpen(false))} className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold">Close</button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['sectors', 'crafting', 'arsenal', 'abilities', 'contracts', 'skills'] as HubTab[]).map((tb) => (
                <button key={tb} type="button" onClick={(e) => blurBtn(e, () => setHubTab(tb))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition ${hubTab === tb ? 'bg-sky-400 text-slate-950 border-white shadow-[0_0_12px_rgba(56,189,248,0.3)]' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400/40'}`}>
                  {tb}
                </button>
              ))}
            </div>

            <NextGoalWidget
              save={saveData}
              onPinGoal={(goalId) => updateSave((prev) => ({ ...prev, pinnedGoalId: goalId }))}
              onUpgradeBackpack={handleUpgradeBackpack}
              onUpgradeSafePocket={handleUpgradeSafePocket}
              onUpgradeTool={handleUpgradeTool}
              onQuickBuyGoal={handleQuickBuyGoal}
            />

            {hubTab === 'sectors' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Hazard:</span>
                  {(Object.keys(DIFFICULTY_MODS) as DifficultyTier[]).map((d) => (
                    <button key={d} type="button" onClick={() => setDifficulty(d)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${difficulty === d ? 'bg-amber-400 text-slate-950 border-white' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
                      {d} ({DIFFICULTY_MODS[d].lootMult}x)
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {MUTATORS.map((m) => {
                    const active = activeMutators.includes(m.id);
                    return (
                      <button key={m.id} type="button" onClick={() => setActiveMutators((prev) => active ? prev.filter((x) => x !== m.id) : [...prev, m.id])}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${active ? 'bg-fuchsia-500/40 border-fuchsia-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                        {m.name}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {BIOMES.map((b) => (
                    <button key={b.id} type="button" onClick={() => startRun(b.index, 0, false, b.id)}
                      className="text-left p-3 rounded-2xl border border-slate-700/90 hover:border-sky-400 transition bg-slate-900/90 flex flex-col gap-0.5"
                      style={{ borderLeftWidth: 4, borderLeftColor: b.accentColor }}>
                      <div className="text-xs font-black text-white">{b.index}. {b.name}</div>
                      <div className="text-[10px] text-slate-400">{b.subtitle}</div>
                      <div className="text-[10px] text-emerald-300 font-bold">{b.extractionMethod} · {b.bossName}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hubTab === 'crafting' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {MATERIAL_LIST.filter((m) => (saveData.stash[m.id] ?? 0) > 0).map((m) => (
                      <span key={m.id} className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700" style={{ color: m.color }}>{m.id}: {saveData.stash[m.id]}</span>
                    ))}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setCraftingGridMode('field'); }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/45 text-cyan-200 font-black text-[10px]">
                      2×2 Field Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setCraftingGridMode('workbench'); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      3×3 Workbench
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setFurnaceOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Blast Furnace
                      {(saveData.smelting?.jobs.filter((j) => j.completed).length ?? 0) > 0
                        ? ` (${saveData.smelting?.jobs.filter((j) => j.completed).length}!)`
                        : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setAnvilOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-slate-300 to-amber-200 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Anvil Reforger
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setBrewingOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-300 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Brewing Lab
                      {(saveData.brewing?.jobs.filter((j) => j.completed).length ?? 0) > 0
                        ? ` (${saveData.brewing?.jobs.filter((j) => j.completed).length}!)`
                        : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setEnchantOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-400 to-fuchsia-300 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Arcane Table
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setLoomOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-300 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Loom Tailor
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setElectronicsOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-fuchsia-300 hover:brightness-110 text-slate-950 font-black text-[10px]">
                      Electronics Bench
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setCodexOpen(true); }}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 font-black text-[10px]">
                      Crafting Codex
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RECIPES.map((r) => (
                    <div key={r.id} className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-white">{r.name}</div>
                        <div className="text-[10px] text-cyan-300">{r.station} · {r.outputLabel}</div>
                        <div className="text-[10px] text-slate-400">{Object.entries(r.inputs).map(([k, v]) => `${k} x${v}`).join(', ')}</div>
                      </div>
                      <button type="button" onClick={() => craftRecipe(r.id)} className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-[11px] shrink-0">CRAFT</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {hubTab === 'arsenal' && (
              <div className="flex flex-col gap-2">
                {(() => {
                  const curTool = getMultitoolTierDef(saveData.toolTier ?? 1);
                  const nextSpec = getToolUpgradeSpec(saveData.toolTier ?? 1);
                  const canAffordTool = nextSpec
                    ? saveData.credits >= nextSpec.credits &&
                      Object.entries(nextSpec.mats).every(([m, n]) => (saveData.stash[m as MaterialId] ?? 0) >= (n ?? 0))
                    : false;
                  return (
                    <div
                      className="p-3 rounded-2xl bg-slate-900/95 border border-amber-400/45 flex flex-wrap items-center justify-between gap-2.5"
                      style={{ borderLeftWidth: 4, borderLeftColor: curTool.accent }}>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[9px] font-black tracking-widest text-amber-300 uppercase">
                            MULTITOOL · TIER {curTool.tier}/6
                          </span>
                          <span className="text-xs font-black" style={{ color: curTool.accent }}>
                            {curTool.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {curTool.maxNodeTierLabel} · Yield {Math.round(curTool.yieldBonusMult * 100)}% · Speed {curTool.swingSpeedMult.toFixed(2)}x
                        </div>
                        {nextSpec ? (
                          <div className="flex flex-wrap gap-1 mt-0.5 text-[9px] font-bold">
                            <span className="text-slate-400">Next → <b style={{ color: nextSpec.accent }}>{nextSpec.name}</b> ({nextSpec.unlocksLabel}):</span>
                            <span className={`px-1.5 py-0.5 rounded border ${saveData.credits >= nextSpec.credits ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-amber-500/15 border-amber-400/40 text-amber-200'}`}>
                              {nextSpec.credits} CR
                            </span>
                            {Object.entries(nextSpec.mats).map(([m, n]) => {
                              const have = saveData.stash[m as MaterialId] ?? 0;
                              const ok = have >= (n ?? 0);
                              return (
                                <span key={m} className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-200'}`}>
                                  {m} {have}/{n}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-[10px] font-black text-rose-300">MAX TIER — Harvests ALL veins including Rift Core (+50% yield, 2x speed)!</div>
                        )}
                      </div>
                      {nextSpec && (
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateSave((prev) => ({ ...prev, pinnedGoalId: `tool_${nextSpec.toTier}` }))}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-[10px]">
                            PIN GOAL
                          </button>
                          <button
                            type="button"
                            disabled={!canAffordTool}
                            onClick={handleUpgradeTool}
                            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-black text-[10px]">
                            UPGRADE T{nextSpec.toTier}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>Insured Slot: <b className="text-amber-300">{WEAPONS.find((w) => w.id === saveData.insuredWeaponId)?.name}</b></span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setLoomOpen(true); }}
                      className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/55 text-cyan-200 font-black text-[10px]">
                      Loom (Exo-Armor)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setEnchantOpen(true); }}
                      className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-violet-400/55 text-violet-200 font-black text-[10px]">
                      Arcane Table (Enchant)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHubOpen(false); setAnvilOpen(true); }}
                      className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/50 text-amber-200 font-black text-[10px]">
                      Open Anvil (Repair / Temper)
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WEAPONS.map((w) => {
                    const owned = saveData.unlockedWeapons.includes(w.id);
                    const equipped = saveData.equippedWeaponId === w.id;
                    const mods = saveData.weaponMods[w.id] ?? {};
                    let dmgMult = 1;
                    let rateMult = 1;
                    let magBonus = 0;
                    let spreadMult = 1;
                    let rangeBonus = 0;
                    let effElem = w.element;
                    Object.values(mods).forEach((attId) => {
                      const att = ATTACHMENTS.find((a) => a.id === attId);
                      if (!att) return;
                      dmgMult *= att.damageMult;
                      rateMult *= att.fireRateMult;
                      magBonus += att.magBonus;
                      spreadMult *= att.spreadMult;
                      rangeBonus += att.rangeBonus;
                      if (att.elementOverride) effElem = att.elementOverride;
                    });
                    const effDmg = Math.round(w.damage * dmgMult);
                    const effRof = Number((w.fireRate * rateMult).toFixed(1));
                    const effRng = w.range + rangeBonus;
                    const effMag = Math.max(1, w.magSize + magBonus);
                    const effSpr = Math.round((1 - spreadMult) * 100);
                    return (
                      <div key={w.id} className="p-3 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex flex-col gap-1.5" style={{ borderTopWidth: 2, borderTopColor: RARITY_COLOR[w.rarity] }}>
                        <div className="flex justify-between items-center gap-1">
                          <span className="text-xs font-black truncate" style={{ color: RARITY_COLOR[w.rarity] }}>{w.name}</span>
                          <span className="text-[10px] font-bold shrink-0" style={{ color: ELEMENT_COLOR[effElem] }}>
                            {effElem}{effElem !== w.element ? ' *' : ''} · {w.cls}
                          </span>
                        </div>
                        {w.desc && (
                          <div className="text-[10px] text-slate-400 leading-tight">{w.desc}</div>
                        )}
                        <div className="grid grid-cols-3 gap-1.5 text-[9px] text-slate-300">
                          <div>
                            <div className="flex justify-between tabular-nums">
                              <span>DMG</span>
                              <span className={effDmg !== w.damage ? (effDmg > w.damage ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold') : 'text-slate-400'}>
                                {effDmg}{effDmg !== w.damage ? ` (${effDmg > w.damage ? '+' : ''}${effDmg - w.damage})` : ''}
                              </span>
                            </div>
                            <div className="h-1 bg-slate-800 rounded mt-0.5"><div className="h-full bg-rose-400 rounded" style={{ width: `${Math.min(100, (effDmg / 180) * 100)}%` }} /></div>
                          </div>
                          <div>
                            <div className="flex justify-between tabular-nums">
                              <span>ROF</span>
                              <span className={effRof !== w.fireRate ? (effRof > w.fireRate ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold') : 'text-slate-400'}>
                                {effRof}
                              </span>
                            </div>
                            <div className="h-1 bg-slate-800 rounded mt-0.5"><div className="h-full bg-amber-400 rounded" style={{ width: `${Math.min(100, (effRof / 18) * 100)}%` }} /></div>
                          </div>
                          <div>
                            <div className="flex justify-between tabular-nums">
                              <span>RNG</span>
                              <span className={effRng !== w.range ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                                {effRng}m
                              </span>
                            </div>
                            <div className="h-1 bg-slate-800 rounded mt-0.5"><div className="h-full bg-cyan-400 rounded" style={{ width: `${Math.min(100, (effRng / 220) * 100)}%` }} /></div>
                          </div>
                        </div>
                        {!w.isMelee && (magBonus !== 0 || effSpr !== 0) && (
                          <div className="flex gap-2 text-[9px] font-bold">
                            {magBonus !== 0 && (
                              <span className={magBonus > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                                MAG {effMag} ({magBonus > 0 ? '+' : ''}{magBonus})
                              </span>
                            )}
                            {effSpr !== 0 && (
                              <span className={effSpr > 0 ? 'text-cyan-300' : 'text-amber-300'}>
                                {effSpr > 0 ? `+${effSpr}% ACC` : `${effSpr}% ACC`}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex gap-1.5 flex-wrap">
                          {owned ? (
                            <>
                              <button type="button" onClick={() => updateSave((prev) => ({ ...prev, equippedWeaponId: w.id }))}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${equipped ? 'bg-emerald-400 text-slate-950' : 'bg-sky-400 text-slate-950'}`}>
                                {equipped ? 'EQUIPPED' : 'EQUIP'}
                              </button>
                              <button type="button" onClick={() => {
                                if (saveData.credits < INSURE_COST) return showToast('Need 150 CR');
                                updateSave((prev) => ({ ...prev, credits: prev.credits - INSURE_COST, insuredWeaponId: w.id }));
                                showToast(`Insured ${w.name}`);
                              }} className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 border border-amber-400/50 text-amber-300">
                                INSURE ({INSURE_COST})
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => {
                              if (saveData.credits < w.cost) return showToast(`Need ${w.cost} CR`);
                              updateSave((prev) => ({ ...prev, credits: prev.credits - w.cost, unlockedWeapons: [...prev.unlockedWeapons, w.id], equippedWeaponId: w.id }));
                              gameAudio.playConfirmSelect();
                            }} className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950">BUY {w.cost} CR</button>
                          )}
                        </div>
                        {owned && equipped && !w.isMelee && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800">
                            {ATTACHMENTS.map((att) => {
                              const on = saveData.weaponMods[w.id]?.[att.slot] === att.id;
                              const tags: string[] = [];
                              if (att.damageMult !== 1) tags.push(`${att.damageMult > 1 ? '+' : ''}${Math.round((att.damageMult - 1) * 100)}%D`);
                              if (att.fireRateMult !== 1) tags.push(`${att.fireRateMult > 1 ? '+' : ''}${Math.round((att.fireRateMult - 1) * 100)}%R`);
                              if (att.magBonus !== 0) tags.push(`${att.magBonus > 0 ? '+' : ''}${att.magBonus}M`);
                              if (att.rangeBonus !== 0) tags.push(`+${att.rangeBonus}m`);
                              if (att.elementOverride) tags.push(att.elementOverride);
                              return (
                                <button key={att.id} type="button" onClick={() => updateSave((prev) => ({
                                  ...prev, weaponMods: { ...prev.weaponMods, [w.id]: { ...(prev.weaponMods[w.id] ?? {}), [att.slot]: on ? undefined : att.id } },
                                }))} className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${on ? 'bg-cyan-400 text-slate-950 border-white' : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-cyan-400/40'}`}>
                                  {att.name}{tags.length ? ` · ${tags.join(' ')}` : ''}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {hubTab === 'abilities' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[11px] font-bold text-slate-300 mr-1">Companion:</span>
                  {COMPANIONS.map((c) => (
                    <button key={c.id} type="button" onClick={() => {
                      if (saveData.companion !== c.id && c.cost > 0 && saveData.credits < c.cost) return showToast(`Need ${c.cost} CR`);
                      updateSave((prev) => ({ ...prev, credits: prev.companion === c.id ? prev.credits : prev.credits - c.cost, companion: c.id }));
                      gameAudio.playConfirmSelect();
                    }} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${saveData.companion === c.id ? 'bg-cyan-400 text-slate-950 border-white' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
                      {c.id}
                    </button>
                  ))}
                </div>
                {(['movement', 'tactical', 'utility', 'ultimate'] as AbilitySlot[]).map((slot) => (
                  <div key={slot}>
                    <div className="text-[11px] font-black uppercase text-sky-300 mb-1">{slot}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ABILITIES.filter((a) => a.slot === slot).map((ab) => {
                        const unlocked = saveData.unlockedAbilities.includes(ab.id);
                        const equipped = saveData.equippedAbilities[slot] === ab.id;
                        return (
                          <button key={ab.id} type="button" onClick={() => {
                            if (unlocked) updateSave((prev) => ({ ...prev, equippedAbilities: { ...prev.equippedAbilities, [slot]: ab.id } }));
                            else if (saveData.credits >= ab.unlockCost) {
                              updateSave((prev) => ({ ...prev, credits: prev.credits - ab.unlockCost, unlockedAbilities: [...prev.unlockedAbilities, ab.id], equippedAbilities: { ...prev.equippedAbilities, [slot]: ab.id } }));
                              gameAudio.playLevelUpStinger();
                            } else showToast(`Need ${ab.unlockCost} CR`);
                          }} className={`text-left p-2.5 rounded-2xl border transition ${equipped ? 'bg-sky-500/20 border-sky-300' : 'bg-slate-900 border-slate-700'}`}>
                            <div className="flex justify-between text-xs font-bold" style={{ color: ab.color }}>
                              <span>{ab.name}</span><span>{equipped ? 'ACTIVE' : unlocked ? 'EQUIP' : `${ab.unlockCost} CR`}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{ab.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hubTab === 'contracts' && (
              <div className="flex flex-col gap-3">
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-amber-300">Black Market Mystery Crate</div>
                    <div className="text-[10px] text-slate-300">Unbox high-tier ore, Rift Essence &amp; rare loot!</div>
                  </div>
                  <button type="button" onClick={() => {
                    if (saveData.credits < MYSTERY_CRATE_COST) return showToast(`Need ${MYSTERY_CRATE_COST} CR`);
                    const rarePool: MaterialId[] = ['Gold', 'Titanium', 'Cobalt', 'Obsidian', 'Mithril', 'Aether Shard', 'Rift Core'];
                    const pick = rarePool[Math.floor(Math.random() * rarePool.length)];
                    updateSave((prev) => ({ ...prev, credits: prev.credits - MYSTERY_CRATE_COST, essence: prev.essence + 6, stash: { ...prev.stash, [pick]: (prev.stash[pick] ?? 0) + 2 } }));
                    gameAudio.playLevelUpStinger(); showToast(`Unboxed +2 ${pick} & +6 Essence!`);
                  }} className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0">OPEN ({MYSTERY_CRATE_COST})</button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {DAILY_DEALS.map((d) => (
                    <button key={d.id} type="button" onClick={() => {
                      if (saveData.credits < d.cost) return showToast(`Need ${d.cost} CR`);
                      updateSave((prev) => ({ ...prev, credits: prev.credits - d.cost, stash: { ...prev.stash, [d.mat]: (prev.stash[d.mat] ?? 0) + d.amt } }));
                      gameAudio.playCoinPickup(); showToast(`Bought +${d.amt} ${d.mat}`);
                    }} className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-[10px]">
                      <div className="font-bold text-white">{d.label}</div>
                      <div className="text-amber-300 font-black">{d.cost} CR</div>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CONTRACTS.map((c) => (
                    <button key={c.id} type="button" onClick={() => setActiveContract(c)}
                      className={`text-left p-2.5 rounded-2xl border ${activeContract?.id === c.id ? 'bg-emerald-500/15 border-emerald-400' : 'bg-slate-900 border-slate-700'}`}>
                      <div className="text-[10px] font-bold text-sky-300">{c.faction}</div>
                      <div className="text-xs font-black text-white">{c.title}</div>
                      <div className="text-[10px] text-amber-300">+{c.rewardCredits} CR · +{c.rewardRep} Rep</div>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 text-[10px]">
                  {FACTIONS.map((f) => (
                    <span key={f} className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300">{f}: <b className="text-sky-300">{saveData.factionRep[f] ?? 0}</b></span>
                  ))}
                </div>
              </div>
            )}

            {hubTab === 'skills' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SKILL_TRACKS.map((sk) => {
                    const st = saveData.skills[sk] ?? { level: 1, xp: 0 };
                    return (
                      <div key={sk} className="p-2.5 rounded-2xl bg-slate-900 border border-slate-700">
                        <div className="text-xs font-bold text-sky-300">{sk} Lv.{st.level}</div>
                        <div className="h-1.5 rounded bg-slate-800 mt-1 overflow-hidden">
                          <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (st.xp / (st.level * 140)) * 100)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div>
                  <div className="text-xs font-black text-amber-300 mb-1">Trophy Hall Perks ({saveData.trophies.length})</div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {saveData.trophies.length === 0 ? <span className="text-slate-400">Catch rare fish or defeat Sector Apex Bosses for permanent perks!</span>
                      : saveData.trophies.map((t) => <span key={t} className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">{t}</span>)}
                  </div>
                  {computeTrophyPerks(saveData.trophies).activeList.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5 text-[9px] font-bold">
                      {computeTrophyPerks(saveData.trophies).activeList.map((pk) => (
                        <span key={pk} className="px-2 py-0.5 rounded bg-emerald-500/18 border border-emerald-400/40 text-emerald-200">★ {pk}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  {CITADEL_NPCS.map((n) => (
                    <div key={n.name} className="p-2 rounded-xl bg-slate-900 border border-slate-700">
                      <div className="font-bold text-white">{n.name}</div><div className="text-slate-400">{n.role}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </MenuOverlay>
      )}

      {invOpen && (
        <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#091322] border border-sky-400/40 rounded-3xl p-4 flex flex-col gap-3 shadow-2xl">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-lg font-black text-sky-300" style={{ fontFamily: THEME.displayFont }}>RIG, RAID BAG &amp; SAFE POCKET</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => blurBtn(e, () => { setInvOpen(false); setCodexOpen(true); })}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-[11px] font-black">
                  Codex
                </button>
                <button
                  type="button"
                  onClick={(e) => blurBtn(e, () => { setInvOpen(false); setCraftingGridMode('field'); })}
                  className="px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-black">
                  2×2 Field Craft
                </button>
                <button type="button" onClick={(e) => blurBtn(e, () => setInvOpen(false))} className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-bold border border-slate-600">Close</button>
              </div>
            </div>
            {/* At-Risk Raid Bag */}
            {!isCitadel && (
              <div className="p-2.5 rounded-2xl bg-amber-950/35 border border-amber-400/40 flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-black text-amber-300">
                  <span>
                    RAID BAG (AT RISK) · {countBagSlots(raidBag)}/{getBackpackSlots(saveData.backpackTier ?? 1) + armorStats.bonusBagSlots + cargoBonusSlotsRef.current}
                    {cargoBonusSlotsRef.current > 0 ? ` (+${cargoBonusSlotsRef.current} RIG)` : ''}
                  </span>
                  <span>{raidBag.totalValue} VAL · {raidBag.credits} CR</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {raidBag.relics.map((rl) => (
                    <button key={rl.id} type="button" onClick={() => moveRelicToSafePocket(rl)}
                      className="px-2 py-0.5 rounded bg-purple-500/25 border border-purple-300 text-[10px] font-black text-purple-100 hover:bg-purple-500/40">
                      ◈ {rl.name} → SAFE
                    </button>
                  ))}
                  {bagMaterialEntries(raidBag).map(([m, amt]) => (
                    <button key={m} type="button" onClick={() => moveMatToSafePocket(m)}
                      className="px-2 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-[10px] font-bold text-amber-100 hover:border-emerald-400">
                      {m} x{amt} → SAFE
                    </button>
                  ))}
                  {raidBag.relics.length === 0 && bagMaterialEntries(raidBag).length === 0 && (
                    <span className="text-[10px] text-slate-400">Loot ores, vaults, and crates to fill your Raid Bag.</span>
                  )}
                </div>
              </div>
            )}
            {/* Compact Equipped Exo-Armor Readout */}
            <div className="p-2 rounded-2xl bg-slate-900/90 border border-cyan-400/35 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="text-[9px] font-black tracking-wider text-cyan-300 uppercase">ARMOR:</span>
                <span className="text-white">+{armorStats.bonusHp} HP · +{armorStats.bonusShield} SHD</span>
                {armorStats.activeSetName ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[9px]">
                    ★ {armorStats.activeSetName} 3pc
                  </span>
                ) : (
                  <span className="text-slate-400 text-[9px]">No 3pc bonus</span>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => blurBtn(e, () => { setInvOpen(false); setLoomOpen(true); })}
                className="px-2 py-0.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-[9.5px] font-black shrink-0">
                Loom
              </button>
            </div>

            {/* Quick-Deploy Collector Drones & Tech Gadgets */}
            <div className="p-2 rounded-2xl bg-slate-900/90 border border-cyan-400/35 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="text-[9px] font-black tracking-wider text-cyan-300 uppercase">DRONES:</span>
                {COLLECTOR_DRONE_DEFS.map((d) => {
                  const cnt = saveData.droneInventory?.[d.id] ?? 0;
                  if (cnt <= 0) return null;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={isCitadel}
                      onClick={(e) => blurBtn(e, () => handleDeployDrone(d.id))}
                      className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border text-[9px] font-black"
                      style={{ color: d.accent, borderColor: `${d.accent}88` }}>
                      {d.shortName} ({cnt})
                    </button>
                  );
                })}
                {(saveData.droneInventory?.gadget_signal_flare ?? 0) > 0 && (
                  <button
                    type="button"
                    disabled={isCitadel}
                    onClick={(e) => blurBtn(e, () => handleUseGadget('gadget_signal_flare'))}
                    className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-400/60 text-amber-200 text-[9px] font-black">
                    FLARE ({saveData.droneInventory?.gadget_signal_flare})
                  </button>
                )}
                {COLLECTOR_DRONE_DEFS.every((d) => (saveData.droneInventory?.[d.id] ?? 0) <= 0) &&
                  (saveData.droneInventory?.gadget_signal_flare ?? 0) <= 0 && (
                    <span className="text-slate-400 text-[9px]">None owned</span>
                  )}
              </div>
              <button
                type="button"
                onClick={(e) => blurBtn(e, () => { setInvOpen(false); setElectronicsOpen(true); })}
                className="px-2 py-0.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-[9.5px] font-black shrink-0">
                Bench
              </button>
            </div>

            {/* Safe Pocket (Protected on Death) */}
            <div className="p-2.5 rounded-2xl bg-emerald-950/35 border border-emerald-400/40 flex flex-col gap-1">
              <div className="flex justify-between text-[11px] font-black text-emerald-300">
                <span>SAFE POCKET (SURVIVES DEATH)</span>
                <span>{saveData.safePocket?.length ?? 0}/{getSafePocketSlots(saveData.safePocketTier ?? 1)}</span>
              </div>
              <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                {(saveData.safePocket ?? []).length === 0 ? (
                  <span className="text-slate-400">Tap any Raid Bag item above to protect it here!</span>
                ) : (saveData.safePocket ?? []).map((it) => (
                  <span key={it.id} className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-300 text-emerald-100">
                    ✓ {it.label}
                  </span>
                ))}
              </div>
            </div>
            {/* Quick Consumables, Cooked Meals & Brewed Potions */}
            <div className="flex flex-wrap gap-1.5">
              {RECIPES.filter((r) => r.category === 'consumable' || r.category === 'meal').map((r) => {
                const cnt = saveData.consumables[r.id] ?? 0;
                return (
                  <button key={r.id} type="button" onClick={() => applyConsumable(r.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${cnt > 0 ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-500'}`}>
                    {r.name} ({cnt})
                  </button>
                );
              })}
              {POTION_DEFS.map((p) => {
                const stdCnt = saveData.consumables[p.id] ?? 0;
                const concKey = getPotionConsumableKey(p.id, true);
                const concCnt = saveData.consumables[concKey] ?? 0;
                if (stdCnt <= 0 && concCnt <= 0) return null;
                return (
                  <React.Fragment key={p.id}>
                    {stdCnt > 0 && (
                      <button
                        type="button"
                        onClick={() => applyConsumable(p.id)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border bg-teal-500/20 text-teal-100"
                        style={{ borderColor: p.color }}>
                        {p.icon} {p.name} ({stdCnt})
                      </button>
                    )}
                    {concCnt > 0 && (
                      <button
                        type="button"
                        onClick={() => applyConsumable(concKey)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border bg-fuchsia-500/20 text-fuchsia-100"
                        style={{ borderColor: p.color }}>
                        {p.icon} {p.name} (II) ({concCnt})
                      </button>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            {/* Permanent Citadel Stash (Powered by unified ItemStack inventoryEngine!) */}
            <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="text-[10px] font-bold text-slate-400">
                  PERMANENT CITADEL STASH ({stashViewItems.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['rarity', 'value', 'name', 'qty', 'category'] as InventorySortMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setInvSort(mode)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${invSort === mode ? 'bg-amber-400 text-slate-950 border-white' : 'bg-slate-900 text-slate-400 border-slate-700 hover:border-amber-400/50'}`}>
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {([
                  ['all', 'All'],
                  ['material', 'Mats'],
                  ['consumable', 'Meds'],
                  ['meal', 'Meals'],
                  ['trophy', 'Trophies'],
                ] as Array<[ItemCategory | 'all', string]>).map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setInvFilter(cat)}
                    className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${invFilter === cat ? 'bg-sky-400 text-slate-950 border-white' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400/50'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 text-[10px] max-h-36 overflow-y-auto pr-1">
                {stashViewItems.length === 0 ? (
                  <span className="text-[10px] text-slate-500">No items match this category.</span>
                ) : (
                  stashViewItems.map((it, idx) => {
                    const meta = getItemMeta(it.id);
                    return (
                      <span
                        key={`${it.id}_${idx}`}
                        title={`${meta.name} · ${meta.rarity} · ${meta.value * it.qty} CR`}
                        className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700/90 flex items-center gap-1"
                        style={{ color: meta.color, borderColor: `${RARITY_COLOR[it.rarity]}55` }}>
                        <span>{meta.name}</span>
                        <b className="text-slate-200">x{it.qty}</b>
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {hackingVaultId && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-xs bg-[#091322] border border-fuchsia-400/60 rounded-3xl p-5 flex flex-col items-center gap-3 shadow-2xl">
            <h3 className="text-lg font-black text-fuchsia-300" style={{ fontFamily: THEME.displayFont }}>CHRONO-HACK</h3>
            <p className="text-xs text-slate-300 text-center">Tap nodes in order: <b className="text-amber-300">{hackSeq.map((n) => n + 1).join(' → ')}</b></p>
            <div className="grid grid-cols-2 gap-2 w-full">
              {[0, 1, 2, 3].map((idx) => (
                <button key={idx} type="button" onClick={() => {
                  if (hackSeq[hackProgress] === idx) {
                    const next = hackProgress + 1; gameAudio.playCrispClick();
                    if (next >= hackSeq.length) { vaultUnlockRef.current = hackingVaultId; setHackingVaultId(null); }
                    else setHackProgress(next);
                  } else { gameAudio.playErrorBuzz(); setHackProgress(0); }
                }} className={`min-h-[56px] rounded-2xl font-black text-xl border ${hackSeq.slice(0, hackProgress).includes(idx) ? 'bg-emerald-500 text-slate-950 border-white' : 'bg-slate-800 hover:bg-slate-700 border-fuchsia-400/50 text-white'}`}>
                  {idx + 1}
                </button>
              ))}
            </div>
            {(saveData.droneInventory?.gadget_vault_keycard ?? 0) > 0 && (
              <button
                type="button"
                onClick={handleUseVaultKeycard}
                className="w-full min-h-[38px] rounded-xl bg-gradient-to-r from-fuchsia-400 to-cyan-300 hover:brightness-110 text-slate-950 font-black text-xs">
                BYPASS WITH KEYCARD ({saveData.droneInventory?.gadget_vault_keycard})
              </button>
            )}
            <button type="button" onClick={() => setHackingVaultId(null)} className="text-xs text-slate-400">Cancel</button>
          </div>
        </MenuOverlay>
      )}

      {fishingSpotId && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#03101c]/72 backdrop-blur-sm">
          <FishingMinigame
            biomeName={activeBiome.name}
            biomeIndex={activeBiome.index}
            inputRef={sharedInputRef}
            onFinish={handleFishingFinish}
          />
        </MenuOverlay>
      )}

      {cookingSpotId && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#120904]/78 backdrop-blur-sm">
          <CookingModal
            stash={saveData.stash}
            consumables={saveData.consumables}
            isCitadel={isCitadel}
            onCook={handleCookMeal}
            onClose={() => setCookingSpotId(null)}
          />
        </MenuOverlay>
      )}

      {craftingGridMode && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#040d1a]/82 backdrop-blur-sm">
          <CraftingGridModal
            mode={craftingGridMode}
            source={isCitadel ? 'citadel' : 'raid'}
            availableMaterials={isCitadel ? saveData.stash : raidBag.materials}
            onCraft={handleGridCraft}
            onClose={() => setCraftingGridMode(null)}
          />
        </MenuOverlay>
      )}

      {furnaceOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#140905]/82 backdrop-blur-sm">
          <FurnaceModal
            smelting={saveData.smelting ?? createEmptySmeltingState()}
            availableMaterials={isCitadel ? saveData.stash : raidBag.materials}
            source={isCitadel ? 'citadel' : 'raid'}
            onAddFuel={handleAddFuel}
            onQueueRecipe={handleQueueSmelt}
            onClaimReady={handleClaimSmelt}
            onClose={() => setFurnaceOpen(false)}
          />
        </MenuOverlay>
      )}

      {anvilOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#080d16]/82 backdrop-blur-sm">
          <AnvilModal
            ownedWeapons={ownedWeapons}
            equippedWeaponId={saveData.equippedWeaponId}
            durabilityMap={saveData.weaponDurability ?? {}}
            credits={saveData.credits}
            stash={saveData.stash}
            consumables={saveData.consumables}
            source={isCitadel ? 'citadel' : 'raid'}
            onRepairWeapon={handleRepairWeapon}
            onRepairAll={handleRepairAllWeapons}
            onTemperWeapon={handleTemperWeapon}
            onClose={() => setAnvilOpen(false)}
          />
        </MenuOverlay>
      )}

      {brewingOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#041214]/82 backdrop-blur-sm">
          <BrewingModal
            brewing={saveData.brewing ?? createEmptyBrewingState()}
            availableMaterials={isCitadel ? saveData.stash : raidBag.materials}
            consumables={saveData.consumables}
            source={isCitadel ? 'citadel' : 'raid'}
            onQueueBrew={handleQueueBrew}
            onClaimReady={handleClaimBrew}
            onDrinkPotion={handleDrinkPotion}
            onClose={() => setBrewingOpen(false)}
          />
        </MenuOverlay>
      )}

      {enchantOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#0c0618]/84 backdrop-blur-sm">
          <EnchantingModal
            ownedWeapons={ownedWeapons}
            equippedWeaponId={saveData.equippedWeaponId}
            saveData={saveData}
            onApplyOffer={handleApplyEnchantOffer}
            onUpgradeEnchant={handleUpgradeEnchant}
            onDisenchant={handleDisenchant}
            onRerollOffers={handleRerollEnchants}
            onClose={() => setEnchantOpen(false)}
          />
        </MenuOverlay>
      )}

      {loomOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#050e1c]/84 backdrop-blur-sm">
          <LoomModal
            saveData={saveData}
            onCraftPiece={handleCraftArmor}
            onEquipPiece={handleEquipArmor}
            onUnequipSlot={handleUnequipArmor}
            onClose={() => setLoomOpen(false)}
          />
        </MenuOverlay>
      )}

      {electronicsOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#030b14]/84 backdrop-blur-sm">
          <ElectronicsModal
            saveData={saveData}
            isCitadel={isCitadel}
            activeDrones={hudRef.current.activeDrones ?? []}
            onCraftItem={handleCraftTechItem}
            onDeployDrone={handleDeployDrone}
            onUseGadget={handleUseGadget}
            onClose={() => setElectronicsOpen(false)}
          />
        </MenuOverlay>
      )}

      {codexOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#040a14]/86 backdrop-blur-sm">
          <CraftingCodexModal
            saveData={saveData}
            isCitadel={isCitadel}
            onOpenStation={handleCodexOpenStation}
            onClose={() => setCodexOpen(false)}
          />
        </MenuOverlay>
      )}

      {blueprintModalOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#040a14]/86 backdrop-blur-sm">
          <BlueprintModal
            customBlueprints={saveData.customBlueprints ?? []}
            stash={saveData.stash}
            isCitadel={isCitadel}
            activeBlueprintId={activeBlueprint?.id ?? null}
            onSelectStamp={handleSelectBlueprintToStamp}
            onStartCapture={handleStartCaptureMode}
            onRename={handleRenameBlueprint}
            onDelete={handleDeleteBlueprint}
            onImport={handleImportBlueprint}
            onClose={() => setBlueprintModalOpen(false)}
          />
        </MenuOverlay>
      )}

      {garageOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-[#040a14]/86 backdrop-blur-sm">
          <ContraptionGarageModal
            builds={garageBuildsSnap}
            customBlueprints={saveData.customBlueprints ?? []}
            stash={saveData.stash}
            isCitadel={isCitadel}
            activeSeatId={activeSeatIdRef.current}
            onRepairRig={handleGarageRepairRig}
            onRepaintRig={handleGarageRepaintRig}
            onRecallRig={handleGarageRecallRig}
            onSaveRigBlueprint={handleGarageSaveBlueprint}
            onQuickDeploy={handleSelectBlueprintToStamp}
            onClose={() => setGarageOpen(false)}
          />
        </MenuOverlay>
      )}

      {mapOpen && (
        <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/82 backdrop-blur-sm">
          <TacticalMapModal
            hudRef={hudRef}
            initialHud={INITIAL_HUD}
            biomeName={activeBiome.name}
            extractionMethod={activeBiome.extractionMethod}
            onClose={() => setMapOpen(false)}
          />
        </MenuOverlay>
      )}

      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={50} backdropClassName="bg-emerald-950/88 backdrop-blur-sm">
          <PostRaidModal
            mode="victory"
            score={gameState.score}
            summary={lastSummary}
            insuredWeaponName={WEAPONS.find((w) => w.id === saveData.insuredWeaponId)?.name ?? 'Vanguard Pulse AR'}
            onDeployAgain={resetGame}
            onVisitCitadel={() => startRun(1, 0, true, 'citadel_hub')}
          />
        </MenuOverlay>
      )}

      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={50} backdropClassName="bg-rose-950/88 backdrop-blur-sm">
          <PostRaidModal
            mode="loss"
            score={gameState.score}
            summary={lastSummary}
            insuredWeaponName={WEAPONS.find((w) => w.id === saveData.insuredWeaponId)?.name ?? 'Vanguard Pulse AR'}
            onDeployAgain={initGame}
            onVisitCitadel={() => startRun(1, 0, true, 'citadel_hub')}
          />
        </MenuOverlay>
      )}

      <DiagnosticsOverlay
        open={diagnosticsOpen}
        diagnosticsRef={diagnosticsRef}
        onClose={() => setDiagnosticsOpen(false)}
      />
    </div>
  );
}
