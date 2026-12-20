import React, { useMemo, useState } from 'react';
import { ELEMENT_COLOR, RARITY_COLOR } from '../constants';
import { getItemMeta } from '../data/registry';
import {
  ensureWeaponDurability,
  getDurabilityCondition,
  getDurabilityPct,
  getEffectiveDurabilityMult,
  getTemperBonusMult,
  getTemperUpgradeSpec,
  MAX_TEMPER_LEVEL,
  repairAllCost,
  repairWeaponCost,
} from '../systems/durabilityEngine';
import type { MaterialId, WeaponDef, WeaponDurabilityEntry } from '../types';

export interface AnvilModalProps {
  ownedWeapons: WeaponDef[];
  equippedWeaponId: string;
  durabilityMap: Record<string, WeaponDurabilityEntry>;
  credits: number;
  stash: Partial<Record<MaterialId, number>>;
  consumables: Record<string, number>;
  source: 'citadel' | 'raid';
  onRepairWeapon: (weaponId: string) => void;
  onRepairAll: () => void;
  onTemperWeapon: (weaponId: string, useRawFallback: boolean) => void;
  onClose: () => void;
}

export const AnvilModal = React.memo(function AnvilModal({
  ownedWeapons,
  equippedWeaponId,
  durabilityMap,
  credits,
  stash,
  consumables,
  source,
  onRepairWeapon,
  onRepairAll,
  onTemperWeapon,
  onClose,
}: AnvilModalProps) {
  const [selectedId, setSelectedId] = useState<string>(equippedWeaponId || ownedWeapons[0]?.id || '');

  const selectedWeapon = useMemo(
    () => ownedWeapons.find((w) => w.id === selectedId) ?? ownedWeapons[0] ?? null,
    [ownedWeapons, selectedId],
  );

  const bulkRepair = useMemo(
    () => repairAllCost(durabilityMap, ownedWeapons),
    [durabilityMap, ownedWeapons],
  );

  const canAffordMats = (mats: Partial<Record<MaterialId, number>>) =>
    Object.entries(mats).every(([m, n]) => (stash[m as MaterialId] ?? 0) >= (n ?? 0));

  const canAffordIngots = (ingots: Record<string, number>) =>
    Object.entries(ingots).every(([id, n]) => (consumables[id] ?? 0) >= n);

  const canAffordRepairAll =
    bulkRepair.damagedCount > 0 &&
    credits >= bulkRepair.credits &&
    canAffordMats(bulkRepair.mats);

  const selEntry = selectedWeapon
    ? ensureWeaponDurability(durabilityMap[selectedWeapon.id], selectedWeapon.rarity)
    : null;
  const selPct = selEntry ? getDurabilityPct(selEntry.cur, selEntry.max) : 100;
  const selCond = selEntry ? getDurabilityCondition(selEntry.cur, selEntry.max) : 'PRISTINE';
  const selDurMult = selEntry ? getEffectiveDurabilityMult(selEntry.cur, selEntry.max) : 1;
  const selRepair = selectedWeapon && selEntry ? repairWeaponCost(selEntry, selectedWeapon.rarity) : null;
  const canAffordSelRepair = selRepair
    ? selRepair.missing > 0 && credits >= selRepair.credits && canAffordMats(selRepair.mats)
    : false;
  const selTemperSpec = selectedWeapon && selEntry ? getTemperUpgradeSpec(selEntry.temper, selectedWeapon.rarity) : null;
  const curTemperBonus = selEntry ? getTemperBonusMult(selEntry.temper) : getTemperBonusMult(0);
  const canTemperIngot = selTemperSpec ? credits >= selTemperSpec.credits && canAffordIngots(selTemperSpec.ingots) : false;
  const canTemperRaw = selTemperSpec ? credits >= selTemperSpec.credits && canAffordMats(selTemperSpec.rawFallback) : false;

  const condBadgeClass = (cond: 'PRISTINE' | 'SCUFFED' | 'WORN') =>
    cond === 'WORN'
      ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
      : cond === 'SCUFFED'
        ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
        : 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200';

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0f1622]/96 backdrop-blur-xl border border-slate-400/45 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-600/35 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-slate-100 tracking-wide">
              ANVIL REFORGER &amp; TEMPERING
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${
                source === 'citadel'
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-amber-500/20 border-amber-400/55 text-amber-200'
              }`}>
              {credits.toLocaleString()} CR · {source === 'citadel' ? 'CITADEL STASH' : 'STASH LINKED'}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 font-bold">
            Weapons never break or vanish — repair wear &amp; temper up to{' '}
            <b className="text-amber-300">[+{MAX_TEMPER_LEVEL}] Masterwork</b> using Blast Furnace alloys or raw ore!
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canAffordRepairAll}
            onClick={onRepairAll}
            className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-35 text-slate-950 font-black text-[10px]">
            {bulkRepair.damagedCount > 0
              ? `REPAIR ALL (${bulkRepair.damagedCount}) · ${bulkRepair.credits} CR`
              : 'ALL PRISTINE'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100">
            Close
          </button>
        </div>
      </div>

      {/* Main 2-Column Body: Owned Weapons/Tools | Selected Reforge & Temper Panel */}
      <div className="grid grid-cols-1 md:grid-cols-[270px_1fr] gap-3 min-h-0">
        {/* LEFT: Weapon & Tool List */}
        <div className="flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-1 bg-slate-950/65 border border-slate-700/80 rounded-2xl p-2">
          {ownedWeapons.map((w) => {
            const entry = ensureWeaponDurability(durabilityMap[w.id], w.rarity);
            const pct = getDurabilityPct(entry.cur, entry.max);
            const cond = getDurabilityCondition(entry.cur, entry.max);
            const active = selectedWeapon?.id === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`text-left p-2.5 rounded-xl border flex flex-col gap-1 transition ${
                  active
                    ? 'bg-slate-800/95 border-amber-300/80 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                    : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                }`}
                style={{ borderLeftWidth: 3, borderLeftColor: RARITY_COLOR[w.rarity] }}>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[11px] font-black truncate" style={{ color: RARITY_COLOR[w.rarity] }}>
                      {w.name}
                    </span>
                    {entry.temper > 0 && (
                      <span className="px-1 py-0 rounded bg-amber-400/25 border border-amber-300/70 text-[8px] font-black text-amber-200 shrink-0">
                        [+{entry.temper}]
                      </span>
                    )}
                  </div>
                  <span className={`px-1.5 py-0 rounded text-[8px] font-black border shrink-0 ${condBadgeClass(cond)}`}>
                    {cond}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(2, pct)}%`,
                      backgroundColor: cond === 'WORN' ? '#fb7185' : cond === 'SCUFFED' ? '#fbbf24' : '#34d399',
                    }}
                  />
                </div>
                <div className="flex justify-between text-[9px] font-bold text-slate-400 tabular-nums">
                  <span>{w.id === equippedWeaponId ? 'EQUIPPED' : w.cls}</span>
                  <span>{Math.round(entry.cur)}/{entry.max} ({pct}%)</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* RIGHT: Repair & Temper +1 Workstation */}
        {selectedWeapon && selEntry && (
          <div className="flex flex-col gap-3 bg-slate-950/65 border border-slate-700/80 rounded-2xl p-3">
            {/* Weapon Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base font-black" style={{ color: RARITY_COLOR[selectedWeapon.rarity] }}>
                    {selectedWeapon.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 text-[10px] font-black text-amber-200">
                    [+{selEntry.temper}]
                  </span>
                </div>
                <div className="text-[10px] font-bold text-slate-400 flex items-center gap-2 mt-0.5">
                  <span style={{ color: ELEMENT_COLOR[selectedWeapon.element] }}>{selectedWeapon.element}</span>
                  <span>·</span>
                  <span>{selectedWeapon.rarity} {selectedWeapon.cls}</span>
                  <span>·</span>
                  <span>Wear Output: {Math.round(selDurMult * 100)}%</span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${condBadgeClass(selCond)}`}>
                {selCond === 'WORN' ? 'WORN — NEEDS REPAIR' : selCond}
              </span>
            </div>

            {/* Repair Strip */}
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex justify-between text-[10px] font-black">
                  <span className="text-slate-200">DURABILITY</span>
                  <span className="tabular-nums text-slate-300">
                    {Math.round(selEntry.cur)} / {selEntry.max} ({selPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(2, selPct)}%`,
                      backgroundColor: selCond === 'WORN' ? '#fb7185' : selCond === 'SCUFFED' ? '#fbbf24' : '#34d399',
                    }}
                  />
                </div>
                {selRepair && selRepair.missing > 0 ? (
                  <div className="flex flex-wrap gap-1 text-[9px] font-bold pt-0.5">
                    <span className={`px-1.5 py-0.5 rounded border ${credits >= selRepair.credits ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                      {selRepair.credits} CR
                    </span>
                    {Object.entries(selRepair.mats).map(([m, n]) => {
                      const have = stash[m as MaterialId] ?? 0;
                      const ok = have >= (n ?? 0);
                      return (
                        <span key={m} className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                          {m} {have}/{n}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[9px] font-bold text-emerald-300">100% factory integrity — zero wear penalty.</div>
                )}
              </div>
              <button
                type="button"
                disabled={!canAffordSelRepair}
                onClick={() => onRepairWeapon(selectedWeapon.id)}
                className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-35 text-slate-950 font-black text-[11px] shrink-0">
                REPAIR
              </button>
            </div>

            {/* Temper +1 Masterwork Panel */}
            <div className="p-3 rounded-2xl bg-gradient-to-br from-slate-900/95 via-[#171828]/95 to-amber-950/35 border border-amber-400/45 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black tracking-wider text-amber-300 uppercase">
                  {selTemperSpec ? `TEMPER +${selTemperSpec.toTier} MASTERWORK` : 'MAX MASTERWORK [+5]'}
                </span>
                <div className="flex gap-1">
                  {Array.from({ length: MAX_TEMPER_LEVEL }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-2 rounded-sm border ${
                        selEntry.temper > idx
                          ? 'bg-amber-400 border-yellow-100 shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                          : 'bg-slate-800 border-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {selTemperSpec ? (
                <>
                  {/* Before -> After Stat Preview */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] tabular-nums">
                    <div className="p-1.5 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
                      <div className="text-[8px] font-bold text-slate-400">DMG</div>
                      <div className="font-black text-emerald-300">
                        {Math.round(selectedWeapon.damage * curTemperBonus.damageMult)} → {Math.round(selectedWeapon.damage * selTemperSpec.previewDamageMult)}
                      </div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
                      <div className="text-[8px] font-bold text-slate-400">ROF</div>
                      <div className="font-black text-amber-300">
                        {(selectedWeapon.fireRate * curTemperBonus.fireRateMult).toFixed(1)} → {(selectedWeapon.fireRate * selTemperSpec.previewFireRateMult).toFixed(1)}
                      </div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
                      <div className="text-[8px] font-bold text-slate-400">MAX DUR</div>
                      <div className="font-black text-cyan-300">
                        {selEntry.max} → {selTemperSpec.previewMaxDurability}
                      </div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
                      <div className="text-[8px] font-bold text-slate-400">CRIT</div>
                      <div className="font-black text-fuchsia-300">
                        +{Math.round(curTemperBonus.critBonus * 100)}% → +{selTemperSpec.previewCritPct}%
                      </div>
                    </div>
                  </div>

                  {/* Primary Alloy Path vs Raw Ore Fallback */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2 rounded-xl bg-slate-950/80 border border-amber-400/35 flex flex-col justify-between gap-1.5">
                      <div className="text-[9px] font-black text-amber-200 uppercase">Furnace Alloy Path</div>
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        <span className={`px-1.5 py-0.5 rounded border ${credits >= selTemperSpec.credits ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                          {selTemperSpec.credits} CR
                        </span>
                        {Object.entries(selTemperSpec.ingots).map(([id, n]) => {
                          const have = consumables[id] ?? 0;
                          const ok = have >= n;
                          return (
                            <span key={id} className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                              {getItemMeta(id).name} {have}/{n}
                            </span>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={!canTemperIngot}
                        onClick={() => onTemperWeapon(selectedWeapon.id, false)}
                        className="w-full min-h-[34px] rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 disabled:opacity-35 text-slate-950 font-black text-[10px]">
                        TEMPER +{selTemperSpec.toTier} (ALLOY)
                      </button>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80 flex flex-col justify-between gap-1.5">
                      <div className="text-[9px] font-black text-slate-300 uppercase">Raw Ore Fallback</div>
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        <span className={`px-1.5 py-0.5 rounded border ${credits >= selTemperSpec.credits ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                          {selTemperSpec.credits} CR
                        </span>
                        {Object.entries(selTemperSpec.rawFallback).map(([m, n]) => {
                          const have = stash[m as MaterialId] ?? 0;
                          const ok = have >= (n ?? 0);
                          return (
                            <span key={m} className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-300'}`}>
                              {m} {have}/{n}
                            </span>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={!canTemperRaw}
                        onClick={() => onTemperWeapon(selectedWeapon.id, true)}
                        className="w-full min-h-[34px] rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-sky-400/45 text-sky-200 font-black text-[10px]">
                        TEMPER +{selTemperSpec.toTier} (RAW)
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs font-black text-amber-300 text-center py-4">
                  ★ Peak Masterwork Achieved: +35% DMG · +20% ROF · +125 Max Dur · +5% Crit!
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
