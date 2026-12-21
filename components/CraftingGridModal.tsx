import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MATERIAL_LIST, MATERIALS, RARITY_COLOR } from '../constants';
import {
  autofillGrid,
  type GridCategory,
  type GridCell,
  type GridSize,
  getMaxCraftableCount,
  getRecipeIngredients,
  matchGridRecipe,
  SHAPED_GRID_RECIPES,
  type ShapedGridRecipe,
} from '../systems/shapedCrafting';
import type { MaterialId } from '../types';

export interface CraftingGridModalProps {
  mode: 'field' | 'workbench';
  source: 'citadel' | 'raid';
  availableMaterials: Partial<Record<MaterialId, number>>;
  onCraft: (recipe: ShapedGridRecipe, qty: number) => void;
  onClose: () => void;
}

const CAT_FILTERS: ReadonlyArray<readonly [GridCategory | 'all', string]> = [
  ['all', 'All'],
  ['consumable', 'Meds'],
  ['material', 'Mats'],
  ['tactical', 'Tac'],
  ['component', 'Comp'],
  ['utility', 'Util'],
];

function createEmptyGrid(size: GridSize): GridCell[] {
  return new Array(size * size).fill(null);
}

/** Mini 2×2 / 3×3 color-coded dot preview inside each Recipe Book entry. */
function MiniPattern({ recipe }: { recipe: ShapedGridRecipe }) {
  if (recipe.shapeless) {
    return (
      <div className="w-8 h-8 rounded-lg bg-slate-900/90 border border-dashed border-sky-400/45 flex items-center justify-center text-[8px] font-black text-sky-300 shrink-0">
        ANY
      </div>
    );
  }
  const sz = recipe.gridSize;
  const rows = recipe.pattern ?? [];
  const pH = rows.length;
  const pW = rows[0]?.length ?? 0;
  const offR = Math.floor((sz - pH) / 2);
  const offC = Math.floor((sz - pW) / 2);
  return (
    <div
      className="w-8 h-8 rounded-lg bg-slate-950/90 border border-slate-700/90 p-0.5 grid gap-[1.5px] shrink-0"
      style={{ gridTemplateColumns: `repeat(${sz}, minmax(0, 1fr))` }}>
      {Array.from({ length: sz * sz }).map((_, idx) => {
        const r = Math.floor(idx / sz) - offR;
        const c = (idx % sz) - offC;
        const mat = r >= 0 && r < pH && c >= 0 && c < pW ? rows[r]?.[c] ?? null : null;
        return (
          <div
            key={idx}
            className="rounded-[2px]"
            style={{ backgroundColor: mat ? MATERIALS[mat].color : 'rgba(30,41,59,0.55)' }}
          />
        );
      })}
    </div>
  );
}

export const CraftingGridModal = React.memo(function CraftingGridModal({
  mode,
  source,
  availableMaterials,
  onCraft,
  onClose,
}: CraftingGridModalProps) {
  const gridSize: GridSize = mode === 'workbench' ? 3 : 2;
  const [grid, setGrid] = useState<GridCell[]>(() => createEmptyGrid(gridSize));
  const [selectedBrush, setSelectedBrush] = useState<MaterialId | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<GridCategory | 'all'>('all');
  const [autofillNote, setAutofillNote] = useState<string>('');

  // Reset grid when switching between 2×2 Field and 3×3 Workbench modes.
  useEffect(() => {
    setGrid(createEmptyGrid(gridSize));
    setAutofillNote('');
  }, [gridSize]);

  // Keep selected brush pointing at an owned material for effortless clicking.
  const ownedPalette = useMemo(
    () => MATERIAL_LIST.filter((m) => (availableMaterials[m.id] ?? 0) > 0),
    [availableMaterials],
  );

  useEffect(() => {
    if (selectedBrush && (availableMaterials[selectedBrush] ?? 0) > 0) return;
    setSelectedBrush(ownedPalette[0]?.id ?? null);
  }, [availableMaterials, ownedPalette, selectedBrush]);

  const match = useMemo(
    () => matchGridRecipe(grid, gridSize, availableMaterials),
    [grid, gridSize, availableMaterials],
  );

  const visibleRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SHAPED_GRID_RECIPES.filter((r) => {
      if (r.gridSize > gridSize) return false;
      if (catFilter !== 'all' && r.category !== catFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.desc.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const ca = getMaxCraftableCount(a, availableMaterials) > 0 ? 1 : 0;
      const cb = getMaxCraftableCount(b, availableMaterials) > 0 ? 1 : 0;
      if (cb !== ca) return cb - ca;
      return a.gridSize - b.gridSize;
    });
  }, [gridSize, catFilter, search, availableMaterials]);

  const handleCellClick = useCallback(
    (idx: number) => {
      setAutofillNote('');
      setGrid((prev) => {
        const next = [...prev];
        if (next[idx] !== null) {
          next[idx] = null;
        } else if (selectedBrush) {
          next[idx] = selectedBrush;
        }
        return next;
      });
    },
    [selectedBrush],
  );

  const handleCellContextMenu = useCallback((e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    setAutofillNote('');
    setGrid((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  }, []);

  const handleAutofill = useCallback(
    (recipe: ShapedGridRecipe) => {
      const res = autofillGrid(recipe, availableMaterials, gridSize);
      setGrid(res.grid);
      if (res.ok) {
        setAutofillNote(`Loaded ${recipe.name}`);
      } else {
        const missText = Object.entries(res.missing)
          .map(([m, n]) => `${m} ×${n}`)
          .join(', ');
        setAutofillNote(`Missing: ${missText}`);
      }
    },
    [availableMaterials, gridSize],
  );

  const handleCraftClick = useCallback(
    (qty: number) => {
      if (!match || match.maxCraftableCount < qty || qty <= 0) return;
      onCraft(match.recipe, qty);
      setAutofillNote(`Crafted ${qty}× ${match.recipe.name}!`);
    },
    [match, onCraft],
  );

  const maxCount = match?.maxCraftableCount ?? 0;
  const bulkQty = maxCount >= 5 ? 5 : maxCount;

  return (
    <div className="w-full max-w-4xl max-h-[calc(100dvh-20px)] overflow-y-auto overflow-x-hidden bg-[#071322]/96 backdrop-blur-xl border border-cyan-400/50 rounded-3xl p-3.5 sm:p-5 flex flex-col gap-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-cyan-300 tracking-wide">
              {mode === 'workbench' ? 'WORKBENCH · 3×3 GRID' : 'FIELD CRAFT · 2×2 GRID'}
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${
                source === 'citadel'
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-amber-500/20 border-amber-400/55 text-amber-200'
              }`}>
              {source === 'citadel' ? 'CITADEL STASH' : 'RAID BAG (AT RISK)'}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 font-bold">
            {mode === 'workbench'
              ? 'Full 3×3 shaped & 2×2 recipes supported anywhere on the grid (horizontal mirror OK).'
              : 'Quick field recipes anywhere. Place or visit a Workbench [E] for 3×3 schematics.'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close
        </button>
      </div>

      {/* Main 2-Column Body: Recipe Book | Interactive Grid + Palette */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-3 min-h-0 min-w-0">
        {/* LEFT: Searchable / Category-Filtered Recipe Book */}
        <div className="flex flex-col gap-2 min-w-0 bg-slate-950/65 border border-slate-700/80 rounded-2xl p-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipes..."
            className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <div aria-label="Recipe category filters" className="grid grid-cols-3 gap-1">
            {CAT_FILTERS.map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`min-h-[44px] min-w-[44px] px-2 py-2 rounded-md text-[9px] font-bold border ${
                  catFilter === cat
                    ? 'bg-cyan-400 text-slate-950 border-white'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                }`}>
                {label}
              </button>
            ))}
          </div>
          <div
            aria-label="Recipe list"
            tabIndex={0}
            className="shrink-0 flex flex-col gap-1.5 max-h-[267px] overflow-y-auto overscroll-contain snap-y snap-proximity pr-1 border-b border-slate-700/70 pb-1 scrollbar-thin scrollbar-thumb-cyan-500/50 scrollbar-track-slate-900/60">
            {visibleRecipes.length === 0 ? (
              <div className="text-[10px] text-slate-500 text-center py-4">No matching recipes.</div>
            ) : (
              visibleRecipes.map((r) => {
                const craftableCnt = getMaxCraftableCount(r, availableMaterials);
                const ok = craftableCnt > 0;
                const reqs = Object.entries(getRecipeIngredients(r)) as Array<[MaterialId, number]>;
                return (
                  <div
                    key={r.id}
                    className={`min-h-[52px] shrink-0 snap-start p-2 rounded-xl border flex items-center gap-2 transition ${
                      ok
                        ? 'bg-emerald-950/25 border-emerald-500/45'
                        : 'bg-slate-900/75 border-slate-800 opacity-85'
                    }`}>
                    <MiniPattern recipe={r} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <span data-testid="recipe-title" title={r.name} className="min-w-0 whitespace-normal break-words text-[10px] font-black leading-tight" style={{ color: RARITY_COLOR[r.rarity] }}>
                          {r.name}
                        </span>
                        <span className="text-[8px] font-bold px-1 rounded bg-slate-800 text-slate-300 shrink-0">
                          {r.gridSize}×{r.gridSize}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {reqs.map(([m, n]) => `${m} ${availableMaterials[m] ?? 0}/${n}`).join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="recipe-action"
                      onClick={() => handleAutofill(r)}
                      className={`min-h-[44px] min-w-[52px] px-2 py-2 rounded-lg text-[8px] font-black shrink-0 border ${
                        ok
                          ? 'bg-cyan-400/90 hover:bg-cyan-300 text-slate-950 border-white/60'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-600'
                      }`}>
                      {ok ? `FILL` : 'VIEW'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
          {visibleRecipes.length > 5 && (
            <div role="status" aria-live="polite" className="min-h-[36px] flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-cyan-950/35 border border-cyan-500/25 text-[10px] font-black uppercase tracking-[0.12em] text-slate-300">
              <span>Recipe book</span>
              <span className="text-cyan-300">Scroll recipe list · {visibleRecipes.length}</span>
            </div>
          )}
        </div>

        {/* RIGHT: Interactive Crafting Grid + Output Preview + Material Palette */}
        <div className="flex flex-col gap-3 min-w-0 bg-slate-950/60 border border-slate-700/80 rounded-2xl p-3 sm:p-4">
          {/* Grid + Arrow + Output Preview */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3 sm:gap-5 min-w-0">
            <div className="flex flex-col items-center gap-1.5 max-w-full shrink-0">
              <div
                className="p-2 rounded-2xl bg-[#0b1628] border border-cyan-500/35 grid gap-1.5 shadow-inner"
                style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}>
                {grid.map((cell, idx) => {
                  const mDef = cell ? MATERIALS[cell] : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleCellClick(idx)}
                      onContextMenu={(e) => handleCellContextMenu(e, idx)}
                      title={cell ? `${cell} (click/right-click to clear)` : selectedBrush ? `Place ${selectedBrush}` : 'Select a material below'}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                        cell
                          ? 'bg-slate-900 border-slate-500 hover:border-rose-400'
                          : 'bg-slate-950/90 border-slate-800 hover:border-cyan-400/70'
                      }`}>
                      {mDef ? (
                        <>
                          <span
                            className="w-5 h-5 rounded-md shadow-md border border-white/25"
                            style={{ backgroundColor: mDef.color }}
                          />
                          <span className="text-[8px] font-bold text-slate-200 max-w-full truncate px-0.5">
                            {mDef.id.split(' ')[0]}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-slate-700 font-black">+</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap justify-center items-center gap-1.5 text-[9px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setGrid(createEmptyGrid(gridSize));
                    setAutofillNote('');
                  }}
                  className="min-h-[44px] px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 shrink-0">
                  Clear Grid
                </button>
                <span className="text-slate-500 text-center">Click: place/clear · Right-click: clear</span>
              </div>
            </div>

            {/* Output Arrow */}
            <div className="text-xl font-black text-cyan-400 sm:rotate-0 rotate-90 select-none shrink-0">
              {'→'}
            </div>

            {/* Glowing Output Preview */}
            <div className="flex flex-col items-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-[180px] sm:max-w-[230px]">
              <div
                className={`w-full p-3 rounded-2xl border-2 flex flex-col items-center text-center gap-1 transition ${
                  match && maxCount > 0
                    ? 'bg-slate-900/95 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                    : 'bg-slate-950/85 border-slate-800'
                }`}
                style={{
                  borderColor: match ? RARITY_COLOR[match.recipe.rarity] : undefined,
                }}>
                {match ? (
                  <>
                    <span
                      className="text-[8px] font-black tracking-widest uppercase"
                      style={{ color: RARITY_COLOR[match.recipe.rarity] }}>
                      {match.recipe.rarity} {match.mirrored ? '· MIRROR' : ''}
                    </span>
                    <div className="text-xs font-black text-white leading-tight">
                      {match.recipe.name}
                    </div>
                    <div className="text-[10px] font-bold" style={{ color: match.recipe.color }}>
                      {match.recipe.outputLabel}
                    </div>
                    <div className="text-[9px] text-slate-400 leading-tight">
                      {match.recipe.desc}
                    </div>
                    <div className="text-[9px] font-bold text-slate-300 pt-0.5">
                      Can craft: <b className={maxCount > 0 ? 'text-emerald-300' : 'text-rose-300'}>×{maxCount}</b> · +{match.recipe.xp} XP
                    </div>
                  </>
                ) : (
                  <div className="py-3 flex flex-col items-center gap-1">
                    <span className="text-sm font-black text-slate-300">NO MATCH</span>
                    <span className="text-xs text-slate-400 text-center">
                      Arrange materials or tap FILL in the Recipe Book
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={!match || maxCount < 1}
                  onClick={() => handleCraftClick(1)}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-300 disabled:opacity-80 text-slate-950 font-black text-[10px]">
                  {match ? 'CRAFT ×1' : 'CRAFT'}
                </button>
                <button
                  type="button"
                  disabled={!match || maxCount < 2}
                  onClick={() => handleCraftClick(bulkQty)}
                  className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-300 disabled:border-slate-700 disabled:opacity-80 border border-amber-400/50 text-amber-200 font-black text-[10px]">
                  {maxCount >= 5 ? 'CRAFT ×5' : `MAX ×${Math.max(0, bulkQty)}`}
                </button>
              </div>
              {autofillNote && (
                <div className="text-[9px] font-bold text-cyan-200 text-center">
                  {autofillNote}
                </div>
              )}
            </div>
          </div>

          {/* Available Material Brush Palette */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-800/80 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] font-black tracking-wider text-slate-400 uppercase">
              <span>
                {source === 'citadel' ? 'Stash Materials' : 'Raid Bag Materials'} (pick brush)
              </span>
              {selectedBrush && (
                <span style={{ color: MATERIALS[selectedBrush].color }}>
                  Brush: {selectedBrush}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-0.5">
              {ownedPalette.length === 0 ? (
                <span className="text-[10px] text-slate-500">
                  {source === 'raid'
                    ? 'Harvest nodes or loot crates to fill your Raid Bag!'
                    : 'No materials in Citadel Stash.'}
                </span>
              ) : (
                ownedPalette.map((m) => {
                  const qty = availableMaterials[m.id] ?? 0;
                  const active = selectedBrush === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid="material-brush"
                      onClick={() => setSelectedBrush(m.id)}
                      className={`min-h-[44px] px-2 py-2 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 transition ${
                        active
                          ? 'bg-slate-800 border-cyan-300 ring-1 ring-cyan-300/70 text-white'
                          : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}>
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-white/25"
                        style={{ backgroundColor: m.color }}
                      />
                      <span>{m.id}</span>
                      <b className="text-slate-100 tabular-nums">{qty}</b>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
