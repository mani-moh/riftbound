import React, { useEffect, useMemo } from 'react';
import {
  emitProgressionEvaluation,
  evaluateCost,
  getGoalEvaluationForId,
} from '../systems/progressionEngine';
import { getToolUpgradeSpec } from '../systems/harvestingEngine';
import {
  BACKPACK_TIERS,
  getAvailableUpgradeGoals,
  SAFE_POCKET_TIERS,
} from '../systems/raidLoop';
import type { MaterialId, PersistentSaveData } from '../types';

export interface NextGoalWidgetProps {
  save: PersistentSaveData;
  onPinGoal: (goalId: string | null) => void;
  onUpgradeBackpack: () => void;
  onUpgradeSafePocket: () => void;
  onUpgradeTool?: () => void;
  onQuickBuyGoal: (goalId: string) => void;
}

export const NextGoalWidget = React.memo(function NextGoalWidget({
  save,
  onPinGoal,
  onUpgradeBackpack,
  onUpgradeSafePocket,
  onUpgradeTool,
  onQuickBuyGoal,
}: NextGoalWidgetProps) {
  const goals = useMemo(() => getAvailableUpgradeGoals(save), [save]);
  const pinned = goals.find((g) => g.id === save.pinnedGoalId) ?? goals[0] ?? null;

  const pinnedEval = useMemo(
    () => (pinned ? getGoalEvaluationForId(pinned.id, save) : null),
    [pinned, save],
  );

  // Emit progression evaluation outside render when the tracked goal or affordability changes.
  useEffect(() => {
    if (pinnedEval) emitProgressionEvaluation(pinnedEval);
  }, [pinnedEval?.goalId, pinnedEval?.ok, pinnedEval?.missingCredits, pinnedEval?.missingMatCount]);

  const nextBp = BACKPACK_TIERS.find((t) => t.tier === (save.backpackTier ?? 1) + 1);
  const nextSp = SAFE_POCKET_TIERS.find((t) => t.tier === (save.safePocketTier ?? 1) + 1);
  const nextTool = getToolUpgradeSpec(save.toolTier ?? 1);

  if (!pinned && !nextBp && !nextSp && !nextTool) return null;

  const nextBpEval = nextBp ? evaluateCost({ credits: nextBp.credits, mats: nextBp.mats }, save) : null;
  const nextSpEval = nextSp ? evaluateCost({ credits: nextSp.credits, mats: nextSp.mats }, save) : null;
  const nextToolEval = nextTool ? evaluateCost({ credits: nextTool.credits, mats: nextTool.mats }, save) : null;

  return (
    <div className="w-full p-2.5 rounded-2xl bg-slate-950/75 border border-cyan-400/35 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[9px] font-black tracking-widest text-cyan-300 uppercase">
            NEXT UPGRADE {save.pinnedGoalId === pinned?.id ? '· PINNED' : ''}
          </span>
          {pinned ? (
            <>
              <span className="text-xs font-black text-white truncate">
                {pinned.title} <span className="text-[10px] font-bold text-slate-400">({pinned.benefit})</span>
              </span>
              <div className="flex flex-wrap gap-1 mt-0.5 text-[9px] font-bold">
                <span className={`px-1.5 py-0.5 rounded border ${save.credits >= pinned.credits ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-amber-500/15 border-amber-400/40 text-amber-200'}`}>
                  CR {save.credits}/{pinned.credits}
                </span>
                {Object.entries(pinned.mats).map(([m, n]) => {
                  const have = save.stash[m as MaterialId] ?? 0;
                  const ok = have >= (n ?? 0);
                  return (
                    <span
                      key={m}
                      className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-400/40 text-rose-200'}`}>
                      {m} {have}/{n}
                    </span>
                  );
                })}
                {pinnedEval && !pinnedEval.ok && (
                  <span className="px-1.5 py-0.5 rounded border bg-slate-900/90 border-slate-700 text-slate-300">
                    {pinnedEval.summary}
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="text-xs font-bold text-emerald-300">All major upgrades unlocked!</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {pinned && pinnedEval?.ok && (
            <button
              type="button"
              onClick={() => onQuickBuyGoal(pinned.id)}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[10px]">
              UNLOCK NOW
            </button>
          )}
          {goals.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const idx = goals.findIndex((g) => g.id === pinned?.id);
                const next = goals[(idx + 1) % goals.length];
                onPinGoal(next.id);
              }}
              className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-[10px]">
              CYCLE
            </button>
          )}
        </div>
      </div>

      {/* Compact direct Rig Storage Upgrade Strip */}
      <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-800/80 text-[9px] font-bold">
        {nextBp ? (
          <button
            type="button"
            onClick={onUpgradeBackpack}
            disabled={!nextBpEval?.ok}
            className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-45 border border-sky-400/40 text-sky-200">
            Pack Lv.{nextBp.tier} ({nextBp.slots} slots) · {nextBp.credits} CR
          </button>
        ) : (
          <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
            Pack MAX ({save.backpackTier})
          </span>
        )}
        {nextSp ? (
          <button
            type="button"
            onClick={onUpgradeSafePocket}
            disabled={!nextSpEval?.ok}
            className="px-2 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 disabled:opacity-45 border border-fuchsia-400/40 text-fuchsia-200">
            Safe Pocket Lv.{nextSp.tier} ({nextSp.slots} slots) · {nextSp.credits} CR
          </button>
        ) : (
          <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
            Safe Pocket MAX ({save.safePocketTier})
          </span>
        )}
        {nextTool && onUpgradeTool ? (
          <button
            type="button"
            onClick={onUpgradeTool}
            disabled={!nextToolEval?.ok}
            className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 border border-amber-400/40 text-amber-200">
            Tool T{nextTool.toTier}: {nextTool.name.split(' ')[0]} · {nextTool.credits} CR
          </button>
        ) : (
          <span className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200">
            Tool MAX (T{save.toolTier ?? 1})
          </span>
        )}
      </div>
    </div>
  );
});
