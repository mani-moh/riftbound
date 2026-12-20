import React, { useMemo } from 'react';
import { RARITY_COLOR } from '../constants';
import {
  ARMOR_SETS,
  ARMOR_SLOTS,
  canCraftArmorPiece,
  computeArmorStats,
  DEFAULT_STARTER_ARMOR_IDS,
  getArmorPiece,
} from '../systems/armorEngine';
import type { ArmorSlot, MaterialId, PersistentSaveData } from '../types';

export interface LoomModalProps {
  saveData: PersistentSaveData;
  onCraftPiece: (pieceId: string) => void;
  onEquipPiece: (pieceId: string) => void;
  onUnequipSlot: (slot: ArmorSlot) => void;
  onClose: () => void;
}

const SLOT_LABEL: Record<ArmorSlot, string> = {
  helm: 'HELM',
  chest: 'CHEST',
  boots: 'BOOTS',
};

export const LoomModal = React.memo(function LoomModal({
  saveData,
  onCraftPiece,
  onEquipPiece,
  onUnequipSlot,
  onClose,
}: LoomModalProps) {
  const craftedSet = useMemo(
    () => new Set(saveData.craftedArmor ?? DEFAULT_STARTER_ARMOR_IDS),
    [saveData.craftedArmor],
  );
  const equipped = saveData.equippedArmor ?? {};
  const stats = useMemo(() => computeArmorStats(equipped), [equipped]);

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b1322]/96 backdrop-blur-xl border border-cyan-400/50 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.9)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-cyan-200 tracking-wide">
              LOOM &amp; EXO-ARMOR TAILOR
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-amber-500/20 border-amber-300/60 text-amber-200">
              {saveData.credits.toLocaleString()} CR
            </span>
          </div>
          <div className="text-[10px] text-slate-300 font-bold">
            Equip 3 matching pieces (Helm + Chest + Boots) to activate a{' '}
            <b className="text-cyan-300">Set Bonus</b> &amp; recolor your Exo-Operator!
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Equipped 3-Slot Strip + Combined Stat Readout */}
      <div className="p-3 rounded-2xl bg-slate-950/75 border border-cyan-500/35 flex flex-col gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {ARMOR_SLOTS.map((slot) => {
            const piece = getArmorPiece(equipped[slot]);
            return (
              <div
                key={slot}
                className="p-2.5 rounded-xl bg-slate-900/90 border flex items-center justify-between gap-2"
                style={{ borderColor: piece ? `${RARITY_COLOR[piece.rarity]}88` : '#334155' }}>
                <div className="min-w-0">
                  <div className="text-[8px] font-black tracking-widest text-slate-400">
                    {SLOT_LABEL[slot]}
                  </div>
                  {piece ? (
                    <div className="text-[11px] font-black truncate" style={{ color: RARITY_COLOR[piece.rarity] }}>
                      {piece.name}
                    </div>
                  ) : (
                    <div className="text-[10px] font-bold text-slate-500">Empty Slot</div>
                  )}
                </div>
                {piece && (
                  <button
                    type="button"
                    onClick={() => onUnequipSlot(slot)}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-950/80 border border-slate-600 hover:border-rose-400/60 text-[9px] font-bold text-slate-200 shrink-0">
                    OFF
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[9.5px] font-bold">
          <div className="flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
              +{stats.bonusHp} HP
            </span>
            <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
              +{stats.bonusShield} SHD
            </span>
            {stats.armorRating > 0 && (
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-200">
                {Math.round(stats.armorRating * 100)}% Armor
              </span>
            )}
            {stats.hazardResist > 0 && (
              <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/40 text-orange-200">
                {Math.round(stats.hazardResist * 100)}% Hazard Resist
              </span>
            )}
            {stats.allResist > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200">
                {Math.round(stats.allResist * 100)}% All-Resist
              </span>
            )}
            {stats.moveSpeedMult > 1 && (
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200">
                +{Math.round((stats.moveSpeedMult - 1) * 100)}% SPD
              </span>
            )}
            {stats.detectionMult < 1 && (
              <span className="px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/40 text-violet-200">
                -{Math.round((1 - stats.detectionMult) * 100)}% Detect
              </span>
            )}
            {stats.bonusBagSlots > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
                +{stats.bonusBagSlots} Bag
              </span>
            )}
          </div>
          {stats.activeSetBonus ? (
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-cyan-500/25 to-amber-500/25 border border-amber-300/70 text-[9.5px] font-black text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.3)]">
              ★ 3PC ACTIVE: {stats.activeSetBonus}
            </span>
          ) : (
            <span className="text-[9px] text-slate-500 font-bold">
              No 3-Piece Set Bonus active
            </span>
          )}
        </div>
      </div>

      {/* 5-Set Craftable Armor Catalog */}
      <div className="flex flex-col gap-2.5 max-h-[370px] overflow-y-auto pr-1">
        {ARMOR_SETS.map((set) => {
          const wornCount = stats.setCounts[set.id] ?? 0;
          const fullActive = wornCount >= 3;
          return (
            <div
              key={set.id}
              className={`p-3 rounded-2xl border flex flex-col gap-2 ${
                fullActive
                  ? 'bg-slate-900/95 shadow-[0_0_24px_rgba(56,189,248,0.2)]'
                  : 'bg-slate-950/75 border-slate-800'
              }`}
              style={{
                borderColor: fullActive ? set.accentColor : `${RARITY_COLOR[set.rarity]}44`,
                borderLeftWidth: 4,
                borderLeftColor: set.accentColor,
              }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex gap-0.5 shrink-0">
                    <span className="w-3 h-4 rounded-sm border border-white/25" style={{ backgroundColor: set.primaryColor }} />
                    <span className="w-2 h-4 rounded-sm border border-white/25" style={{ backgroundColor: set.accentColor }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-black" style={{ color: RARITY_COLOR[set.rarity] }}>
                        {set.name}
                      </span>
                      <span className="px-1.5 py-0 rounded text-[8px] font-black border border-slate-700 bg-slate-900 text-slate-300">
                        {set.rarity}
                      </span>
                      <span className={`px-1.5 py-0 rounded text-[8px] font-black border ${fullActive ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                        {wornCount}/3 WORN
                      </span>
                    </div>
                    <div className="text-[9.5px] text-slate-400 leading-tight">{set.tagline}</div>
                  </div>
                </div>
                <div className="text-[9px] font-black px-2 py-0.5 rounded-lg border shrink-0"
                  style={{
                    color: fullActive ? '#fef08a' : set.accentColor,
                    borderColor: `${set.accentColor}66`,
                    backgroundColor: fullActive ? 'rgba(251,191,36,0.16)' : 'rgba(15,23,42,0.85)',
                  }}>
                  3PC: {set.setBonusDesc}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {set.pieces.map((p) => {
                  const owned = craftedSet.has(p.id);
                  const isEquipped = equipped[p.slot] === p.id;
                  const check = canCraftArmorPiece(p.id, saveData);
                  const statTags: string[] = [];
                  if (p.stats.bonusHp > 0) statTags.push(`+${p.stats.bonusHp}HP`);
                  if (p.stats.bonusShield > 0) statTags.push(`+${p.stats.bonusShield}SHD`);
                  if (p.stats.armorRating > 0) statTags.push(`${Math.round(p.stats.armorRating * 100)}%ARM`);
                  if (p.stats.hazardResist > 0) statTags.push(`${Math.round(p.stats.hazardResist * 100)}%HAZ`);
                  if (p.stats.allResist > 0) statTags.push(`${Math.round(p.stats.allResist * 100)}%ALL`);
                  if (p.stats.moveSpeedAdd > 0) statTags.push(`+${Math.round(p.stats.moveSpeedAdd * 100)}%SPD`);
                  if (p.stats.detectionCut > 0) statTags.push(`-${Math.round(p.stats.detectionCut * 100)}%DET`);
                  if (p.stats.bonusBagSlots > 0) statTags.push(`+${p.stats.bonusBagSlots}BAG`);

                  return (
                    <div key={p.id} className="p-2 rounded-xl bg-slate-900/85 border border-slate-700/80 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="flex items-center justify-between text-[9px] font-black">
                          <span className="text-slate-400 uppercase">{SLOT_LABEL[p.slot]}</span>
                          {isEquipped && <span className="text-emerald-300">WORN</span>}
                        </div>
                        <div className="text-[11px] font-black text-white truncate">{p.name}</div>
                        <div className="text-[8.5px] font-bold text-cyan-200 leading-tight mt-0.5">
                          {statTags.join(' · ')}
                        </div>
                      </div>

                      {!owned && (
                        <div className="flex flex-wrap gap-1 text-[8px] font-bold">
                          <span className={`px-1 py-0 rounded border ${saveData.credits >= p.credits ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                            {p.credits} CR
                          </span>
                          {(Object.entries(p.mats) as Array<[MaterialId, number | undefined]>).map(([m, n]) => {
                            const need = n ?? 0;
                            const ok = (saveData.stash[m] ?? 0) >= need;
                            return (
                              <span key={m} className={`px-1 py-0 rounded border ${ok ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`}>
                                {m} {saveData.stash[m] ?? 0}/{need}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {owned ? (
                        <button
                          type="button"
                          onClick={() => (isEquipped ? onUnequipSlot(p.slot) : onEquipPiece(p.id))}
                          className={`w-full min-h-[28px] rounded-lg font-black text-[9.5px] transition ${
                            isEquipped
                              ? 'bg-slate-800 hover:bg-rose-950/80 border border-emerald-400/50 text-emerald-200'
                              : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                          }`}>
                          {isEquipped ? 'UNEQUIP' : 'EQUIP'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!check.ok}
                          onClick={() => onCraftPiece(p.id)}
                          className="w-full min-h-[28px] rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-black text-[9.5px]">
                          CRAFT
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
