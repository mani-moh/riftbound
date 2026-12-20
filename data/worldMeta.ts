import type { ContractDef, FactionId, MaterialId } from '../types';
import type { MusicTrack } from '../utils/helper';

export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'grid_runner',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/grid_runner.mp3',
    description: 'High-energy sci-fi extraction anthem.',
  },
  {
    name: 'titan_clash',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
    description: 'Intense orchestral boss battle music.',
  },
  {
    name: 'stellar_drift',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/stellar_drift.mp3',
    description: 'Calm floating Home Citadel ambience.',
  },
];

export const FACTIONS: FactionId[] = [
  'Vanguard',
  'Synth-Guild',
  'Wildkeepers',
  'Black Market',
  'Chrono-Order',
];

export const CONTRACTS: ContractDef[] = [
  { id: 'c_raiders', faction: 'Vanguard', title: 'Eliminate 6 Hostiles', objectiveType: 'kills', target: 6, rewardCredits: 320, rewardXp: 240, rewardRep: 20 },
  { id: 'c_harvest', faction: 'Wildkeepers', title: 'Harvest 5 Resource Nodes', objectiveType: 'harvest', target: 5, rewardCredits: 260, rewardXp: 200, rewardRep: 20 },
  { id: 'c_loot', faction: 'Black Market', title: 'Secure 400 Loot Value', objectiveType: 'loot', target: 400, rewardCredits: 420, rewardXp: 260, rewardRep: 25 },
  { id: 'c_hack', faction: 'Synth-Guild', title: 'Hack 1 Vault Terminal', objectiveType: 'hack', target: 1, rewardCredits: 380, rewardXp: 300, rewardRep: 25 },
  { id: 'c_boss', faction: 'Chrono-Order', title: 'Defeat Sector Apex Boss', objectiveType: 'boss', target: 1, rewardCredits: 750, rewardXp: 520, rewardRep: 40 },
  { id: 'c_build', faction: 'Vanguard', title: 'Build 3 Outpost Modules', objectiveType: 'build', target: 3, rewardCredits: 240, rewardXp: 180, rewardRep: 18 },
  { id: 'c_synth_outpost', faction: 'Synth-Guild', title: 'Deploy 4 Outpost Modules', objectiveType: 'build', target: 4, rewardCredits: 360, rewardXp: 260, rewardRep: 26 },
  { id: 'c_wild_extract', faction: 'Wildkeepers', title: 'Complete 1 Clean Extraction', objectiveType: 'extract', target: 1, rewardCredits: 440, rewardXp: 320, rewardRep: 28 },
  { id: 'c_market_skirmish', faction: 'Black Market', title: 'Eliminate 12 Hostiles', objectiveType: 'kills', target: 12, rewardCredits: 620, rewardXp: 420, rewardRep: 35 },
  { id: 'c_chrono_harvest', faction: 'Chrono-Order', title: 'Harvest 9 Resource Nodes', objectiveType: 'harvest', target: 9, rewardCredits: 480, rewardXp: 340, rewardRep: 30 },
];

export const CITADEL_NPCS = [
  { name: 'Vex (Armorer)', role: 'Crafts ammo & repairs gear' },
  { name: 'Kora (Chef)', role: 'Cooks buff meals passively' },
  { name: 'Mirel (Alchemist)', role: 'Brews medkits & serums' },
  { name: 'Tark (Mechanic)', role: 'Upgrades hover-skiffs & turrets' },
  { name: 'Sora (Botanist)', role: 'Grows herbs in hydroponics' },
  { name: 'Jett (Scout)', role: 'Reveals hidden vault coords' },
  { name: 'Nyx (Merchant)', role: 'Discounts mystery crates' },
  { name: 'Orin (Lorekeeper)', role: 'Decodes Rift relic bonuses' },
];

export const MYSTERY_CRATE_COST = 280;
export const INSURE_COST = 150;

export const DAILY_DEALS: Array<{ id: string; label: string; mat: MaterialId; amt: number; cost: number }> = [
  { id: 'deal_ti', label: 'Titanium Bundle', mat: 'Titanium', amt: 4, cost: 260 },
  { id: 'deal_co', label: 'Cobalt Pack', mat: 'Cobalt', amt: 4, cost: 210 },
  { id: 'deal_mi', label: 'Mithril Cache', mat: 'Mithril', amt: 2, cost: 340 },
  { id: 'deal_ae', label: 'Aether Shard', mat: 'Aether Shard', amt: 2, cost: 420 },
];
