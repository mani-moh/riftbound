import type {
  AttachmentDef,
  ElementType,
  InfusionId,
  Rarity,
  WeaponDef,
} from '../types';

export const RARITY_COLOR: Record<Rarity, string> = {
  Common: '#cbd5e1',
  Uncommon: '#4ade80',
  Rare: '#38bdf8',
  Epic: '#c084fc',
  Legendary: '#fbbf24',
  'Rift-Mythic': '#fb7185',
};

export const ELEMENT_COLOR: Record<ElementType, string> = {
  Kinetic: '#e2e8f0',
  Fire: '#f97316',
  Ice: '#38bdf8',
  Shock: '#facc15',
  Acid: '#84cc16',
  Void: '#a855f7',
};

export const ELEMENT_REACTIONS: Record<string, { name: string; color: string; bonusMult: number }> = {
  'Fire+Ice': { name: 'THERMAL SHATTER', color: '#fbbf24', bonusMult: 2.2 },
  'Ice+Fire': { name: 'THERMAL SHATTER', color: '#fbbf24', bonusMult: 2.2 },
  'Shock+Ice': { name: 'SUPERCONDUCT', color: '#38bdf8', bonusMult: 2.0 },
  'Ice+Shock': { name: 'SUPERCONDUCT', color: '#38bdf8', bonusMult: 2.0 },
  'Acid+Fire': { name: 'TOXIC BLAST', color: '#a3e635', bonusMult: 2.3 },
  'Fire+Acid': { name: 'TOXIC BLAST', color: '#a3e635', bonusMult: 2.3 },
  'Void+Kinetic': { name: 'IMPLOSION', color: '#c084fc', bonusMult: 2.1 },
  'Kinetic+Void': { name: 'IMPLOSION', color: '#c084fc', bonusMult: 2.1 },
  'Ice+Kinetic': { name: 'CRISP SHATTER', color: '#7dd3fc', bonusMult: 1.9 },
  'Shock+Acid': { name: 'CHAIN OVERLOAD', color: '#facc15', bonusMult: 2.15 },
};

export const ATTACHMENTS: AttachmentDef[] = [
  { id: 'opt_holo', slot: 'optic', name: 'Holo Sight', damageMult: 1, fireRateMult: 1, magBonus: 0, spreadMult: 0.78, rangeBonus: 12, color: '#38bdf8' },
  { id: 'opt_thermal', slot: 'optic', name: 'Thermal 3x', damageMult: 1.08, fireRateMult: 0.96, magBonus: 0, spreadMult: 0.62, rangeBonus: 26, color: '#f59e0b' },
  { id: 'bar_long', slot: 'barrel', name: 'Rifled Long', damageMult: 1.15, fireRateMult: 0.94, magBonus: 0, spreadMult: 0.7, rangeBonus: 24, color: '#94a3b8' },
  { id: 'bar_comp', slot: 'barrel', name: 'Pulse Comp', damageMult: 1.05, fireRateMult: 1.14, magBonus: 0, spreadMult: 0.8, rangeBonus: 8, color: '#22d3ee' },
  { id: 'mag_ext', slot: 'mag', name: 'Ext Drum', damageMult: 1, fireRateMult: 1, magBonus: 14, spreadMult: 1.04, rangeBonus: 0, color: '#cbd5e1' },
  { id: 'mag_quick', slot: 'mag', name: 'Chrono Mag', damageMult: 1.05, fireRateMult: 1.12, magBonus: 6, spreadMult: 0.96, rangeBonus: 0, color: '#a855f7' },
  { id: 'ammo_fire', slot: 'ammo', name: 'Incendiary', damageMult: 1.12, fireRateMult: 1, magBonus: 0, spreadMult: 1, rangeBonus: 0, elementOverride: 'Fire', color: '#f97316' },
  { id: 'ammo_cryo', slot: 'ammo', name: 'Cryo Rounds', damageMult: 1.06, fireRateMult: 1, magBonus: 0, spreadMult: 0.92, rangeBonus: 0, elementOverride: 'Ice', color: '#38bdf8' },
  { id: 'ammo_emp', slot: 'ammo', name: 'EMP Shock', damageMult: 1.1, fireRateMult: 1, magBonus: 0, spreadMult: 1, rangeBonus: 0, elementOverride: 'Shock', color: '#facc15' },
  { id: 'ammo_void', slot: 'ammo', name: 'Void AP', damageMult: 1.24, fireRateMult: 0.95, magBonus: -2, spreadMult: 0.85, rangeBonus: 10, elementOverride: 'Void', color: '#a855f7' },
];

export const WEAPONS: WeaponDef[] = [
  { id: 'ar_vanguard', name: 'Vanguard Pulse AR', cls: 'Rifle', rarity: 'Common', element: 'Kinetic', damage: 30, fireRate: 9.0, magSize: 36, reloadSec: 1.05, range: 95, spread: 0.014, pellets: 1, isMelee: false, color: '#334155', accent: '#38bdf8', attachments: {}, infusions: [], cost: 0 },
  { id: 'tool_chrono', name: 'Chrono Multitool', cls: 'Melee', rarity: 'Uncommon', element: 'Kinetic', damage: 46, fireRate: 3.1, magSize: 1, reloadSec: 0, range: 6.2, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 3, color: '#475569', accent: '#f59e0b', attachments: {}, infusions: [], cost: 0 },
  { id: 'pistol_volt', name: 'Volt Sidearm', cls: 'Pistol', rarity: 'Uncommon', element: 'Shock', damage: 36, fireRate: 5.8, magSize: 18, reloadSec: 0.85, range: 75, spread: 0.012, pellets: 1, isMelee: false, color: '#374151', accent: '#facc15', attachments: {}, infusions: [], cost: 220 },
  { id: 'smg_viper', name: 'Viper Acid SMG', cls: 'SMG', rarity: 'Rare', element: 'Acid', damage: 21, fireRate: 14.0, magSize: 44, reloadSec: 1.05, range: 65, spread: 0.03, pellets: 1, isMelee: false, color: '#1e293b', accent: '#84cc16', attachments: {}, infusions: [], cost: 480 },
  { id: 'sg_breach', name: 'Thermal Breacher', cls: 'Shotgun', rarity: 'Rare', element: 'Fire', damage: 17, fireRate: 1.65, magSize: 8, reloadSec: 1.45, range: 40, spread: 0.068, pellets: 7, isMelee: false, color: '#451a03', accent: '#f97316', attachments: {}, infusions: [], cost: 0 },
  { id: 'dmr_glacier', name: 'Glacier DMR', cls: 'DMR', rarity: 'Epic', element: 'Ice', damage: 54, fireRate: 3.1, magSize: 14, reloadSec: 1.45, range: 120, spread: 0.008, pellets: 1, isMelee: false, color: '#1e3a5f', accent: '#38bdf8', attachments: {}, infusions: [], cost: 920 },
  { id: 'sniper_void', name: 'Null Vector Rail', cls: 'Sniper', rarity: 'Legendary', element: 'Void', damage: 128, fireRate: 0.95, magSize: 6, reloadSec: 1.9, range: 165, spread: 0.003, pellets: 1, isMelee: false, color: '#2e1065', accent: '#c084fc', attachments: {}, infusions: [], cost: 1650 },
  { id: 'lmg_titan', name: 'Titan Shredder LMG', cls: 'LMG', rarity: 'Epic', element: 'Fire', damage: 24, fireRate: 10.5, magSize: 80, reloadSec: 2.3, range: 95, spread: 0.032, pellets: 1, isMelee: false, color: '#3f3f46', accent: '#fb923c', attachments: {}, infusions: [], cost: 1250 },
  { id: 'energy_rift', name: 'Aether Arc Cannon', cls: 'Energy', rarity: 'Rift-Mythic', element: 'Shock', damage: 88, fireRate: 2.6, magSize: 18, reloadSec: 1.6, range: 130, spread: 0.01, pellets: 1, isMelee: false, color: '#164e63', accent: '#fb7185', attachments: {}, infusions: ['Chain Lightning'], cost: 2800 },
  { id: 'launch_nova', name: 'Solaris Launcher', cls: 'Launcher', rarity: 'Legendary', element: 'Fire', damage: 145, fireRate: 0.85, magSize: 4, reloadSec: 2.1, range: 110, spread: 0.015, pellets: 1, isMelee: false, color: '#7c2d12', accent: '#fbbf24', attachments: {}, infusions: ['Explosive Rounds'], cost: 2100 },
  { id: 'bow_cryo', name: 'Frostwind Bow', cls: 'Bow', rarity: 'Rare', element: 'Ice', damage: 76, fireRate: 1.6, magSize: 12, reloadSec: 0.9, range: 115, spread: 0.005, pellets: 1, isMelee: false, color: '#155e75', accent: '#7dd3fc', attachments: {}, infusions: [], cost: 720 },
  { id: 'melee_katana', name: 'Rift Edge Blade', cls: 'Melee', rarity: 'Legendary', element: 'Void', damage: 95, fireRate: 3.6, magSize: 1, reloadSec: 0, range: 6.8, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 6, color: '#312e81', accent: '#e879f9', attachments: {}, infusions: ['Vampiric'], cost: 1800 },
  // === 12 NEW EXPANSION WEAPONS ===
  { id: 'melee_rift_katana', name: 'Rift Katana', cls: 'Melee', rarity: 'Rift-Mythic', element: 'Void', damage: 112, fireRate: 4.4, magSize: 1, reloadSec: 0, range: 7.4, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 6, color: '#1e1b4b', accent: '#fb7185', attachments: {}, infusions: ['Vampiric'], cost: 2400, behavior: 'katana', desc: 'Fast sweeping arc + micro-lunge.' },
  { id: 'melee_seismic_hammer', name: 'Seismic War Hammer', cls: 'Melee', rarity: 'Epic', element: 'Kinetic', damage: 138, fireRate: 1.35, magSize: 1, reloadSec: 0, range: 7.8, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 5, color: '#44403c', accent: '#f59e0b', attachments: {}, infusions: [], cost: 1150, behavior: 'hammer', desc: 'Heavy AoE ground slam shockwave.' },
  { id: 'melee_cryo_saw', name: 'Cryo Chain Saw', cls: 'Melee', rarity: 'Epic', element: 'Ice', damage: 24, fireRate: 12.0, magSize: 1, reloadSec: 0, range: 6.0, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 5, color: '#0c4a6e', accent: '#38bdf8', attachments: {}, infusions: ['Frostbite'], cost: 1100, behavior: 'chainsaw', desc: 'Hold to shred a close-range cryo cone.' },
  { id: 'smg_twin_pulse', name: 'Twin Pulse SMGs', cls: 'SMG', rarity: 'Epic', element: 'Shock', damage: 18, fireRate: 18.0, magSize: 64, reloadSec: 1.3, range: 68, spread: 0.036, pellets: 1, isMelee: false, color: '#1e293b', accent: '#22d3ee', attachments: {}, infusions: [], cost: 1050, behavior: 'twin_smg', desc: 'High-RPM akimbo burst SMGs.' },
  { id: 'pistol_ricochet', name: 'Ricochet Revolver', cls: 'Pistol', rarity: 'Rare', element: 'Kinetic', damage: 64, fireRate: 2.8, magSize: 6, reloadSec: 1.15, range: 96, spread: 0.008, pellets: 1, isMelee: false, color: '#713f12', accent: '#fbbf24', attachments: {}, infusions: [], cost: 680, behavior: 'ricochet', desc: 'Bolts bounce once toward enemies.' },
  { id: 'sg_flak_burst', name: 'Flak Burst Shotgun', cls: 'Shotgun', rarity: 'Epic', element: 'Fire', damage: 22, fireRate: 1.5, magSize: 6, reloadSec: 1.65, range: 52, spread: 0.064, pellets: 5, isMelee: false, color: '#7f1d1d', accent: '#fb923c', attachments: {}, infusions: [], cost: 1180, behavior: 'flak', desc: 'Bouncing explosive flak pellets.' },
  { id: 'ar_gravity_carbine', name: 'Gravity Carbine', cls: 'Rifle', rarity: 'Legendary', element: 'Void', damage: 34, fireRate: 7.4, magSize: 32, reloadSec: 1.25, range: 105, spread: 0.015, pellets: 1, isMelee: false, color: '#3b0764', accent: '#c084fc', attachments: {}, infusions: [], cost: 1750, behavior: 'gravity_carbine', desc: 'Pulls foes inward toward impact.' },
  { id: 'sniper_void_lance', name: 'Void Lance Sniper', cls: 'Sniper', rarity: 'Rift-Mythic', element: 'Void', damage: 162, fireRate: 0.85, magSize: 5, reloadSec: 2.0, range: 210, spread: 0.0015, pellets: 1, isMelee: false, color: '#1e1b4b', accent: '#f43f5e', attachments: {}, infusions: ['Overcharge'], cost: 2950, behavior: 'pierce_lance', desc: 'Piercing void beam through enemies.' },
  { id: 'launch_swarm_pod', name: 'Swarm Rocket Pod', cls: 'Launcher', rarity: 'Rift-Mythic', element: 'Fire', damage: 64, fireRate: 1.0, magSize: 9, reloadSec: 2.2, range: 120, spread: 0.04, pellets: 1, isMelee: false, color: '#3f3f46', accent: '#f59e0b', attachments: {}, infusions: [], cost: 2650, behavior: 'swarm_rocket', desc: 'Fires 3 homing rockets per pull.' },
  { id: 'melee_plasma_whip', name: 'Plasma Whip Blade', cls: 'Melee', rarity: 'Legendary', element: 'Shock', damage: 72, fireRate: 2.9, magSize: 1, reloadSec: 0, range: 11.5, spread: 0, pellets: 1, isMelee: true, isHarvestTool: true, harvestTier: 5, color: '#164e63', accent: '#facc15', attachments: {}, infusions: ['Chain Lightning'], cost: 1620, behavior: 'whip_blade', desc: 'Mid-range shock arc whip slash.' },
  { id: 'energy_solar_beam', name: 'Solar Beam Rifle', cls: 'Energy', rarity: 'Legendary', element: 'Fire', damage: 19, fireRate: 15.0, magSize: 60, reloadSec: 1.8, range: 115, spread: 0.004, pellets: 1, isMelee: false, color: '#78350f', accent: '#fde047', attachments: {}, infusions: [], cost: 2250, behavior: 'solar_beam', desc: 'Continuous ramping heat-beam laser.' },
  { id: 'bow_chrono_xbow', name: 'Chrono Crossbow', cls: 'Bow', rarity: 'Legendary', element: 'Shock', damage: 92, fireRate: 1.75, magSize: 8, reloadSec: 1.1, range: 135, spread: 0.004, pellets: 1, isMelee: false, color: '#0f172a', accent: '#38bdf8', attachments: {}, infusions: [], cost: 1580, behavior: 'crossbow', desc: 'Silent sticky bolts detonate after 0.8s.' },
];

export const INFUSION_OPTIONS: InfusionId[] = [
  'Vampiric',
  'Chain Lightning',
  'Frostbite',
  'Explosive Rounds',
  'Auto-Smelt',
  'Featherfall',
  'Swiftness',
  'Magnet',
  'Unbreaking',
  'Overcharge',
  'Soulbound',
];
