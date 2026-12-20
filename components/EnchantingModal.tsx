import React, { useMemo, useState } from 'react';
import { RARITY_COLOR } from '../constants';
import {
  canAffordEnchantCost,
  ENCHANT_DEFS,
  ENCHANT_TIER_COLOR,
  type EnchantLevel,
  type EnchantOffer,
  ESSENCE_REROLL_COST,
  generateEnchantOffers,
  getDisenchantRefund,
  getEnchantModifiers,
  getUpgradeEnchantCost,
  MAX_ENCHANT_LEVEL,
  MAX_ENCHANTS_PER_WEAPON,
  toRomanLevel,
} from '../systems/enchantingEngine';
import type { InfusionId, MaterialId, PersistentSaveData, WeaponDef } from '../types';

export interface EnchantingModalProps {
  ownedWeapons: WeaponDef[];
  equippedWeaponId: string;
  saveData: PersistentSaveData;
  onApplyOffer: (weaponId: string, offer: EnchantOffer) => void;
  onUpgradeEnchant: (weaponId: string, infusionId: InfusionId) => void;
  onDisenchant: (weaponId: string, infusionId: InfusionId) => void;
  onRerollOffers: (weaponId: string) => void;
  onClose: () => void;
}

export const EnchantingModal = React.memo(function EnchantingModal({
  ownedWeapons,
  equippedWeaponId,
  saveData,
  onApplyOffer,
  onUpgradeEnchant,
  onDisenchant,
  onRerollOffers,
  onClose,
}: EnchantingModalProps) {
  const [selectedId, setSelectedId] = useState<string>(equippedWeaponId || ownedWeapons[0]?.id || '');

  const selectedWeapon = useMemo(
    () => ownedWeapons.find((w) => w.id === selectedId) ?? ownedWeapons[0] ?? null,
    [ownedWeapons, selectedId],
  );

  const rollCount = selectedWeapon ? (saveData.enchantRollCounts?.[selectedWeapon.id] ?? 0) : 0;

  const mods = useMemo(
    () => (selectedWeapon ? getEnchantModifiers(selectedWeapon.id, saveData, selectedWeapon.infusions) : null),
    [selectedWeapon, saveData],
  );

  const offers = useMemo(
    () => (selectedWeapon ? generateEnchantOffers(selectedWeapon.id, rollCount, saveData, selectedWeapon.infusions) : []),
    [selectedWeapon, rollCount, saveData],
  );

  const activeEntries = useMemo(() => {
    if (!mods) return [] as Array<[InfusionId, EnchantLevel]>;
    return (Object.entries(mods.active) as Array<[InfusionId, EnchantLevel | undefined]>).filter(
      (pair): pair is [InfusionId, EnchantLevel] => Boolean(pair[1]),
    );
  }, [mods]);

  const canReroll = saveData.essence >= ESSENCE_REROLL_COST;

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0f0a1d]/96 backdrop-blur-xl border border-violet-400/55 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.9)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/30 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-violet-200 tracking-wide">
              ARCANE ENCHANTING TABLE
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-violet-500/20 border-violet-300/60 text-violet-100">
              {saveData.essence} ESSENCE
            </span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-slate-900 border-slate-700 text-slate-300">
              Quartz: {saveData.stash.Quartz ?? 0} · Aether: {saveData.stash['Aether Shard'] ?? 0}
            </span>
          </div>
          <div className="text-[10px] text-violet-200/75 font-bold">
            Bind up to <b className="text-amber-300">{MAX_ENCHANTS_PER_WEAPON} tiered runes (I–III)</b> per weapon · Disenchant refunds 50% Rift Essence!
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Main 2-Column Layout: Weapon Selector | Active Runes + 3-Tier Offers */}
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3 min-h-0">
        {/* LEFT: Weapon Selector */}
        <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-1 bg-slate-950/70 border border-violet-500/25 rounded-2xl p-2">
          {ownedWeapons.map((w) => {
            const wMods = getEnchantModifiers(w.id, saveData, w.infusions);
            const active = selectedWeapon?.id === w.id;
            const ringCol = ENCHANT_TIER_COLOR[wMods.highestTier];
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`text-left p-2.5 rounded-xl border flex flex-col gap-1 transition ${
                  active
                    ? 'bg-violet-950/60 border-violet-300 shadow-[0_0_16px_rgba(167,139,250,0.28)]'
                    : 'bg-slate-900/80 border-slate-800 hover:border-violet-500/50'
                }`}
                style={{ borderLeftWidth: 3, borderLeftColor: wMods.highestTier > 0 ? ringCol : RARITY_COLOR[w.rarity] }}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black truncate" style={{ color: RARITY_COLOR[w.rarity] }}>
                    {w.name}
                  </span>
                  <span className="text-[8px] font-black px-1.5 rounded bg-slate-950 border border-slate-700 text-slate-300 shrink-0">
                    {wMods.count}/{MAX_ENCHANTS_PER_WEAPON}
                  </span>
                </div>
                {wMods.count > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {(Object.entries(wMods.active) as Array<[InfusionId, EnchantLevel | undefined]>).map(([id, lv]) =>
                      lv ? (
                        <span
                          key={id}
                          className="px-1 py-0 rounded text-[7.5px] font-black border"
                          style={{
                            color: ENCHANT_TIER_COLOR[lv],
                            borderColor: `${ENCHANT_TIER_COLOR[lv]}66`,
                            backgroundColor: 'rgba(15,23,42,0.85)',
                          }}>
                          {id.split(' ')[0].toUpperCase()} {toRomanLevel(lv)}
                        </span>
                      ) : null,
                    )}
                  </div>
                ) : (
                  <span className="text-[9px] text-slate-500 font-bold">
                    {w.id === equippedWeaponId ? 'EQUIPPED · Unenchanted' : 'No active runes'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* RIGHT: Active Enchantments + 3-Tier Offer Cards */}
        {selectedWeapon && mods && (
          <div className="flex flex-col gap-3 min-w-0">
            {/* Active Enchantments & Direct Upgrade/Disenchant */}
            <div className="p-3 rounded-2xl bg-slate-950/75 border border-violet-500/35 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black" style={{ color: RARITY_COLOR[selectedWeapon.rarity] }}>
                    {selectedWeapon.name}
                  </span>
                  {mods.highestTier > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[8.5px] font-black border"
                      style={{
                        color: ENCHANT_TIER_COLOR[mods.highestTier],
                        borderColor: `${ENCHANT_TIER_COLOR[mods.highestTier]}88`,
                        backgroundColor: 'rgba(15,10,30,0.9)',
                      }}>
                      SHIMMER {toRomanLevel(mods.highestTier)}
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-black text-violet-300">
                  SLOTS {activeEntries.length}/{MAX_ENCHANTS_PER_WEAPON}
                </span>
              </div>

              {activeEntries.length === 0 ? (
                <div className="text-[10px] text-slate-400 py-1.5">
                  No arcane runes bound yet. Choose one of the 3 Rift offers below!
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5">
                  {activeEntries.map(([infId, level]) => {
                    const def = ENCHANT_DEFS[infId];
                    const upgCost = getUpgradeEnchantCost(level);
                    const canUpg = upgCost ? canAffordEnchantCost(upgCost, saveData) : false;
                    const refund = getDisenchantRefund(infId, level);
                    return (
                      <div
                        key={infId}
                        className="p-2 rounded-xl bg-slate-900/90 border border-slate-700/80 flex flex-wrap items-center justify-between gap-2"
                        style={{ borderLeftWidth: 3, borderLeftColor: ENCHANT_TIER_COLOR[level] }}>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-black uppercase" style={{ color: def.color }}>
                              {infId} {toRomanLevel(level)}
                            </span>
                            <span className="text-[9px] text-slate-300 font-bold">
                              · {def.levelDescriptions[level - 1]}
                            </span>
                          </div>
                          {level < MAX_ENCHANT_LEVEL && (
                            <div className="text-[8.5px] text-slate-400">
                              Next ({toRomanLevel(level + 1)}): {def.levelDescriptions[Math.min(2, level) as 0 | 1 | 2]}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {upgCost ? (
                            <button
                              type="button"
                              disabled={!canUpg}
                              onClick={() => onUpgradeEnchant(selectedWeapon.id, infId)}
                              className="px-2 py-1 rounded-lg bg-violet-400 hover:bg-violet-300 disabled:opacity-35 text-slate-950 font-black text-[9px]">
                              UP {toRomanLevel(level + 1)} ({upgCost.essence}E
                              {Object.entries(upgCost.mats).map(([m, n]) => ` + ${n}${m === 'Aether Shard' ? 'A' : 'Q'}`).join('')})
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-300/60 text-amber-200 font-black text-[8.5px]">
                              MAX III
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onDisenchant(selectedWeapon.id, infId)}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-950/80 border border-rose-500/45 text-rose-200 font-bold text-[9px]">
                            STRIP (+{refund}E)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact live Enchant Stat Summary */}
              {activeEntries.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800/80 text-[8.5px] font-bold">
                  {mods.vampiricPct > 0 && <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-200">Lifesteal {Math.round(mods.vampiricPct * 100)}%</span>}
                  {mods.chainJumps > 0 && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200">Arc ×{mods.chainJumps} ({Math.round(mods.chainDmgMult * 100)}%)</span>}
                  {mods.frostSlowPct > 0 && <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200">Slow {Math.round(mods.frostSlowPct * 100)}%</span>}
                  {mods.explosiveRadius > 0 && <span className="px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-200">Splash {mods.explosiveRadius}m</span>}
                  {mods.overchargeBonus > 0 && <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-200">+{Math.round(mods.overchargeBonus * 100)}% Crit/Rx</span>}
                  {mods.swiftnessMult > 1 && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200">+{Math.round((mods.swiftnessMult - 1) * 100)}% SPD</span>}
                  {mods.magnetBonusM > 0 && <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-200">+{mods.magnetBonusM}m Magnet</span>}
                  {mods.featherfallPct > 0 && <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200">Featherfall {Math.round(mods.featherfallPct * 100)}%</span>}
                  {mods.unbreakingLevel > 0 && <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">-{Math.round((1 - mods.unbreakingWearMult) * 100)}% Wear</span>}
                  {mods.soulboundXpMult > 1 && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">Soulbound +{Math.round((mods.soulboundXpMult - 1) * 100)}% XP</span>}
                </div>
              )}
            </div>

            {/* 3-Tier Minecraft-Style Enchanting Offer Cards */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black tracking-widest text-violet-300 uppercase">
                  RIFT ALTAR OFFERS (SEED #{rollCount + 1})
                </span>
                <button
                  type="button"
                  disabled={!canReroll}
                  onClick={() => onRerollOffers(selectedWeapon.id)}
                  className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-violet-900/70 disabled:opacity-35 border border-violet-400/50 text-violet-200 font-black text-[9.5px]">
                  ↻ REROLL OFFERS ({ESSENCE_REROLL_COST} ESSENCE)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {offers.map((offer) => {
                  const def = ENCHANT_DEFS[offer.primaryId];
                  const affordable = canAffordEnchantCost(offer.cost, saveData);
                  const alreadyOwned = mods.active[offer.primaryId] !== undefined;
                  const slotBlocked = !alreadyOwned && activeEntries.length >= MAX_ENCHANTS_PER_WEAPON;
                  const canClick = affordable && !slotBlocked;
                  return (
                    <div
                      key={offer.tierId}
                      className={`p-2.5 rounded-2xl border flex flex-col justify-between gap-2 ${
                        canClick
                          ? 'bg-gradient-to-b from-[#1a1033]/95 to-slate-950/95 shadow-[0_0_20px_rgba(168,85,247,0.18)]'
                          : 'bg-slate-950/80 border-slate-800 opacity-80'
                      }`}
                      style={{ borderColor: `${offer.accent}77`, borderTopWidth: 3, borderTopColor: offer.accent }}>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-black tracking-wider uppercase" style={{ color: offer.accent }}>
                            {offer.title}
                          </span>
                          <span className="px-1 rounded bg-slate-900 border border-slate-700 text-[7.5px] font-black text-slate-300">
                            {offer.tierRangeLabel}
                          </span>
                        </div>
                        <div className="text-xs font-black leading-tight" style={{ color: def.color }}>
                          {offer.primaryId} {toRomanLevel(offer.primaryLevel)}
                        </div>
                        <div className="text-[9px] text-slate-300 leading-snug">
                          {def.levelDescriptions[offer.primaryLevel - 1]}
                        </div>
                        {offer.bonusId && offer.bonusLevel ? (
                          <div className="px-1.5 py-0.5 rounded bg-amber-500/18 border border-amber-400/45 text-[8.5px] font-black text-amber-200">
                            + BONUS: {offer.bonusId} {toRomanLevel(offer.bonusLevel)}
                          </div>
                        ) : offer.bonusChancePct > 0 ? (
                          <div className="text-[8.5px] font-bold text-amber-300/75">
                            {offer.bonusChancePct}% bonus 2nd rune
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/80">
                        <div className="flex flex-wrap gap-1 text-[8.5px] font-bold">
                          <span className={`px-1.5 py-0.5 rounded border ${saveData.essence >= offer.cost.essence ? 'bg-violet-500/20 border-violet-400/50 text-violet-200' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                            {offer.cost.essence} Ess
                          </span>
                          {(Object.entries(offer.cost.mats) as Array<[MaterialId, number | undefined]>).map(([m, n]) => {
                            const need = n ?? 0;
                            const have = saveData.stash[m] ?? 0;
                            const ok = have >= need;
                            return (
                              <span key={m} className={`px-1.5 py-0.5 rounded border ${ok ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                                {need} {m}
                              </span>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          disabled={!canClick}
                          onClick={() => onApplyOffer(selectedWeapon.id, offer)}
                          className="w-full min-h-[32px] rounded-xl font-black text-[10px] text-slate-950 disabled:opacity-35 transition hover:brightness-110"
                          style={{ backgroundColor: offer.accent }}>
                          {slotBlocked ? 'SLOTS FULL (3/3)' : alreadyOwned ? 'IMPROVE RUNE' : 'ENCHANT'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
