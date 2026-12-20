import React, { useMemo, useState } from 'react';
import { MATERIAL_LIST, RARITY_COLOR, RECIPES, WEAPONS } from '../constants';
import { getItemMeta } from '../data/registry';
import { ARMOR_SETS, computeArmorStats } from '../systems/armorEngine';
import { POTION_DEFS } from '../systems/brewingEngine';
import { COLLECTOR_DRONE_DEFS, TECH_GADGET_DEFS } from '../systems/droneEngine';
import { ensureWeaponDurability } from '../systems/durabilityEngine';
import { getMultitoolTierDef, getRequiredToolTier } from '../systems/harvestingEngine';
import { SALVAGE_ARCHETYPES, SALVAGE_ARCHETYPE_IDS } from '../systems/salvageEngine';
import { getRecipeIngredients, SHAPED_GRID_RECIPES } from '../systems/shapedCrafting';
import { SMELT_RECIPES } from '../systems/smeltingEngine';
import type { PersistentSaveData, Rarity } from '../types';

export type CodexStationTarget =
  | 'field_2x2'
  | 'workbench_3x3'
  | 'blast_furnace'
  | 'anvil_reforger'
  | 'brewing_lab'
  | 'arcane_table'
  | 'loom_tailor'
  | 'electronics_bench'
  | 'cooking_pot';

export interface CraftingCodexModalProps {
  saveData: PersistentSaveData;
  isCitadel: boolean;
  onOpenStation: (station: CodexStationTarget) => void;
  onClose: () => void;
}

type CodexTab = 'stations' | 'tree';
type TreeFilter = 'all' | 'material' | 'alloy' | 'potion' | 'armor' | 'drone' | 'gadget';

interface TreeEntry {
  id: string;
  name: string;
  category: Exclude<TreeFilter, 'all'>;
  rarity: Rarity;
  color: string;
  reqToolTier?: number;
  sources: string[];
  usedIn: string[];
  desc: string;
}

export const CraftingCodexModal = React.memo(function CraftingCodexModal({
  saveData,
  isCitadel,
  onOpenStation,
  onClose,
}: CraftingCodexModalProps) {
  const [tab, setTab] = useState<CodexTab>('stations');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<TreeFilter>('all');
  const [selectedId, setSelectedId] = useState<string>('Iron');

  const curTool = useMemo(() => getMultitoolTierDef(saveData.toolTier ?? 1), [saveData.toolTier]);
  const armorStats = useMemo(() => computeArmorStats(saveData.equippedArmor), [saveData.equippedArmor]);
  const craftingSkill = saveData.skills.Crafting ?? { level: 1, xp: 0 };

  const temperedCount = useMemo(() => {
    const owned = WEAPONS.filter((w) => saveData.unlockedWeapons.includes(w.id));
    return owned.filter((w) => ensureWeaponDurability(saveData.weaponDurability?.[w.id], w.rarity).temper > 0).length;
  }, [saveData.unlockedWeapons, saveData.weaponDurability]);

  const readySmelts = useMemo(
    () => (saveData.smelting?.jobs.filter((j) => j.completed || j.elapsedSec >= j.durationSec).length ?? 0),
    [saveData.smelting],
  );
  const pendingSmelts = useMemo(
    () => (saveData.smelting?.jobs.filter((j) => !(j.completed || j.elapsedSec >= j.durationSec)).length ?? 0),
    [saveData.smelting],
  );
  const readyBrews = useMemo(
    () => (saveData.brewing?.jobs.filter((j) => j.completed || j.elapsedSec >= j.durationSec).length ?? 0),
    [saveData.brewing],
  );
  const pendingBrews = useMemo(
    () => (saveData.brewing?.jobs.filter((j) => !(j.completed || j.elapsedSec >= j.durationSec)).length ?? 0),
    [saveData.brewing],
  );

  const wornWeapons = useMemo(() => {
    const owned = WEAPONS.filter((w) => saveData.unlockedWeapons.includes(w.id));
    return owned.filter((w) => {
      const e = ensureWeaponDurability(saveData.weaponDurability?.[w.id], w.rarity);
      return e.cur / Math.max(1, e.max) < 0.5;
    }).length;
  }, [saveData.unlockedWeapons, saveData.weaponDurability]);

  const stations: Array<{
    id: CodexStationTarget;
    name: string;
    location: string;
    role: string;
    color: string;
    badge?: string;
    badgeTone?: 'ready' | 'active' | 'warn';
    alwaysOpenable?: boolean;
  }> = useMemo(
    () => [
      {
        id: 'field_2x2',
        name: 'Field Craft (2×2)',
        location: 'Anywhere · Rig [Tab]',
        role: 'Emergency medkits, bandages, planks, flares & lockpick pins.',
        color: '#38bdf8',
        alwaysOpenable: true,
      },
      {
        id: 'workbench_3x3',
        name: 'Tactical Workbench (3×3)',
        location: 'Citadel West Bay · Buildable',
        role: 'Full shaped crafting: chassis, scopes, capacitors, turrets & relic cases.',
        color: '#22d3ee',
      },
      {
        id: 'blast_furnace',
        name: 'Blast Furnace & Smelter',
        location: 'Citadel West Forge · Buildable',
        role: '4 fuel tiers refining ores into steel, gold wire, wafers & mythic ingots.',
        color: '#fb923c',
        badge:
          readySmelts > 0
            ? `${readySmelts} Ingot${readySmelts > 1 ? 's' : ''} Ready`
            : pendingSmelts > 0
              ? `${pendingSmelts} Smelting`
              : undefined,
        badgeTone: readySmelts > 0 ? 'ready' : 'active',
      },
      {
        id: 'anvil_reforger',
        name: 'Anvil Reforger',
        location: 'Citadel West Forge · Buildable',
        role: 'Repair wear (zero permanent breaks) & temper weapons [+1] to [+5].',
        color: '#cbd5e1',
        badge: wornWeapons > 0 ? `${wornWeapons} Need Repair` : undefined,
        badgeTone: 'warn',
      },
      {
        id: 'brewing_lab',
        name: 'Chemistry & Brewing Lab',
        location: 'Citadel East Bio-Dome · Buildable',
        role: 'Distill 8 elixirs (Tier I & Concentrated II) stacking up to 3 active buffs.',
        color: '#2dd4bf',
        badge:
          readyBrews > 0
            ? `${readyBrews} Vial${readyBrews > 1 ? 's' : ''} Ready`
            : pendingBrews > 0
              ? `${pendingBrews} Brewing`
              : undefined,
        badgeTone: readyBrews > 0 ? 'ready' : 'active',
      },
      {
        id: 'arcane_table',
        name: 'Arcane Enchanting Table',
        location: 'Citadel South Hall · Buildable',
        role: 'Bind tiered runes (I–III), Essence rerolls, upgrades & 50% disenchanting.',
        color: '#c084fc',
      },
      {
        id: 'loom_tailor',
        name: 'Loom & Exo-Armor Tailor',
        location: 'Citadel West-North · Buildable',
        role: 'Craft 5 Exo-Armor sets (15 pieces) with 3-piece bonuses & live armor sync.',
        color: '#38bdf8',
      },
      {
        id: 'electronics_bench',
        name: 'Electronics Bench & Drones',
        location: 'Citadel North-East · Buildable',
        role: 'Fabricate MK-I/II/III collector drones, Vault Keycards & Signal Flares.',
        color: '#a855f7',
      },
      {
        id: 'cooking_pot',
        name: 'Campfire & Field Kitchen',
        location: 'Citadel Plaza & Spawn · Buildable',
        role: 'Cook field rations for instant HP/SHD & long buffs or pack for [H].',
        color: '#fbbf24',
      },
    ],
    [pendingBrews, pendingSmelts, readyBrews, readySmelts, wornWeapons],
  );

  // Build unified cross-station dependency index (material -> sources & consumers)
  const treeEntries = useMemo<TreeEntry[]>(() => {
    const consumersByKey = new Map<string, Set<string>>();
    const addConsumer = (key: string, label: string) => {
      let set = consumersByKey.get(key);
      if (!set) {
        set = new Set<string>();
        consumersByKey.set(key, set);
      }
      set.add(label);
    };

    for (const r of SHAPED_GRID_RECIPES) {
      for (const m of Object.keys(getRecipeIngredients(r))) addConsumer(m, `Grid: ${r.name}`);
    }
    for (const r of SMELT_RECIPES) {
      for (const m of Object.keys(r.inputs)) addConsumer(m, `Smelt: ${r.name}`);
    }
    for (const p of POTION_DEFS) {
      for (const m of Object.keys(p.inputs)) addConsumer(m, `Brew: ${p.name}`);
      for (const m of Object.keys(p.catalyst)) addConsumer(m, `Brew II: ${p.name}`);
    }
    for (const set of ARMOR_SETS) {
      for (const pc of set.pieces) {
        for (const m of Object.keys(pc.mats)) addConsumer(m, `Loom: ${pc.name}`);
      }
    }
    for (const d of COLLECTOR_DRONE_DEFS) {
      for (const m of Object.keys(d.cost.mats)) addConsumer(m, `Drone: ${d.shortName}`);
      for (const a of Object.keys(d.cost.alloys)) addConsumer(a, `Drone: ${d.shortName}`);
    }
    for (const g of TECH_GADGET_DEFS) {
      for (const m of Object.keys(g.cost.mats)) addConsumer(m, `Gadget: ${g.shortName}`);
      for (const a of Object.keys(g.cost.alloys)) addConsumer(a, `Gadget: ${g.shortName}`);
    }
    for (const r of RECIPES) {
      for (const m of Object.keys(r.inputs)) addConsumer(m, `Craft: ${r.name}`);
    }

    const out: TreeEntry[] = [];

    // Raw Materials
    for (const m of MATERIAL_LIST) {
      const reqTier = getRequiredToolTier(m.id);
      const sources: string[] = [`Harvest Node (Tool T${reqTier}+)`];
      for (const sid of SALVAGE_ARCHETYPE_IDS) {
        const sDef = SALVAGE_ARCHETYPES[sid];
        if (
          sDef.primaryDrops.some((d) => d.material === m.id) ||
          sDef.bonusMaterial === m.id ||
          sDef.highTierBonusMaterial === m.id
        ) {
          sources.push(`Salvage: ${sDef.name}`);
        }
      }
      for (const sr of SMELT_RECIPES) {
        if (sr.materialId === m.id) sources.push(`Blast Furnace: ${sr.name}`);
      }
      out.push({
        id: m.id,
        name: m.id,
        category: 'material',
        rarity: m.rarity,
        color: m.color,
        reqToolTier: reqTier,
        sources,
        usedIn: Array.from(consumersByKey.get(m.id) ?? []).slice(0, 12),
        desc: `Tier ${m.tier} resource · Base value ${m.value} CR · Requires Multitool T${reqTier}.`,
      });
    }

    // Refined Furnace Alloys / Ingots
    for (const sr of SMELT_RECIPES) {
      if (sr.outputKind !== 'ingot') continue;
      const inList = Object.entries(sr.inputs)
        .map(([k, v]) => `${k}×${v}`)
        .join(' + ');
      out.push({
        id: sr.outputItemId,
        name: sr.name,
        category: 'alloy',
        rarity: sr.rarity,
        color: sr.color,
        sources: [`Blast Furnace (${inList})${sr.requiresHighTemp ? ' · High-Temp Fuel' : ''}`],
        usedIn: [
          ...Array.from(consumersByKey.get(sr.outputItemId) ?? []),
          sr.outputItemId === 'tempered_steel_alloy' ? 'Anvil: Temper +1' : '',
          sr.outputItemId === 'conductive_gold_wire' ? 'Anvil: Temper +2' : '',
          sr.outputItemId === 'cobalt_titanium_plate' ? 'Anvil: Temper +3' : '',
          sr.outputItemId === 'mithril_aether_bar' ? 'Anvil: Temper +4/+5' : '',
          sr.outputItemId === 'stabilized_rift_ingot' ? 'Anvil: Temper +5' : '',
        ].filter(Boolean),
        desc: sr.desc,
      });
    }

    // Potions
    for (const p of POTION_DEFS) {
      const inList = Object.entries(p.inputs)
        .map(([k, v]) => `${k}×${v}`)
        .join(' + ');
      out.push({
        id: p.id,
        name: p.name,
        category: 'potion',
        rarity: p.rarity,
        color: p.color,
        sources: [`Brewing Lab (${inList}) · ${p.brewSec}s`],
        usedIn: ['Drink in Raid/Citadel (max 3 active buffs)', 'Rig [Tab] quick-use'],
        desc: p.desc,
      });
    }

    // Exo-Armor Sets
    for (const s of ARMOR_SETS) {
      out.push({
        id: s.id,
        name: `${s.name} (3pc)`,
        category: 'armor',
        rarity: s.rarity,
        color: s.accentColor,
        sources: [`Loom Tailor (Helm / Chest / Boots)`],
        usedIn: [`3pc Set Bonus: ${s.setBonusDesc}`],
        desc: s.tagline,
      });
    }

    // Collector Drones
    for (const d of COLLECTOR_DRONE_DEFS) {
      const inList = [
        ...Object.entries(d.cost.mats).map(([k, v]) => `${k}×${v}`),
        ...Object.entries(d.cost.alloys).map(([k, v]) => `${getItemMeta(k).name}×${v}`),
      ].join(' + ');
      out.push({
        id: d.id,
        name: d.name,
        category: 'drone',
        rarity: d.rarity,
        color: d.accent,
        sources: [`Electronics Bench (${inList})`],
        usedIn: ['Deploy inside Raids (max 2 active)', 'Rig [Tab] quick-deploy'],
        desc: d.desc,
      });
    }

    // Tech Gadgets
    for (const g of TECH_GADGET_DEFS) {
      const inList = [
        ...Object.entries(g.cost.mats).map(([k, v]) => `${k}×${v}`),
        ...Object.entries(g.cost.alloys).map(([k, v]) => `${getItemMeta(k).name}×${v}`),
      ].join(' + ');
      out.push({
        id: g.id,
        name: g.name,
        category: 'gadget',
        rarity: g.rarity,
        color: g.color,
        sources: [`Electronics Bench (${inList})`],
        usedIn: [g.id === 'gadget_vault_keycard' ? 'Chrono-Hack Vault Bypass' : g.id === 'gadget_signal_flare' ? 'Raid Emergency Airdrop' : 'Tactical Stockpile'],
        desc: g.desc,
      });
    }

    return out;
  }, []);

  const filteredTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    return treeEntries.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.desc.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catFilter, search, treeEntries]);

  const activeEntry = useMemo(
    () => filteredTree.find((e) => e.id === selectedId) ?? filteredTree[0] ?? treeEntries[0],
    [filteredTree, selectedId, treeEntries],
  );

  const totalAlerts = readySmelts + readyBrews;

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#07111e]/97 backdrop-blur-xl border border-amber-400/50 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.92)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-amber-300 tracking-wide">
              CRAFTING &amp; STATION CODEX
            </h3>
            {totalAlerts > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-emerald-500/25 border-emerald-400 text-emerald-200 animate-pulse">
                {totalAlerts} READY
              </span>
            )}
          </div>
          <div className="text-[10px] text-slate-300 font-bold">
            Unified guide across all 9 stations, ore hardness tiers, alloys, potions, armor &amp; drones.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Player Crafting Mastery Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[9.5px] font-bold">
        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80">
          <div className="text-[8px] text-slate-400 uppercase font-black">Multitool</div>
          <div className="font-black truncate" style={{ color: curTool.accent }}>
            T{curTool.tier}/6 · {curTool.shortName}
          </div>
        </div>
        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80">
          <div className="text-[8px] text-slate-400 uppercase font-black">Crafting Skill</div>
          <div className="font-black text-sky-300">Lv.{craftingSkill.level}</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80">
          <div className="text-[8px] text-slate-400 uppercase font-black">Tempered</div>
          <div className="font-black text-amber-300">{temperedCount} Weapon{temperedCount === 1 ? '' : 's'}</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80">
          <div className="text-[8px] text-slate-400 uppercase font-black">Stations</div>
          <div className="font-black text-emerald-300">9 / 9 Online</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80 col-span-2 sm:col-span-1">
          <div className="text-[8px] text-slate-400 uppercase font-black">Armor Set</div>
          <div className="font-black text-cyan-200 truncate">
            {armorStats.activeSetName ?? 'Mixed / None'}
          </div>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setTab('stations')}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${
            tab === 'stations'
              ? 'bg-amber-400 text-slate-950 border-white'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400/50'
          }`}>
          Station Directory (9)
        </button>
        <button
          type="button"
          onClick={() => setTab('tree')}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${
            tab === 'tree'
              ? 'bg-cyan-400 text-slate-950 border-white'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
          }`}>
          Recipe &amp; Material Tree ({treeEntries.length})
        </button>
      </div>

      {/* TAB 1: Station Directory */}
      {tab === 'stations' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
          {stations.map((st) => {
            const canOpen = isCitadel || st.alwaysOpenable;
            return (
              <div
                key={st.id}
                className="p-2.5 rounded-2xl bg-slate-950/85 border flex flex-col justify-between gap-2"
                style={{ borderColor: `${st.color}55`, borderTopWidth: 3, borderTopColor: st.color }}>
                <div className="flex flex-col gap-1">
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-xs font-black leading-tight" style={{ color: st.color }}>
                      {st.name}
                    </span>
                    {st.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[8px] font-black border shrink-0 ${
                          st.badgeTone === 'ready'
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 animate-pulse'
                            : st.badgeTone === 'warn'
                              ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                              : 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                        }`}>
                        {st.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-[8.5px] font-bold text-slate-400">{st.location}</div>
                  <div className="text-[9.5px] text-slate-300 leading-snug">{st.role}</div>
                </div>
                <button
                  type="button"
                  disabled={!canOpen}
                  onClick={() => onOpenStation(st.id)}
                  className="w-full min-h-[30px] rounded-xl font-black text-[9.5px] transition disabled:opacity-35 text-slate-950 hover:brightness-110"
                  style={{ backgroundColor: canOpen ? st.color : '#475569' }}>
                  {canOpen ? 'OPEN STATION' : 'CITADEL / BUILD [E]'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Recipe & Material Tree Browser */}
      {tab === 'tree' && (
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3 min-h-0">
          {/* Left: Filterable Item List */}
          <div className="flex flex-col gap-2 bg-slate-950/70 border border-slate-700/80 rounded-2xl p-2.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ores, alloys, potions..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <div className="flex flex-wrap gap-1">
              {([
                ['all', 'All'],
                ['material', 'Ores'],
                ['alloy', 'Alloys'],
                ['potion', 'Potions'],
                ['armor', 'Armor'],
                ['drone', 'Drones'],
                ['gadget', 'Tech'],
              ] as Array<[TreeFilter, string]>).map(([fId, label]) => (
                <button
                  key={fId}
                  type="button"
                  onClick={() => setCatFilter(fId)}
                  className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border ${
                    catFilter === fId
                      ? 'bg-cyan-400 text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-1 max-h-56 md:max-h-[250px] overflow-y-auto pr-1">
              {filteredTree.map((entry) => {
                const active = activeEntry?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`text-left px-2 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-[10px] font-bold ${
                      active
                        ? 'bg-slate-800 border-cyan-300 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}>
                    <span className="truncate" style={{ color: entry.color }}>
                      {entry.name}
                    </span>
                    <span className="text-[8px] uppercase text-slate-400 shrink-0">
                      {entry.reqToolTier ? `T${entry.reqToolTier}` : entry.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Entry Dependency Details */}
          {activeEntry && (
            <div className="p-3 rounded-2xl bg-slate-950/75 border border-slate-700/80 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black" style={{ color: activeEntry.color }}>
                      {activeEntry.name}
                    </span>
                    <span
                      className="px-1.5 py-0 rounded text-[8px] font-black border"
                      style={{ color: RARITY_COLOR[activeEntry.rarity], borderColor: `${RARITY_COLOR[activeEntry.rarity]}66` }}>
                      {activeEntry.rarity}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{activeEntry.desc}</div>
                </div>
                {activeEntry.reqToolTier && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${
                      curTool.tier >= activeEntry.reqToolTier
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    }`}>
                    {curTool.tier >= activeEntry.reqToolTier
                      ? `✓ TOOL T${activeEntry.reqToolTier}`
                      : `NEED TOOL T${activeEntry.reqToolTier}`}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <div className="text-[9px] font-black tracking-widest text-emerald-300 uppercase">
                  Where to Obtain
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeEntry.sources.map((src, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-lg bg-emerald-950/35 border border-emerald-500/35 text-[9.5px] font-bold text-emerald-200">
                      {src}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="text-[9px] font-black tracking-widest text-amber-300 uppercase">
                  Used In / Recipes &amp; Upgrades ({activeEntry.usedIn.length})
                </div>
                <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1">
                  {activeEntry.usedIn.length === 0 ? (
                    <span className="text-[10px] text-slate-500">End-product item — ready for direct use or sale.</span>
                  ) : (
                    activeEntry.usedIn.map((use, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[9.5px] font-bold text-slate-200">
                        {use}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
