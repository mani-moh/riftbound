import React, { useMemo, useState } from 'react';
import { BUILD_THEMES } from '../constants';
import {
  MAX_CUSTOM_BLUEPRINTS,
  parseBlueprintCode,
  serializeBlueprintCode,
  STARTER_BLUEPRINTS,
} from '../systems/blueprintEngine';
import type { BuildTheme, CustomBlueprint, MaterialId } from '../types';

export interface BlueprintModalProps {
  customBlueprints: CustomBlueprint[];
  stash: Record<MaterialId, number>;
  isCitadel: boolean;
  activeBlueprintId: string | null;
  onSelectStamp: (bp: CustomBlueprint) => void;
  onStartCapture: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onImport: (bp: CustomBlueprint) => { ok: boolean; error?: string };
  onClose: () => void;
}

function getUniqueThemes(bp: CustomBlueprint): BuildTheme[] {
  const seen = new Set<BuildTheme>();
  for (let i = 0; i < bp.pieces.length; i++) {
    seen.add(bp.pieces[i].theme);
  }
  return Array.from(seen);
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const BlueprintModal = React.memo(function BlueprintModal({
  customBlueprints,
  stash,
  isCitadel,
  activeBlueprintId,
  onSelectStamp,
  onStartCapture,
  onRename,
  onDelete,
  onImport,
  onClose,
}: BlueprintModalProps) {
  const [importCode, setImportCode] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const starterOutposts = useMemo(
    () => STARTER_BLUEPRINTS.filter((bp) => bp.subCategory !== 'vehicle' && bp.subCategory !== 'aerial'),
    [],
  );
  const starterVehicles = useMemo(
    () => STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'vehicle'),
    [],
  );
  const starterAerial = useMemo(
    () => STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'aerial'),
    [],
  );

  const handleImportClick = () => {
    const raw = importCode.trim();
    if (!raw) {
      setImportFeedback({ ok: false, text: 'Paste a blueprint code starting with RBP1:' });
      return;
    }
    const parsed = parseBlueprintCode(raw);
    if (!parsed.ok || !parsed.blueprint) {
      setImportFeedback({ ok: false, text: parsed.error ?? 'Invalid blueprint code.' });
      return;
    }
    const saved = onImport(parsed.blueprint);
    if (!saved.ok) {
      setImportFeedback({ ok: false, text: saved.error ?? 'Could not save blueprint.' });
      return;
    }
    setImportCode('');
    setImportFeedback({ ok: true, text: `Imported "${parsed.blueprint.name}" (${parsed.blueprint.pieceCount} pcs)!` });
  };

  const handleCopy = async (bp: CustomBlueprint) => {
    const code = serializeBlueprintCode(bp);
    const ok = await copyTextWithFallback(code);
    setCopiedId(bp.id);
    setImportFeedback(
      ok
        ? { ok: true, text: `Copied "${bp.name}" code to clipboard!` }
        : { ok: false, text: `Clipboard blocked — code ready (${code.slice(0, 18)}...)` },
    );
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === bp.id ? null : cur));
    }, 1800);
  };

  const startRename = (bp: CustomBlueprint) => {
    setEditingId(bp.id);
    setEditDraft(bp.name);
  };

  const commitRename = (id: string) => {
    const clean = editDraft.trim();
    if (clean) onRename(id, clean.slice(0, 32));
    setEditingId(null);
  };

  const renderCard = (bp: CustomBlueprint) => {
    const costEntries = Object.entries(bp.totalCost) as Array<[MaterialId, number]>;
    const canAfford =
      isCitadel || costEntries.every(([m, n]) => (stash[m] ?? 0) >= n);
    const themes = getUniqueThemes(bp);
    const isCustom = bp.category === 'custom';
    const isActive = activeBlueprintId === bp.id;
    const isEditing = editingId === bp.id;

    return (
      <div
        key={bp.id}
        className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 transition ${
          isActive
            ? 'bg-cyan-950/45 border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.22)]'
            : 'bg-slate-950/82 border-slate-700/80 hover:border-cyan-400/50'
        }`}>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            {isEditing ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitRename(bp.id);
                }}
                className="flex items-center gap-1 flex-1 min-w-0">
                <input
                  type="text"
                  autoFocus
                  maxLength={32}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setEditingId(null);
                    }
                  }}
                  className="flex-1 min-w-0 px-2 py-0.5 rounded bg-slate-900 border border-cyan-400 text-xs font-bold text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[9.5px] font-black shrink-0">
                  SAVE
                </button>
              </form>
            ) : (
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black text-white truncate">
                  {bp.name}
                </div>
                <div className="text-[9.5px] font-bold text-slate-400 tabular-nums">
                  {bp.pieceCount} piece{bp.pieceCount === 1 ? '' : 's'} · {bp.footprint[0]}×{bp.footprint[1]}m footprint
                </div>
              </div>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border shrink-0 ${
                isCustom
                  ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                  : bp.subCategory === 'aerial'
                    ? 'bg-purple-500/25 border-purple-400/60 text-purple-200'
                    : bp.subCategory === 'vehicle'
                      ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                      : 'bg-sky-500/20 border-sky-400/50 text-sky-200'
              }`}>
              {isCustom
                ? 'Custom'
                : bp.subCategory === 'aerial'
                  ? 'Airship'
                  : bp.subCategory === 'vehicle'
                    ? 'Wheeled Rig'
                    : 'Starter'}
            </span>
          </div>

          {/* Theme tags */}
          <div className="flex flex-wrap gap-1">
            {themes.map((th) => (
              <span
                key={th}
                className="px-1.5 py-0 rounded bg-slate-900 border border-slate-700 text-[8.5px] font-bold text-slate-200 flex items-center gap-1">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: BUILD_THEMES[th].accent }}
                />
                {th}
              </span>
            ))}
          </div>

          {/* Total Material Cost badges */}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {isCitadel ? (
              <span className="px-1.5 py-0.5 rounded border bg-emerald-500/15 border-emerald-400/40 text-emerald-300 text-[8.5px] font-bold">
                ∞ FREE IN CITADEL
              </span>
            ) : (
              costEntries.map(([m, n]) => {
                const have = stash[m] ?? 0;
                const ok = have >= n;
                return (
                  <span
                    key={m}
                    className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold tabular-nums ${
                      ok
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-400/45 text-rose-300'
                    }`}>
                    {m} {have}/{n}
                  </span>
                );
              })
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => onSelectStamp(bp)}
            className={`flex-1 min-h-[30px] px-2.5 rounded-lg font-black text-[9.5px] tracking-wider transition ${
              canAfford
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 border border-rose-400/50 text-rose-200'
            }`}>
            {canAfford ? 'STAMP' : 'PREVIEW'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy(bp)}
            className="min-h-[30px] px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-[9.5px]">
            {copiedId === bp.id ? 'COPIED!' : 'COPY CODE'}
          </button>
          {isCustom && (
            <>
              <button
                type="button"
                onClick={() => startRename(bp)}
                className="min-h-[30px] px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/45 text-amber-200 font-bold text-[9.5px]">
                RENAME
              </button>
              <button
                type="button"
                onClick={() => onDelete(bp.id)}
                className="min-h-[30px] px-2 rounded-lg bg-rose-950/75 hover:bg-rose-900/90 border border-rose-500/45 text-rose-200 font-bold text-[9.5px]">
                DEL
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-3xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#07111e]/96 backdrop-blur-xl border border-cyan-400/50 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.92)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-cyan-200 tracking-wide">
              BLUEPRINT LIBRARY
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-amber-500/20 border-amber-300/60 text-amber-200 tabular-nums">
              CUSTOM {customBlueprints.length}/{MAX_CUSTOM_BLUEPRINTS}
            </span>
          </div>
          <div className="text-[10px] text-slate-300 font-bold">
            Stamp full powered outposts in one click, capture any built cluster, or share RBP1 blueprint codes!
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onStartCapture}
            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px]">
            + CAPTURE STRUCTURE
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100">
            Close
          </button>
        </div>
      </div>

      {/* Import Code Row */}
      <div className="p-2.5 rounded-2xl bg-slate-950/75 border border-slate-700/80 flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          <input
            type="text"
            value={importCode}
            onChange={(e) => setImportCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleImportClick();
            }}
            placeholder="Paste RBP1:... share code to import a custom blueprint"
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            disabled={customBlueprints.length >= MAX_CUSTOM_BLUEPRINTS}
            onClick={handleImportClick}
            className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-35 text-slate-950 font-black text-[10px] shrink-0">
            IMPORT CODE
          </button>
        </div>
        {importFeedback && (
          <div
            className={`text-[10px] font-bold ${
              importFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
            }`}>
            {importFeedback.text}
          </div>
        )}
      </div>

      {/* Starter Aerial Airships (Phase 3 Passes 28–29) */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-purple-300 uppercase">
          AERIAL AIRSHIP BLUEPRINTS ({starterAerial.length}) — INSTANT-STAMP &amp; FLY
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {starterAerial.map(renderCard)}
        </div>
      </section>

      {/* Starter Wheeled Vehicle Rigs (Phase 3 Passes 27–29) */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-emerald-300 uppercase">
          WHEELED RIG BLUEPRINTS ({starterVehicles.length}) — INSTANT-STAMP &amp; DRIVE
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {starterVehicles.map(renderCard)}
        </div>
      </section>

      {/* Starter Outpost Blueprints */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-sky-300 uppercase">
          STARTER OUTPOST BLUEPRINTS ({starterOutposts.length})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {starterOutposts.map(renderCard)}
        </div>
      </section>

      {/* Saved Custom Blueprints */}
      <section className="flex flex-col gap-2">
        <div className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
          SAVED CUSTOM BLUEPRINTS ({customBlueprints.length}/{MAX_CUSTOM_BLUEPRINTS})
        </div>
        {customBlueprints.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-950/65 border border-dashed border-slate-700 text-center text-[11px] text-slate-400 font-bold">
            No custom blueprints saved yet. Enter Build Mode → <span className="text-amber-300">CAPTURE</span>, aim at any structure, and click to save it here!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {customBlueprints.map(renderCard)}
          </div>
        )}
      </section>
    </div>
  );
});
