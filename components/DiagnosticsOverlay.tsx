import React, { useCallback, useEffect, useState } from 'react';
import '../data/progressionRegistry';
import { getRegistryCounts } from '../data/registry';
import { getSaveInspectorInfo, type SaveInspectorInfo } from '../storage';
import { runArmorEngineSanityCheck } from '../systems/armorEngine';
import { runBlueprintEngineSanityCheck } from '../systems/blueprintEngine';
import { runBrewingEngineSanityCheck } from '../systems/brewingEngine';
import { runBuildingEngineSanityCheck } from '../systems/buildingEngine';
import { runCombatPipelineSanityCheck } from '../systems/combatPipeline';
import { runContraptionEngineSanityCheck } from '../systems/contraptionEngine';
import { runDroneEngineSanityCheck } from '../systems/droneEngine';
import { runDurabilityEngineSanityCheck } from '../systems/durabilityEngine';
import { runEnchantingEngineSanityCheck } from '../systems/enchantingEngine';
import { eventBus, type EventLogRecord } from '../systems/eventBus';
import { runHarvestingEngineSanityCheck } from '../systems/harvestingEngine';
import { runInteractionEngineSanityCheck } from '../systems/interactionEngine';
import { runInventoryEngineSanityCheck } from '../systems/inventoryEngine';
import { createEmptyLodStats, type LodStats, runLodDirectorSanityCheck } from '../systems/lodDirector';
import { runPhase2IntegrationSanityCheck } from '../systems/phase2Certification';
import { runPhase3Certification } from '../systems/phase3Certification';
import { runPowerGridSanityCheck } from '../systems/powerGridEngine';
import { runProgressionEngineSanityCheck } from '../systems/progressionEngine';
import { runSalvageEngineSanityCheck } from '../systems/salvageEngine';
import { runShapedCraftingSanityCheck } from '../systems/shapedCrafting';
import { runSmeltingEngineSanityCheck } from '../systems/smeltingEngine';
import { runSpatialGridSanityCheck, type SpatialGridStats } from '../systems/spatialGrid';
import {
  createEmptyVfxPoolStatsSummary,
  runVfxPoolSanityCheck,
  type VfxPoolStatsSummary,
} from '../systems/vfxPool';
import type { PerfTier } from '../types';

export interface DiagnosticsSnapshot {
  fps: number;
  frameMs: number;
  qualityTier: PerfTier;
  biomeId: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  lodScale: number;
  lod: LodStats;
  vfx: VfxPoolStatsSummary;
  grids: {
    enemies: SpatialGridStats;
    nodes: SpatialGridStats;
    loot: SpatialGridStats;
    builds: SpatialGridStats;
    salvage: SpatialGridStats;
  };
}

function emptyGridStats(): SpatialGridStats {
  return { cellCount: 0, itemCount: 0, maxBucketSize: 0, avgBucketSize: 0 };
}

export function createEmptyDiagnosticsSnapshot(tier: PerfTier = 'max_fps'): DiagnosticsSnapshot {
  return {
    fps: 60,
    frameMs: 16.67,
    qualityTier: tier,
    biomeId: 'shattered_metropolis',
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    playerYaw: 0,
    lodScale: 1,
    lod: createEmptyLodStats(),
    vfx: createEmptyVfxPoolStatsSummary(),
    grids: {
      enemies: emptyGridStats(),
      nodes: emptyGridStats(),
      loot: emptyGridStats(),
      builds: emptyGridStats(),
      salvage: emptyGridStats(),
    },
  };
}

interface SanityResult {
  name: string;
  ok: boolean;
  errors: string[];
}

function formatEventTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function summarizePayload(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const obj = payload as Record<string, unknown>;
  const parts: string[] = [];
  for (const key of ['biomeId', 'enemyName', 'reactionName', 'itemId', 'nodeId', 'kind', 'phase', 'level', 'beaconType', 'schemaVersion']) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      parts.push(`${key}=${String(obj[key])}`);
    }
    if (parts.length >= 2) break;
  }
  return parts.join(' ');
}

function formatPlayTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m ${s % 60}s`;
}

export interface DiagnosticsOverlayProps {
  open: boolean;
  diagnosticsRef: React.MutableRefObject<DiagnosticsSnapshot>;
  onClose: () => void;
}

interface PanelViewState {
  snap: DiagnosticsSnapshot;
  counts: Record<string, number>;
  saveInfo: SaveInspectorInfo;
  events: EventLogRecord[];
}

export const DiagnosticsOverlay = React.memo(function DiagnosticsOverlay({
  open,
  diagnosticsRef,
  onClose,
}: DiagnosticsOverlayProps) {
  const [view, setView] = useState<PanelViewState | null>(null);
  const [sanityResults, setSanityResults] = useState<SanityResult[]>([]);

  // Zero work when closed; poll lightweight read-only snapshot at ~4.5 Hz only while open.
  useEffect(() => {
    if (!open) return;

    const refresh = () => {
      const src = diagnosticsRef.current;
      setView({
        snap: {
          ...src,
          lod: { ...src.lod },
          vfx: {
            ...src.vfx,
            particles: { ...src.vfx.particles },
            tracers: { ...src.vfx.tracers },
            casings: { ...src.vfx.casings },
            decals: { ...src.vfx.decals },
            enemyBolts: { ...src.vfx.enemyBolts },
            projectiles: { ...src.vfx.projectiles },
          },
          grids: {
            enemies: { ...src.grids.enemies },
            nodes: { ...src.grids.nodes },
            loot: { ...src.grids.loot },
            builds: { ...src.grids.builds },
            salvage: { ...src.grids.salvage },
          },
        },
        counts: getRegistryCounts(),
        saveInfo: getSaveInspectorInfo(),
        events: eventBus.getRecentEvents(8).reverse(),
      });
    };

    refresh();
    const id = window.setInterval(refresh, 220);
    return () => window.clearInterval(id);
  }, [open, diagnosticsRef]);

  const handleRunSanity = useCallback(() => {
    const checks: Array<[string, () => { ok: boolean; errors: string[] }]> = [
      ['inventoryEngine', runInventoryEngineSanityCheck],
      ['spatialGrid', runSpatialGridSanityCheck],
      ['vfxPool', runVfxPoolSanityCheck],
      ['progressionEngine', runProgressionEngineSanityCheck],
      ['interactionEngine', runInteractionEngineSanityCheck],
      ['lodDirector', runLodDirectorSanityCheck],
      ['combatPipeline', runCombatPipelineSanityCheck],
      ['harvestingEngine', runHarvestingEngineSanityCheck],
      ['shapedCrafting', runShapedCraftingSanityCheck],
      ['smeltingEngine', runSmeltingEngineSanityCheck],
      ['durabilityEngine', runDurabilityEngineSanityCheck],
      ['brewingEngine', runBrewingEngineSanityCheck],
      ['enchantingEngine', runEnchantingEngineSanityCheck],
      ['armorEngine', runArmorEngineSanityCheck],
      ['salvageEngine', runSalvageEngineSanityCheck],
      ['droneEngine', runDroneEngineSanityCheck],
      ['phase2Cert', runPhase2IntegrationSanityCheck],
      ['buildingEngine', runBuildingEngineSanityCheck],
      ['powerGrid', runPowerGridSanityCheck],
      ['blueprintEngine', runBlueprintEngineSanityCheck],
      ['contraptionEngine', runContraptionEngineSanityCheck],
      ['phase3Cert', runPhase3Certification],
    ];
    const results: SanityResult[] = checks.map(([name, fn]) => {
      try {
        const res = fn();
        return { name, ok: res.ok, errors: res.errors };
      } catch (err) {
        return { name, ok: false, errors: [err instanceof Error ? err.message : String(err)] };
      }
    });
    setSanityResults(results);
  }, []);

  if (!open || !view) return null;

  const { snap, counts, saveInfo, events } = view;
  const yawDeg = Math.round(((snap.playerYaw * 180) / Math.PI) % 360);
  const allPassed = sanityResults.length > 0 && sanityResults.every((r) => r.ok);

  const poolRows: Array<[string, { active: number; capacity: number; peakActive: number; reuseHits: number }]> = [
    ['particles', snap.vfx.particles],
    ['tracers', snap.vfx.tracers],
    ['casings', snap.vfx.casings],
    ['decals', snap.vfx.decals],
    ['enemyBolts', snap.vfx.enemyBolts],
    ['projectiles', snap.vfx.projectiles],
  ];

  const gridRows: Array<[string, SpatialGridStats]> = [
    ['enemies', snap.grids.enemies],
    ['nodes', snap.grids.nodes],
    ['loot', snap.grids.loot],
    ['builds', snap.grids.builds],
    ['salvage', snap.grids.salvage],
  ];

  return (
    <div
      className="fixed top-12 right-3 z-[60] w-[min(340px,92vw)] max-h-[calc(100dvh-64px)] overflow-y-auto pointer-events-none font-mono text-[10px] leading-snug text-slate-100"
      aria-label="Developer Diagnostics Overlay">
      <div className="bg-[#050c17]/90 backdrop-blur-md border border-cyan-400/45 rounded-2xl p-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.68)] flex flex-col gap-2">
        {/* Interactive header (only clickable area inside panel) */}
        <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-cyan-400/25 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 font-black text-[9px]">
              F9
            </span>
            <span className="font-black tracking-wider text-cyan-200 text-[10px]">
              DIAGNOSTICS
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRunSanity}
              className="px-2 py-0.5 rounded-md bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/60 text-emerald-200 font-bold text-[9px]">
              Run Sanity Checks
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-[9px]">
              ✕
            </button>
          </div>
        </div>

        {/* Performance & Renderer */}
        <section className="flex flex-col gap-0.5">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            Performance &amp; Renderer
          </div>
          <div className="grid grid-cols-2 gap-x-2 tabular-nums">
            <span>FPS: <b className={snap.fps >= 50 ? 'text-emerald-300' : snap.fps >= 30 ? 'text-amber-300' : 'text-rose-300'}>{snap.fps}</b> ({snap.frameMs.toFixed(1)}ms)</span>
            <span>Tier: <b className="text-cyan-200">{snap.qualityTier}</b></span>
            <span className="truncate col-span-2">Biome: <b className="text-white">{snap.biomeId}</b></span>
            <span className="col-span-2">
              Pos: <b className="text-slate-200">{snap.playerX.toFixed(1)}, {snap.playerY.toFixed(1)}, {snap.playerZ.toFixed(1)}</b> · Yaw <b>{yawDeg}°</b>
            </span>
            <span className="col-span-2">
              LOD Auto-Scale: <b className="text-amber-300">{snap.lodScale.toFixed(2)}x</b>
            </span>
          </div>
        </section>

        {/* LOD Distribution */}
        <section className="flex flex-col gap-0.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            LOD Distribution
          </div>
          <div className="grid grid-cols-4 gap-1 text-center tabular-nums">
            <div className="rounded bg-emerald-500/15 border border-emerald-500/30 py-0.5">
              <div className="text-[8px] text-emerald-300">NEAR</div>
              <b>{snap.lod.nearCount}</b>
            </div>
            <div className="rounded bg-sky-500/15 border border-sky-500/30 py-0.5">
              <div className="text-[8px] text-sky-300">MID</div>
              <b>{snap.lod.midCount}</b>
            </div>
            <div className="rounded bg-amber-500/15 border border-amber-500/30 py-0.5">
              <div className="text-[8px] text-amber-300">FAR</div>
              <b>{snap.lod.farCount}</b>
            </div>
            <div className="rounded bg-slate-800/80 border border-slate-700 py-0.5">
              <div className="text-[8px] text-slate-400">CULL</div>
              <b>{snap.lod.culledCount}</b>
            </div>
          </div>
        </section>

        {/* VFX & Projectile Pools */}
        <section className="flex flex-col gap-0.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            VFX Pools (act/cap · pk · reuse)
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums text-[9px]">
            {poolRows.map(([label, st]) => (
              <div key={label} className="flex justify-between">
                <span className="text-slate-400">{label}</span>
                <span>{st.active}/{st.capacity} · {st.peakActive} · {st.reuseHits}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Spatial Hash Grids */}
        <section className="flex flex-col gap-0.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            Spatial Grids (cells / items / maxB)
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums text-[9px]">
            {gridRows.map(([label, st]) => (
              <div key={label} className="flex justify-between">
                <span className="text-slate-400">{label}</span>
                <span>{st.cellCount}/{st.itemCount}/{st.maxBucketSize}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Registry & Save Schema */}
        <section className="flex flex-col gap-0.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            Registry &amp; Save Schema
          </div>
          <div className="text-[9px] text-slate-300 tabular-nums">
            B:{counts.biomes} · W:{counts.weapons} · A:{counts.abilities} · BP:{counts.buildPieces} · R:{counts.recipes} · C:{counts.contracts} · St:{counts.stations} · Up:{counts.upgrades}
          </div>
          <div className="text-[9px] tabular-nums flex justify-between">
            <span>Schema: <b className="text-cyan-200">v{saveInfo.schemaVersion}</b> · Raids: <b>{saveInfo.raidCount}</b></span>
            <span>Time: <b>{formatPlayTime(saveInfo.playTimeSec)}</b> · Bak: <b className={saveInfo.hasBackup ? 'text-emerald-300' : 'text-amber-300'}>{saveInfo.hasBackup ? 'Yes' : 'No'}</b></span>
          </div>
        </section>

        {/* Sanity Check Results */}
        {sanityResults.length > 0 && (
          <section className="flex flex-col gap-1 pt-1.5 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[8px] font-black tracking-widest uppercase">
              <span className="text-sky-300">Omni Sanity Checks</span>
              <span className={allPassed ? 'text-emerald-300' : 'text-rose-300'}>
                {sanityResults.filter((r) => r.ok).length}/{sanityResults.length} PASS
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {sanityResults.map((r) => (
                <span
                  key={r.name}
                  title={r.ok ? 'OK' : r.errors.join(' | ')}
                  className={`px-1.5 py-0.5 rounded text-[8px] font-black border ${
                    r.ok
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                  }`}>
                  {r.name}: {r.ok ? 'PASS' : 'FAIL'}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Recent Event Ring Buffer (last 8) */}
        <section className="flex flex-col gap-0.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[8px] font-black tracking-widest text-sky-300 uppercase">
            Recent Events ({events.length}/8)
          </div>
          <div className="max-h-24 overflow-y-auto flex flex-col gap-0.5 text-[8.5px]">
            {events.length === 0 ? (
              <span className="text-slate-500">No events logged yet.</span>
            ) : (
              events.map((ev) => (
                <div key={ev.seq} className="flex gap-1.5 text-slate-300 truncate">
                  <span className="text-slate-500 shrink-0">{formatEventTime(ev.ts)}</span>
                  <span className="text-cyan-300 font-bold shrink-0">{ev.type}</span>
                  <span className="text-slate-400 truncate">{summarizePayload(ev.payload)}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
});
