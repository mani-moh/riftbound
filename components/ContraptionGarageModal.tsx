import React, { useMemo, useState } from 'react';
import { BUILD_THEMES } from '../constants';
import { MAX_CUSTOM_BLUEPRINTS, STARTER_BLUEPRINTS } from '../systems/blueprintEngine';
import { BUILD_THEME_ORDER, BUILD_THEME_TIERS } from '../systems/buildingEngine';
import {
  computeRigRepairAllCost,
  computeRigRepaintCost,
  type ContraptionRole,
  type DiscoveredContraption,
  discoverActiveContraptions,
} from '../systems/contraptionEngine';
import type { BuildTheme, CustomBlueprint, MaterialId, PlacedBuild } from '../types';

export interface ContraptionGarageModalProps {
  builds: readonly PlacedBuild[];
  customBlueprints: readonly CustomBlueprint[];
  stash: Record<MaterialId, number>;
  isCitadel: boolean;
  activeSeatId: string | null;
  onRepairRig: (rig: DiscoveredContraption) => void;
  onRepaintRig: (rig: DiscoveredContraption, theme: BuildTheme) => void;
  onRecallRig: (rig: DiscoveredContraption) => void;
  onSaveRigBlueprint: (rig: DiscoveredContraption) => void;
  onQuickDeploy: (bp: CustomBlueprint) => void;
  onClose: () => void;
}

type GarageTab = 'fleet' | 'hangar';

const ROLE_BADGE_STYLE: Record<ContraptionRole, string> = {
  'Sky-Gunship': 'bg-purple-500/25 border-purple-300/70 text-purple-100',
  Airship: 'bg-violet-500/25 border-violet-300/65 text-violet-100',
  'Mining Rig': 'bg-amber-500/25 border-amber-300/70 text-amber-100',
  'Assault Ram': 'bg-rose-500/25 border-rose-300/70 text-rose-100',
  'Mobile Hauler': 'bg-cyan-500/25 border-cyan-300/70 text-cyan-100',
  'Scout Buggy': 'bg-emerald-500/25 border-emerald-300/70 text-emerald-100',
  'Custom Rig': 'bg-slate-700/70 border-slate-500/70 text-slate-100',
};

function canAffordMap(
  cost: Partial<Record<MaterialId, number>>,
  stash: Record<MaterialId, number>,
): boolean {
  for (const [m, n] of Object.entries(cost)) {
    if (n && n > 0 && (stash[m as MaterialId] ?? 0) < n) return false;
  }
  return true;
}

function isVehicleBlueprint(bp: CustomBlueprint): boolean {
  if (bp.subCategory === 'vehicle' || bp.subCategory === 'aerial') return true;
  return bp.pieces.some((p) => p.type === 'dynamic_chassis' || p.type === 'driver_seat');
}

export const ContraptionGarageModal = React.memo(function ContraptionGarageModal({
  builds,
  customBlueprints,
  stash,
  isCitadel,
  activeSeatId,
  onRepairRig,
  onRepaintRig,
  onRecallRig,
  onSaveRigBlueprint,
  onQuickDeploy,
  onClose,
}: ContraptionGarageModalProps) {
  const [tab, setTab] = useState<GarageTab>('fleet');
  const [selectedThemeByRig, setSelectedThemeByRig] = useState<Record<string, BuildTheme>>({});

  const fleet = useMemo(() => discoverActiveContraptions(builds), [builds]);
  const vehicleStarters = useMemo(
    () => STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'vehicle' || bp.subCategory === 'aerial'),
    [],
  );
  const customVehicles = useMemo(
    () => customBlueprints.filter(isVehicleBlueprint),
    [customBlueprints],
  );
  const bpFull = customBlueprints.length >= MAX_CUSTOM_BLUEPRINTS;

  const renderCostPills = (cost: Partial<Record<MaterialId, number>>, freeLabel: string) => {
    const entries = Object.entries(cost).filter(([, n]) => Boolean(n && n > 0)) as Array<[MaterialId, number]>;
    if (entries.length === 0) {
      return (
        <span className="px-1.5 py-0.5 rounded border bg-emerald-500/15 border-emerald-400/45 text-emerald-200 text-[8.5px] font-black">
          {freeLabel}
        </span>
      );
    }
    return entries.map(([m, n]) => {
      const have = stash[m] ?? 0;
      const ok = have >= n;
      return (
        <span
          key={m}
          className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold tabular-nums ${
            ok
              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
          }`}>
          {m} {have}/{n}
        </span>
      );
    });
  };

  const renderCapabilityPills = (rig: DiscoveredContraption) => {
    const a = rig.assembly;
    const pills: Array<[string, string]> = [];
    if (a.wheelCount > 0) pills.push([`${a.wheelCount} Wheels`, 'text-emerald-200 border-emerald-400/45 bg-emerald-500/15']);
    if (a.thrusterCount > 0) pills.push([`${a.thrusterCount} Thrusters`, 'text-sky-200 border-sky-400/45 bg-sky-500/15']);
    if (a.balloonCount > 0) pills.push([`${a.balloonCount} Balloons`, 'text-purple-200 border-purple-400/45 bg-purple-500/15']);
    if (a.wingCount > 0) pills.push([`${a.wingCount} Wings`, 'text-indigo-200 border-indigo-400/45 bg-indigo-500/15']);
    if (a.drillCount > 0) pills.push([`${a.drillCount} Drill${a.drillCount > 1 ? 's' : ''}`, 'text-amber-200 border-amber-400/45 bg-amber-500/15']);
    if (a.turretCount > 0) pills.push([`${a.turretCount} Cannon${a.turretCount > 1 ? 's' : ''}`, 'text-rose-200 border-rose-400/45 bg-rose-500/15']);
    if (a.ramBumperCount > 0) pills.push([`${a.ramBumperCount} Ram`, 'text-orange-200 border-orange-400/45 bg-orange-500/15']);
    if (a.bonusBagSlots > 0) pills.push([`+${a.bonusBagSlots} Cargo`, 'text-cyan-200 border-cyan-400/45 bg-cyan-500/15']);
    if (a.batteryCapacity > 0) pills.push([`${a.batteryCapacity} Wh`, 'text-sky-100 border-sky-400/35 bg-slate-900']);
    return pills.map(([lbl, cls]) => (
      <span key={lbl} className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold ${cls}`}>
        {lbl}
      </span>
    ));
  };

  const renderHangarCard = (bp: CustomBlueprint) => {
    const costEntries = Object.entries(bp.totalCost).filter(([, n]) => Boolean(n && n > 0)) as Array<[MaterialId, number]>;
    const canAfford = isCitadel || canAffordMap(bp.totalCost, stash);
    const isAerial = bp.subCategory === 'aerial' || bp.pieces.some((p) => p.type === 'lift_balloon');
    const isCustom = bp.category === 'custom';

    return (
      <div
        key={bp.id}
        className="p-3 rounded-2xl bg-slate-950/82 border border-slate-700/80 hover:border-cyan-400/55 flex flex-col justify-between gap-2 transition">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white truncate">{bp.name}</div>
              <div className="text-[9.5px] font-bold text-slate-400 tabular-nums">
                {bp.pieceCount} pcs · {bp.footprint[0]}×{bp.footprint[1]}m footprint
              </div>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border shrink-0 ${
                isCustom
                  ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                  : isAerial
                    ? 'bg-purple-500/25 border-purple-400/60 text-purple-200'
                    : 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
              }`}>
              {isCustom ? 'Custom Rig' : isAerial ? 'Airship' : 'Wheeled'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {isCitadel ? (
              <span className="px-1.5 py-0.5 rounded border bg-emerald-500/15 border-emerald-400/40 text-emerald-300 text-[8.5px] font-bold">
                FREE IN CITADEL
              </span>
            ) : (
              costEntries.map(([m, n]) => {
                const have = stash[m] ?? 0;
                return (
                  <span
                    key={m}
                    className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold tabular-nums ${
                      have >= n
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

        <button
          type="button"
          onClick={() => onQuickDeploy(bp)}
          className={`w-full min-h-[34px] px-3 rounded-xl font-black text-[10px] tracking-wider transition ${
            canAfford
              ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950'
              : 'bg-slate-800 hover:bg-slate-700 border border-rose-400/50 text-rose-200'
          }`}>
          {canAfford ? 'STAMP IN WORLD' : 'PREVIEW IN WORLD'}
        </button>
      </div>
    );
  };

  return (
    <div className="w-full max-w-4xl max-h-[calc(100dvh-20px)] overflow-y-auto overflow-x-hidden bg-[#07111f]/96 backdrop-blur-xl border border-amber-400/50 rounded-3xl p-3.5 sm:p-5 flex flex-col gap-3 shadow-[0_24px_64px_rgba(0,0,0,0.92)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 pb-2.5">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-amber-200 tracking-wide">
              CONTRAPTION GARAGE
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-cyan-500/20 border-cyan-300/60 text-cyan-200 tabular-nums">
              {fleet.length} ACTIVE RIG{fleet.length === 1 ? '' : 'S'}
            </span>
          </div>
          <div className="text-[10px] text-slate-300 font-bold">
            Repair, repaint, recall, or capture active rigs — or quick-deploy wheeled rigs &amp; airships from the Hangar.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 shrink-0">
          Close [Esc]
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setTab('fleet')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border transition ${
            tab === 'fleet'
              ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_14px_rgba(251,191,36,0.3)]'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400/50'
          }`}>
          Active Fleet ({fleet.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('hangar')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border transition ${
            tab === 'hangar'
              ? 'bg-cyan-400 text-slate-950 border-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
          }`}>
          Quick-Deploy Hangar ({vehicleStarters.length + customVehicles.length})
        </button>
      </div>

      {tab === 'fleet' ? (
        <section className="flex flex-col gap-2.5 min-w-0">
          {fleet.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-dashed border-slate-700 text-center flex flex-col items-center gap-2.5">
              <div className="text-sm font-black text-slate-200">No active contraptions in this sector</div>
              <div className="text-[11px] text-slate-400 max-w-md">
                Build a Dynamic Chassis with a Driver Seat in Build Mode, or deploy one of the 7 ready-to-drive Wheeled &amp; Aerial Starter Rigs!
              </div>
              <button
                type="button"
                onClick={() => setTab('hangar')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-black text-xs">
                OPEN QUICK-DEPLOY HANGAR
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
              {fleet.map((rig) => {
                const targetTheme = selectedThemeByRig[rig.id] ?? rig.dominantTheme;
                const repairCost = computeRigRepairAllCost(builds, rig.assembly.partIds, isCitadel);
                const canRepair = rig.isDamaged && (isCitadel || canAffordMap(repairCost, stash));
                const repaintCost = computeRigRepaintCost(builds, rig.assembly.partIds, targetTheme, isCitadel);
                const hasThemeDiff = rig.assembly.parts.some((p) => p.theme !== targetTheme);
                const canRepaint = hasThemeDiff && (isCitadel || canAffordMap(repaintCost, stash));
                const isDriving = activeSeatId === rig.seatId;

                return (
                  <div
                    key={rig.id}
                    className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 min-w-0 ${
                      isDriving
                        ? 'bg-amber-950/35 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                        : 'bg-slate-950/85 border-slate-700/80'
                    }`}>
                    {/* Rig Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-md border text-[9px] font-black uppercase ${ROLE_BADGE_STYLE[rig.role]}`}>
                            {rig.role}
                          </span>
                          {isDriving && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase">
                              PILOTING
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-300 mt-1 tabular-nums">
                          {rig.assembly.parts.length} pcs · {rig.assembly.totalMass} kg · Pos ({Math.round(rig.assembly.originX)}, {Math.round(rig.assembly.originZ)})
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-bold text-slate-200 flex items-center gap-1 shrink-0">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: BUILD_THEMES[rig.dominantTheme].accent }}
                        />
                        {rig.dominantTheme}
                      </span>
                    </div>

                    {/* Combined HP Bar */}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex justify-between text-[9.5px] font-black tabular-nums">
                        <span className="text-slate-400">HULL INTEGRITY</span>
                        <span className={rig.hpPct < 50 ? 'text-rose-300' : 'text-emerald-300'}>
                          {rig.totalHp} / {rig.totalMaxHp} HP ({rig.hpPct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            rig.hpPct < 45
                              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                              : 'bg-gradient-to-r from-emerald-500 to-cyan-300'
                          }`}
                          style={{ width: `${Math.max(2, Math.min(100, rig.hpPct))}%` }}
                        />
                      </div>
                    </div>

                    {/* Capability Pills */}
                    <div className="flex flex-wrap gap-1">
                      {renderCapabilityPills(rig)}
                    </div>

                    {/* Validation Warnings if any */}
                    {rig.assembly.warnings.length > 0 && (
                      <div className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/45 text-[9px] font-bold text-amber-200">
                        Note: {rig.assembly.warnings.join(' · ')}
                      </div>
                    )}

                    {/* Theme Swatch Selector for Repaint / Upgrade */}
                    <div className="flex flex-col gap-1 pt-1.5 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] font-black text-slate-400 uppercase">
                        <span>Repaint / Upgrade Theme</span>
                        <div className="flex flex-wrap gap-1">
                          {hasThemeDiff ? renderCostPills(repaintCost, isCitadel ? 'FREE REPAINT' : 'FREE') : (
                            <span className="text-slate-500">MATCHED</span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {BUILD_THEME_ORDER.map((th) => {
                          const active = targetTheme === th;
                          const tierDef = BUILD_THEME_TIERS[th];
                          return (
                            <button
                              key={th}
                              type="button"
                              title={tierDef.perkDesc}
                              onClick={() => setSelectedThemeByRig((prev) => ({ ...prev, [rig.id]: th }))}
                              className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-bold border flex items-center gap-1 transition ${
                                active
                                  ? 'bg-cyan-400 text-slate-950 border-white'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                              }`}>
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: BUILD_THEMES[th].accent }}
                              />
                              {th} {tierDef.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 One-Click Fleet Actions */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={!canRepair}
                        onClick={() => onRepairRig(rig)}
                        className="min-h-[34px] px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/60 text-emerald-100 font-black text-[9.5px] flex flex-col items-center justify-center leading-tight">
                        <span>{rig.isDamaged ? 'REPAIR RIG' : 'FULL HP'}</span>
                        {rig.isDamaged && (
                          <span className="text-[7.5px] font-bold opacity-85">
                            {isCitadel ? 'FREE' : Object.entries(repairCost).map(([m, n]) => `${m}:${n}`).join(' ')}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!canRepaint}
                        onClick={() => onRepaintRig(rig, targetTheme)}
                        className="min-h-[34px] px-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-40 border border-cyan-400/60 text-cyan-100 font-black text-[9.5px] flex flex-col items-center justify-center leading-tight">
                        <span>APPLY {targetTheme.toUpperCase()}</span>
                        <span className="text-[7.5px] font-bold opacity-85">
                          {!hasThemeDiff ? 'ACTIVE' : Object.keys(repaintCost).length === 0 ? 'FREE' : 'UPGRADE'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRecallRig(rig)}
                        className="min-h-[32px] px-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-100 font-black text-[9.5px]">
                        {isCitadel ? 'RECALL TO PAD' : 'RECALL NEARBY'}
                      </button>

                      <button
                        type="button"
                        disabled={bpFull}
                        onClick={() => onSaveRigBlueprint(rig)}
                        className="min-h-[32px] px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-400/60 text-amber-100 font-black text-[9.5px]">
                        {bpFull ? 'LIBRARY FULL' : 'SAVE BLUEPRINT'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="flex flex-col gap-3 min-w-0">
          <section className="flex flex-col gap-2">
            <div className="text-[10px] font-black tracking-widest text-cyan-300 uppercase">
              STARTER VEHICLE &amp; AIRSHIP HANGAR ({vehicleStarters.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {vehicleStarters.map(renderHangarCard)}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <div className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
              CUSTOM VEHICLE BLUEPRINTS ({customVehicles.length})
            </div>
            {customVehicles.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-slate-950/65 border border-dashed border-slate-700 text-center text-[10.5px] text-slate-400 font-bold">
                Save any custom contraption from the Active Fleet tab to deploy it here anytime!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {customVehicles.map(renderHangarCard)}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
});
