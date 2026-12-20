import React, { useMemo, useState } from 'react';
import { MATERIALS, RARITY_COLOR } from '../constants';
import {
  canQueueSmelt,
  FUEL_DEFS,
  getQueueSpeedMultiplier,
  MAX_SMELT_QUEUE_SLOTS,
  SMELT_RECIPES,
  type SmeltRecipeDef,
} from '../systems/smeltingEngine';
import type { MaterialId, SmeltingSaveState } from '../types';

export interface FurnaceModalProps {
  smelting: SmeltingSaveState;
  availableMaterials: Partial<Record<MaterialId, number>>;
  source: 'citadel' | 'raid';
  onAddFuel: (fuelId: MaterialId) => void;
  onQueueRecipe: (recipe: SmeltRecipeDef, qty: number) => void;
  onClaimReady: () => void;
  onClose: () => void;
}

type FilterMode = 'all' | 'craftable' | 'ore' | 'alloy';

export const FurnaceModal = React.memo(function FurnaceModal({
  smelting,
  availableMaterials,
  source,
  onAddFuel,
  onQueueRecipe,
  onClaimReady,
  onClose,
}: FurnaceModalProps) {
  const [filter, setFilter] = useState<FilterMode>('all');

  const readyCount = useMemo(
    () => smelting.jobs.filter((j) => j.completed || j.elapsedSec >= j.durationSec).length,
    [smelting.jobs],
  );
  const pendingCount = smelting.jobs.length - readyCount;
  const qSpeed = getQueueSpeedMultiplier(smelting.queueSpeedTier);
  const effectiveSpeed = (smelting.fuelBurnLeftSec > 0 ? smelting.fuelSpeedMult : 0.55) * qSpeed;
  const fuelPct =
    smelting.fuelBurnLeftSec > 0 && smelting.fuelMaxBurnSec > 0
      ? Math.min(100, (smelting.fuelBurnLeftSec / smelting.fuelMaxBurnSec) * 100)
      : 0;

  const filteredRecipes = useMemo(() => {
    return SMELT_RECIPES.filter((r) => {
      if (filter === 'ore' && r.category !== 'ore') return false;
      if (filter === 'alloy' && r.category !== 'alloy') return false;
      if (filter === 'craftable') {
        return canQueueSmelt(smelting, r, availableMaterials, 1).ok;
      }
      return true;
    });
  }, [filter, smelting, availableMaterials]);

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#160e0a]/96 backdrop-blur-xl border border-orange-400/55 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.86)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-500/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-orange-300 tracking-wide">
              BLAST FURNACE &amp; SMELTER
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${
                source === 'citadel'
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-amber-500/20 border-amber-400/55 text-amber-200'
              }`}>
              {source === 'citadel' ? 'CITADEL STASH' : 'RAID BAG (FIELD)'}
            </span>
          </div>
          <div className="text-[10px] text-orange-100/75 font-bold">
            Live Queue · Smelts in real time even during raids · Speed:{' '}
            <b className="text-amber-300">{effectiveSpeed.toFixed(2)}×</b>
            {smelting.fuelHighTemp && smelting.fuelBurnLeftSec > 0 ? ' · HIGH-TEMP ACTIVE' : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Fuel Selector Strip + Active Kiln Burn Bar */}
      <div className="p-2.5 rounded-2xl bg-slate-950/75 border border-orange-500/35 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-black">
          <span className="text-orange-200">
            FUEL CHAMBER:{' '}
            {smelting.activeFuelId && smelting.fuelBurnLeftSec > 0 ? (
              <span className="text-amber-300">
                {smelting.activeFuelId} · {Math.ceil(smelting.fuelBurnLeftSec)}s left ({smelting.fuelSpeedMult.toFixed(2)}×)
                {smelting.fuelHighTemp ? ' · 🔥 HIGH-TEMP' : ''}
              </span>
            ) : (
              <span className="text-slate-400">IDLE (0.55× residual heat — load fuel!)</span>
            )}
          </span>
          <span className="text-slate-400">Queue {pendingCount}/{MAX_SMELT_QUEUE_SLOTS}</span>
        </div>
        <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-orange-500/25">
          <div
            className={`h-full transition-all duration-200 ${
              smelting.fuelHighTemp
                ? 'bg-gradient-to-r from-lime-400 via-amber-300 to-rose-400'
                : 'bg-gradient-to-r from-orange-600 via-orange-400 to-amber-300'
            }`}
            style={{ width: `${fuelPct}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FUEL_DEFS.map((f) => {
            const owned = availableMaterials[f.id] ?? 0;
            const active = smelting.activeFuelId === f.id && smelting.fuelBurnLeftSec > 0;
            return (
              <button
                key={f.id}
                type="button"
                disabled={owned <= 0}
                onClick={() => onAddFuel(f.id)}
                className={`px-2 py-1 rounded-xl border text-[10px] font-bold flex items-center gap-1.5 transition disabled:opacity-35 ${
                  active
                    ? 'bg-orange-500/25 border-amber-300 text-white shadow-[0_0_12px_rgba(251,146,60,0.35)]'
                    : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:border-orange-400/60'
                }`}>
                <span
                  className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                  style={{ backgroundColor: f.color }}
                />
                <span>{f.id}</span>
                <span className="text-amber-300">{f.speedMult.toFixed(2)}×</span>
                <span className="text-slate-400">{f.burnSec}s</span>
                {f.highTemp && (
                  <span className="px-1 rounded bg-rose-500/30 border border-rose-400/50 text-[8px] font-black text-rose-200">
                    HT
                  </span>
                )}
                <b className="text-slate-100 tabular-nums">({owned})</b>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Body: Recipes | Live Queue */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_250px] gap-3 min-h-0">
        {/* LEFT: Recipe List */}
        <div className="flex flex-col gap-2 bg-slate-950/65 border border-slate-700/80 rounded-2xl p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap gap-1">
              {([
                ['all', 'All'],
                ['craftable', 'Ready'],
                ['ore', 'Ores'],
                ['alloy', 'Alloys'],
              ] as Array<[FilterMode, string]>).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${
                    filter === id
                      ? 'bg-orange-400 text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-orange-400/50'
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[9px] font-bold text-slate-400">
              {filteredRecipes.length} recipes
            </span>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1">
            {filteredRecipes.length === 0 ? (
              <div className="text-[10px] text-slate-500 text-center py-6">
                No recipes match this filter right now.
              </div>
            ) : (
              filteredRecipes.map((r) => {
                const c1 = canQueueSmelt(smelting, r, availableMaterials, 1);
                const c5 = canQueueSmelt(smelting, r, availableMaterials, 5);
                const estSec = Math.max(1, Math.round(r.durationSec / effectiveSpeed));
                return (
                  <div
                    key={r.id}
                    className={`p-2.5 rounded-xl border flex flex-col gap-1.5 ${
                      c1.ok
                        ? 'bg-slate-900/95 border-orange-500/40'
                        : 'bg-slate-950/80 border-slate-800/90 opacity-85'
                    }`}
                    style={{ borderLeftWidth: 3, borderLeftColor: RARITY_COLOR[r.rarity] }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-black truncate" style={{ color: r.color }}>
                            {r.name}
                          </span>
                          <span className="text-[9px] font-bold text-emerald-300">
                            {r.outputLabel}
                          </span>
                          {r.requiresHighTemp && (
                            <span className="px-1 py-0 rounded bg-rose-500/25 border border-rose-400/55 text-[8px] font-black text-rose-200">
                              HIGH-TEMP
                            </span>
                          )}
                        </div>
                        <div className="text-[9px] text-slate-400 leading-tight mt-0.5">
                          {r.desc} · ~{estSec}s · +{r.xp} XP
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={!c1.ok}
                          onClick={() => onQueueRecipe(r, 1)}
                          className="px-2 py-1 rounded-lg bg-orange-400 hover:bg-orange-300 disabled:opacity-35 text-slate-950 font-black text-[9px]">
                          Q×1
                        </button>
                        <button
                          type="button"
                          disabled={!c5.ok}
                          onClick={() => onQueueRecipe(r, 5)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-amber-400/50 text-amber-200 font-black text-[9px]">
                          Q×5
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[9px] font-bold">
                      {Object.entries(r.inputs).map(([mat, need]) => {
                        const have = availableMaterials[mat as MaterialId] ?? 0;
                        const ok = have >= (need ?? 0);
                        return (
                          <span
                            key={mat}
                            className={`px-1.5 py-0.5 rounded border ${
                              ok
                                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            }`}
                            style={{ borderColor: ok ? `${MATERIALS[mat as MaterialId]?.color}66` : undefined }}>
                            {mat} {have}/{need}
                          </span>
                        );
                      })}
                      {!c1.ok && c1.reason && (
                        <span className="text-[8.5px] text-rose-300 ml-auto">{c1.reason}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Live Smelting Queue & Claim All */}
        <div className="flex flex-col gap-2 bg-slate-950/75 border border-orange-500/35 rounded-2xl p-2.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-[10px] font-black tracking-wider text-orange-300 uppercase">
              LIVE QUEUE ({smelting.jobs.length})
            </span>
            {readyCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400 text-[9px] font-black text-emerald-200 animate-pulse">
                {readyCount} READY
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={readyCount <= 0}
            onClick={onClaimReady}
            className={`w-full min-h-[40px] rounded-xl font-black text-[11px] tracking-wide transition ${
              readyCount > 0
                ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(74,222,128,0.45)] animate-pulse'
                : 'bg-slate-900 border border-slate-700 text-slate-500'
            }`}>
            {readyCount > 0 ? `CLAIM ALL READY (${readyCount})` : 'NO INGOTS READY'}
          </button>

          <div className="flex flex-col gap-1.5 max-h-[250px] overflow-y-auto pr-1">
            {smelting.jobs.length === 0 ? (
              <div className="text-[10px] text-slate-500 text-center py-6">
                Queue ores or alloys to start live smelting!
              </div>
            ) : (
              smelting.jobs.map((job) => {
                const done = Boolean(job.completed || job.elapsedSec >= job.durationSec);
                const pct = done ? 100 : Math.min(99, Math.round((job.elapsedSec / Math.max(0.1, job.durationSec)) * 100));
                const remSec = done ? 0 : Math.max(0, (job.durationSec - job.elapsedSec) / Math.max(0.1, effectiveSpeed));
                return (
                  <div
                    key={job.id}
                    className={`p-2 rounded-xl border flex flex-col gap-1 ${
                      done
                        ? 'bg-emerald-950/35 border-emerald-400/55'
                        : 'bg-slate-900/90 border-slate-700/80'
                    }`}>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                      <span className="truncate" style={{ color: job.color }}>
                        {job.recipeName}
                      </span>
                      <span className={`tabular-nums shrink-0 ${done ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {done ? 'DONE' : `${Math.ceil(remSec)}s`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          done
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-200'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[8.5px] font-bold text-slate-400">
                      <span>{job.outputLabel}</span>
                      <span>{pct}%</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
