/**
 * Single source of truth for all Riftbound Extraction keybinds and HUD labels.
 * Imported by input.ts, Game.tsx, App.tsx, and HudUI.tsx so binds never drift.
 */

export type ActionId =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'reload'
  | 'interact'
  | 'moveAbility'
  | 'tactical'
  | 'utility'
  | 'ultimate'
  | 'thirdPerson'
  | 'inspect'
  | 'buildUpgrade'
  | 'blueprintLibrary'
  | 'headlights';

export type UiToggleId = 'build' | 'inventory' | 'map' | 'hub' | 'heal' | 'pause' | 'diagnostics';

export const ACTION_CODES: ReadonlyArray<readonly [string, ActionId]> = [
  ['KeyW', 'up'],
  ['ArrowUp', 'up'],
  ['KeyS', 'down'],
  ['ArrowDown', 'down'],
  ['KeyA', 'left'],
  ['ArrowLeft', 'left'],
  ['KeyD', 'right'],
  ['ArrowRight', 'right'],
  ['Space', 'jump'],
  ['ShiftLeft', 'sprint'],
  ['ShiftRight', 'sprint'],
  ['KeyC', 'crouch'],
  ['ControlLeft', 'crouch'],
  ['ControlRight', 'crouch'],
  ['KeyR', 'reload'],
  ['KeyE', 'interact'],
  ['KeyZ', 'moveAbility'],
  ['KeyX', 'moveAbility'],
  ['KeyQ', 'tactical'],
  ['KeyF', 'utility'],
  ['KeyG', 'ultimate'],
  ['KeyV', 'thirdPerson'],
  ['KeyI', 'inspect'],
  ['KeyU', 'buildUpgrade'],
  ['KeyP', 'blueprintLibrary'],
  ['KeyL', 'headlights'],
];

export const ACTION_KEYS: ReadonlyArray<readonly [string, ActionId]> = [
  ['w', 'up'],
  ['arrowup', 'up'],
  ['s', 'down'],
  ['arrowdown', 'down'],
  ['a', 'left'],
  ['arrowleft', 'left'],
  ['d', 'right'],
  ['arrowright', 'right'],
  [' ', 'jump'],
  ['shift', 'sprint'],
  ['c', 'crouch'],
  ['control', 'crouch'],
  ['r', 'reload'],
  ['e', 'interact'],
  ['z', 'moveAbility'],
  ['x', 'moveAbility'],
  ['q', 'tactical'],
  ['f', 'utility'],
  ['g', 'ultimate'],
  ['v', 'thirdPerson'],
  ['i', 'inspect'],
  ['u', 'buildUpgrade'],
  ['p', 'blueprintLibrary'],
  ['l', 'headlights'],
];

export const UI_TOGGLE_CODES: ReadonlyArray<readonly [string, UiToggleId]> = [
  ['KeyB', 'build'],
  ['Tab', 'inventory'],
  ['KeyM', 'map'],
  ['KeyK', 'hub'],
  ['KeyH', 'heal'],
  ['Escape', 'pause'],
  ['F9', 'diagnostics'],
];

export const ABILITY_KEY_LABEL = {
  movement: 'Z',
  tactical: 'Q',
  utility: 'F',
  ultimate: 'G',
} as const;

export const CONTROLS_REFERENCE: ReadonlyArray<{ group: string; keys: string; desc: string }> = [
  { group: 'Move', keys: 'W A S D / Arrows', desc: 'Move in 8 directions' },
  { group: 'Parkour', keys: 'Shift · C/Ctrl · Space', desc: 'Sprint · Slide · Double-Jump / Glide' },
  { group: 'Aim & Fire', keys: 'Mouse · LMB · RMB', desc: 'Look (Lock or Drag) · Shoot/Mine · ADS' },
  { group: 'Weapons', keys: '1–9 · Wheel · R · I', desc: 'Swap · Cycle · Reload · Inspect' },
  { group: 'Interact', keys: 'E · H', desc: 'Loot / Hack / Extract · Quick Heal' },
  { group: 'Abilities', keys: 'Z · Q · F · G', desc: 'Move · Tactical · Utility · Ultimate' },
  { group: 'Menus', keys: 'B · Tab · M · K · V · Esc · F9', desc: 'Build · Gear · Map · Hub · Cam · Pause · Diag' },
  { group: 'Build Tools', keys: 'LMB · U · P · RMB/X · R', desc: 'Place · Upgrade · Blueprints · Dismantle · Rotate' },
  { group: 'Vehicles', keys: 'E · W/S · A/D · Shift · Space/C · L · LMB/RMB', desc: 'Mount · Drive/Fly · Steer/Bank · Boost · Brake/Climb/Descend · Lights · Cannons/Drill' },
];
