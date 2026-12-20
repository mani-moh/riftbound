import { Pause } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  ABILITIES,
  BUILD_PIECES,
  BUILD_THEMES,
  ELEMENT_COLOR,
  MAP_HALF,
  OUTPOST_PREFABS,
  RARITY_COLOR,
  WEAPONS,
} from '../constants';
import { ABILITY_KEY_LABEL } from '../keybinds';
import { BUILD_THEME_ORDER, BUILD_THEME_TIERS } from '../systems/buildingEngine';
import type {
  AbilitySlot,
  BuildPieceType,
  BuildSubTool,
  BuildTheme,
  ContractDef,
  HudSnapshot,
  MaterialId,
} from '../types';
import { formatTime } from '../utils';

/** Blur any clicked HUD button immediately so Space/Enter stay bound to gameplay! */
export function blurBtn(e: React.MouseEvent<HTMLButtonElement>, fn: () => void) {
  e.currentTarget.blur();
  fn();
}

/** Crisp radar minimap canvas drawing buildings, water, FOV cone, Storm, Nodes, Barrels, Turrets, Vaults, Drone, Airdrop & Extract. */
export const Minimap = React.memo(function Minimap({
  hud,
  sizePx = 118,
  worldFit = false,
}: {
  hud: HudSnapshot;
  sizePx?: number;
  worldFit?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const half = sizePx / 2;
  const scale = worldFit ? (sizePx * 0.44) / (MAP_HALF * 0.72) : (sizePx / 114) * 0.46;
    const centerX = worldFit ? 0 : hud.playerX;
    const centerZ = worldFit ? 0 : hud.playerZ;
    const toSx = (wx: number) => half + (wx - centerX) * scale;
    const toSz = (wz: number) => half + (wz - centerZ) * scale;

    ctx.clearRect(0, 0, sizePx, sizePx);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    const bg = ctx.createRadialGradient(half, half, 4, half, half, half);
    bg.addColorStop(0, 'rgba(12, 26, 46, 0.92)');
    bg.addColorStop(1, 'rgba(4, 10, 20, 0.97)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, sizePx, sizePx);

    // Subtle blueprint grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 16 * scale;
    if (gridStep >= 6) {
      const ox = ((-centerX * scale) % gridStep + gridStep) % gridStep;
      const oz = ((-centerZ * scale) % gridStep + gridStep) % gridStep;
      for (let x = ox; x < sizePx; x += gridStep) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, sizePx); ctx.stroke();
      }
      for (let z = oz; z < sizePx; z += gridStep) {
        ctx.beginPath(); ctx.moveTo(0, z); ctx.lineTo(sizePx, z); ctx.stroke();
      }
    }

    // Water basin
    if (hud.minimapWater) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
      ctx.beginPath();
      ctx.arc(toSx(hud.minimapWater.x), toSz(hud.minimapWater.z), hud.minimapWater.r * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Transit Highway Road Network
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = Math.max(1.2, 6 * scale);
    for (const r of hud.minimapRoads) {
      ctx.beginPath();
      ctx.moveTo(toSx(r.x1), toSz(r.z1));
      ctx.lineTo(toSx(r.x2), toSz(r.z2));
      ctx.stroke();
    }

    // Building footprints
    ctx.fillStyle = 'rgba(100, 116, 139, 0.52)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 0.7;
    for (const b of hud.minimapBuildings) {
      const x = toSx(b.x - b.w * 0.5);
      const z = toSz(b.z - b.d * 0.5);
      ctx.fillRect(x, z, Math.max(1.6, b.w * scale), Math.max(1.6, b.d * scale));
      ctx.strokeRect(x, z, Math.max(1.6, b.w * scale), Math.max(1.6, b.d * scale));
    }

    // Named POI District labels on full-world Tactical Map
    if (worldFit) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      for (const poi of hud.minimapPois) {
        ctx.fillText(poi.name.slice(0, 14), toSx(poi.x), toSz(poi.z) - 8);
      }
    }

    // Player view FOV sight cone
    const px = toSx(hud.playerX);
    const pz = toSz(hud.playerZ);
    const fovLen = worldFit ? 32 * scale : half * 0.62;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.moveTo(px, pz);
    const aimAngle = -hud.playerYaw - Math.PI / 2;
    ctx.arc(px, pz, fovLen, aimAngle - 0.5, aimAngle + 0.5);
    ctx.closePath();
    ctx.fill();

    // Storm circle + faint danger outside tint
    const stX = toSx(0);
    const stZ = toSz(0);
    const stR = Math.max(4, hud.stormRadius * scale);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(stX, stZ, stR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Resource nodes
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    for (const n of hud.minimapNodes) {
      ctx.fillRect(toSx(n.x) - 1.5, toSz(n.z) - 1.5, 3, 3);
    }
    // Explosive Barrels
    ctx.fillStyle = 'rgba(249, 115, 22, 0.92)';
    for (const b of hud.minimapBarrels) {
      ctx.fillRect(toSx(b.x) - 1.3, toSz(b.z) - 1.3, 2.6, 2.6);
    }
    // Built Turrets
    ctx.fillStyle = '#22d3ee';
    for (const t of hud.minimapTurrets) {
      ctx.fillRect(toSx(t.x) - 2.2, toSz(t.z) - 2.2, 4.4, 4.4);
    }
    // Vaults
    for (const v of hud.minimapVaults) {
      ctx.fillStyle = v.used ? '#475569' : '#c084fc';
      ctx.fillRect(toSx(v.x) - 3.2, toSz(v.z) - 3.2, 6.4, 6.4);
    }
    // Airdrop
    if (hud.airdropActive && hud.airdropPos) {
      const ax = toSx(hud.airdropPos.x);
      const az = toSz(hud.airdropPos.z);
      const ad = Math.hypot(ax - half, az - half);
      const k = ad > half - 8 ? (half - 8) / ad : 1;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(half + (ax - half) * k, half + (az - half) * k, worldFit ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Loot Drone
    if (hud.dronePos) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(toSx(hud.dronePos.x), toSz(hud.dronePos.z), worldFit ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Enemies
    for (const e of hud.minimapEnemies) {
      ctx.fillStyle = e.boss ? '#fb7185' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toSx(e.x), toSz(e.z), e.boss ? (worldFit ? 5.5 : 4.2) : (worldFit ? 3 : 2.3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Render ALL 3 differentiated extraction beacons (loud=green, stealth=cyan, rift=fuchsia!)
    const exList = hud.minimapExtracts.length > 0 ? hud.minimapExtracts : [{ x: hud.minimapExtract.x, z: hud.minimapExtract.z, label: 'EX', kind: 'loud' as const }];
    for (const exItem of exList) {
      const exRaw = toSx(exItem.x);
      const ezRaw = toSz(exItem.z);
      const ed = Math.hypot(exRaw - half, ezRaw - half);
      const ek = !worldFit && ed > half - 8 ? (half - 8) / ed : 1;
      const ex = half + (exRaw - half) * ek;
      const ez = half + (ezRaw - half) * ek;
      const col = exItem.kind === 'rift' ? '#c084fc' : exItem.kind === 'stealth' ? '#38bdf8' : '#10b981';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ex, ez, worldFit ? 7.5 : 5.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ex, ez, worldFit ? 4.4 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (worldFit) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(exItem.kind === 'rift' ? 'RIFT' : exItem.kind === 'stealth' ? 'QUIET' : 'FAST', ex, ez - 10);
      }
    }

    // Player chevron
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -6.8);
    ctx.lineTo(4.8, 4.4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.8, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Crisp outer bezel
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [hud, sizePx, worldFit]);

  return (
    <div className="relative rounded-full p-0.5 bg-gradient-to-br from-sky-400/45 via-transparent to-emerald-400/35 shadow-xl">
      <canvas ref={ref} width={sizePx} height={sizePx} className="rounded-full block" />
    </div>
  );
});

/** Live polling full-sector Tactical Map modal with building footprints, storm readout & POI legend. */
export const TacticalMapModal = React.memo(function TacticalMapModal({
  hudRef,
  initialHud,
  biomeName,
  extractionMethod,
  onClose,
}: {
  hudRef: React.MutableRefObject<HudSnapshot>;
  initialHud: HudSnapshot;
  biomeName: string;
  extractionMethod: string;
  onClose: () => void;
}) {
  const [liveHud, setLiveHud] = useState<HudSnapshot>(() => ({ ...hudRef.current }));
  useEffect(() => {
    setLiveHud({ ...hudRef.current });
    const id = window.setInterval(() => setLiveHud({ ...hudRef.current }), 160);
    return () => window.clearInterval(id);
  }, [hudRef]);
  const h = liveHud || initialHud;
  return (
    <div className="w-full max-w-md bg-[#091322]/96 backdrop-blur-md border border-sky-400/45 rounded-3xl p-5 flex flex-col items-center gap-3 shadow-2xl">
      <div className="w-full flex items-center justify-between border-b border-slate-700/80 pb-2">
        <div>
          <h3 className="text-base font-black text-sky-300 tracking-wide">{biomeName.toUpperCase()}</h3>
          <div className="text-[10px] text-slate-400 font-bold">
            POS ({Math.round(h.playerX)}, {Math.round(h.playerZ)}) · STORM {formatTime(h.stormTimer)} · {extractionMethod}
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-emerald-500/18 border border-emerald-400/45 text-[10px] font-black text-emerald-300">
          EX {h.extractDist}m
        </span>
      </div>
      <Minimap hud={h} sizePx={248} worldFit />
      <div className="w-full grid grid-cols-3 gap-1.5 text-[10px] font-bold">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" /> Extract
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-sm bg-purple-400 shrink-0" /> Vault
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" /> Hostile
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 shrink-0" /> Ore/Drop
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 shrink-0" /> Barrel
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 shrink-0" /> Turret
        </div>
      </div>
      <button
        type="button"
        onClick={(e) => blurBtn(e, onClose)}
        className="w-full min-h-[44px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs tracking-wider">
        CLOSE MAP [M]
      </button>
    </div>
  );
});

/** Sleek sci-fi SVG radial cooldown ring button for Abilities. */
function AbilityBadge({
  slot,
  abId,
  cd,
  maxCd,
  onTrigger,
}: {
  slot: AbilitySlot;
  abId: string;
  cd: number;
  maxCd: number;
  onTrigger: (slot: AbilitySlot) => void;
}) {
  const ab = ABILITIES.find((a) => a.id === abId);
  const ready = cd <= 0.05;
  const pct = maxCd > 0 ? Math.max(0, Math.min(1, 1 - cd / maxCd)) : 1;
  const r = 17;
  const circ = 2 * Math.PI * r;
  const color = ab?.color ?? '#38bdf8';

  return (
    <button
      type="button"
      onClick={(e) => blurBtn(e, () => onTrigger(slot))}
      title={`${ab?.name ?? slot} [${ABILITY_KEY_LABEL[slot]}]`}
      className="group relative w-12 h-12 rounded-xl bg-slate-950/78 backdrop-blur-md border transition hover:scale-105 flex items-center justify-center shadow-lg"
      style={{ borderColor: ready ? `${color}99` : 'rgba(51,65,85,0.75)' }}>
      <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r={r} fill="none" stroke="rgba(30,41,59,0.75)" strokeWidth="2.5" />
        <circle
          cx="21"
          cy="21"
          r={r}
          fill="none"
          stroke={ready ? color : '#64748b'}
          strokeWidth="2.5"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round"
        />
      </svg>
      <div className="relative flex flex-col items-center leading-none">
        <span
          className="text-[11px] font-black tracking-tight"
          style={{ color: ready ? color : '#94a3b8' }}>
          {ready ? ABILITY_KEY_LABEL[slot] : `${Math.ceil(cd)}`}
        </span>
        <span className="text-[7px] uppercase font-bold text-slate-400 mt-0.5 truncate max-w-[36px]">
          {ab?.name.split(' ')[0]}
        </span>
      </div>
    </button>
  );
}

/** Refined Compass Bar with cardinal ticks, degree readout, Extract, Boss & Airdrop pips. */
function CompassBar({ hud, isCitadel }: { hud: HudSnapshot; isCitadel: boolean }) {
  if (isCitadel) return null;
  const norm = (ang: number) => {
    let a = ((ang + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  const exPct = Math.max(6, Math.min(94, 50 - (norm(hud.extractBearing) / (Math.PI * 0.65)) * 44));
  const bossPct = Math.max(6, Math.min(94, 50 - (norm(hud.bossBearing) / (Math.PI * 0.65)) * 44));
  const airPct = Math.max(6, Math.min(94, 50 - (norm(hud.airdropBearing) / (Math.PI * 0.65)) * 44));
  const deg = (((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const cardinals: Array<[string, number]> = [
    ['N', 0],
    ['E', Math.PI / 2],
    ['S', Math.PI],
    ['W', -Math.PI / 2],
  ];
  return (
    <div className="w-[min(400px,78vw)] h-7 rounded-full bg-slate-950/72 border border-sky-400/28 relative overflow-hidden flex items-center justify-center backdrop-blur-md shadow-lg">
      {cardinals.map(([lbl, ang]) => {
        const diff = norm(ang - hud.playerYaw);
        if (Math.abs(diff) > Math.PI * 0.62) return null;
        const pct = 50 - (diff / (Math.PI * 0.65)) * 44;
        return (
          <span
            key={lbl}
            className="absolute text-[9px] font-bold text-slate-400/90 -translate-x-1/2"
            style={{ left: `${pct}%` }}>
            {lbl}
          </span>
        );
      })}
      <div className="w-[1.5px] h-3 bg-sky-300/80 absolute left-1/2 -translate-x-1/2" />
      <span className="text-[9px] font-bold text-sky-300/90 absolute left-2.5 tracking-wider">
        {String(Math.round(deg)).padStart(3, '0')}°
      </span>
      <span
        className="absolute text-[9px] font-black text-emerald-300 -translate-x-1/2 drop-shadow"
        style={{ left: `${exPct}%` }}>
        ◆ {hud.extractDist}m
      </span>
      {hud.airdropActive && (
        <span
          className="absolute text-[10px] font-black text-amber-300 -translate-x-1/2"
          style={{ left: `${airPct}%`, top: 1 }}>
          ★
        </span>
      )}
      {hud.vaultPing && (
        <span
          className="absolute text-[9px] font-black text-purple-300 -translate-x-1/2"
          style={{
            left: `${Math.max(6, Math.min(94, 50 - (norm(hud.vaultPing.bearing) / (Math.PI * 0.65)) * 44))}%`,
            bottom: 1,
          }}>
          ◈{hud.vaultPing.dist}m
        </span>
      )}
      {hud.bossMaxHp > 1 && hud.bossHp > 0 && (
        <span
          className="absolute text-[9px] font-black text-rose-400 -translate-x-1/2"
          style={{ left: `${bossPct}%`, bottom: 1 }}>
          ▲
        </span>
      )}
    </div>
  );
}

export interface HudLayerProps {
  hudRef: React.MutableRefObject<HudSnapshot>;
  initialHud: HudSnapshot;
  isPlaying: boolean;
  isOverlayBlocking: boolean;
  isCitadel: boolean;
  showTouchControls: boolean;
  activeBiomeName: string;
  credits: number;
  score: number;
  stash: Record<MaterialId, number>;
  activeContract: ContractDef | null;
  buildMode: boolean;
  buildSubTool: BuildSubTool;
  selectedBuildPiece: BuildPieceType;
  selectedBuildTheme: BuildTheme;
  hotbarIndex: number;
  ownedWeapons: typeof WEAPONS;
  equippedAbilities: Record<AbilitySlot, string>;
  onSetBuildMode: () => void;
  onSetBuildSubTool: (tool: BuildSubTool) => void;
  onSetBuildPiece: (p: BuildPieceType) => void;
  onSetBuildTheme: (t: BuildTheme) => void;
  onSetHotbarIndex: (i: number) => void;
  onSpawnPrefab: (id: string) => void;
  onOpenBlueprints: () => void;
  onOpenGarage: () => void;
  onOpenInv: () => void;
  onOpenHub: () => void;
  onOpenMenu: () => void;
  onTriggerAbility: (slot: AbilitySlot) => void;
  toast: string;
}

/** Isolated 14Hz glassmorphic HUD — 3D Scene NEVER re-renders on HUD ticks! */
export const HudLayer = React.memo(function HudLayer(props: HudLayerProps) {
  const {
    hudRef,
    initialHud,
    isPlaying,
    isOverlayBlocking,
    isCitadel,
    showTouchControls,
    activeBiomeName,
    credits,
    score,
    stash,
    activeContract,
    buildMode,
    buildSubTool,
    selectedBuildPiece,
    selectedBuildTheme,
    hotbarIndex,
    ownedWeapons,
    equippedAbilities,
    onSetBuildMode,
    onSetBuildSubTool,
    onSetBuildPiece,
    onSetBuildTheme,
    onSetHotbarIndex,
    onSpawnPrefab,
    onOpenBlueprints,
    onOpenGarage,
    onOpenInv,
    onOpenHub,
    onOpenMenu,
    onTriggerAbility,
    toast,
  } = props;

  const [hud, setHud] = useState<HudSnapshot>(initialHud);
  const [buildCat, setBuildCat] = useState<'structure' | 'access' | 'defense' | 'station' | 'vehicle'>('structure');

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setHud({ ...hudRef.current }), 70);
    return () => window.clearInterval(id);
  }, [isPlaying, hudRef]);

  if (!isPlaying) return null;

  const spread = hud.spreadPx;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shdPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100));
  const ammoPct = Math.max(0, Math.min(100, (hud.ammo / Math.max(1, hud.maxAmmo)) * 100));
  const lowHp = hpPct <= 30;
  const lowAmmo = !hud.weaponIsMelee && hud.ammo <= Math.max(2, hud.maxAmmo * 0.25);
  const curPieceDef = BUILD_PIECES.find((p) => p.id === selectedBuildPiece) ?? BUILD_PIECES[0];
  const visibleBuildPieces = BUILD_PIECES.filter((bp) => bp.category === buildCat);
  const rldCirc = 2 * Math.PI * 19;

  return (
    <>
      {/* TOP BAR */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2.5 sm:px-3.5 py-1.5 bg-gradient-to-b from-[#060d18]/92 to-[#060d18]/55 backdrop-blur-md border-b border-sky-400/20 z-20 shrink-0 absolute top-0 left-0 right-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 text-[10px] sm:text-xs font-extrabold tracking-wide rounded-md bg-sky-500/18 text-sky-200 border border-sky-400/35 whitespace-nowrap">
            {isCitadel ? 'HOME CITADEL' : `${hud.poiName || activeBiomeName}`.toUpperCase()}
          </span>
          <span className="px-2 py-0.5 text-[10px] sm:text-xs font-bold rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/25 whitespace-nowrap">
            {credits.toLocaleString()} CR
          </span>
          <span className="px-2 py-0.5 text-[10px] sm:text-xs font-bold rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 whitespace-nowrap">
            {score.toLocaleString()} PTS
          </span>
          {!isCitadel && (
            <>
              <span
                className={`px-2 py-0.5 text-[10px] sm:text-xs font-black rounded-md border whitespace-nowrap ${
                  hud.extractActive
                    ? 'bg-emerald-500/30 text-emerald-100 border-emerald-300/70'
                    : hud.inStorm
                      ? 'bg-rose-500/35 text-rose-100 border-rose-300/70 animate-pulse'
                      : 'bg-fuchsia-500/18 text-fuchsia-200 border-fuchsia-400/30'
                }`}>
                {hud.extractActive
                  ? `${hud.extractFortified ? '🛡 ' : ''}EX ${Math.ceil(hud.extractTimer)}s`
                  : `STORM ${formatTime(hud.stormTimer)}`}
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] sm:text-xs font-black rounded-md border whitespace-nowrap ${
                  hud.heatLevel >= 5
                    ? 'bg-fuchsia-600/40 text-fuchsia-100 border-fuchsia-300 animate-pulse'
                    : hud.heatLevel >= 4
                      ? 'bg-rose-600/35 text-rose-100 border-rose-400/70'
                      : hud.heatLevel >= 3
                        ? 'bg-orange-500/30 text-orange-100 border-orange-400/60'
                        : hud.heatLevel === 2
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                          : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                }`}>
                HEAT {hud.heatLevel} · {hud.extractMultiplier.toFixed(1)}x
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] sm:text-xs font-black rounded-md border whitespace-nowrap ${
                  hud.raidBagRelics > 0
                    ? 'bg-purple-500/35 text-purple-100 border-purple-300 animate-pulse'
                    : 'bg-slate-900/75 text-sky-200 border-sky-400/35'
                }`}>
                BAG {hud.raidBagSlots}/{hud.raidBagMaxSlots} · {hud.raidBagValue}
                {hud.raidBagRelics > 0 ? ` · ◈${hud.raidBagRelics}` : ''}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!showTouchControls && (
            <>
              <button
                type="button"
                onClick={(e) => blurBtn(e, onSetBuildMode)}
                className={`px-2.5 py-1 text-[10px] sm:text-[11px] font-bold rounded-md border transition ${
                  buildMode
                    ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-200 border-slate-600/80'
                }`}>
                BUILD <span className="opacity-65 ml-0.5">[B]</span>
              </button>
              <button
                type="button"
                onClick={(e) => blurBtn(e, onOpenInv)}
                className="px-2.5 py-1 text-[10px] sm:text-[11px] font-bold rounded-md bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-600/80">
                GEAR <span className="opacity-65 ml-0.5">[Tab]</span>
              </button>
              <button
                type="button"
                onClick={(e) => blurBtn(e, onOpenHub)}
                className="px-2.5 py-1 text-[10px] sm:text-[11px] font-bold rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/40">
                HUB <span className="opacity-65 ml-0.5">[K]</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={(e) => blurBtn(e, onOpenMenu)}
            aria-label="Menu"
            className="shrink-0 min-h-[34px] px-2.5 py-1 text-[10px] sm:text-xs font-bold rounded-md bg-slate-900/90 hover:bg-slate-800 text-white border border-sky-400/40 flex items-center gap-1">
            <Pause size={12} /> Menu
          </button>
        </div>
      </header>

      {/* DAMAGE / LOW-HP VIGNETTE */}
      {(hud.damageFlash > 0.05 || lowHp) && (
        <div
          className="fixed inset-0 pointer-events-none z-10 transition-opacity"
          style={{
            boxShadow: `inset 0 0 ${lowHp ? 110 : 90}px rgba(244,63,94,${Math.min(
              0.65,
              Math.max(hud.damageFlash, lowHp ? 0.34 : 0),
            )})`,
          }}
        />
      )}

      {/* BULLET-TIME / PARRY / PHANTOM / SPEED-LINE RADIAL TINTS */}
      {hud.bulletTimeActive && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: 'radial-gradient(circle at center, transparent 48%, rgba(56,189,248,0.22) 100%)',
            boxShadow: 'inset 0 0 85px rgba(56,189,248,0.42)',
          }}
        />
      )}
      {hud.parryActive && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{ boxShadow: 'inset 0 0 72px rgba(250,204,21,0.52)' }}
        />
      )}
      {hud.nightVisionActive && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background:
              'radial-gradient(circle at center, rgba(16,185,129,0.08) 0%, rgba(16,185,129,0.18) 72%, rgba(6,78,59,0.34) 100%)',
            boxShadow: 'inset 0 0 85px rgba(52,211,153,0.32)',
          }}
        />
      )}
      {hud.shieldBreakFlash > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{ boxShadow: `inset 0 0 68px rgba(56,189,248,${Math.min(0.6, hud.shieldBreakFlash * 0.72)})` }}
        />
      )}
      {!isCitadel && hud.heatLevel >= 4 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            boxShadow: `inset 0 0 110px rgba(190,18,60,${hud.heatLevel === 5 ? 0.34 : 0.16})`,
          }}
        />
      )}
      {hud.warpFlash > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(circle at center, rgba(165,243,252,${Math.min(0.5, hud.warpFlash * 0.55)}) 0%, rgba(14,165,233,${Math.min(0.65, hud.warpFlash * 0.72)}) 100%)`,
          }}
        />
      )}
      {hud.bossBlindFlash > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(circle at center, rgba(253,230,138,${Math.min(0.55, hud.bossBlindFlash * 0.55)}) 0%, rgba(180,83,9,${Math.min(0.75, hud.bossBlindFlash * 0.72)}) 100%)`,
          }}
        />
      )}
      {hud.phantomActive && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{ boxShadow: 'inset 0 0 84px rgba(232,121,249,0.45)' }}
        />
      )}
      {hud.speedLines > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            opacity: Math.min(0.8, hud.speedLines * 0.7),
            background:
              'repeating-conic-gradient(from 0deg, transparent 0deg 8deg, rgba(224,242,254,0.22) 8.4deg 9.1deg, transparent 9.5deg 18deg)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 42%, black 85%)',
            maskImage: 'radial-gradient(circle, transparent 42%, black 85%)',
          }}
        />
      )}

      {/* FLOATING DAMAGE & CRIT NUMBERS */}
      {!isOverlayBlocking && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
          {hud.floatingNums.map((fn) => (
            <div
              key={fn.id}
              style={{
                position: 'absolute',
                left: fn.sx,
                top: fn.sy,
                color: fn.color,
                opacity: fn.alpha,
                transform: 'translate(-50%, -50%)',
              }}
              className={`${fn.crit ? 'text-sm' : 'text-xs'} font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]`}>
              {fn.text}
            </div>
          ))}
        </div>
      )}

      {/* TOP COMPASS + BOSS BAR + WORLD EVENTS */}
      {!isOverlayBlocking && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-10">
          {!showTouchControls && <CompassBar hud={hud} isCitadel={isCitadel} />}
          {hud.bossIntroTimer > 0 && (
            <div className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-rose-950/92 via-[#2b0c1c]/95 to-rose-950/92 border border-amber-400/75 shadow-[0_0_32px_rgba(244,63,94,0.45)] flex flex-col items-center gap-0.5 animate-pulse">
              <div className="text-[9px] font-black tracking-[0.26em] text-amber-300 uppercase">
                {hud.bossIntroSub}
              </div>
              <div className="text-lg sm:text-xl font-black tracking-wider text-white leading-none">
                {hud.bossIntroTitle.toUpperCase()}
              </div>
            </div>
          )}
          {hud.bossVisible && (
            <div className="w-[min(380px,86vw)] px-3 py-1.5 rounded-xl bg-slate-950/84 backdrop-blur-md border border-rose-500/55 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-rose-200 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{hud.bossName}</span>
                  <div className="flex gap-1 shrink-0">
                    {Array.from({ length: hud.bossMaxPhase }).map((_, idx) => {
                      const active = hud.bossPhase > idx;
                      return (
                        <span
                          key={idx}
                          className={`px-1 py-0 rounded text-[8px] font-black border ${
                            active
                              ? idx === 2
                                ? 'bg-fuchsia-500 border-fuchsia-200 text-white'
                                : idx === 1
                                  ? 'bg-rose-500 border-rose-200 text-white'
                                  : 'bg-amber-400 border-amber-100 text-slate-950'
                              : 'bg-slate-800 border-slate-600 text-slate-500'
                          }`}>
                          {idx === 0 ? 'I' : idx === 1 ? 'II' : 'III'}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <span className="tabular-nums shrink-0">
                  {hud.bossHp} / {hud.bossMaxHp}
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.bossPhase >= 3
                      ? 'bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-300'
                      : hud.bossPhase === 2
                        ? 'bg-gradient-to-r from-rose-600 via-orange-500 to-yellow-300'
                        : 'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-300'
                  }`}
                  style={{ width: `${(hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100}%` }}
                />
                {/* Phase threshold pips (60%, and 33% for Zero-Rift Sovereign) */}
                <div className="absolute top-0 bottom-0 w-[1.5px] bg-white/60" style={{ left: '60%' }} />
                {hud.bossMaxPhase >= 3 && (
                  <div className="absolute top-0 bottom-0 w-[1.5px] bg-fuchsia-200/80" style={{ left: '33%' }} />
                )}
              </div>
              {hud.bossSignatureLabel && (
                <div className="text-[9px] font-black tracking-widest text-amber-300 text-center mt-0.5 uppercase">
                  ⚠ {hud.bossSignatureLabel}
                </div>
              )}
            </div>
          )}
          {hud.eventBanner && (
            <div className="px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500/30 via-orange-500/30 to-rose-500/30 border border-amber-300/70 text-[11px] font-black tracking-wider text-amber-100 backdrop-blur-md shadow-lg">
              {hud.eventBanner}
            </div>
          )}
          {hud.activeDrones.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {hud.activeDrones.map((ad) => {
                const pct = Math.max(0, Math.min(100, (ad.batteryLeft / Math.max(1, ad.maxBattery)) * 100));
                return (
                  <div
                    key={ad.id}
                    className="px-2 py-0.5 rounded-full bg-slate-950/84 backdrop-blur-md border flex items-center gap-1.5 text-[9px] font-black shadow-lg"
                    style={{ borderColor: `${ad.color}99` }}>
                    <span style={{ color: ad.color }}>{ad.shortName}</span>
                    <div className="w-10 h-1 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full" style={{ width: `${pct}%`, backgroundColor: ad.color }} />
                    </div>
                    <span className="tabular-nums text-slate-200">{Math.ceil(ad.batteryLeft)}s</span>
                  </div>
                );
              })}
            </div>
          )}
          {hud.mechActive && (
            <div className="w-[min(280px,78vw)] px-3 py-1 rounded-xl bg-amber-950/82 border border-amber-400/70 backdrop-blur-md shadow-xl flex flex-col gap-0.5">
              <div className="flex justify-between text-[10px] font-black text-amber-200 tracking-wider">
                <span>WALKER {Math.ceil(hud.mechTimer)}s</span>
                <span>SHD {hud.mechShield}/180</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-400 to-yellow-200" style={{ width: `${Math.min(100, (hud.mechShield / 180) * 100)}%` }} />
              </div>
              <div className="text-[8px] font-bold text-amber-300/90 text-center tracking-widest">
                LMB MINIGUNS · RMB ROCKETS
              </div>
            </div>
          )}
          {hud.inVehicle && (
            <div className="w-[min(290px,80vw)] px-3 py-1 rounded-xl bg-sky-950/82 border border-cyan-400/70 backdrop-blur-md shadow-xl flex flex-col gap-0.5">
              <div className="flex justify-between text-[10px] font-black text-cyan-200 tracking-wider">
                <span>HOVER-SKIFF {hud.skiffBoosting ? '· TURBO!' : ''}</span>
                <span>BOOST {hud.skiffBoost}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${hud.skiffBoosting ? 'bg-gradient-to-r from-cyan-300 to-white' : 'bg-gradient-to-r from-sky-500 to-cyan-300'}`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.skiffBoost))}%` }}
                />
              </div>
              <div className="text-[8px] font-bold text-sky-300/90 text-center tracking-widest">
                LMB CANNONS · SHIFT TURBO · SPACE HOP · E EXIT
              </div>
            </div>
          )}
          {hud.inContraption && (
            <div className={`w-[min(388px,92vw)] px-3 py-1.5 rounded-xl bg-slate-950/86 backdrop-blur-md shadow-xl flex flex-col gap-1 border ${
              hud.contraptionIsAerial ? 'border-purple-400/75' : 'border-amber-400/75'
            }`}>
              <div className="flex justify-between items-center text-[10px] font-black tracking-wider">
                <span className={hud.contraptionIsAerial ? 'text-purple-200' : 'text-amber-300'}>
                  {hud.contraptionIsAerial ? 'AIRSHIP' : 'CONTRAPTION'}
                  {hud.contraptionBoosting ? ' · BOOST!' : hud.contraptionBraking ? ' · BRAKE' : ''}
                </span>
                <span className="text-white tabular-nums">
                  {hud.contraptionIsAerial ? `ALT ${hud.contraptionAltitudeM.toFixed(0)}m · ` : ''}
                  {hud.contraptionSpeedMs.toFixed(1)} m/s
                  {hud.contraptionIsAerial
                    ? ` · B:${hud.contraptionBalloons} Wg:${hud.contraptionWings} T:${hud.contraptionThrusters}`
                    : ` · W:${hud.contraptionWheels} T:${hud.contraptionThrusters}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.contraptionBoosting
                        ? 'bg-gradient-to-r from-cyan-300 via-white to-amber-300'
                        : hud.contraptionBatteryPct < 20
                          ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                          : hud.contraptionIsAerial
                            ? 'bg-gradient-to-r from-purple-400 to-cyan-300'
                            : 'bg-gradient-to-r from-sky-400 to-emerald-300'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, hud.contraptionBatteryPct))}%` }}
                  />
                </div>
                <span className="text-[9px] font-black text-cyan-200 tabular-nums shrink-0">
                  ⚡ {hud.contraptionBatteryPct}%
                </span>
              </div>
              <div className="flex flex-wrap justify-center items-center gap-1 text-[8.5px] font-black tracking-wider">
                {hud.contraptionIsAerial && (
                  <span className="px-1.5 py-0.5 rounded border bg-purple-500/25 border-purple-300/70 text-purple-100">
                    ALT {hud.contraptionAltitudeM.toFixed(0)}m / 58m
                  </span>
                )}
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    hud.contraptionHeadlightsOn
                      ? 'bg-amber-400/25 border-amber-300/70 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}>
                  LIGHTS {hud.contraptionHeadlightsOn ? 'ON' : 'OFF'} [L]
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    hud.contraptionRamReady
                      ? 'bg-rose-500/35 border-rose-300 text-rose-100 animate-pulse'
                      : hud.contraptionHasRamBumper
                        ? 'bg-orange-500/20 border-orange-400/60 text-orange-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}>
                  {hud.contraptionRamReady
                    ? hud.contraptionHasRamBumper ? 'RAM READY 2.2×' : 'RAM READY'
                    : hud.contraptionHasRamBumper ? 'RAM BUMPER' : 'RAM >6.5 m/s'}
                </span>
                {hud.contraptionCargoBonusSlots > 0 && (
                  <span className="px-1.5 py-0.5 rounded border bg-cyan-500/20 border-cyan-400/65 text-cyan-200">
                    CARGO +{hud.contraptionCargoBonusSlots} SLOTS
                  </span>
                )}
                {hud.contraptionDrills > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded border ${
                      hud.contraptionDrilling
                        ? 'bg-amber-400/35 border-amber-200 text-amber-100 animate-pulse'
                        : 'bg-amber-500/15 border-amber-400/55 text-amber-200'
                    }`}>
                    {hud.contraptionDrilling ? 'DRILLING!' : `DRILL [RMB]${hud.contraptionDrills > 1 ? ` ×${hud.contraptionDrills}` : ''}`}
                  </span>
                )}
                {hud.contraptionTurrets > 0 && (
                  <span className="px-1.5 py-0.5 rounded border bg-sky-500/20 border-sky-300/65 text-sky-200">
                    CANNONS [LMB]{hud.contraptionTurrets > 1 ? ` ×${hud.contraptionTurrets}` : ''}
                  </span>
                )}
              </div>
              <div className="text-[8px] font-bold text-amber-200/90 text-center tracking-widest">
                {hud.contraptionIsAerial
                  ? 'W/S FLY · A/D BANK · SPACE CLIMB · C DESCEND · SHIFT BOOST · L LIGHTS · E EXIT'
                  : 'W/S DRIVE · A/D STEER · SPACE BRAKE · SHIFT BOOST · L LIGHTS · E EXIT'}
                {hud.contraptionTurrets > 0 ? ' · LMB FIRE' : ''}
                {hud.contraptionDrills > 0 ? ' · RMB DRILL' : ''}
              </div>
            </div>
          )}
          {hud.telekinesisLabel && (
            <div className="px-3 py-1 rounded-full bg-purple-950/88 border border-purple-400/75 text-[10px] font-black tracking-wider text-purple-200 shadow-lg">
              {hud.telekinesisLabel}
            </div>
          )}
          {hud.beamHeat > 0.05 && (
            <div className="w-36 px-2 py-0.5 rounded-lg bg-slate-950/78 border border-amber-400/50 flex flex-col gap-0.5">
              <div className="flex justify-between text-[8px] font-black text-amber-300">
                <span>HEAT</span>
                <span>{Math.round(hud.beamHeat * 100)}%</span>
              </div>
              <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500"
                  style={{ width: `${Math.min(100, hud.beamHeat * 100)}%` }}
                />
              </div>
            </div>
          )}
          {toast && (
            <div className="px-3 py-1 rounded-full bg-slate-950/88 border border-cyan-400/50 text-xs font-bold text-cyan-200 whitespace-nowrap shadow-lg">
              {toast}
            </div>
          )}
        </div>
      )}

      {/* FULL-SCREEN PRECISION SNIPER / DMR / THERMAL SCOPE OVERLAY */}
      {!isOverlayBlocking && hud.scopeActive && (
        <div
          className="fixed inset-0 pointer-events-none z-10 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0%, transparent 32%, rgba(2,6,14,0.92) 48%, rgba(2,6,14,0.99) 70%)',
          }}>
          <div
            className="relative rounded-full border-2 shadow-[0_0_40px_rgba(0,0,0,0.9)]"
            style={{
              width: 'min(76vmin, 560px)',
              height: 'min(76vmin, 560px)',
              borderColor: `${hud.scopeColor}aa`,
            }}>
            {/* Precision horizontal & vertical crosshairs */}
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px]" style={{ backgroundColor: `${hud.scopeColor}cc` }} />
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1px]" style={{ backgroundColor: `${hud.scopeColor}cc` }} />
            {/* MIL-DOT elevation stadia ticks */}
            {[-28, -14, 14, 28].map((pct) => (
              <React.Fragment key={pct}>
                <div className="absolute left-1/2 -translate-x-1/2 w-3 h-[1px] bg-white/80" style={{ top: `${50 + pct}%` }} />
                <div className="absolute top-1/2 -translate-y-1/2 h-3 w-[1px] bg-white/80" style={{ left: `${50 + pct}%` }} />
              </React.Fragment>
            ))}
            {/* Glowing center aiming dot */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            {/* Hitmarker & kill confirmation right inside the scope */}
            {hud.hitMarker > 0 && (
              <div
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 border-2 rotate-45 ${
                  hud.isCritHit ? 'border-amber-300' : 'border-white'
                }`}
              />
            )}
            {hud.killFlash > 0.05 && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 border-2 border-rose-500 rotate-45" />
            )}
            {/* Zoom badge & live laser rangefinder */}
            <div
              className="absolute bottom-7 left-1/2 -translate-x-1/2 flex items-center gap-3 px-2.5 py-0.5 rounded bg-slate-950/75 border text-[10px] font-black tracking-widest"
              style={{ borderColor: `${hud.scopeColor}88`, color: hud.scopeColor }}>
              <span>{hud.scopeZoomLabel}</span>
              <span className="text-slate-200">{hud.scopeRangeM}m</span>
            </div>
          </div>
        </div>
      )}

      {/* DYNAMIC CROSSHAIR + RELOAD RING + HITMARKER + INTERACT PROMPT */}
      {!isOverlayBlocking && !hud.scopeActive && (
        <div className="fixed inset-0 pointer-events-none z-10 flex flex-col items-center justify-center">
          <div className="relative w-16 h-16 flex items-center justify-center">
            {hud.damageFlash > 0.08 && (
              <div
                className="absolute w-24 h-24 rounded-full border-t-4 border-rose-500/90"
                style={{ transform: `rotate(${(-hud.damageBearing * 180) / Math.PI}deg)` }}
              />
            )}
            {hud.reloading && (
              <svg className="absolute w-12 h-12 -rotate-90" viewBox="0 0 46 46">
                <circle cx="23" cy="23" r="19" fill="none" stroke="rgba(15,23,42,0.55)" strokeWidth="2.5" />
                <circle
                  cx="23"
                  cy="23"
                  r="19"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeDasharray={rldCirc}
                  strokeDashoffset={rldCirc * (1 - hud.reloadProgress)}
                  strokeLinecap="round"
                />
              </svg>
            )}
            <div className="w-1 h-1 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee]" />
            {!hud.weaponIsMelee && !hud.adsActive && !hud.reloading && (
              <>
                <div className="absolute w-[2px] h-2 bg-white/85 rounded-full" style={{ transform: `translateY(-${spread}px)` }} />
                <div className="absolute w-[2px] h-2 bg-white/85 rounded-full" style={{ transform: `translateY(${spread}px)` }} />
                <div className="absolute h-[2px] w-2 bg-white/85 rounded-full" style={{ transform: `translateX(-${spread}px)` }} />
                <div className="absolute h-[2px] w-2 bg-white/85 rounded-full" style={{ transform: `translateX(${spread}px)` }} />
              </>
            )}
            {hud.hitMarker > 0 && (
              <div
                className={`absolute w-5 h-5 border-2 rotate-45 ${
                  hud.isCritHit ? 'border-amber-300' : 'border-white'
                }`}
              />
            )}
            {hud.killFlash > 0.05 && (
              <div className="absolute w-8 h-8 border-2 border-rose-500 rotate-45" />
            )}
          </div>

          {hud.killstreakText && (
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-rose-950/85 border border-rose-400/70 text-[11px] font-black tracking-widest text-rose-200">
              {hud.killstreakText}
            </div>
          )}
          {hud.comboText && (
            <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-amber-400/60 text-[11px] font-black tracking-wider text-amber-300">
              {hud.comboText}
            </div>
          )}
          {!isCitadel && (
            <div
              className={`-mt-24 mb-20 px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest border ${
                hud.stealthState === 'HUNTED'
                  ? 'bg-rose-950/80 border-rose-400/70 text-rose-200'
                  : hud.stealthState === 'CAUTION'
                    ? 'bg-amber-950/78 border-amber-400/60 text-amber-200'
                    : 'bg-emerald-950/70 border-emerald-400/45 text-emerald-200/90'
              }`}>
              {hud.stealthState}
            </div>
          )}
          {hud.promptLabel && (
            <div className="mt-4 px-3.5 py-1.5 rounded-full bg-slate-950/88 backdrop-blur-md border border-cyan-300/70 text-xs font-extrabold text-cyan-100 shadow-xl flex items-center gap-2">
              {!showTouchControls && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 text-[10px] font-black">
                  E
                </span>
              )}
              <span>{hud.promptLabel}</span>
            </div>
          )}
        </div>
      )}

      {/* DESKTOP TELEMETRY CORNERS (0px overlap on touch!) */}
      {!showTouchControls && !isOverlayBlocking && (
        <>
          <div className="fixed top-12 left-3 flex flex-col gap-2 pointer-events-none z-10">
            {!isCitadel && <Minimap hud={hud} sizePx={118} />}
            {!isCitadel && (
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-emerald-400/35 text-[10px] max-w-[186px] shadow-lg flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[8px] font-black tracking-widest text-emerald-300">
                  <span>OBJECTIVE</span>
                  <span>{hud.objectiveDist}m</span>
                </div>
                <div className="text-[10px] font-black text-white leading-tight">{hud.primaryObjective}</div>
                <div className="text-[9px] font-bold text-amber-300/90 leading-tight">{hud.secondaryObjective}</div>
              </div>
            )}
            {activeContract && !isCitadel && (
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/76 backdrop-blur-md border border-sky-400/28 text-[10px] max-w-[186px] shadow-lg">
                <div className="flex items-center justify-between gap-1 text-sky-300 font-extrabold uppercase tracking-wide text-[9px]">
                  <span className="truncate">{activeContract.faction}</span>
                  <span className="text-amber-300">
                    {hud.contractProgress}/{hud.contractTarget}
                  </span>
                </div>
                <div className="text-slate-100 font-bold truncate mt-0.5">
                  {activeContract.title}
                </div>
                <div className="h-1 rounded-full bg-slate-800 mt-1 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all"
                    style={{
                      width: `${Math.min(100, (hud.contractProgress / Math.max(1, hud.contractTarget)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="text-[9px] text-slate-400 mt-1 flex justify-between">
                  <span>KO {hud.kills}</span>
                  <span>Safe {hud.safePocketCount}/{hud.safePocketMax}</span>
                </div>
              </div>
            )}
          </div>

          <div className="fixed bottom-3.5 left-3.5 w-56 p-2.5 rounded-2xl bg-slate-950/78 backdrop-blur-md border border-sky-400/25 pointer-events-none z-10 flex flex-col gap-1.5 shadow-xl">
            <div className="flex items-center justify-between text-[10px] font-black tracking-wide">
              <span className="text-sky-300">SHD {hud.shield}</span>
              <span className={lowHp ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}>
                HP {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-100"
                style={{ width: `${shdPct}%` }}
              />
            </div>
            <div className="h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  lowHp
                    ? 'bg-gradient-to-r from-rose-600 to-orange-400'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-300'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <div className="h-1 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] font-bold text-slate-300/90 uppercase tracking-wider">
              <span>{hud.speedMs} m/s</span>
              <span className="text-sky-300">
                {hud.zipping
                  ? 'ZIPPING'
                  : hud.climbingLadder
                    ? 'CLIMBING'
                    : hud.slideActive
                      ? 'SLIDE'
                      : hud.gliding
                        ? 'GLIDE'
                        : hud.stealth
                          ? 'STEALTH'
                          : hud.inContraption
                            ? 'DRIVE'
                            : hud.inVehicle
                              ? 'SKIFF'
                              : 'READY'}
              </span>
              <span className="text-emerald-300">[H] HEAL</span>
            </div>
            {hud.oxygen < 99 && (
              <div className="text-[10px] font-bold text-cyan-300">OXYGEN {hud.oxygen}%</div>
            )}
            {hud.activeBuff && (
              <div className="text-[10px] font-black text-amber-300 flex items-center gap-1">
                <span>{hud.activeMealBuff ? '🍲' : '⚡'}</span>
                <span>{hud.activeBuff}</span>
              </div>
            )}
            {hud.activePotionBuffs.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {hud.activePotionBuffs.map((pb) => (
                  <span
                    key={pb.id}
                    className="px-1.5 py-0.5 rounded-md bg-slate-900/90 border text-[8.5px] font-black tabular-nums"
                    style={{ color: pb.color, borderColor: `${pb.color}77` }}>
                    {pb.name}{pb.concentrated ? '+' : ''} {Math.ceil(pb.remainingSec)}s
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 pointer-events-auto">
            {buildMode ? (
              <div className="px-3 py-2.5 rounded-2xl bg-slate-950/88 backdrop-blur-md border border-cyan-400/45 flex flex-col gap-2 items-center max-w-[94vw] shadow-2xl">
                {/* Build Sub-Tool Switcher: PLACE | UPGRADE / REPAIR [U] | DISMANTLE [X] | CAPTURE | BLUEPRINTS [P] */}
                <div className="flex flex-wrap gap-1.5 justify-center items-center w-full">
                  {([
                    ['place', 'PLACE', 'bg-cyan-400 text-slate-950 border-white'],
                    ['upgrade', 'UPGRADE / REPAIR [U]', 'bg-emerald-400 text-slate-950 border-white'],
                    ['dismantle', 'DISMANTLE [X]', 'bg-rose-500 text-white border-rose-200'],
                    ['capture', 'CAPTURE', 'bg-amber-400 text-slate-950 border-white'],
                  ] as const).map(([toolId, label, activeCls]) => (
                    <button
                      key={toolId}
                      type="button"
                      onClick={(e) => blurBtn(e, () => onSetBuildSubTool(toolId))}
                      className={`px-2.5 py-0.5 text-[10px] rounded-md font-black tracking-wider border transition ${
                        buildSubTool === toolId
                          ? `${activeCls} shadow-[0_0_12px_rgba(56,189,248,0.35)]`
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                      }`}>
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={(e) => blurBtn(e, onOpenBlueprints)}
                    className={`px-2.5 py-0.5 text-[10px] rounded-md font-black tracking-wider border transition ${
                      buildSubTool === 'stamp'
                        ? 'bg-sky-400 text-slate-950 border-white shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                        : 'bg-sky-500/20 text-sky-200 border-sky-400/60 hover:bg-sky-500/35'
                    }`}>
                    BLUEPRINTS [P]
                  </button>
                  <button
                    type="button"
                    onClick={(e) => blurBtn(e, onOpenGarage)}
                    className="px-2.5 py-0.5 text-[10px] rounded-md font-black tracking-wider border transition bg-amber-500/20 text-amber-200 border-amber-400/60 hover:bg-amber-500/35">
                    GARAGE
                  </button>
                  {OUTPOST_PREFABS.map((pf) => (
                    <button
                      key={pf.id}
                      type="button"
                      onClick={(e) => blurBtn(e, () => onSpawnPrefab(pf.id))}
                      className="px-2 py-0.5 text-[9.5px] rounded-md font-black bg-emerald-500/18 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/35">
                      + {pf.name}
                    </button>
                  ))}
                  {/* Compact Base Power Grid Status Pill */}
                  <span
                    className={`px-2 py-0.5 text-[9.5px] rounded-md font-black border tabular-nums ${
                      hud.powerStatus === 'overclocked'
                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                        : hud.powerStatus === 'brownout'
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 animate-pulse'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}>
                    ⚡ {hud.powerGeneratedW}W / {hud.powerConsumedW}W · {hud.powerStatus.toUpperCase()}
                  </span>
                </div>

                {/* 7-Theme Durability Tier Swatches (T1 1.0x -> T7 4.5x) */}
                <div className="flex flex-wrap gap-1 justify-center items-center">
                  {BUILD_THEME_ORDER.map((th) => {
                    const tierDef = BUILD_THEME_TIERS[th];
                    const active = selectedBuildTheme === th;
                    return (
                      <button
                        key={th}
                        type="button"
                        title={tierDef.perkDesc}
                        onClick={(e) => blurBtn(e, () => onSetBuildTheme(th))}
                        className={`px-2 py-0.5 text-[9.5px] rounded-md font-bold border transition flex items-center gap-1 ${
                          active
                            ? 'bg-cyan-400 text-slate-950 border-white shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                            : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-cyan-400/50'
                        }`}>
                        <span
                          className="w-2 h-2 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: BUILD_THEMES[th].accent }}
                        />
                        <span>{th}</span>
                        <span className={`text-[8px] font-black tabular-nums ${active ? 'text-slate-900' : 'text-amber-300'}`}>
                          {tierDef.label} {tierDef.hpMult}×
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Upgrade / Repair, Stamp, or Capture Status Strip */}
                {buildSubTool === 'stamp' ? (
                  <div className="w-full px-3 py-2 rounded-xl bg-slate-900/95 border border-sky-400/45 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 text-[8.5px] font-black uppercase">
                        STAMPING
                      </span>
                      <span className="text-white font-black">{hud.blueprintName || 'Blueprint'}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[9.5px] font-black ${
                        hud.blueprintValid
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                      }`}>
                      {hud.blueprintValid ? 'READY TO STAMP' : hud.blueprintReason || 'Blocked'}
                    </span>
                  </div>
                ) : buildSubTool === 'capture' ? (
                  <div className="w-full px-3 py-2 rounded-xl bg-slate-900/95 border border-amber-400/45 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[8.5px] font-black uppercase">
                        CAPTURE
                      </span>
                      <span className="text-slate-200">
                        {hud.captureClusterCount > 0
                          ? `Cluster selected: ${hud.captureClusterCount} connected piece${hud.captureClusterCount === 1 ? '' : 's'}`
                          : 'Aim at any placed structure to scan connected cluster (max 40 pcs)'}
                      </span>
                    </div>
                    {hud.captureClusterCount > 0 && (
                      <span className="px-2 py-0.5 rounded border bg-cyan-500/20 border-cyan-400/60 text-cyan-200 text-[9.5px] font-black">
                        CLICK TO SAVE
                      </span>
                    )}
                  </div>
                ) : buildSubTool === 'upgrade' ? (
                  <div className="w-full px-3 py-2 rounded-xl bg-slate-900/95 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    {hud.buildTargetName ? (
                      <>
                        <div className="flex flex-col gap-0.5 min-w-[180px]">
                          <div className="flex flex-wrap items-center gap-1.5 font-black">
                            <span className="text-white">{hud.buildTargetName}</span>
                            <span className="px-1.5 py-0 rounded bg-slate-800 border border-slate-600 text-[8.5px] text-amber-300">
                              {hud.buildTargetTheme} T{hud.buildTargetTier}
                            </span>
                            <span className="tabular-nums text-slate-300">
                              {hud.buildTargetHp}/{hud.buildTargetMaxHp} HP
                            </span>
                            {hud.buildTargetPowerText && (
                              <span
                                className={`px-1.5 py-0 rounded border text-[8.5px] font-black ${
                                  hud.buildTargetPowerStatus === 'overclocked'
                                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                    : hud.buildTargetPowerStatus === 'brownout'
                                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                                      : 'bg-slate-800 border-slate-600 text-slate-400'
                                }`}>
                                ⚡ {hud.buildTargetPowerText}
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full max-w-[240px] rounded-full bg-slate-950 overflow-hidden">
                            <div
                              className="h-full transition-all duration-100"
                              style={{
                                width: `${Math.max(2, Math.min(100, (hud.buildTargetHp / Math.max(1, hud.buildTargetMaxHp)) * 100))}%`,
                                backgroundColor:
                                  hud.buildTargetHp / Math.max(1, hud.buildTargetMaxHp) < 0.5 ? '#fb7185' : '#34d399',
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-bold">
                          <span
                            className={`px-2 py-0.5 rounded border text-[9.5px] font-black ${
                              hud.buildTargetActionKind === 'blocked' || !hud.buildTargetCanAfford
                                ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                                : hud.buildTargetActionKind === 'repair'
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                  : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                            }`}>
                            {hud.buildTargetAction}
                          </span>
                          {Object.entries(hud.buildTargetCost).map(([mat, need]) => {
                            const have = stash[mat as MaterialId] ?? 0;
                            const ok = have >= (need ?? 0);
                            return (
                              <span
                                key={mat}
                                className={`px-1.5 py-0.5 rounded border text-[9px] ${
                                  ok
                                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                                }`}>
                                {mat} {have}/{need}
                              </span>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <span className="text-slate-300 font-bold w-full text-center">
                        Aim at any placed structure to Upgrade → <b className="text-cyan-300">{selectedBuildTheme}</b> ({BUILD_THEME_TIERS[selectedBuildTheme].perkDesc}), Repair, or Repaint!
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Build Toolbar Category Filter Tabs (Structure | Access | Defense | Stations | Vehicles) */}
                    <div className="flex flex-wrap gap-1 justify-center border-y border-slate-800/80 py-1 w-full">
                      {([
                        ['structure', 'Structure'],
                        ['access', 'Access'],
                        ['defense', 'Defense'],
                        ['station', 'Stations'],
                        ['vehicle', 'Vehicles'],
                      ] as const).map(([catId, label]) => (
                        <button
                          key={catId}
                          type="button"
                          onClick={(e) => blurBtn(e, () => setBuildCat(catId))}
                          className={`px-2.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider rounded-md border transition ${
                            buildCat === catId
                              ? 'bg-sky-400 text-slate-950 border-white shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                              : 'bg-slate-900/90 text-slate-400 border-slate-700 hover:border-sky-400/50'
                          }`}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 justify-center">
                      {visibleBuildPieces.map((bp) => (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={(e) => blurBtn(e, () => onSetBuildPiece(bp.id))}
                          className={`px-2 py-1 text-[10px] rounded-md font-bold border transition ${
                            selectedBuildPiece === bp.id
                              ? 'bg-amber-400 text-slate-950 border-white'
                              : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-amber-400/40'
                          }`}>
                          {bp.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold">
                  {buildSubTool === 'place' && (
                    <>
                      {Object.entries(curPieceDef.cost).map(([mat, need]) => {
                        const have = stash[mat as MaterialId] ?? 0;
                        const ok = isCitadel || have >= (need ?? 0);
                        return (
                          <span
                            key={mat}
                            className={`px-1.5 py-0.5 rounded border ${
                              ok
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                            }`}>
                            {mat} {isCitadel ? '∞' : `${have}/${need}`}
                          </span>
                        );
                      })}
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-black tabular-nums ${
                          !hud.buildAffordable || hud.buildInvalidReason
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                            : hud.buildStabilityPct <= 25
                              ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                              : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                        }`}>
                        {hud.buildInvalidReason
                          ? hud.buildInvalidReason
                          : `Stability: ${hud.buildStabilityPct}%${hud.buildSnapped ? ` · SNAP (${hud.buildSocketKind.replace('_', ' ')})` : ''}`}
                      </span>
                    </>
                  )}
                  <span className="text-cyan-300/90">
                    {buildSubTool === 'stamp'
                      ? `[LMB] Stamp Blueprint · [R] Rotate 90° · [P] Library · [U/B] Exit`
                      : buildSubTool === 'capture'
                        ? `[LMB] Capture Structure · [P] Blueprints · [U] Place Mode · [B] Exit`
                        : buildSubTool === 'upgrade'
                          ? `[LMB] Apply ${selectedBuildTheme} / Repair · [U] Place · [P] Blueprints · [RMB/X] Dismantle`
                          : buildSubTool === 'dismantle'
                            ? `[LMB/RMB/X] Dismantle (${isCitadel ? '100%' : '75%'} Refund) · [U] Upgrade · [P] Blueprints`
                            : `[LMB] Place · [U] Upgrade · [P] Blueprints · [RMB/X] Dismantle (${isCitadel ? '100%' : '75%'}) · [R] Rotate · [B] Exit`}
                  </span>
                </div>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  {(['movement', 'tactical', 'utility', 'ultimate'] as AbilitySlot[]).map((slot) => (
                    <AbilityBadge
                      key={slot}
                      slot={slot}
                      abId={equippedAbilities[slot]}
                      cd={hud.abilityCooldowns[slot]}
                      maxCd={hud.abilityMaxCooldowns[slot]}
                      onTrigger={onTriggerAbility}
                    />
                  ))}
                </div>
                <div className="flex gap-1.5">
                  {ownedWeapons.slice(0, 6).map((w, idx) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={(e) => blurBtn(e, () => onSetHotbarIndex(idx))}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold backdrop-blur-md border-x border-t border-b-2 transition ${
                        hotbarIndex === idx
                          ? 'bg-sky-500/30 text-white border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                          : 'bg-slate-950/76 text-slate-400 border-slate-700/80 hover:text-white'
                      }`}
                      style={{ borderBottomColor: RARITY_COLOR[w.rarity] }}>
                      <span className="opacity-65 mr-1">{idx + 1}</span>
                      {w.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="fixed bottom-3.5 right-3.5 px-3.5 py-2.5 rounded-2xl bg-slate-950/78 backdrop-blur-md border border-sky-400/25 pointer-events-none z-10 text-right min-w-[176px] shadow-xl">
            <div className="flex items-center justify-end gap-1.5">
              {hud.weaponTemper > 0 && (
                <span className="px-1 py-0 rounded bg-amber-400/25 border border-amber-300/70 text-[8px] font-black text-amber-200 shrink-0">
                  [+{hud.weaponTemper}]
                </span>
              )}
              <div
                className="text-[10px] font-extrabold uppercase tracking-wider truncate max-w-[146px]"
                style={{ color: RARITY_COLOR[hud.weaponRarity] }}>
                {hud.weaponName}
              </div>
            </div>
            <div className="text-xl font-black tracking-wider leading-tight mt-0.5 tabular-nums">
              {hud.weaponIsMelee ? (
                <span className="text-amber-300 text-base">READY</span>
              ) : hud.reloading ? (
                <span className="text-cyan-300 text-sm animate-pulse">RELOADING...</span>
              ) : (
                <>
                  <span className={lowAmmo ? 'text-rose-400' : 'text-white'}>
                    {hud.ammo}
                  </span>
                  <span className="text-slate-500 text-sm font-bold"> / {hud.maxAmmo}</span>
                </>
              )}
            </div>
            {!hud.weaponIsMelee && (
              <div className="h-1 w-full rounded-full bg-slate-800/90 mt-1 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${hud.reloading ? hud.reloadProgress * 100 : ammoPct}%`,
                    backgroundColor: hud.reloading ? '#38bdf8' : lowAmmo ? '#fb7185' : ELEMENT_COLOR[hud.weaponElement],
                  }}
                />
              </div>
            )}
            {/* Subtle durability strip */}
            <div className="h-[3px] w-full rounded-full bg-slate-900 mt-1 overflow-hidden" title={`Durability ${hud.weaponDurabilityPct}%`}>
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.max(2, hud.weaponDurabilityPct)}%`,
                  backgroundColor:
                    hud.weaponDurabilityState === 'WORN'
                      ? '#fb7185'
                      : hud.weaponDurabilityState === 'SCUFFED'
                        ? '#fbbf24'
                        : '#34d399',
                }}
              />
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[9px] font-bold mt-1">
              {hud.weaponDurabilityState !== 'PRISTINE' && (
                <span
                  className={`px-1 py-0 rounded text-[8px] font-black border ${
                    hud.weaponDurabilityState === 'WORN'
                      ? 'bg-rose-500/25 border-rose-400/70 text-rose-200 animate-pulse'
                      : 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  }`}>
                  {hud.weaponDurabilityState === 'WORN' ? 'REPAIR' : `${hud.weaponDurabilityPct}%`}
                </span>
              )}
              <span
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700"
                style={{ color: ELEMENT_COLOR[hud.weaponElement] }}>
                {hud.weaponElement}
              </span>
              <span className="text-slate-400 tabular-nums">{hud.fps} FPS</span>
            </div>
          </div>

          {!hud.pointerLocked && (
            <div className="fixed top-12 right-3.5 px-2.5 py-1 rounded-lg bg-slate-950/82 backdrop-blur-md border border-sky-400/35 text-[10px] text-sky-200 pointer-events-none z-10">
              Click: Mouse Look · Wheel: Swap · I: Inspect · V: Cam
            </div>
          )}
        </>
      )}

      {/* COMPACT MOBILE VITALS (strictly top-left below header, 0px touch-corner overlap) */}
      {showTouchControls && !isOverlayBlocking && (
        <div className="fixed top-12 left-2 w-32 p-1.5 rounded-xl bg-slate-950/78 backdrop-blur-md border border-sky-400/30 pointer-events-none z-10 flex flex-col gap-0.5">
          <div className="text-[10px] font-bold flex justify-between">
            <span className="text-emerald-300">HP {hud.hp}</span>
            <span className="text-sky-300">SHD {hud.shield}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-400" style={{ width: `${hpPct}%` }} />
          </div>
          <div className="text-[9px] text-amber-300 font-bold truncate">
            {hud.weaponIsMelee ? hud.weaponName : `${hud.ammo}/${hud.maxAmmo} · ${hud.fps} FPS`}
          </div>
        </div>
      )}
    </>
  );
});
