import {
  canUnlockNode,
  getCitadelUpgradeDef,
  getStationDef,
  getUnlockNodeDef,
  type NodeUnlockCheck,
  type ProgressionCost,
  type StationId,
} from '../data/progressionRegistry';
import { getAbility, getWeapon } from '../data/registry';
import type { MaterialId, PersistentSaveData } from '../types';
import { eventBus } from './eventBus';
import { getToolUpgradeSpec } from './harvestingEngine';

/**
 * Pure Progression & Processing-Queue Engine (zero React dependency).
 * Evaluates missing credits/materials for stations, Citadel upgrades, weapons,
 * abilities, and unlock nodes, plus deterministic ticking of smelting/brewing/NPC queues.
 */

export interface AffordabilityResult {
  ok: boolean;
  missingCredits: number;
  missingMats: Partial<Record<MaterialId, number>>;
  missingMatCount: number;
  summary: string;
}

export interface GoalEvaluation extends AffordabilityResult {
  goalId: string;
  kind: 'station' | 'upgrade' | 'node' | 'goal';
  creditsNeeded: number;
  matsNeeded: Partial<Record<MaterialId, number>>;
  missingPrereqs: string[];
}

export interface ProcessingJob {
  id: string;
  stationId: StationId;
  recipeId: string;
  startedAt: number;
  durationSec: number;
  elapsedSec?: number;
  outputItemId: string;
  outputQty: number;
}

export interface QueueTickResult {
  activeJobs: ProcessingJob[];
  completedJobs: ProcessingJob[];
}

export interface ExtractedOutputs {
  outputs: Record<string, number>;
  entries: Array<{ itemId: string; qty: number }>;
  totalQty: number;
}

function buildMissingSummary(
  missingCredits: number,
  missingMats: Partial<Record<MaterialId, number>>,
  missingPrereqs: readonly string[] = [],
): string {
  const parts: string[] = [];
  if (missingPrereqs.length > 0) {
    parts.push(`Requires ${missingPrereqs.join(', ')}`);
  }
  if (missingCredits > 0) {
    parts.push(`${missingCredits} CR`);
  }
  for (const [mat, qty] of Object.entries(missingMats)) {
    if (qty && qty > 0) parts.push(`${qty} ${mat}`);
  }
  return parts.length > 0 ? `Need ${parts.join(', ')}` : 'Ready to unlock';
}

/** Pure cost check against a player's credits & Citadel stash. */
export function evaluateCost(
  cost: ProgressionCost,
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
): AffordabilityResult {
  const missingCredits = Math.max(0, (cost.credits ?? 0) - Math.max(0, save.credits));
  const missingMats: Partial<Record<MaterialId, number>> = {};
  let missingMatCount = 0;

  for (const [mat, need] of Object.entries(cost.mats ?? {})) {
    const qtyNeed = Math.max(0, need ?? 0);
    const have = save.stash[mat as MaterialId] ?? 0;
    if (have < qtyNeed) {
      const diff = qtyNeed - have;
      missingMats[mat as MaterialId] = diff;
      missingMatCount += diff;
    }
  }

  const ok = missingCredits === 0 && missingMatCount === 0;
  return {
    ok,
    missingCredits,
    missingMats,
    missingMatCount,
    summary: buildMissingSummary(missingCredits, missingMats),
  };
}

/** Evaluate cost for a specific station tier (1-indexed). */
export function evaluateStationTier(
  stationId: string,
  targetTier: number,
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
): GoalEvaluation {
  const st = getStationDef(stationId);
  if (!st || targetTier < 1 || targetTier > st.maxTier) {
    return {
      goalId: `station:${stationId}:${targetTier}`,
      kind: 'station',
      ok: false,
      creditsNeeded: 0,
      matsNeeded: {},
      missingCredits: 0,
      missingMats: {},
      missingMatCount: 0,
      missingPrereqs: [`invalid_station_tier:${stationId}:${targetTier}`],
      summary: 'Unavailable station tier',
    };
  }
  const cost = st.unlockCostPerTier[targetTier - 1] ?? { credits: 0, mats: {} };
  const res = evaluateCost(cost, save);
  return {
    goalId: `station:${stationId}:${targetTier}`,
    kind: 'station',
    creditsNeeded: cost.credits,
    matsNeeded: cost.mats,
    missingPrereqs: [],
    ...res,
  };
}

/** Evaluate cost for any Citadel upgrade ID (e.g. `bp_2`, `sp_2`, `stash_2`, `hydro_2`, `queue_spd_2`). */
export function evaluateCitadelUpgrade(
  upgradeId: string,
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
): GoalEvaluation {
  const upg = getCitadelUpgradeDef(upgradeId);
  if (!upg) {
    return {
      goalId: upgradeId,
      kind: 'upgrade',
      ok: false,
      creditsNeeded: 0,
      matsNeeded: {},
      missingCredits: 0,
      missingMats: {},
      missingMatCount: 0,
      missingPrereqs: [`unknown_upgrade:${upgradeId}`],
      summary: 'Unavailable upgrade',
    };
  }
  const res = evaluateCost(upg.cost, save);
  return {
    goalId: upg.id,
    kind: 'upgrade',
    creditsNeeded: upg.cost.credits,
    matsNeeded: upg.cost.mats,
    missingPrereqs: [],
    ...res,
  };
}

/** Evaluate prereqs + costs for a declarative UnlockNode without mutating state. */
export function evaluateUnlockNode(
  nodeId: string,
  unlockedIds: ReadonlySet<string> | readonly string[],
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
): GoalEvaluation & { rawCheck: NodeUnlockCheck } {
  const node = getUnlockNodeDef(nodeId);
  const check = canUnlockNode(nodeId, unlockedIds, save);
  let missingMatCount = 0;
  for (const qty of Object.values(check.missingCosts.mats)) {
    if (qty) missingMatCount += qty;
  }
  return {
    goalId: nodeId,
    kind: 'node',
    ok: check.ok,
    creditsNeeded: node?.cost.credits ?? 0,
    matsNeeded: node?.cost.mats ?? {},
    missingCredits: check.missingCosts.credits,
    missingMats: check.missingCosts.mats,
    missingMatCount,
    missingPrereqs: check.missingPrereqs,
    summary: buildMissingSummary(check.missingCosts.credits, check.missingCosts.mats, check.missingPrereqs),
    rawCheck: check,
  };
}

/**
 * Evaluate any NextGoalWidget goal identifier:
 * supports `bp_*`, `sp_*`, `stash_*`, `hydro_*`, `queue_spd_*`, `wpn_*`, `ab_*`, `station:<id>:<tier>`, or UnlockNode IDs.
 */
export function getGoalEvaluationForId(
  goalId: string,
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
  unlockedNodeIds: ReadonlySet<string> | readonly string[] = [],
): GoalEvaluation {
  if (goalId.startsWith('station:')) {
    const [, stId, tierStr] = goalId.split(':');
    return evaluateStationTier(stId, Number(tierStr) || 1, save);
  }
  if (goalId.startsWith('wpn_')) {
    const w = getWeapon(goalId.slice(4));
    const cost: ProgressionCost = { credits: w?.cost ?? 0, mats: {} };
    const res = evaluateCost(cost, save);
    return { goalId, kind: 'goal', creditsNeeded: cost.credits, matsNeeded: {}, missingPrereqs: [], ...res };
  }
  if (goalId.startsWith('ab_')) {
    const ab = getAbility(goalId.slice(3));
    const cost: ProgressionCost = { credits: ab?.unlockCost ?? 0, mats: {} };
    const res = evaluateCost(cost, save);
    return { goalId, kind: 'goal', creditsNeeded: cost.credits, matsNeeded: {}, missingPrereqs: [], ...res };
  }
  if (goalId.startsWith('tool_')) {
    const targetTier = Number(goalId.slice(5)) || 2;
    const spec = getToolUpgradeSpec(targetTier - 1);
    const cost: ProgressionCost = spec ? { credits: spec.credits, mats: spec.mats } : { credits: 0, mats: {} };
    const res = evaluateCost(cost, save);
    return { goalId, kind: 'upgrade', creditsNeeded: cost.credits, matsNeeded: cost.mats, missingPrereqs: [], ...res };
  }
  if (getCitadelUpgradeDef(goalId)) {
    return evaluateCitadelUpgrade(goalId, save);
  }
  if (getUnlockNodeDef(goalId)) {
    return evaluateUnlockNode(goalId, unlockedNodeIds, save);
  }
  return {
    goalId,
    kind: 'goal',
    ok: false,
    creditsNeeded: 0,
    matsNeeded: {},
    missingCredits: 0,
    missingMats: {},
    missingMatCount: 0,
    missingPrereqs: [],
    summary: 'Unknown goal',
  };
}

/** Convenience helper to emit typed evaluation events cleanly outside render loops. */
export function emitProgressionEvaluation(evalResult: GoalEvaluation): void {
  eventBus.emit('progression:evaluated', {
    nodeId: evalResult.goalId,
    kind: evalResult.kind,
    ok: evalResult.ok,
    missingCredits: evalResult.missingCredits,
    missingMatCount: evalResult.missingMatCount,
  });
}

// === Pure Processing Queue Engine (Blast Furnace smelting, Brewing, NPC passive work orders) ===

export function createProcessingJob(params: {
  id: string;
  stationId: StationId;
  recipeId: string;
  durationSec: number;
  outputItemId: string;
  outputQty: number;
  startedAt?: number;
}): ProcessingJob {
  return {
    id: params.id,
    stationId: params.stationId,
    recipeId: params.recipeId,
    startedAt: params.startedAt ?? Date.now(),
    durationSec: Math.max(0.05, Number.isFinite(params.durationSec) ? params.durationSec : 1),
    elapsedSec: 0,
    outputItemId: params.outputItemId,
    outputQty: Math.max(1, Math.floor(params.outputQty)),
  };
}

/**
 * Advance all active processing jobs by `deltaSec * speedMult` without mutating caller arrays.
 */
export function tickQueue(
  jobs: readonly ProcessingJob[],
  deltaSec: number,
  speedMult = 1,
): QueueTickResult {
  const safeDt = Number.isFinite(deltaSec) && deltaSec > 0 ? deltaSec : 0;
  const safeMult = Number.isFinite(speedMult) && speedMult > 0 ? speedMult : 1;
  const step = safeDt * safeMult;

  const activeJobs: ProcessingJob[] = [];
  const completedJobs: ProcessingJob[] = [];

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const nextElapsed = (job.elapsedSec ?? 0) + step;
    const updated: ProcessingJob = { ...job, elapsedSec: nextElapsed };
    if (nextElapsed + 1e-6 >= job.durationSec) {
      completedJobs.push(updated);
    } else {
      activeJobs.push(updated);
    }
  }

  return { activeJobs, completedJobs };
}

/** Aggregate multi-job outputs into a clean dictionary + ordered entry array. */
export function extractCompletedOutputs(completedJobs: readonly ProcessingJob[]): ExtractedOutputs {
  const outputs: Record<string, number> = {};
  let totalQty = 0;
  for (let i = 0; i < completedJobs.length; i++) {
    const j = completedJobs[i];
    if (!j.outputItemId || j.outputQty <= 0) continue;
    outputs[j.outputItemId] = (outputs[j.outputItemId] ?? 0) + j.outputQty;
    totalQty += j.outputQty;
  }
  const entries = Object.entries(outputs).map(([itemId, qty]) => ({ itemId, qty }));
  return { outputs, entries, totalQty };
}

/**
 * Deterministic self-test covering prerequisite chain validation, affordability checks,
 * processing-queue completion timing (with speed scaling), and multi-item output extraction.
 */
export function runProgressionEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  const poorSave: Pick<PersistentSaveData, 'credits' | 'stash'> = {
    credits: 100,
    stash: {
      Wood: 2, Stone: 2, Coal: 0, Copper: 0, Iron: 1, Gold: 0, Silicon: 0, Sulfur: 0,
      Quartz: 0, Obsidian: 0, Cobalt: 0, Titanium: 0, Uranium: 0, Mithril: 0,
      'Aether Shard': 0, 'Rift Core': 0,
    },
  };

  // 1. Prereq chain check: arcane_table requires anvil_1 & brewing_1
  const lockedArcane = evaluateUnlockNode('node_arcane_1', [], poorSave);
  assert(!lockedArcane.ok, 'Expected node_arcane_1 locked with no prereqs');
  assert(
    lockedArcane.missingPrereqs.includes('node_anvil_1') &&
      lockedArcane.missingPrereqs.includes('node_brewing_1'),
    'Expected both prereqs reported missing for node_arcane_1',
  );

  // 2. Affordability check once prereqs are satisfied
  const richSave: Pick<PersistentSaveData, 'credits' | 'stash'> = {
    credits: 1000,
    stash: { ...poorSave.stash, Quartz: 10, Gold: 5 },
  };
  const readyArcane = evaluateUnlockNode('node_arcane_1', ['node_anvil_1', 'node_brewing_1'], richSave);
  assert(readyArcane.ok && readyArcane.missingCredits === 0 && readyArcane.missingMatCount === 0, 'Expected node_arcane_1 ready when prereqs & costs met');

  // 3. Upgrade evaluation
  const bpEval = evaluateCitadelUpgrade('bp_2', poorSave);
  assert(!bpEval.ok && bpEval.missingCredits === 320 && bpEval.missingMats.Iron === 5, `Unexpected bp_2 evaluation: ${JSON.stringify(bpEval)}`);

  // 4. Queue timing + speed multiplier + multi-item output extraction
  const j1 = createProcessingJob({ id: 'j1', stationId: 'blast_furnace', recipeId: 'smelt_iron', durationSec: 10, outputItemId: 'Iron', outputQty: 3 });
  const j2 = createProcessingJob({ id: 'j2', stationId: 'blast_furnace', recipeId: 'smelt_iron', durationSec: 12, outputItemId: 'Iron', outputQty: 2 });
  const j3 = createProcessingJob({ id: 'j3', stationId: 'brewing_lab', recipeId: 'medkit', durationSec: 5, outputItemId: 'medkit', outputQty: 1 });

  const t1 = tickQueue([j1, j2, j3], 4, 1.5); // effective 6s
  assert(t1.completedJobs.length === 1 && t1.completedJobs[0].id === 'j3', 'Expected only j3 completed at 6s');
  assert(t1.activeJobs.length === 2, 'Expected 2 active jobs remaining');

  const t2 = tickQueue(t1.activeJobs, 6, 1.0); // effective +6s => 12s total
  assert(t2.completedJobs.length === 2 && t2.activeJobs.length === 0, 'Expected j1 & j2 completed at 12s');

  const allDone = [...t1.completedJobs, ...t2.completedJobs];
  const extracted = extractCompletedOutputs(allDone);
  assert(extracted.outputs.Iron === 5 && extracted.outputs.medkit === 1 && extracted.totalQty === 6, `Unexpected extracted outputs: ${JSON.stringify(extracted)}`);

  return { ok: errors.length === 0, errors };
}
