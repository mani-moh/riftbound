import React from 'react';
import { RECIPES } from '../constants';
import type { MaterialId, RecipeDef } from '../types';

export interface CookingModalProps {
  stash: Record<MaterialId, number>;
  consumables: Record<string, number>;
  isCitadel: boolean;
  onCook: (recipe: RecipeDef, eatNow: boolean) => void;
  onClose: () => void;
}

const BUFF_TAG: Record<string, { label: string; color: string }> = {
  speed: { label: 'SPEED', color: '#38bdf8' },
  damage: { label: 'DMG +40%', color: '#fb923c' },
  shield: { label: 'SHIELD', color: '#22d3ee' },
  stealth: { label: 'STEALTH', color: '#c084fc' },
  lowgrav: { label: 'LOW-GRAV', color: '#e879f9' },
  thermal: { label: 'THERMAL', color: '#fbbf24' },
};

export const CookingModal = React.memo(function CookingModal({
  stash,
  consumables,
  isCitadel,
  onCook,
  onClose,
}: CookingModalProps) {
  const meals = RECIPES.filter((r) => r.category === 'meal');

  return (
    <div className="w-full max-w-xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#140d09]/95 backdrop-blur-xl border border-amber-400/55 rounded-3xl p-4 sm:p-5 flex flex-col gap-3 shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
      <div className="flex items-center justify-between gap-2 border-b border-amber-500/25 pb-2.5">
        <div>
          <h3 className="text-base sm:text-lg font-black text-amber-300 tracking-wide">
            CAMPFIRE COOKING POT
          </h3>
          <div className="text-[10px] text-amber-100/75 font-bold">
            Eat instantly for field buffs or pack rations for quick-use [H]
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Compact stash chips */}
      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
        {(['Wood', 'Coal', 'Sulfur', 'Quartz', 'Gold', 'Aether Shard'] as MaterialId[]).map((mat) => (
          <span
            key={mat}
            className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-amber-500/25 text-amber-100">
            {mat}: {isCitadel ? '∞' : stash[mat] ?? 0}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {meals.map((m) => {
          const canAfford =
            isCitadel ||
            Object.entries(m.inputs).every(
              ([mat, need]) => (stash[mat as MaterialId] ?? 0) >= (need ?? 0),
            );
          const packedCount = consumables[m.id] ?? 0;
          const bTag = m.buffType ? BUFF_TAG[m.buffType] : null;
          return (
            <div
              key={m.id}
              className="p-3 rounded-2xl bg-slate-950/80 border border-amber-500/30 flex flex-col justify-between gap-2 shadow-inner">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-black text-white truncate">
                    {m.name}
                  </span>
                  {bTag && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 border"
                      style={{
                        color: bTag.color,
                        borderColor: `${bTag.color}66`,
                        backgroundColor: `${bTag.color}18`,
                      }}>
                      {bTag.label}
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-bold text-emerald-300">
                  {m.outputLabel}
                </div>
                {m.effect && (
                  <div className="text-[9px] text-slate-400 leading-tight">
                    {m.effect}
                  </div>
                )}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {Object.entries(m.inputs).map(([mat, need]) => {
                    const have = stash[mat as MaterialId] ?? 0;
                    const ok = isCitadel || have >= (need ?? 0);
                    return (
                      <span
                        key={mat}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                          ok
                            ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                            : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                        }`}>
                        {mat} {isCitadel ? `x${need}` : `${have}/${need}`}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800/80">
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onCook(m, true)}
                  className="min-h-[36px] rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 disabled:opacity-35 text-slate-950 font-black text-[10px] tracking-wide">
                  EAT NOW
                </button>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onCook(m, false)}
                  className="min-h-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-sky-400/45 text-sky-200 font-bold text-[10px]">
                  PACK ({packedCount})
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
