import React, { useMemo, useState } from 'react';
import { MATERIALS, RARITY_COLOR } from '../constants';
import {
  canQueueBrew,
  CONCENTRATED_DURATION_MULT,
  getBrewRecipeCost,
  getPotionConsumableKey,
  MAX_ACTIVE_POTION_BUFFS,
  MAX_BREW_QUEUE_SLOTS,
  POTION_DEFS,
  type PotionDef,
} from '../systems/brewingEngine';
import type { BrewingSaveState, MaterialId } from '../types';

export interface BrewingModalProps {
  brewing: BrewingSaveState;
  availableMaterials: Partial<Record<MaterialId, number>>;
  consumables: Record<string, number>;
  source: 'citadel' | 'raid';
  onQueueBrew: (potion: PotionDef, qty: number, concentrated: boolean) => void;
  onClaimReady: () => void;
  onDrinkPotion: (potionId: string, concentrated: boolean) => void;
  onClose: () => void;
}

export const BrewingModal = React.memo(function BrewingModal({
  brewing,
  availableMaterials,
  consumables,
  source,
  onQueueBrew,
  onClaimReady,
  onDrinkPotion,
  onClose,
}: BrewingModalProps) {
  const [concentrated, setConcentrated] = useState(false);

  const readyCount = useMemo(
    () => brewing.jobs.filter((j) => j.completed || j.elapsedSec >= j.durationSec).length,
    [brewing.jobs],
  );
  const pendingCount = brewing.jobs.length - readyCount;

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#071618]/96 backdrop-blur-xl border border-teal-400/55 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.86)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-500/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-teal-300 tracking-wide">
              CHEMISTRY &amp; BREWING LAB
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
          <div className="text-[10px] text-teal-100/75 font-bold">
            Stack up to <b className="text-emerald-300">{MAX_ACTIVE_POTION_BUFFS} active potions</b> at once · Brews finish in real time during raids!
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Tier I Standard vs Tier II Concentrated Catalyst Toggle */}
      <div className="p-2.5 rounded-2xl bg-slate-950/75 border border-teal-500/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-black tracking-wider text-teal-200 uppercase">
            Potency Mode:
          </span>
          <button
            type="button"
            onClick={() => setConcentrated(false)}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition ${
              !concentrated
                ? 'bg-teal-400 text-slate-950 border-white'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-teal-400/50'
            }`}>
            Tier I · Standard
          </button>
          <button
            type="button"
            onClick={() => setConcentrated(true)}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition ${
              concentrated
                ? 'bg-gradient-to-r from-fuchsia-400 to-cyan-300 text-slate-950 border-white shadow-[0_0_14px_rgba(232,121,249,0.45)]'
                : 'bg-slate-900 text-fuchsia-200 border-fuchsia-500/45 hover:border-fuchsia-300'
            }`}>
            Tier II · Concentrated (+40% Dur)
          </button>
        </div>
        <span className="text-[10px] font-bold text-slate-400 tabular-nums">
          Queue {pendingCount}/{MAX_BREW_QUEUE_SLOTS}
        </span>
      </div>

      {/* Main 2-Column Body: Potion Catalog | Live Queue */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_252px] gap-3 min-h-0">
        {/* LEFT: 8 Potion Recipes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
          {POTION_DEFS.map((p) => {
            const cost = getBrewRecipeCost(p, concentrated);
            const c1 = canQueueBrew(brewing, p, availableMaterials, 1, concentrated);
            const c3 = canQueueBrew(brewing, p, availableMaterials, 3, concentrated);
            const stdOwned = consumables[getPotionConsumableKey(p.id, false)] ?? 0;
            const concOwned = consumables[getPotionConsumableKey(p.id, true)] ?? 0;
            const effDur = Math.round(p.durationSec * (concentrated ? CONCENTRATED_DURATION_MULT : 1));
            const drinkConc = concOwned > 0 && (concentrated || stdOwned === 0);
            const totalOwned = stdOwned + concOwned;

            return (
              <div
                key={p.id}
                className="p-2.5 rounded-2xl bg-slate-950/82 border flex flex-col justify-between gap-2 shadow-inner"
                style={{ borderColor: `${p.color}55`, borderTopWidth: 2, borderTopColor: RARITY_COLOR[p.rarity] }}>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black truncate flex items-center gap-1" style={{ color: p.color }}>
                      <span>{p.icon}</span>
                      <span>{p.name}</span>
                    </span>
                    <span className="px-1.5 py-0 rounded text-[8px] font-black border shrink-0 text-slate-200 border-slate-700 bg-slate-900">
                      {effDur}s
                    </span>
                  </div>
                  <div className="text-[9.5px] text-slate-300 leading-snug">{p.desc}</div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {Object.entries(cost).map(([mat, need]) => {
                      const have = availableMaterials[mat as MaterialId] ?? 0;
                      const ok = have >= (need ?? 0);
                      return (
                        <span
                          key={mat}
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border ${
                            ok
                              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          }`}
                          style={{ borderColor: ok ? `${MATERIALS[mat as MaterialId]?.color}66` : undefined }}>
                          {mat} {have}/{need}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/80">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!c1.ok}
                      onClick={() => onQueueBrew(p, 1, concentrated)}
                      className="min-h-[30px] rounded-lg bg-teal-400 hover:bg-teal-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                      BREW ×1
                    </button>
                    <button
                      type="button"
                      disabled={!c3.ok}
                      onClick={() => onQueueBrew(p, 3, concentrated)}
                      className="min-h-[30px] rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-fuchsia-400/45 text-fuchsia-200 font-black text-[9.5px]">
                      BREW ×3
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={totalOwned <= 0}
                    onClick={() => onDrinkPotion(p.id, drinkConc)}
                    className="w-full min-h-[28px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 border border-emerald-400/45 text-emerald-200 font-bold text-[9.5px]">
                    {totalOwned > 0
                      ? `DRINK NOW ${drinkConc ? '(II)' : '(I)'} · Own ${stdOwned}/${concOwned}`
                      : 'NO VIALS OWNED'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* RIGHT: Live Brewing Queue Strip */}
        <div className="flex flex-col gap-2 bg-slate-950/75 border border-teal-500/35 rounded-2xl p-2.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-[10px] font-black tracking-wider text-teal-300 uppercase">
              LIVE BREWING ({brewing.jobs.length})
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
                ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(45,212,191,0.45)] animate-pulse'
                : 'bg-slate-900 border border-slate-700 text-slate-500'
            }`}>
            {readyCount > 0 ? `CLAIM ALL BREWED (${readyCount})` : 'NO VIALS READY'}
          </button>

          <div className="flex flex-col gap-1.5 max-h-[250px] overflow-y-auto pr-1">
            {brewing.jobs.length === 0 ? (
              <div className="text-[10px] text-slate-500 text-center py-6">
                Queue reagents to distill active raid elixirs!
              </div>
            ) : (
              brewing.jobs.map((job) => {
                const done = Boolean(job.completed || job.elapsedSec >= job.durationSec);
                const pct = done ? 100 : Math.min(99, Math.round((job.elapsedSec / Math.max(0.1, job.durationSec)) * 100));
                const remSec = done ? 0 : Math.max(0, job.durationSec - job.elapsedSec);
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
                      <span className={`tabular-nums shrink-0 ${done ? 'text-emerald-300' : 'text-teal-300'}`}>
                        {done ? 'DONE' : `${Math.ceil(remSec)}s`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: done ? '#34d399' : job.color,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[8.5px] font-bold text-slate-400">
                      <span>{job.concentrated ? 'Tier II (+40%)' : 'Tier I Standard'}</span>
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
