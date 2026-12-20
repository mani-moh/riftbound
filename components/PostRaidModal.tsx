import { Home, RotateCw, Trophy, Zap } from 'lucide-react';
import React from 'react';
import { THEME } from '../constants';
import { EXTRACT_BEACON_META } from '../systems/raidLoop';
import type { MaterialId, RaidStats } from '../types';
import { formatTime } from '../utils';

export interface PostRaidModalProps {
  mode: 'victory' | 'loss';
  score: number;
  summary: RaidStats | null;
  insuredWeaponName: string;
  onDeployAgain: () => void;
  onVisitCitadel: () => void;
}

export const PostRaidModal = React.memo(function PostRaidModal({
  mode,
  score,
  summary,
  insuredWeaponName,
  onDeployAgain,
  onVisitCitadel,
}: PostRaidModalProps) {
  if (mode === 'victory') {
    const mult = summary?.extractMultiplier ?? 1;
    const beaconMeta = summary?.extractType ? EXTRACT_BEACON_META[summary.extractType] : null;
    const matEntries = (Object.entries(summary?.bankedMaterials ?? {}) as Array<[MaterialId, number]>).filter(([, v]) => v > 0);
    return (
      <div className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#071a16]/96 border border-emerald-400/55 rounded-3xl p-4 sm:p-5 gap-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy size={26} className="text-amber-300 shrink-0 [@media(max-height:450px)]:hidden" />
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-emerald-300 leading-none" style={{ fontFamily: THEME.displayFont }}>
                EXTRACTED!
              </h2>
              <div className="text-[10px] font-bold text-emerald-200/80 mt-0.5">
                {beaconMeta ? beaconMeta.name : 'Extraction Complete'}
                {summary?.fortifiedExtract ? ' · FORTIFIED' : ''}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center px-3 py-1 rounded-2xl bg-amber-400 text-slate-950 shadow-lg">
            <span className="text-[8px] font-black tracking-widest">GRADE</span>
            <span className="text-2xl font-black leading-none">{summary?.grade ?? 'B'}</span>
          </div>
        </div>

        {/* Payout & Multiplier Breakdown */}
        <div className="w-full p-3 rounded-2xl bg-slate-950/75 border border-emerald-500/30 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-emerald-300">BANKED HAUL VALUE</span>
            <span className="text-amber-300 tabular-nums">
              {(summary?.bankedCredits ?? 0).toLocaleString()} CR ({mult.toFixed(2)}x)
            </span>
          </div>
          {summary?.multiplierBreakdown && summary.multiplierBreakdown.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {summary.multiplierBreakdown.map((b) => (
                <span key={b.label} className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-bold text-emerald-200">
                  {b.label} {b.label === 'Base Haul' ? `${b.mult.toFixed(1)}x` : `+${b.mult.toFixed(2)}x`}
                </span>
              ))}
            </div>
          )}
          {matEntries.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800/80">
              {matEntries.map(([m, amt]) => (
                <span key={m} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-bold text-sky-200">
                  {m} +{amt}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Core Stats Grid */}
        <div className="w-full grid grid-cols-3 gap-1.5 text-[10px] bg-slate-950/55 p-2.5 rounded-2xl border border-slate-800">
          <div>Score <b className="text-white block">{score.toLocaleString()}</b></div>
          <div>Peak Heat <b className="text-rose-300 block">Lv.{summary?.peakHeat ?? 1}</b></div>
          <div>Bonus XP <b className="text-cyan-300 block">+{summary?.bonusXp ?? 120}</b></div>
          <div>Hostiles KO <b className="text-rose-200 block">{summary?.kills ?? 0}</b></div>
          <div>Relics <b className="text-fuchsia-300 block">{summary?.relicsExtracted ?? 0}</b></div>
          <div>Time <b className="text-amber-200 block">{formatTime(summary?.timeInRaid ?? 0)}</b></div>
        </div>

        {(summary?.contractCompleted || (summary?.newTrophies && summary.newTrophies.length > 0) || (summary?.newBlueprints && summary.newBlueprints.length > 0)) && (
          <div className="w-full flex flex-col gap-1 text-[10px] font-bold">
            {summary?.contractCompleted && (
              <div className="px-2.5 py-1 rounded-xl bg-amber-500/18 border border-amber-400/45 text-amber-200">
                ★ Contract Complete: {summary.contractCompleted}
              </div>
            )}
            {summary?.newTrophies?.map((t) => (
              <div key={t} className="px-2.5 py-1 rounded-xl bg-fuchsia-500/18 border border-fuchsia-400/45 text-fuchsia-200">
                ◈ Trophy Unlocked: {t}
              </div>
            ))}
            {summary?.newBlueprints?.map((bp) => (
              <div key={bp} className="px-2.5 py-1 rounded-xl bg-sky-500/18 border border-sky-400/45 text-sky-200">
                ✦ Blueprint: {bp}
              </div>
            ))}
          </div>
        )}

        <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            autoFocus
            onClick={onDeployAgain}
            className="w-full min-h-[46px] rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2">
            <RotateCw size={16} /> NEXT RAID
          </button>
          <button
            type="button"
            onClick={onVisitCitadel}
            className="w-full min-h-[46px] rounded-2xl bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-sky-200 font-bold text-sm flex items-center justify-center gap-2">
            <Home size={16} /> VISIT CITADEL
          </button>
        </div>
      </div>
    );
  }

  // === SIGNAL LOST (DEATH) BREAKDOWN ===
  const lostEntries = (Object.entries(summary?.lostMaterials ?? {}) as Array<[MaterialId, number]>).filter(([, v]) => v > 0);
  const savedItems = summary?.savedItems ?? [];
  return (
    <div className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1c0c13]/96 border border-rose-500/55 rounded-3xl p-4 sm:p-5 gap-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
      <div className="flex items-center gap-2">
        <Zap size={28} className="text-rose-400 [@media(max-height:450px)]:hidden" />
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-rose-300 leading-none" style={{ fontFamily: THEME.displayFont }}>
            SIGNAL LOST
          </h2>
          <div className="text-[10px] font-bold text-rose-200/80 mt-0.5">
            Peak Heat Lv.{summary?.peakHeat ?? 1} · {formatTime(summary?.timeInRaid ?? 0)} · Score {score.toLocaleString()}
          </div>
        </div>
      </div>

      {/* DROPPED (Uninsured Raid Bag) */}
      <div className="w-full p-2.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 flex flex-col gap-1">
        <div className="flex justify-between text-[11px] font-black text-rose-300">
          <span>DROPPED (UNINSURED RAID BAG)</span>
          <span>-{(summary?.lostBagValue ?? 0).toLocaleString()} VAL</span>
        </div>
        {(summary?.lostCredits ?? 0) === 0 && lostEntries.length === 0 ? (
          <div className="text-[10px] text-rose-200/70">Raid Bag was empty.</div>
        ) : (
          <div className="flex flex-wrap gap-1 text-[9px] font-bold">
            {(summary?.lostCredits ?? 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-900/70 text-rose-200">
                -{summary?.lostCredits} CR
              </span>
            )}
            {lostEntries.map(([m, amt]) => (
              <span key={m} className="px-1.5 py-0.5 rounded bg-rose-900/70 text-rose-100">
                {m} -{amt}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* KEPT SAFE (Safe Pocket + Insured Gear + Citadel) */}
      <div className="w-full p-2.5 rounded-2xl bg-emerald-950/45 border border-emerald-500/40 flex flex-col gap-1">
        <div className="flex justify-between text-[11px] font-black text-emerald-300">
          <span>KEPT SAFE</span>
          <span>+{(summary?.savedPocketValue ?? 0).toLocaleString()} POCKET</span>
        </div>
        <div className="flex flex-wrap gap-1 text-[9px] font-bold">
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
            Insured: {insuredWeaponName}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-200">
            Citadel · Skills · Blueprints · Trophies
          </span>
          {savedItems.map((it) => (
            <span key={it.id} className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
              Safe: {it.label}
            </span>
          ))}
        </div>
      </div>

      <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 sm:grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          autoFocus
          onClick={onDeployAgain}
          className="w-full min-h-[46px] rounded-2xl bg-rose-400 hover:bg-rose-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2">
          <RotateCw size={16} /> DEPLOY AGAIN
        </button>
        <button
          type="button"
          onClick={onVisitCitadel}
          className="w-full min-h-[46px] rounded-2xl bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-sky-200 font-bold text-sm flex items-center justify-center gap-2">
          <Home size={16} /> RETURN TO CITADEL
        </button>
      </div>
    </div>
  );
});
