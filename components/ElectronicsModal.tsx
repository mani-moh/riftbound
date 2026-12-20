import React from 'react';
import { RARITY_COLOR } from '../constants';
import { getItemMeta } from '../data/registry';
import {
  canCraftTechItem,
  COLLECTOR_DRONE_DEFS,
  type CollectorDroneTierId,
  MAX_ACTIVE_COLLECTOR_DRONES,
  TECH_GADGET_DEFS,
  type TechGadgetId,
} from '../systems/droneEngine';
import type { HudActiveDrone, MaterialId, PersistentSaveData } from '../types';

export interface ElectronicsModalProps {
  saveData: PersistentSaveData;
  isCitadel: boolean;
  activeDrones: HudActiveDrone[];
  onCraftItem: (itemId: string) => void;
  onDeployDrone: (tierId: CollectorDroneTierId) => void;
  onUseGadget: (gadgetId: TechGadgetId) => void;
  onClose: () => void;
}

function formatAlloyName(id: string): string {
  const meta = getItemMeta(id);
  return meta?.name && meta.name !== id ? meta.name : id.replace(/_/g, ' ');
}

export const ElectronicsModal = React.memo(function ElectronicsModal({
  saveData,
  isCitadel,
  activeDrones,
  onCraftItem,
  onDeployDrone,
  onUseGadget,
  onClose,
}: ElectronicsModalProps) {
  const inv = saveData.droneInventory ?? {};
  const canDeployMore = !isCitadel && activeDrones.length < MAX_ACTIVE_COLLECTOR_DRONES;

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#06121e]/96 backdrop-blur-xl border border-cyan-400/55 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.9)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/30 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-cyan-200 tracking-wide">
              ELECTRONICS BENCH &amp; DRONES
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-amber-500/20 border-amber-300/60 text-amber-200">
              {saveData.credits.toLocaleString()} CR
            </span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-cyan-500/20 border-cyan-300/55 text-cyan-100">
              ACTIVE {activeDrones.length}/{MAX_ACTIVE_COLLECTOR_DRONES}
            </span>
          </div>
          <div className="text-[10px] text-slate-300 font-bold">
            Fabricate autonomous mining/salvage drones &amp; Vault gadgets using Blast Furnace alloys!
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Live Deployed Collector Drones Strip */}
      {activeDrones.length > 0 && (
        <div className="p-2.5 rounded-2xl bg-slate-950/80 border border-cyan-400/40 flex flex-wrap gap-2 items-center">
          <span className="text-[9px] font-black tracking-widest text-cyan-300 uppercase">
            DEPLOYED:
          </span>
          {activeDrones.map((ad) => {
            const pct = Math.max(0, Math.min(100, (ad.batteryLeft / Math.max(1, ad.maxBattery)) * 100));
            return (
              <div
                key={ad.id}
                className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-900 border text-[10px] font-bold"
                style={{ borderColor: `${ad.color}88` }}>
                <span className="font-black" style={{ color: ad.color }}>{ad.shortName}</span>
                <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, backgroundColor: ad.color }} />
                </div>
                <span className="tabular-nums text-slate-200">{Math.ceil(ad.batteryLeft)}s</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Deployable Auto-Harvest Collector Drones */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-sky-300 uppercase">
          AUTONOMOUS COLLECTOR DRONES (MAX {MAX_ACTIVE_COLLECTOR_DRONES} ACTIVE)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {COLLECTOR_DRONE_DEFS.map((d) => {
            const owned = inv[d.id] ?? 0;
            const check = canCraftTechItem(d.id, saveData);
            return (
              <div
                key={d.id}
                className="p-3 rounded-2xl bg-slate-950/85 border flex flex-col justify-between gap-2 shadow-inner"
                style={{ borderColor: `${d.accent}66`, borderTopWidth: 3, borderTopColor: RARITY_COLOR[d.rarity] }}>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black leading-tight" style={{ color: d.accent }}>
                      {d.shortName}
                    </span>
                    <span className="px-1.5 py-0 rounded bg-slate-900 border border-slate-700 text-[8.5px] font-black text-slate-200 shrink-0 tabular-nums">
                      OWN {owned}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-white leading-tight">{d.name}</div>
                  <div className="text-[9px] text-slate-300 leading-snug">{d.desc}</div>
                  <div className="flex flex-wrap gap-1 pt-0.5 text-[8px] font-black">
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-200">
                      {d.batterySec}s
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-200">
                      {d.searchRadius}m
                    </span>
                    {d.canMineNodes && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                        MINE T{d.maxNodeTier}
                      </span>
                    )}
                    {d.canSalvageProps && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-400/40 text-orange-200">
                        SALVAGE
                      </span>
                    )}
                    {d.canVacuumLoot && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
                        VACUUM
                      </span>
                    )}
                    {d.autoSmeltBonus && (
                      <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200">
                        SMELT + VAULT
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-800/80">
                  <div className="flex flex-wrap gap-1 text-[8px] font-bold">
                    <span className={`px-1 py-0 rounded border ${saveData.credits >= d.cost.credits ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                      {d.cost.credits} CR
                    </span>
                    {(Object.entries(d.cost.mats) as Array<[MaterialId, number | undefined]>).map(([m, n]) => {
                      const need = n ?? 0;
                      const ok = (saveData.stash[m] ?? 0) >= need;
                      return (
                        <span key={m} className={`px-1 py-0 rounded border ${ok ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                          {m} {saveData.stash[m] ?? 0}/{need}
                        </span>
                      );
                    })}
                    {Object.entries(d.cost.alloys).map(([id, n]) => {
                      const need = n ?? 0;
                      const ok = (saveData.consumables[id] ?? 0) >= need;
                      return (
                        <span key={id} className={`px-1 py-0 rounded border ${ok ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                          {formatAlloyName(id)} {saveData.consumables[id] ?? 0}/{need}
                        </span>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!check.ok}
                      onClick={() => onCraftItem(d.id)}
                      className="min-h-[30px] rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                      CRAFT
                    </button>
                    <button
                      type="button"
                      disabled={owned <= 0 || !canDeployMore}
                      onClick={() => onDeployDrone(d.id)}
                      title={isCitadel ? 'Deploy inside any Raid sector' : activeDrones.length >= MAX_ACTIVE_COLLECTOR_DRONES ? 'Max 2 active drones' : 'Deploy Drone'}
                      className="min-h-[30px] rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                      {isCitadel ? 'RAID ONLY' : 'DEPLOY'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Craftable Electronics Gadgets */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
          TACTICAL ELECTRONICS GADGETS
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {TECH_GADGET_DEFS.map((g) => {
            const owned = inv[g.id] ?? 0;
            const check = canCraftTechItem(g.id, saveData);
            const canUseNow = !isCitadel && owned > 0 && g.id === 'gadget_signal_flare';
            return (
              <div
                key={g.id}
                className="p-3 rounded-2xl bg-slate-950/85 border flex flex-col justify-between gap-2"
                style={{ borderColor: `${g.color}55`, borderLeftWidth: 3, borderLeftColor: g.color }}>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black truncate" style={{ color: g.color }}>
                      {g.shortName}
                    </span>
                    <span className="px-1.5 py-0 rounded bg-slate-900 border border-slate-700 text-[8.5px] font-black text-slate-200 tabular-nums shrink-0">
                      OWN {owned}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-white leading-tight">{g.name}</div>
                  <div className="text-[9px] text-slate-300 leading-snug">{g.desc}</div>
                </div>

                <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-800/80">
                  <div className="flex flex-wrap gap-1 text-[8px] font-bold">
                    <span className={`px-1 py-0 rounded border ${saveData.credits >= g.cost.credits ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                      {g.cost.credits} CR
                    </span>
                    {(Object.entries(g.cost.mats) as Array<[MaterialId, number | undefined]>).map(([m, n]) => {
                      const need = n ?? 0;
                      const ok = (saveData.stash[m] ?? 0) >= need;
                      return (
                        <span key={m} className={`px-1 py-0 rounded border ${ok ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                          {m} {saveData.stash[m] ?? 0}/{need}
                        </span>
                      );
                    })}
                    {Object.entries(g.cost.alloys).map(([id, n]) => {
                      const need = n ?? 0;
                      const ok = (saveData.consumables[id] ?? 0) >= need;
                      return (
                        <span key={id} className={`px-1 py-0 rounded border ${ok ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                          {formatAlloyName(id)} {saveData.consumables[id] ?? 0}/{need}
                        </span>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!check.ok}
                      onClick={() => onCraftItem(g.id)}
                      className="min-h-[28px] rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                      CRAFT
                    </button>
                    {g.id === 'gadget_signal_flare' ? (
                      <button
                        type="button"
                        disabled={!canUseNow}
                        onClick={() => onUseGadget(g.id)}
                        className="min-h-[28px] rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                        {isCitadel ? 'RAID' : 'LAUNCH'}
                      </button>
                    ) : (
                      <span className="min-h-[28px] rounded-lg bg-slate-900 border border-slate-700 text-[8.5px] font-bold text-slate-400 flex items-center justify-center text-center px-1">
                        {g.id === 'gadget_vault_keycard' ? 'AT VAULT' : 'STOCKED'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
});
