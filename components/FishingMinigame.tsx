import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FISHING_TABLE, RARITY_COLOR } from '../constants';
import type { InputSnapshot } from '../input';
import type { FishCatchDef } from '../types';
import { gameAudio } from '../utils/helper';

function rollFishCatch(biomeIndex: number, perfectBonus: boolean): FishCatchDef {
  // Higher biomes and golden perfect reels tilt odds toward rarer catches!
  const rareBoost = 1 + biomeIndex * 0.08 + (perfectBonus ? 0.85 : 0);
  const weighted = FISHING_TABLE.map((item) => ({
    item,
    w:
      item.rarity === 'Common'
        ? item.weight * (perfectBonus ? 0.4 : 1)
        : item.weight * rareBoost,
  }));
  const total = weighted.reduce((acc, x) => acc + x.w, 0);
  let r = Math.random() * total;
  for (const x of weighted) {
    r -= x.w;
    if (r <= 0) return x.item;
  }
  return FISHING_TABLE[0];
}

export interface FishingMinigameProps {
  biomeName: string;
  biomeIndex: number;
  inputRef: React.MutableRefObject<InputSnapshot>;
  onFinish: (result: { catchItem: FishCatchDef | null; perfect: boolean }) => void;
}

type Phase = 'wait' | 'reel' | 'caught' | 'missed';

export const FishingMinigame = React.memo(function FishingMinigame({
  biomeName,
  biomeIndex,
  inputRef,
  onFinish,
}: FishingMinigameProps) {
  const [phase, setPhase] = useState<Phase>('wait');
  const [cursorPct, setCursorPct] = useState(12);
  const [zoneCenter, setZoneCenter] = useState(56);
  const [timeLeft, setTimeLeft] = useState(3.4);
  const [caught, setCaught] = useState<FishCatchDef | null>(null);
  const [isPerfect, setIsPerfect] = useState(false);

  const phaseRef = useRef<Phase>('wait');
  const cursorRef = useRef(12);
  const dirRef = useRef(1);
  const zoneCenterRef = useRef(56);
  const zoneDirRef = useRef(1);
  const waitTimerRef = useRef(1.0 + Math.random() * 0.85);
  const reelTimerRef = useRef(3.4);
  const guardRef = useRef(0.28);
  const lastPressRef = useRef(true);
  const doneRef = useRef(false);

  const finishSoon = useCallback(
    (catchItem: FishCatchDef | null, perfect: boolean, delayMs: number) => {
      if (doneRef.current) return;
      doneRef.current = true;
      window.setTimeout(() => onFinish({ catchItem, perfect }), delayMs);
    },
    [onFinish],
  );

  const attemptReel = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'caught' || p === 'missed') return;
    if (p === 'wait') {
      phaseRef.current = 'missed';
      setPhase('missed');
      gameAudio.playErrorBuzz();
      finishSoon(null, false, 650);
      return;
    }
    const dist = Math.abs(cursorRef.current - zoneCenterRef.current);
    if (dist <= 4.5) {
      const item = rollFishCatch(biomeIndex, true);
      phaseRef.current = 'caught';
      setCaught(item);
      setIsPerfect(true);
      setPhase('caught');
      gameAudio.playLevelUpStinger();
      finishSoon(item, true, 1250);
    } else if (dist <= 13.5) {
      const item = rollFishCatch(biomeIndex, false);
      phaseRef.current = 'caught';
      setCaught(item);
      setIsPerfect(false);
      setPhase('caught');
      gameAudio.playConfirmSelect();
      finishSoon(item, false, 1100);
    } else {
      phaseRef.current = 'missed';
      setPhase('missed');
      gameAudio.playErrorBuzz();
      finishSoon(null, false, 700);
    }
  }, [biomeIndex, finishSoon]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      guardRef.current = Math.max(0, guardRef.current - dt);
      const snap = inputRef.current;
      const pressed =
        snap.actions.jump || snap.actions.interact || snap.pointer.down;
      if (guardRef.current <= 0 && pressed && !lastPressRef.current) {
        attemptReel();
      }
      lastPressRef.current = pressed;

      if (phaseRef.current === 'wait') {
        waitTimerRef.current -= dt;
        if (waitTimerRef.current <= 0) {
          phaseRef.current = 'reel';
          setPhase('reel');
          gameAudio.playCoinPickup();
        }
      } else if (phaseRef.current === 'reel') {
        reelTimerRef.current = Math.max(0, reelTimerRef.current - dt);
        setTimeLeft(reelTimerRef.current);

        // Moving cursor + gently drifting green/gold sweet spot!
        cursorRef.current += dirRef.current * 88 * dt;
        if (cursorRef.current >= 94) {
          cursorRef.current = 94;
          dirRef.current = -1;
        } else if (cursorRef.current <= 6) {
          cursorRef.current = 6;
          dirRef.current = 1;
        }
        zoneCenterRef.current += zoneDirRef.current * 19 * dt;
        if (zoneCenterRef.current >= 78) {
          zoneCenterRef.current = 78;
          zoneDirRef.current = -1;
        } else if (zoneCenterRef.current <= 24) {
          zoneCenterRef.current = 24;
          zoneDirRef.current = 1;
        }
        setCursorPct(cursorRef.current);
        setZoneCenter(zoneCenterRef.current);

        if (reelTimerRef.current <= 0) {
          phaseRef.current = 'missed';
          setPhase('missed');
          gameAudio.playErrorBuzz();
          finishSoon(null, false, 700);
        }
      }

      if (phaseRef.current === 'wait' || phaseRef.current === 'reel') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [attemptReel, finishSoon, inputRef]);

  return (
    <div className="w-full max-w-sm max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#071524]/94 backdrop-blur-xl border border-cyan-400/55 rounded-3xl p-5 flex flex-col items-center gap-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      <div className="w-full flex items-center justify-between border-b border-slate-700/80 pb-2">
        <div>
          <h3 className="text-base font-black text-cyan-300 tracking-wide">
            RIFT ANGLING
          </h3>
          <div className="text-[10px] text-slate-400 font-bold">
            {biomeName} Basin
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
            phase === 'reel'
              ? 'bg-amber-400/25 border-amber-300 text-amber-200 animate-pulse'
              : phase === 'caught'
                ? 'bg-emerald-500/25 border-emerald-300 text-emerald-200'
                : phase === 'missed'
                  ? 'bg-rose-500/25 border-rose-300 text-rose-200'
                  : 'bg-sky-500/18 border-sky-400/40 text-sky-200'
          }`}>
          {phase === 'wait'
            ? 'WAITING...'
            : phase === 'reel'
              ? `BITE! ${timeLeft.toFixed(1)}s`
              : phase === 'caught'
                ? isPerfect
                  ? 'PERFECT!'
                  : 'CAUGHT!'
                : 'ESCAPED'}
        </span>
      </div>

      {/* Bobber Visual + Timing Track */}
      <div className="w-full flex flex-col items-center gap-2.5">
        <div
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-black text-sm shadow-lg transition-transform ${
            phase === 'reel'
              ? 'bg-amber-400/30 border-amber-300 text-amber-200 scale-115 animate-bounce'
              : phase === 'caught'
                ? 'bg-emerald-500/30 border-emerald-300 text-emerald-200'
                : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 animate-pulse'
          }`}>
          {phase === 'reel' ? '!' : phase === 'caught' ? '✓' : '◎'}
        </div>

        <div
          onClick={attemptReel}
          className="w-full h-9 rounded-full bg-slate-950/90 border border-slate-700/90 relative overflow-hidden shadow-inner cursor-pointer">
          {/* Green catch zone */}
          <div
            className="absolute top-0 bottom-0 bg-emerald-500/45 border-x border-emerald-300/80 transition-none"
            style={{
              left: `${zoneCenter - 13.5}%`,
              width: '27%',
            }}
          />
          {/* Gold perfect center sweet spot */}
          <div
            className="absolute top-0 bottom-0 bg-amber-300/80 border-x border-yellow-100"
            style={{
              left: `${zoneCenter - 4.5}%`,
              width: '9%',
            }}
          />
          {/* Moving reel needle */}
          <div
            className="absolute top-1 bottom-1 w-2 -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_#fff]"
            style={{ left: `${cursorPct}%` }}
          />
        </div>
        <div className="text-[10px] text-slate-300 font-bold text-center">
          {phase === 'wait'
            ? 'Wait for the BITE alert — do not pull early!'
            : phase === 'reel'
              ? 'Hit Space / LMB / E or REEL inside Green/Gold!'
              : phase === 'missed'
                ? 'Line snapped — cast again after cooldown.'
                : 'Nice haul!'}
        </div>
      </div>

      {/* Caught Item Card */}
      {phase === 'caught' && caught && (
        <div
          className="w-full p-3 rounded-2xl bg-slate-900/95 border-2 flex flex-col gap-1 text-center"
          style={{ borderColor: RARITY_COLOR[caught.rarity] }}>
          <div
            className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: RARITY_COLOR[caught.rarity] }}>
            {caught.rarity} {isPerfect ? '· GOLD BONUS' : ''}
          </div>
          <div className="text-sm font-black text-white">{caught.name}</div>
          <div className="text-[10px] text-slate-400">{caught.desc}</div>
          <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-bold pt-1">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
              +{caught.credits + (isPerfect ? 60 : 0)} CR
            </span>
            <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300">
              +{caught.essence + (isPerfect ? 2 : 0)} Essence
            </span>
            {caught.material && (
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200">
                +{caught.amount ?? 1} {caught.material}
              </span>
            )}
          </div>
          {caught.trophy && (
            <div className="text-[10px] font-black text-amber-300 pt-0.5">
              ★ Trophy Unlocked: {caught.trophy}
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="w-full grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={phase === 'caught' || phase === 'missed'}
          onClick={attemptReel}
          className={`min-h-[44px] rounded-2xl font-black text-xs tracking-wider transition ${
            phase === 'reel'
              ? 'bg-gradient-to-r from-amber-300 to-emerald-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
              : 'bg-sky-500/30 border border-sky-400/50 text-sky-100 disabled:opacity-40'
          }`}>
          {phase === 'wait' ? 'HOLD...' : 'REEL [Space]'}
        </button>
        <button
          type="button"
          onClick={() => onFinish({ catchItem: null, perfect: false })}
          className="min-h-[44px] rounded-2xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs">
          CANCEL
        </button>
      </div>
    </div>
  );
});
