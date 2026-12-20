import type { ElementType, EnemyEntity } from '../types';

export type BossAttackId =
  | 'mortar_salvo'
  | 'shoulder_burst'
  | 'cyber_laser_sweep'
  | 'emp_pulse_ring'
  | 'boulder_slam'
  | 'thorn_volley'
  | 'hydro_geysers'
  | 'homing_torpedoes'
  | 'lava_meteors'
  | 'flame_breath_cone'
  | 'cryo_spike_ring'
  | 'blizzard_spiral'
  | 'ramming_charge'
  | 'flak_shrapnel'
  | 'solar_beams'
  | 'sandstorm_blind'
  | 'gravity_vortex'
  | 'starfall_volley'
  | 'toxic_spore_pools'
  | 'stalker_summon'
  | 'saw_gear_wave'
  | 'steam_vent_blast'
  | 'rift_sky_pulse';

export interface BossSignatureDef {
  biomeId: string;
  bossName: string;
  title: string;
  attacks: [BossAttackId, BossAttackId];
  color: string;
  accent: string;
  element: ElementType;
  icon: string;
  trophyName: string;
  trophyValue: number;
  trophyPerkLabel: string;
}

export const BOSS_SIGNATURES: Record<string, BossSignatureDef> = {
  shattered_metropolis: {
    biomeId: 'shattered_metropolis',
    bossName: 'Mecha-Colossus',
    title: 'SECTOR 01 SIEGE TITAN',
    attacks: ['mortar_salvo', 'shoulder_burst'],
    color: '#38bdf8',
    accent: '#f59e0b',
    element: 'Fire',
    icon: '◎',
    trophyName: 'Colossus Core Plating',
    trophyValue: 920,
    trophyPerkLabel: '+6% Max Shield',
  },
  neon_undercity: {
    biomeId: 'neon_undercity',
    bossName: 'Neon Leviathan',
    title: 'CYBER-GRID SERPENT',
    attacks: ['cyber_laser_sweep', 'emp_pulse_ring'],
    color: '#22d3ee',
    accent: '#f43f5e',
    element: 'Shock',
    icon: '⚡',
    trophyName: 'Leviathan Optic Matrix',
    trophyValue: 980,
    trophyPerkLabel: '+4% Crit Bonus',
  },
  verdant_canopy: {
    biomeId: 'verdant_canopy',
    bossName: 'Ancient Stone Golem',
    title: 'TEMPLE SENTINEL',
    attacks: ['boulder_slam', 'thorn_volley'],
    color: '#4ade80',
    accent: '#a3e635',
    element: 'Acid',
    icon: '⬡',
    trophyName: 'Golem Heartstone',
    trophyValue: 1020,
    trophyPerkLabel: '+8% Loot Value',
  },
  sunken_coral_atoll: {
    biomeId: 'sunken_coral_atoll',
    bossName: 'Kraken Sub-Mech',
    title: 'ABYSSAL DREADNOUGHT',
    attacks: ['hydro_geysers', 'homing_torpedoes'],
    color: '#2dd4bf',
    accent: '#38bdf8',
    element: 'Ice',
    icon: '≈',
    trophyName: 'Kraken Pressure Valve',
    trophyValue: 1060,
    trophyPerkLabel: '+5% Move Speed',
  },
  cinder_spire_caldera: {
    biomeId: 'cinder_spire_caldera',
    bossName: 'Magma Drake',
    title: 'CALDERA WYRM',
    attacks: ['lava_meteors', 'flame_breath_cone'],
    color: '#fb923c',
    accent: '#ef4444',
    element: 'Fire',
    icon: '▲',
    trophyName: 'Drake Ember Horn',
    trophyValue: 1120,
    trophyPerkLabel: '+5% Weapon DMG',
  },
  glacier_drift_station: {
    biomeId: 'glacier_drift_station',
    bossName: 'Frost Titan',
    title: 'CRYO MONOLITH',
    attacks: ['cryo_spike_ring', 'blizzard_spiral'],
    color: '#7dd3fc',
    accent: '#e0f2fe',
    element: 'Ice',
    icon: '❄',
    trophyName: 'Titan Frost Core',
    trophyValue: 1160,
    trophyPerkLabel: '+6% Max Shield',
  },
  rustbelt_badlands: {
    biomeId: 'rustbelt_badlands',
    bossName: 'War Rig Convoy',
    title: 'CANYON JUGGERNAUT',
    attacks: ['ramming_charge', 'flak_shrapnel'],
    color: '#f59e0b',
    accent: '#ef4444',
    element: 'Fire',
    icon: '▶',
    trophyName: 'Convoy Supercharger',
    trophyValue: 1200,
    trophyPerkLabel: '+5% Move Speed',
  },
  gilded_sand_sea: {
    biomeId: 'gilded_sand_sea',
    bossName: 'Pharaoh Automaton',
    title: 'SOLAR SOVEREIGN',
    attacks: ['solar_beams', 'sandstorm_blind'],
    color: '#fbbf24',
    accent: '#fef08a',
    element: 'Fire',
    icon: '☼',
    trophyName: 'Pharaoh Solar Crown',
    trophyValue: 1260,
    trophyPerkLabel: '+10% Extract XP',
  },
  astral_monolith: {
    biomeId: 'astral_monolith',
    bossName: 'Astral Seraph',
    title: 'VOID-LIGHT ARBITER',
    attacks: ['gravity_vortex', 'starfall_volley'],
    color: '#a78bfa',
    accent: '#ec4899',
    element: 'Void',
    icon: '✦',
    trophyName: 'Seraph Halo Shard',
    trophyValue: 1320,
    trophyPerkLabel: '+6% Crit Bonus',
  },
  whispering_mire: {
    biomeId: 'whispering_mire',
    bossName: 'Spore Matriarch',
    title: 'TOXIC BROODLORD',
    attacks: ['toxic_spore_pools', 'stalker_summon'],
    color: '#84cc16',
    accent: '#a3e635',
    element: 'Acid',
    icon: '☣',
    trophyName: 'Matriarch Spore Sac',
    trophyValue: 1360,
    trophyPerkLabel: '+8% Loot Value',
  },
  clockwork_citadel: {
    biomeId: 'clockwork_citadel',
    bossName: 'Clockwork Dreadnought',
    title: 'BRASS AUTOMATON LORD',
    attacks: ['saw_gear_wave', 'steam_vent_blast'],
    color: '#fbbf24',
    accent: '#fb923c',
    element: 'Kinetic',
    icon: '⚙',
    trophyName: 'Dreadnought Mainspring',
    trophyValue: 1420,
    trophyPerkLabel: '+6% Weapon DMG',
  },
  the_zero_rift: {
    biomeId: 'the_zero_rift',
    bossName: 'Zero-Rift Sovereign',
    title: 'ENDGAME SINGULARITY APEX',
    attacks: ['rift_sky_pulse', 'starfall_volley'],
    color: '#e879f9',
    accent: '#f43f5e',
    element: 'Void',
    icon: '◈',
    trophyName: 'Sovereign Rift Crown',
    trophyValue: 2200,
    trophyPerkLabel: '+15% Loot & +15% XP',
  },
};

const ROTATING_RIFT_POOL: BossAttackId[] = [
  'mortar_salvo',
  'cyber_laser_sweep',
  'boulder_slam',
  'hydro_geysers',
  'lava_meteors',
  'cryo_spike_ring',
  'solar_beams',
  'gravity_vortex',
  'saw_gear_wave',
];

export const MAX_BOSS_HAZARDS = 28;

export interface BossHazard {
  active: boolean;
  kind: 'ring' | 'column' | 'lane' | 'pool' | 'vortex';
  x: number;
  y: number;
  z: number;
  rotY: number;
  radius: number; // for ring/column/pool/vortex
  length: number; // for lane
  width: number; // for lane
  telegraph: number; // >0 = warning phase; <=0 = active impact/lingering
  life: number; // active duration after telegraph ends
  maxTelegraph: number;
  color: string;
  dmg: number;
  elem: ElementType;
  hitDone: boolean;
  slows?: boolean;
  blinds?: boolean;
  pulls?: boolean;
  knockout?: boolean;
  label?: string;
}

export interface BossRuntimeState {
  introShown: boolean;
  introTimer: number;
  sigTimer: number;
  attackIdx: number;
  chargeActive: number;
  chargeVx: number;
  chargeVz: number;
  blindFlash: number;
  phase3Done: boolean;
  riftRotateIdx: number;
  signatureLabel: string;
  signatureLabelTimer: number;
  hazards: BossHazard[];
}

export function createBossRuntimeState(): BossRuntimeState {
  return {
    introShown: false,
    introTimer: 0,
    sigTimer: 2.2,
    attackIdx: 0,
    chargeActive: 0,
    chargeVx: 0,
    chargeVz: 0,
    blindFlash: 0,
    phase3Done: false,
    riftRotateIdx: 0,
    signatureLabel: '',
    signatureLabelTimer: 0,
    hazards: Array.from({ length: MAX_BOSS_HAZARDS }, () => ({
      active: false,
      kind: 'ring',
      x: 0,
      y: 0,
      z: 0,
      rotY: 0,
      radius: 3,
      length: 14,
      width: 3,
      telegraph: 0,
      life: 0,
      maxTelegraph: 1,
      color: '#fb7185',
      dmg: 14,
      elem: 'Fire',
      hitDone: false,
    })),
  };
}

export function resetBossRuntimeState(st: BossRuntimeState) {
  st.introShown = false;
  st.introTimer = 0;
  st.sigTimer = 2.2;
  st.attackIdx = 0;
  st.chargeActive = 0;
  st.chargeVx = 0;
  st.chargeVz = 0;
  st.blindFlash = 0;
  st.phase3Done = false;
  st.riftRotateIdx = 0;
  st.signatureLabel = '';
  st.signatureLabelTimer = 0;
  for (let i = 0; i < st.hazards.length; i++) {
    st.hazards[i].active = false;
  }
}

export function getBossSignature(biomeId: string): BossSignatureDef {
  return BOSS_SIGNATURES[biomeId] ?? BOSS_SIGNATURES.shattered_metropolis;
}

export function getBossMaxPhase(biomeId: string): number {
  return biomeId === 'the_zero_rift' ? 3 : 2;
}

export function getBossTrophyName(biomeId: string): string {
  return getBossSignature(biomeId).trophyName;
}

function allocHazard(st: BossRuntimeState): BossHazard | null {
  for (let i = 0; i < st.hazards.length; i++) {
    if (!st.hazards[i].active) return st.hazards[i];
  }
  return null;
}

function spawnRing(
  st: BossRuntimeState,
  x: number,
  z: number,
  radius: number,
  telegraph: number,
  life: number,
  color: string,
  dmg: number,
  elem: ElementType,
  opts?: { kind?: BossHazard['kind']; slows?: boolean; blinds?: boolean; pulls?: boolean; knockout?: boolean; label?: string },
) {
  const h = allocHazard(st);
  if (!h) return;
  h.active = true;
  h.kind = opts?.kind ?? 'ring';
  h.x = x;
  h.y = 0.28;
  h.z = z;
  h.rotY = 0;
  h.radius = radius;
  h.length = 0;
  h.width = 0;
  h.telegraph = telegraph;
  h.maxTelegraph = telegraph;
  h.life = life;
  h.color = color;
  h.dmg = dmg;
  h.elem = elem;
  h.hitDone = false;
  h.slows = opts?.slows;
  h.blinds = opts?.blinds;
  h.pulls = opts?.pulls;
  h.knockout = opts?.knockout;
  h.label = opts?.label;
}

function spawnLane(
  st: BossRuntimeState,
  x: number,
  z: number,
  rotY: number,
  length: number,
  width: number,
  telegraph: number,
  life: number,
  color: string,
  dmg: number,
  elem: ElementType,
  y = 0.3,
) {
  const h = allocHazard(st);
  if (!h) return;
  h.active = true;
  h.kind = 'lane';
  h.x = x;
  h.y = y;
  h.z = z;
  h.rotY = rotY;
  h.radius = width * 0.5;
  h.length = length;
  h.width = width;
  h.telegraph = telegraph;
  h.maxTelegraph = telegraph;
  h.life = life;
  h.color = color;
  h.dmg = dmg;
  h.elem = elem;
  h.hitDone = false;
  h.slows = false;
  h.blinds = false;
  h.pulls = false;
  h.knockout = false;
}

export interface BossTickContext {
  biomeId: string;
  boss: EnemyEntity | undefined;
  phase: number;
  state: BossRuntimeState;
  dt: number;
  bulletTimeScale: number;
  isFrozen: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  assistEnabled: boolean;
  mapHalf: number;
  onRoar: () => void;
  onTelegraph: (atk?: BossAttackId) => void;
  onExplosion: () => void;
  onSpawnBolt: (x: number, y: number, z: number, vx: number, vy: number, vz: number, dmg: number, color: string, life: number) => void;
  onDamagePlayer: (dmg: number, dirX: number, dirZ: number, opts?: { slow?: boolean; blind?: boolean; parriable?: boolean }) => void;
  onPullPlayer: (toX: number, toZ: number, strength: number) => void;
  onSummonMinion: (x: number, z: number, kind: EnemyEntity['kind'], name: string, color: string, accent: string) => void;
  onVfx: (kind: 'ring' | 'beam' | 'dome' | 'nova', x: number, y: number, z: number, color: string, radius: number, maxLife?: number) => void;
  onScorch: (x: number, z: number, radius: number) => void;
  onShake: (amt: number) => void;
}

function triggerAttack(atk: BossAttackId, sig: BossSignatureDef, ctx: BossTickContext, boss: EnemyEntity, dmgScale: number) {
  const { state, playerX, playerZ } = ctx;
  const dx = playerX - boss.x;
  const dz = playerZ - boss.z;
  const dist = Math.max(0.1, Math.hypot(dx, dz));
  const dirAng = Math.atan2(dx, dz);
  const baseDmg = Math.round(boss.damage * dmgScale * (ctx.assistEnabled ? 0.72 : 1));
  ctx.onTelegraph(atk);

  switch (atk) {
    case 'mortar_salvo': {
      state.signatureLabel = 'ORBITAL MORTAR SALVO';
      for (let i = 0; i < 3; i++) {
        const ox = i === 0 ? 0 : (Math.random() - 0.5) * 11;
        const oz = i === 0 ? 0 : (Math.random() - 0.5) * 11;
        spawnRing(state, playerX + ox, playerZ + oz, 4.2, 1.15 + i * 0.18, 0.35, '#fb923c', Math.round(baseDmg * 1.4), 'Fire', { kind: 'ring' });
      }
      break;
    }
    case 'shoulder_burst': {
      state.signatureLabel = 'SHOULDER CANNON BURST';
      const count = ctx.phase >= 2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const a = dirAng + (i - (count - 1) * 0.5) * 0.16;
        ctx.onSpawnBolt(boss.x, boss.y + 3.2, boss.z, Math.sin(a) * 20, -1.6, Math.cos(a) * 20, Math.round(baseDmg * 0.9), '#38bdf8', 2.4);
      }
      break;
    }
    case 'cyber_laser_sweep': {
      state.signatureLabel = 'CYBER-LASER SWEEP — JUMP!';
      spawnLane(state, boss.x + Math.sin(dirAng) * 15, boss.z + Math.cos(dirAng) * 15, dirAng, 30, 3.0, 0.95, 0.55, '#22d3ee', Math.round(baseDmg * 1.5), 'Shock', 0.9);
      break;
    }
    case 'emp_pulse_ring': {
      state.signatureLabel = 'EMP PULSE RING';
      spawnRing(state, boss.x, boss.z, 12.5, 1.05, 0.4, '#f43f5e', Math.round(baseDmg * 1.25), 'Shock', { slows: true });
      break;
    }
    case 'boulder_slam': {
      state.signatureLabel = 'SEISMIC BOULDER SLAM';
      spawnRing(state, boss.x, boss.z, 11.5, 1.0, 0.45, '#84cc16', Math.round(baseDmg * 1.45), 'Kinetic', { knockout: true });
      ctx.onShake(0.32);
      break;
    }
    case 'thorn_volley': {
      state.signatureLabel = 'POISON THORN VOLLEY';
      const n = ctx.phase >= 2 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = dirAng + (i - (n - 1) * 0.5) * 0.2;
        ctx.onSpawnBolt(boss.x, boss.y + 2.5, boss.z, Math.sin(a) * 17, -0.8, Math.cos(a) * 17, Math.round(baseDmg * 0.85), '#a3e635', 2.6);
      }
      break;
    }
    case 'hydro_geysers': {
      state.signatureLabel = 'HYDRO-GEYSER ERUPTIONS';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.random();
        const rad = i === 0 ? 0 : 6.5;
        spawnRing(state, playerX + Math.cos(a) * rad, playerZ + Math.sin(a) * rad, 3.8, 1.1, 0.6, '#2dd4bf', Math.round(baseDmg * 1.3), 'Ice', { kind: 'column' });
      }
      break;
    }
    case 'homing_torpedoes': {
      state.signatureLabel = 'TORPEDO SALVO';
      for (let s = -1; s <= 1; s += 2) {
        const a = dirAng + s * 0.28;
        ctx.onSpawnBolt(boss.x + Math.cos(a) * 1.5, boss.y + 2.4, boss.z - Math.sin(a) * 1.5, Math.sin(a) * 15, -0.5, Math.cos(a) * 15, Math.round(baseDmg * 1.25), '#38bdf8', 3.4);
      }
      break;
    }
    case 'lava_meteors': {
      state.signatureLabel = 'LAVA METEOR RAIN';
      for (let i = 0; i < 4; i++) {
        const mx = playerX + (Math.random() - 0.5) * 16;
        const mz = playerZ + (Math.random() - 0.5) * 16;
        spawnRing(state, mx, mz, 3.9, 1.2 + i * 0.14, 0.45, '#ef4444', Math.round(baseDmg * 1.45), 'Fire', { kind: 'column' });
      }
      break;
    }
    case 'flame_breath_cone': {
      state.signatureLabel = 'FLAME BREATH SWEEP';
      for (let i = -1; i <= 1; i++) {
        const a = dirAng + i * 0.26;
        spawnLane(state, boss.x + Math.sin(a) * 9, boss.z + Math.cos(a) * 9, a, 18, 2.8, 0.9, 0.65, '#fb923c', Math.round(baseDmg * 1.2), 'Fire', 0.45);
      }
      break;
    }
    case 'cryo_spike_ring': {
      state.signatureLabel = 'CRYO SPIKE RING';
      spawnRing(state, playerX, playerZ, 5.2, 1.05, 0.55, '#7dd3fc', Math.round(baseDmg * 1.2), 'Ice', { kind: 'column', slows: true });
      spawnRing(state, boss.x, boss.z, 9.5, 1.25, 0.45, '#38bdf8', Math.round(baseDmg * 1.15), 'Ice', { slows: true });
      break;
    }
    case 'blizzard_spiral': {
      state.signatureLabel = 'BLIZZARD SHARD SPIRAL';
      const count = ctx.phase >= 2 ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const a = dirAng + (i / count) * Math.PI * 2;
        ctx.onSpawnBolt(boss.x, boss.y + 2.6, boss.z, Math.sin(a) * 16, -0.35, Math.cos(a) * 16, Math.round(baseDmg * 0.8), '#bae6fd', 2.8);
      }
      break;
    }
    case 'ramming_charge': {
      state.signatureLabel = 'WAR RIG CHARGE — SIDESTEP!';
      const nx = dx / dist;
      const nz = dz / dist;
      spawnLane(state, boss.x + nx * 13, boss.z + nz * 13, dirAng, 26, 4.6, 0.85, 0.8, '#ef4444', Math.round(baseDmg * 1.65), 'Kinetic', 0.32);
      state.chargeActive = 0.85;
      state.chargeVx = nx * 24;
      state.chargeVz = nz * 24;
      break;
    }
    case 'flak_shrapnel': {
      state.signatureLabel = 'FLAK SHRAPNEL BURST';
      for (let i = 0; i < 6; i++) {
        const a = dirAng + (i - 2.5) * 0.19;
        ctx.onSpawnBolt(boss.x, boss.y + 2.6, boss.z, Math.sin(a) * 19, -0.5, Math.cos(a) * 19, Math.round(baseDmg * 0.9), '#f59e0b', 2.2);
      }
      break;
    }
    case 'solar_beams': {
      state.signatureLabel = 'TWIN SOLAR BEAMS';
      spawnLane(state, boss.x + Math.sin(dirAng + 0.3) * 14, boss.z + Math.cos(dirAng + 0.3) * 14, dirAng + 0.3, 28, 2.5, 1.0, 0.65, '#fbbf24', Math.round(baseDmg * 1.35), 'Fire', 0.55);
      spawnLane(state, boss.x + Math.sin(dirAng - 0.3) * 14, boss.z + Math.cos(dirAng - 0.3) * 14, dirAng - 0.3, 28, 2.5, 1.0, 0.65, '#fef08a', Math.round(baseDmg * 1.35), 'Fire', 0.55);
      break;
    }
    case 'sandstorm_blind': {
      state.signatureLabel = 'SANDSTORM BLIND PULSE';
      spawnRing(state, boss.x, boss.z, 18.0, 1.05, 0.45, '#fde68a', Math.round(baseDmg * 0.75), 'Kinetic', { blinds: true, slows: true });
      break;
    }
    case 'gravity_vortex': {
      state.signatureLabel = 'GRAVITY PULL VORTEX';
      spawnRing(state, playerX, playerZ, 8.8, 1.35, 0.55, '#a78bfa', Math.round(baseDmg * 1.5), 'Void', { kind: 'vortex', pulls: true });
      break;
    }
    case 'starfall_volley': {
      state.signatureLabel = 'STARFALL VOLLEY';
      for (let i = 0; i < 4; i++) {
        spawnRing(state, playerX + (Math.random() - 0.5) * 14, playerZ + (Math.random() - 0.5) * 14, 3.6, 1.0 + i * 0.16, 0.45, '#ec4899', Math.round(baseDmg * 1.35), 'Void', { kind: 'column' });
      }
      break;
    }
    case 'toxic_spore_pools': {
      state.signatureLabel = 'TOXIC SPORE POOLS';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.random();
        spawnRing(state, playerX + Math.cos(a) * 5.2, playerZ + Math.sin(a) * 5.2, 4.6, 0.9, 4.8, '#84cc16', Math.round(baseDmg * 0.55), 'Acid', { kind: 'pool', slows: true });
      }
      break;
    }
    case 'stalker_summon': {
      state.signatureLabel = 'STALKER SWARM SUMMON';
      for (let s = 0; s < 2; s++) {
        const a = Math.random() * Math.PI * 2;
        ctx.onSummonMinion(boss.x + Math.cos(a) * 6, boss.z + Math.sin(a) * 6, 'hound', 'Mire Stalker', '#365314', '#a3e635');
      }
      break;
    }
    case 'saw_gear_wave': {
      state.signatureLabel = 'SAW-GEAR RICOCHET WAVE';
      for (let i = 0; i < 5; i++) {
        const a = dirAng + (i - 2) * 0.24;
        ctx.onSpawnBolt(boss.x, boss.y + 1.5, boss.z, Math.sin(a) * 20, 0, Math.cos(a) * 20, Math.round(baseDmg * 1.05), '#fbbf24', 2.8);
      }
      break;
    }
    case 'steam_vent_blast': {
      state.signatureLabel = 'OVERHEATED STEAM BLAST';
      spawnRing(state, boss.x, boss.z, 13.0, 1.05, 0.5, '#fb923c', Math.round(baseDmg * 1.35), 'Fire', { knockout: true });
      break;
    }
    case 'rift_sky_pulse': {
      state.signatureLabel = 'RIFT SKY PULSE';
      ctx.onVfx('beam', playerX, 0.2, playerZ, '#e879f9', 5.5, 1.2);
      spawnRing(state, playerX, playerZ, 5.8, 1.2, 0.6, '#e879f9', Math.round(baseDmg * 1.6), 'Void', { kind: 'column' });
      spawnRing(state, boss.x, boss.z, 14.0, 1.3, 0.45, '#f43f5e', Math.round(baseDmg * 1.3), 'Void', { pulls: true });
      break;
    }
  }
  state.signatureLabelTimer = 2.1;
  void sig;
}

export function tickBossEncounter(ctx: BossTickContext): void {
  const { boss, state, dt, bulletTimeScale, isFrozen, playerX, playerY, playerZ } = ctx;
  state.introTimer = Math.max(0, state.introTimer - dt);
  state.blindFlash = Math.max(0, state.blindFlash - dt * 0.72);
  state.signatureLabelTimer = Math.max(0, state.signatureLabelTimer - dt);

  if (!boss || !boss.alive) {
    // Clear lingering hazards shortly when boss falls
    for (let i = 0; i < state.hazards.length; i++) state.hazards[i].active = false;
    return;
  }

  const dist = Math.hypot(boss.x - playerX, boss.z - playerZ);
  if (!state.introShown && dist < 44) {
    state.introShown = true;
    state.introTimer = 2.4;
    ctx.onRoar();
    ctx.onShake(0.28);
  }

  const sig = getBossSignature(ctx.biomeId);
  const effDt = isFrozen ? 0 : dt * bulletTimeScale;

  // War Rig / Charge forward lunge update
  if (state.chargeActive > 0 && effDt > 0) {
    state.chargeActive = Math.max(0, state.chargeActive - effDt);
    boss.x = Math.max(-ctx.mapHalf + 4, Math.min(ctx.mapHalf - 4, boss.x + state.chargeVx * effDt));
    boss.z = Math.max(-ctx.mapHalf + 4, Math.min(ctx.mapHalf - 4, boss.z + state.chargeVz * effDt));
  }

  // Trigger Signature Attacks when player is engaged in arena radius
  if (state.introShown && dist < 46 && !isFrozen) {
    state.sigTimer -= effDt;
    if (state.sigTimer <= 0) {
      const cdBase = ctx.phase >= 3 ? 2.65 : ctx.phase === 2 ? 3.4 : 4.25;
      state.sigTimer = cdBase;
      let atk: BossAttackId;
      if (ctx.biomeId === 'the_zero_rift' && ctx.phase >= 2) {
        // Endgame Sovereign mixes rotating biome signatures alongside Rift Sky Pulse!
        atk = state.attackIdx % 2 === 0
          ? 'rift_sky_pulse'
          : ROTATING_RIFT_POOL[(state.riftRotateIdx++) % ROTATING_RIFT_POOL.length];
      } else {
        atk = sig.attacks[state.attackIdx % 2];
      }
      state.attackIdx++;
      triggerAttack(atk, sig, ctx, boss, ctx.phase >= 3 ? 1.25 : ctx.phase === 2 ? 1.12 : 1.0);
    }
  }

  // Update Active Telegraphs & Impact Hazards (100% pure ref updates — zero React setState!)
  for (let i = 0; i < state.hazards.length; i++) {
    const h = state.hazards[i];
    if (!h.active) continue;
    const hDt = isFrozen ? 0 : dt * bulletTimeScale;
    if (h.telegraph > 0) {
      h.telegraph -= hDt;
      // Gravity Vortex pulls player gently inward during telegraph (scaled cleanly by bullet_time & time_stop!)
      if (h.pulls && hDt > 0 && Math.hypot(playerX - h.x, playerZ - h.z) < h.radius * 1.35) {
        ctx.onPullPlayer(h.x, h.z, 9.5 * hDt);
      }
      if (h.telegraph <= 0) {
        // Impact flash & SFX!
        if (h.kind !== 'pool' && h.kind !== 'lane') {
          ctx.onExplosion();
          ctx.onShake(0.18);
          ctx.onScorch(h.x, h.z, Math.min(4.2, h.radius * 0.72));
        }
      }
      continue;
    }

    h.life -= hDt;
    if (h.life <= 0) {
      h.active = false;
      continue;
    }

    // Check player hit once for burst attacks, or DoT tick for lingering toxic pools
    const pdx = playerX - h.x;
    const pdz = playerZ - h.z;
    let inZone = false;
    if (h.kind === 'lane') {
      const c = Math.cos(-h.rotY);
      const s = Math.sin(-h.rotY);
      const lx = pdx * c - pdz * s;
      const lz = pdx * s + pdz * c;
      inZone = Math.abs(lx) <= h.width * 0.5 && Math.abs(lz) <= h.length * 0.5 && playerY < (h.y > 0.7 ? 1.5 : 3.2);
    } else {
      inZone = Math.hypot(pdx, pdz) <= h.radius && playerY < (h.kind === 'column' ? 12 : 2.2);
    }

    if (inZone && hDt > 0) {
      const safeDx = Number.isFinite(pdx) ? pdx : 0;
      const safeDz = Number.isFinite(pdz) ? pdz : 1;
      if (h.kind === 'pool') {
        ctx.onDamagePlayer(Math.max(0.25, h.dmg * hDt), safeDx, safeDz, { slow: h.slows });
      } else if (!h.hitDone) {
        h.hitDone = true;
        if (h.blinds) state.blindFlash = 0.85;
        ctx.onDamagePlayer(h.dmg, safeDx, safeDz, { slow: h.slows, blind: h.blinds, parriable: true });
      }
    }
  }
}
