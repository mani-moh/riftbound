import { ELEMENT_REACTIONS } from '../data/weapons';
import type { ElementType } from '../types';

/**
 * Pure, deterministic, zero-React-dependency Combat, Damage, Status & Elemental Reaction Pipeline.
 * Single source of truth for all current and future weapons, abilities, turrets, companions,
 * enemies, and Apex Boss encounters.
 */

export interface DamageRequest {
  baseDamage: number;
  element: ElementType;
  isCrit?: boolean;
  isWeakpoint?: boolean;
  isStealth?: boolean;
  isParryReflect?: boolean;
  armor?: number;
  shield?: number;
  targetHp: number;
  primedElement?: ElementType | null;
  damageMult?: number;
  difficultyMult?: number;
  critMult?: number;
  sourceTag?: string;
}

export interface DamageReaction {
  name: string;
  bonusDamage: number;
  color: string;
  effect: string;
}

export interface DamageResult {
  finalDamage: number;
  shieldAbsorbed: number;
  hpDamage: number;
  shieldBroken: boolean;
  newShield: number;
  newHp: number;
  killed: boolean;
  reaction: DamageReaction | null;
  nextPrimedElement: ElementType | null;
  nextPrimedTimer: number;
  staggerMs: number;
  isCrit: boolean;
  isWeakpoint: boolean;
  isStealth: boolean;
}

export type StatusKind =
  | 'burn'
  | 'frost'
  | 'shock'
  | 'acid'
  | 'void'
  | 'stun'
  | 'stagger'
  | 'speed'
  | 'shield_regen';

export interface StatusEffectState {
  kind: StatusKind;
  duration: number;
  magnitude: number; // DPS for DoT, ratio (0..0.75) for frost/speed, shield/sec for shield_regen
  sourceTag?: string;
}

export interface StatusTickResult {
  remainingEffects: StatusEffectState[];
  dotDamage: number;
  shieldRegen: number;
  speedMult: number;
  stunned: boolean;
}

const REACTION_EFFECT_MAP: Readonly<Record<string, string>> = Object.freeze({
  'THERMAL SHATTER': 'thermal_burst',
  SUPERCONDUCT: 'armor_shred',
  'TOXIC BLAST': 'aoe_acid',
  IMPLOSION: 'void_pull',
  'CRISP SHATTER': 'cryo_shatter',
  'CHAIN OVERLOAD': 'chain_shock',
});

function safeNonNeg(val: number | undefined, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : fallback;
}

function safeMult(val: number | undefined, fallback = 1): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
}

/**
 * Resolve one damage event deterministically with finite/non-negative guards:
 *   1. Strike multiplier (Parry Reflect 3x / Stealth Backstab 3x / Weakpoint 2x / Crit)
 *      * damageMult * difficultyMult
 *   2. Elemental Reaction lookup (reusing `ELEMENT_REACTIONS` from `constants.ts`)
 *   3. Armor mitigation floor (capped at 75%, never reduces positive hits below 1)
 *   4. Shield absorption -> shieldBroken detection -> HP overflow -> killed flag
 */
export function resolveDamage(req: DamageRequest): DamageResult {
  const rawBase = safeNonNeg(req.baseDamage, 0);
  const curShield = safeNonNeg(req.shield, 0);
  const curHp = safeNonNeg(req.targetHp, 0);
  const armor = safeNonNeg(req.armor, 0);
  const damageMult = safeMult(req.damageMult, 1);
  const difficultyMult = safeMult(req.difficultyMult, 1);
  const critMult = Math.max(1, safeMult(req.critMult, 1.75));

  const isParryReflect = Boolean(req.isParryReflect);
  const isStealth = Boolean(req.isStealth);
  const isWeakpoint = Boolean(req.isWeakpoint);
  const isCrit = Boolean(req.isCrit || isWeakpoint || isStealth || isParryReflect);

  // 1. Strike & global multipliers
  const strikeMult = isParryReflect
    ? 3.0
    : isStealth
      ? 3.0
      : isWeakpoint
        ? 2.0
        : req.isCrit
          ? critMult
          : 1.0;

  const preReaction = rawBase * strikeMult * damageMult * difficultyMult;

  // 2. Elemental Reaction lookup
  let reaction: DamageReaction | null = null;
  let nextPrimedElement: ElementType | null = req.element;
  let nextPrimedTimer = 5.0;
  let postReaction = preReaction;

  const primed = req.primedElement ?? null;
  if (primed && primed !== req.element) {
    const rx = ELEMENT_REACTIONS[`${primed}+${req.element}`];
    if (rx) {
      postReaction = preReaction * rx.bonusMult;
      const bonusDamage = Math.max(0, Math.round(postReaction - preReaction));
      reaction = {
        name: rx.name,
        bonusDamage,
        color: rx.color,
        effect: REACTION_EFFECT_MAP[rx.name] ?? 'elemental_burst',
      };
      nextPrimedElement = null;
      nextPrimedTimer = 0;
    } else {
      // Unpaired secondary element replaces primer cleanly
      nextPrimedElement = req.element;
      nextPrimedTimer = 5.0;
    }
  }

  // 3. Armor mitigation floor (smooth hyperbolic curve, max 75% reduction)
  let mitigated = postReaction;
  if (armor > 0 && mitigated > 0) {
    const reduction = Math.min(0.75, armor / (armor + 100));
    mitigated = mitigated * (1 - reduction);
  }

  const finalDamage =
    rawBase > 0 && damageMult > 0 && difficultyMult > 0 && Number.isFinite(mitigated)
      ? Math.max(1, Math.round(mitigated))
      : 0;

  // 4. Shield absorption -> overflow -> killed
  const shieldAbsorbed = Math.min(curShield, finalDamage);
  const newShield = Math.max(0, curShield - shieldAbsorbed);
  const shieldBroken = curShield > 0 && newShield <= 0;
  const hpDamage = Math.max(0, finalDamage - shieldAbsorbed);
  const newHp = Math.max(0, curHp - hpDamage);
  const killed = curHp > 0 && newHp <= 0;

  // Stagger window calculation (ms)
  let staggerMs = 0;
  if (isParryReflect) staggerMs = 850;
  else if (shieldBroken) staggerMs = 600;
  else if (reaction) staggerMs = 350;
  else if (isWeakpoint) staggerMs = 220;
  else if (isCrit) staggerMs = 90;

  return {
    finalDamage,
    shieldAbsorbed,
    hpDamage,
    shieldBroken,
    newShield,
    newHp,
    killed,
    reaction,
    nextPrimedElement,
    nextPrimedTimer,
    staggerMs,
    isCrit,
    isWeakpoint,
    isStealth,
  };
}

/**
 * Pure status-effect ticker. Advances durations by `dt`, aggregates DoT damage,
 * shield regeneration, movement speed modifier, and stun/stagger state.
 */
export function tickStatuses(
  effects: readonly StatusEffectState[],
  dt: number,
): StatusTickResult {
  const safeDt = safeNonNeg(dt, 0);
  const remainingEffects: StatusEffectState[] = [];
  let dotDamage = 0;
  let shieldRegen = 0;
  let speedMult = 1.0;
  let stunned = false;

  for (let i = 0; i < effects.length; i++) {
    const ef = effects[i];
    if (!ef || !Number.isFinite(ef.duration) || ef.duration <= 0) continue;

    const activeDt = Math.min(safeDt, ef.duration);
    const mag = safeNonNeg(ef.magnitude, 0);

    switch (ef.kind) {
      case 'burn':
      case 'acid':
      case 'void':
      case 'shock':
        dotDamage += mag * activeDt;
        break;
      case 'shield_regen':
        shieldRegen += mag * activeDt;
        break;
      case 'frost': {
        const slowFactor = Math.max(0.25, 1 - Math.min(0.75, mag));
        speedMult *= slowFactor;
        break;
      }
      case 'speed': {
        const boost = 1 + Math.min(1.0, mag);
        speedMult *= boost;
        break;
      }
      case 'stun':
      case 'stagger':
        stunned = true;
        break;
    }

    const nextDur = ef.duration - safeDt;
    if (nextDur > 1e-4) {
      remainingEffects.push({ ...ef, duration: nextDur });
    }
  }

  return {
    remainingEffects,
    dotDamage: Number.isFinite(dotDamage) ? Math.max(0, dotDamage) : 0,
    shieldRegen: Number.isFinite(shieldRegen) ? Math.max(0, shieldRegen) : 0,
    speedMult: Math.max(0.2, Math.min(2.5, speedMult)),
    stunned,
  };
}

/**
 * Pure helper to add or refresh a status effect (keeps stronger magnitude and longer duration).
 */
export function applyOrRefreshStatus(
  effects: readonly StatusEffectState[],
  incoming: StatusEffectState,
): StatusEffectState[] {
  if (!Number.isFinite(incoming.duration) || incoming.duration <= 0) {
    return [...effects];
  }
  const out = effects.map((e) => ({ ...e }));
  const idx = out.findIndex((e) => e.kind === incoming.kind);
  if (idx >= 0) {
    out[idx].duration = Math.max(out[idx].duration, incoming.duration);
    out[idx].magnitude = Math.max(out[idx].magnitude, safeNonNeg(incoming.magnitude, 0));
    if (incoming.sourceTag) out[idx].sourceTag = incoming.sourceTag;
  } else {
    out.push({ ...incoming, magnitude: safeNonNeg(incoming.magnitude, 0) });
  }
  return out;
}

/**
 * Deterministic sanity check covering weakpoint 2x, stealth 3x, parry 3x,
 * shield-break overflow, every elemental reaction combo, non-negative/NaN guards,
 * armor mitigation floor, and status DoT ticking/expiry.
 */
export function runCombatPipelineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Weakpoint 2x
  const wp = resolveDamage({ baseDamage: 50, element: 'Kinetic', isWeakpoint: true, targetHp: 200 });
  assert(wp.finalDamage === 100 && wp.newHp === 100 && wp.isWeakpoint && wp.isCrit, `Expected weakpoint 100 DMG, got ${wp.finalDamage}`);

  // 2. Stealth Backstab 3x & Parry Reflect 3x
  const st = resolveDamage({ baseDamage: 40, element: 'Void', isStealth: true, targetHp: 200 });
  assert(st.finalDamage === 120 && st.isStealth && st.isCrit && st.staggerMs === 90, `Expected stealth 120 DMG, got ${st.finalDamage}`);
  const pr = resolveDamage({ baseDamage: 30, element: 'Shock', isParryReflect: true, targetHp: 200 });
  assert(pr.finalDamage === 90 && pr.staggerMs >= 800, `Expected parry 90 DMG + stagger, got ${pr.finalDamage}/${pr.staggerMs}`);

  // 3. Shield-break overflow + kill flag
  const sb = resolveDamage({ baseDamage: 100, element: 'Shock', shield: 40, targetHp: 50 });
  assert(
    sb.shieldBroken && sb.shieldAbsorbed === 40 && sb.newShield === 0 && sb.hpDamage === 60 && sb.newHp === 0 && sb.killed,
    `Unexpected shield-break overflow result: ${JSON.stringify(sb)}`,
  );

  // 4. Every configured elemental reaction combo in ELEMENT_REACTIONS
  for (const [pair, rxDef] of Object.entries(ELEMENT_REACTIONS)) {
    const [primed, elem] = pair.split('+') as [ElementType, ElementType];
    const r = resolveDamage({ baseDamage: 100, element: elem, primedElement: primed, targetHp: 500 });
    assert(
      r.reaction !== null &&
        r.reaction.name === rxDef.name &&
        r.finalDamage === Math.round(100 * rxDef.bonusMult) &&
        r.nextPrimedElement === null,
      `Reaction ${pair} failed: ${JSON.stringify(r)}`,
    );
  }

  // 5. Armor mitigation floor + NaN / negative guards
  const arm = resolveDamage({ baseDamage: 100, element: 'Kinetic', armor: 99999, targetHp: 200 });
  assert(arm.finalDamage >= 25 && arm.finalDamage < 100, `Expected capped armor mitigation (25..99), got ${arm.finalDamage}`);
  const nanRes = resolveDamage({ baseDamage: Number.NaN, element: 'Fire', armor: -50, shield: Number.NaN, targetHp: -10, damageMult: -2 });
  assert(
    Number.isFinite(nanRes.finalDamage) &&
      nanRes.finalDamage === 0 &&
      nanRes.newShield === 0 &&
      nanRes.newHp === 0 &&
      !nanRes.killed,
    `NaN/negative guard failed: ${JSON.stringify(nanRes)}`,
  );

  // 6. Status DoT ticking, frost/speed modifiers, stun, and expiry
  let statuses: StatusEffectState[] = [];
  statuses = applyOrRefreshStatus(statuses, { kind: 'burn', duration: 2.0, magnitude: 10 });
  statuses = applyOrRefreshStatus(statuses, { kind: 'frost', duration: 3.0, magnitude: 0.4 });
  statuses = applyOrRefreshStatus(statuses, { kind: 'stun', duration: 1.0, magnitude: 1 });
  statuses = applyOrRefreshStatus(statuses, { kind: 'shield_regen', duration: 2.0, magnitude: 15 });

  const tick1 = tickStatuses(statuses, 1.0);
  assert(
    Math.abs(tick1.dotDamage - 10) < 1e-4 &&
      Math.abs(tick1.shieldRegen - 15) < 1e-4 &&
      Math.abs(tick1.speedMult - 0.6) < 1e-4 &&
      tick1.stunned &&
      tick1.remainingEffects.length === 3,
    `Status tick1 mismatch: ${JSON.stringify(tick1)}`,
  );

  const tick2 = tickStatuses(tick1.remainingEffects, 2.5);
  assert(
    Math.abs(tick2.dotDamage - 10) < 1e-4 &&
      !tick2.stunned &&
      tick2.remainingEffects.length === 0,
    `Status tick2 mismatch: ${JSON.stringify(tick2)}`,
  );

  return { ok: errors.length === 0, errors };
}
