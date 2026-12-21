import { create } from 'zustand';
import type { InventorySortMode } from '../systems/inventoryEngine';
import type { ItemCategory } from '../types/omni';

export type HubTab = 'sectors' | 'crafting' | 'arsenal' | 'abilities' | 'contracts' | 'skills';
export type InventoryFilter = ItemCategory | 'all';
type BooleanUpdate = boolean | ((current: boolean) => boolean);

const resolveBoolean = (next: BooleanUpdate, current: boolean) =>
  typeof next === 'function' ? next(current) : next;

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
  setIsGameMenuOpen: (open: BooleanUpdate) => void;
  setIsHowToPlayOpen: (open: BooleanUpdate) => void;
  setHubOpen: (open: BooleanUpdate) => void;
  setHubTab: (tab: HubTab) => void;
  setInvOpen: (open: BooleanUpdate) => void;
  setInvFilter: (filter: InventoryFilter) => void;
  setInvSort: (sort: InventorySortMode) => void;
  setMapOpen: (open: BooleanUpdate) => void;
  setDiagnosticsOpen: (open: BooleanUpdate) => void;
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
  setIsGameMenuOpen: (next) => set((state) => ({ isGameMenuOpen: resolveBoolean(next, state.isGameMenuOpen) })),
  setIsHowToPlayOpen: (next) => set((state) => ({ isHowToPlayOpen: resolveBoolean(next, state.isHowToPlayOpen) })),
  setHubOpen: (next) => set((state) => ({ hubOpen: resolveBoolean(next, state.hubOpen) })),
  setHubTab: (hubTab) => set({ hubTab }),
  setInvOpen: (next) => set((state) => ({ invOpen: resolveBoolean(next, state.invOpen) })),
  setInvFilter: (invFilter) => set({ invFilter }),
  setInvSort: (invSort) => set({ invSort }),
  setMapOpen: (next) => set((state) => ({ mapOpen: resolveBoolean(next, state.mapOpen) })),
  setDiagnosticsOpen: (next) => set((state) => ({ diagnosticsOpen: resolveBoolean(next, state.diagnosticsOpen) })),
}));

export const useUiStore = createUiStore();
