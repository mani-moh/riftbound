import type { AbilityDef, CompanionType, SkillTrack } from '../types';

export const ABILITIES: AbilityDef[] = [
  // Movement (6)
  { id: 'phase_blink', name: 'Phase Blink', slot: 'movement', cooldown: 4.5, element: 'Void', color: '#a855f7', desc: 'Instant warp forward with brief evasion.', unlockCost: 0 },
  { id: 'grapple_surge', name: 'Tether Surge', slot: 'movement', cooldown: 5.5, element: 'Kinetic', color: '#38bdf8', desc: 'Launch forward and upward like a skyhook.', unlockCost: 300 },
  { id: 'exo_hover', name: 'Rocket Hover', slot: 'movement', cooldown: 6.0, element: 'Fire', color: '#f97316', desc: 'Ignite boots to soar across terrain.', unlockCost: 450 },
  { id: 'chrono_rewind', name: 'Chrono-Rewind', slot: 'movement', cooldown: 11.0, element: 'Ice', color: '#22d3ee', desc: 'Snap back to your previous safe point & restore HP.', unlockCost: 850 },
  { id: 'wall_dash', name: 'Wall Dash', slot: 'movement', cooldown: 3.6, element: 'Kinetic', color: '#7dd3fc', desc: 'High-speed horizontal surge with speed lines.', unlockCost: 380 },
  { id: 'shadow_step', name: 'Shadow Step', slot: 'movement', cooldown: 7.5, element: 'Void', color: '#e879f9', desc: 'Teleport behind aimed enemy (22m) + crit buff.', unlockCost: 720 },
  // Tactical (11)
  { id: 'void_vortex', name: 'Void Vortex', slot: 'tactical', cooldown: 8.0, element: 'Void', color: '#c084fc', desc: 'Pull & crush nearby enemies with void force.', unlockCost: 0 },
  { id: 'aegis_dome', name: 'Aegis Dome', slot: 'tactical', cooldown: 12.0, element: 'Ice', color: '#38bdf8', desc: 'Deploy a barrier bubble restoring shield.', unlockCost: 350 },
  { id: 'flame_wave', name: 'Flame Wave', slot: 'tactical', cooldown: 6.5, element: 'Fire', color: '#f97316', desc: 'Incinerate frontal cone & prime Fire.', unlockCost: 400 },
  { id: 'arc_whip', name: 'Arc Overload', slot: 'tactical', cooldown: 7.0, element: 'Shock', color: '#facc15', desc: 'Zap nearby foes with chaining lightning.', unlockCost: 500 },
  { id: 'acid_barrage', name: 'Acid Barrage', slot: 'tactical', cooldown: 7.5, element: 'Acid', color: '#84cc16', desc: 'Melt armor & prime enemies with Acid.', unlockCost: 420 },
  { id: 'kinetic_lift', name: 'Kinetic Lift', slot: 'tactical', cooldown: 7.0, element: 'Void', color: '#a78bfa', desc: 'Grab & levitate barrel/enemy, then hurl for AoE.', unlockCost: 580 },
  { id: 'parry_deflect', name: 'Elemental Parry', slot: 'tactical', cooldown: 5.0, element: 'Shock', color: '#fde047', desc: '0.55s guard reflects bolts for 3x crit & staggers.', unlockCost: 520 },
  { id: 'bullet_time', name: 'Bullet-Time', slot: 'tactical', cooldown: 13.0, element: 'Ice', color: '#38bdf8', desc: 'Slow enemies & projectiles to 30% speed for 4s.', unlockCost: 780 },
  { id: 'holo_decoy', name: 'Holo Decoy', slot: 'tactical', cooldown: 11.0, element: 'Shock', color: '#22d3ee', desc: 'Spawn glowing decoy that taunts 6s & detonates.', unlockCost: 480 },
  { id: 'micro_missiles', name: 'Micro-Missiles', slot: 'tactical', cooldown: 8.5, element: 'Fire', color: '#fb923c', desc: 'Fire 6 curved homing rockets at visible foes.', unlockCost: 650 },
  { id: 'cryo_wall', name: 'Cryo Wall', slot: 'tactical', cooldown: 9.5, element: 'Ice', color: '#7dd3fc', desc: 'Raise a temporary ice barrier blocking bolts & slowing.', unlockCost: 540 },
  // Utility (7)
  { id: 'recon_pulse', name: 'Recon Pulse', slot: 'utility', cooldown: 9.0, element: 'Shock', color: '#22d3ee', desc: 'Ping vaults, loot & enemies with speed surge.', unlockCost: 0 },
  { id: 'auto_turret', name: 'Pocket Turret', slot: 'utility', cooldown: 14.0, element: 'Kinetic', color: '#fbbf24', desc: 'Drop an autonomous defense turret.', unlockCost: 500 },
  { id: 'emp_blast', name: 'EMP Blast', slot: 'utility', cooldown: 10.0, element: 'Shock', color: '#facc15', desc: 'Stun automata & strip enemy shields.', unlockCost: 450 },
  { id: 'cloak_field', name: 'Cloak Field', slot: 'utility', cooldown: 13.0, element: 'Void', color: '#818cf8', desc: 'Turn nearly invisible for stealth takedowns.', unlockCost: 600 },
  { id: 'loot_magnet', name: 'Loot Magnet', slot: 'utility', cooldown: 10.0, element: 'Shock', color: '#c084fc', desc: 'Pull loot within 36m & ping nearest vault.', unlockCost: 420 },
  { id: 'jump_pad_deploy', name: 'Portable Pad', slot: 'utility', cooldown: 8.5, element: 'Kinetic', color: '#2dd4bf', desc: 'Deploy a glowing jump pad beneath you.', unlockCost: 390 },
  { id: 'hack_pulse', name: 'Hack Pulse', slot: 'utility', cooldown: 16.0, element: 'Shock', color: '#4ade80', desc: 'Disable automata & convert 1 friendly for 12s.', unlockCost: 750 },
  // Ultimate (7)
  { id: 'orbital_strike', name: 'Orbital Rail', slot: 'ultimate', cooldown: 22.0, element: 'Shock', color: '#fb7185', desc: 'Call a massive sky-beam obliterating target area.', unlockCost: 0 },
  { id: 'supernova', name: 'Supernova', slot: 'ultimate', cooldown: 24.0, element: 'Fire', color: '#f97316', desc: 'Massive elemental blast burning all foes around you.', unlockCost: 700 },
  { id: 'time_stop', name: 'Time-Stop', slot: 'ultimate', cooldown: 26.0, element: 'Ice', color: '#38bdf8', desc: 'Freeze enemies in place for 5 seconds.', unlockCost: 900 },
  { id: 'berserk_fury', name: 'Berserk Fury', slot: 'ultimate', cooldown: 22.0, element: 'Kinetic', color: '#ef4444', desc: 'Infinite mag, lifesteal & turbo fire rate.', unlockCost: 800 },
  { id: 'mech_drop', name: 'Heavy Mech Drop', slot: 'ultimate', cooldown: 34.0, element: 'Fire', color: '#fbbf24', desc: 'Pilot an armored walker (22s): miniguns + rockets!', unlockCost: 1100 },
  { id: 'phantom_blade', name: 'Phantom Overdrive', slot: 'ultimate', cooldown: 26.0, element: 'Void', color: '#e879f9', desc: '6s lunging void slashes + invulnerability.', unlockCost: 950 },
  { id: 'gravity_well', name: 'Gravity Well', slot: 'ultimate', cooldown: 28.0, element: 'Void', color: '#a855f7', desc: 'Black hole pulls foes & barrels inward, then implodes.', unlockCost: 1050 },
];

export const COMPANIONS: Array<{ id: CompanionType; desc: string; cost: number; color: string }> = [
  { id: 'None', desc: 'Solo operator', cost: 0, color: '#64748b' },
  { id: 'Robo-Dog', desc: 'Fires pulse bolts at nearby enemies', cost: 0, color: '#38bdf8' },
  { id: 'Mini-Drone', desc: 'Auto-shields & pings threats', cost: 450, color: '#22d3ee' },
  { id: 'Crystal Fox', desc: 'Boosts loot luck & elemental arcs', cost: 650, color: '#c084fc' },
  { id: 'Hover-Cat', desc: 'Fast escort with energy claws', cost: 550, color: '#fbbf24' },
  { id: 'Wolf', desc: 'Fierce melee companion', cost: 500, color: '#94a3b8' },
];

export const SKILL_TRACKS: SkillTrack[] = [
  'Combat',
  'Survival',
  'Crafting',
  'Engineering',
  'Tech',
  'Exploration',
];
