import { create } from 'zustand';
import type { InventorySortMode } from '../systems/inventoryEngine';
import type { ItemCategory } from '../types/omni';

export type HubTab = 'sectors' | 'crafting' | 'arsenal' | 'abilities' | 'contracts' | 'skills';
export type InventoryFilter = ItemCategory | 'all';
type StateUpdate<T> = T | ((current: T) => T);

const resolveState = <T,>(next: StateUpdate<T>, current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next;

export interface UiStore {
  isGameMenuOpen: boolean;
  isHowToPlayOpen: boolean;
  hubOpen: boolean;
  hubTab: HubTab;
  invOpen: boolean;
  invFilter: InventoryFilter;
  invSort: InventorySortMode;
  mapOpen: boolean;
  diagnosticsOpen: boolean;
  furnaceOpen: boolean;
  anvilOpen: boolean;
  brewingOpen: boolean;
  enchantOpen: boolean;
  loomOpen: boolean;
  electronicsOpen: boolean;
  codexOpen: boolean;
  blueprintModalOpen: boolean;
  garageOpen: boolean;
  setIsGameMenuOpen: (open: StateUpdate<boolean>) => void;
  setIsHowToPlayOpen: (open: StateUpdate<boolean>) => void;
  setHubOpen: (open: StateUpdate<boolean>) => void;
  setHubTab: (tab: HubTab) => void;
  setInvOpen: (open: StateUpdate<boolean>) => void;
  setInvFilter: (filter: InventoryFilter) => void;
  setInvSort: (sort: InventorySortMode) => void;
  setMapOpen: (open: StateUpdate<boolean>) => void;
  setDiagnosticsOpen: (open: StateUpdate<boolean>) => void;
  setFurnaceOpen: (open: StateUpdate<boolean>) => void;
  setAnvilOpen: (open: StateUpdate<boolean>) => void;
  setBrewingOpen: (open: StateUpdate<boolean>) => void;
  setEnchantOpen: (open: StateUpdate<boolean>) => void;
  setLoomOpen: (open: StateUpdate<boolean>) => void;
  setElectronicsOpen: (open: StateUpdate<boolean>) => void;
  setCodexOpen: (open: StateUpdate<boolean>) => void;
  setBlueprintModalOpen: (open: StateUpdate<boolean>) => void;
  setGarageOpen: (open: StateUpdate<boolean>) => void;
  closeAllOverlays: () => void;
}

export const createUiStore = () => create<UiStore>()((set) => ({
  isGameMenuOpen: false,
  isHowToPlayOpen: false,
  hubOpen: false,
  hubTab: 'sectors',
  invOpen: false,
  invFilter: 'all',
  invSort: 'rarity',
  mapOpen: false,
  diagnosticsOpen: false,
  furnaceOpen: false,
  anvilOpen: false,
  brewingOpen: false,
  enchantOpen: false,
  loomOpen: false,
  electronicsOpen: false,
  codexOpen: false,
  blueprintModalOpen: false,
  garageOpen: false,
  setIsGameMenuOpen: (next) => set((state) => ({ isGameMenuOpen: resolveState(next, state.isGameMenuOpen) })),
  setIsHowToPlayOpen: (next) => set((state) => ({ isHowToPlayOpen: resolveState(next, state.isHowToPlayOpen) })),
  setHubOpen: (next) => set((state) => ({ hubOpen: resolveState(next, state.hubOpen) })),
  setHubTab: (hubTab) => set({ hubTab }),
  setInvOpen: (next) => set((state) => ({ invOpen: resolveState(next, state.invOpen) })),
  setInvFilter: (invFilter) => set({ invFilter }),
  setInvSort: (invSort) => set({ invSort }),
  setMapOpen: (next) => set((state) => ({ mapOpen: resolveState(next, state.mapOpen) })),
  setDiagnosticsOpen: (next) => set((state) => ({ diagnosticsOpen: resolveState(next, state.diagnosticsOpen) })),
  setFurnaceOpen: (next) => set((state) => ({ furnaceOpen: resolveState(next, state.furnaceOpen) })),
  setAnvilOpen: (next) => set((state) => ({ anvilOpen: resolveState(next, state.anvilOpen) })),
  setBrewingOpen: (next) => set((state) => ({ brewingOpen: resolveState(next, state.brewingOpen) })),
  setEnchantOpen: (next) => set((state) => ({ enchantOpen: resolveState(next, state.enchantOpen) })),
  setLoomOpen: (next) => set((state) => ({ loomOpen: resolveState(next, state.loomOpen) })),
  setElectronicsOpen: (next) => set((state) => ({ electronicsOpen: resolveState(next, state.electronicsOpen) })),
  setCodexOpen: (next) => set((state) => ({ codexOpen: resolveState(next, state.codexOpen) })),
  setBlueprintModalOpen: (next) => set((state) => ({ blueprintModalOpen: resolveState(next, state.blueprintModalOpen) })),
  setGarageOpen: (next) => set((state) => ({ garageOpen: resolveState(next, state.garageOpen) })),
  closeAllOverlays: () => set({
    isGameMenuOpen: false,
    isHowToPlayOpen: false,
    hubOpen: false,
    invOpen: false,
    mapOpen: false,
    diagnosticsOpen: false,
    furnaceOpen: false,
    anvilOpen: false,
    brewingOpen: false,
    enchantOpen: false,
    loomOpen: false,
    electronicsOpen: false,
    codexOpen: false,
    blueprintModalOpen: false,
    garageOpen: false,
  }),
}));

export const useUiStore = createUiStore();
