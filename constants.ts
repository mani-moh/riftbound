/** Core configuration and backwards-compatible re-export barrel for `data/*` modules. */

export const THEME = {
  bg: '#08101a',
  panel: '#0d1726',
  border: '#1f3b5c',
  accent: '#38bdf8',
  accent2: '#f59e0b',
  danger: '#f43f5e',
  success: '#10b981',
  void: '#a855f7',
  text: '#e2e8f0',
  muted: '#94a3b8',
  fontFamily: "'Chakra Petch', 'Inter', system-ui, sans-serif",
  displayFont: "'Orbitron Variable', 'Chakra Petch', system-ui, sans-serif",
};

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Riftbound Extraction',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Camera ---
  fov: {
    value: 72,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 55,
    max: 105,
    step: 1,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 1.75,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 0,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },
  mouseSensitivity: {
    value: 0.0024,
    type: 'number',
    label: 'Mouse Sensitivity',
    group: 'Camera',
    min: 0.001,
    max: 0.006,
    step: 0.0002,
  },

  // --- Visuals ---
  backgroundColor: {
    value: '#0e1b2d',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  ambientColor: {
    value: '#6d83a8',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.6,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 5,
    step: 0.1,
  },
  sunColor: {
    value: '#fff3d6',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.6,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 1,
    max: 10,
    step: 0.1,
  },
  hemiSkyColor: {
    value: '#91c9ff',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#4c4338',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.2,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.2,
    max: 3,
    step: 0.1,
  },
  primaryColor: {
    value: '#38bdf8',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Chakra Petch', system-ui, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // --- Physics & Rules ---
  gravity: {
    value: -20,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -35,
    max: -5,
    step: 1,
  },
  playerSpeed: {
    value: 8.5,
    type: 'number',
    label: 'Move Speed',
    group: 'Physics',
    min: 5,
    max: 14,
    step: 0.5,
  },
  sprintMultiplier: {
    value: 1.55,
    type: 'number',
    label: 'Sprint Multiplier',
    group: 'Physics',
    min: 1.1,
    max: 2.2,
    step: 0.05,
  },
  jumpForce: {
    value: 9.2,
    type: 'number',
    label: 'Jump Force',
    group: 'Physics',
    min: 6,
    max: 16,
    step: 0.2,
  },
  maxHealth: {
    value: 160,
    type: 'number',
    label: 'Max Health',
    group: 'Rules',
    min: 60,
    max: 300,
    step: 10,
  },
  maxShield: {
    value: 110,
    type: 'number',
    label: 'Max Shield',
    group: 'Rules',
    min: 0,
    max: 240,
    step: 10,
  },
  raidDuration: {
    value: 420,
    type: 'number',
    label: 'Storm Collapse (s)',
    group: 'Rules',
    min: 120,
    max: 600,
    step: 30,
  },
  extractHoldSeconds: {
    value: 12,
    type: 'number',
    label: 'Extract Hold (s)',
    group: 'Rules',
    min: 6,
    max: 35,
    step: 1,
  },
  enableBloom: {
    value: true,
    type: 'boolean',
    label: 'Cinematic Bloom',
    group: 'Visuals',
  },
  enableDoubleJump: {
    value: true,
    type: 'boolean',
    label: 'Exo Double Jump',
    group: 'Rules',
  },

  // --- Controls ---
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Curve Expo',
    group: 'CONTROLS',
  },
  touchLookSensitivity: {
    value: 0.0055,
    type: 'number',
    label: 'Touch Look Sensitivity',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Stick Radius PX',
    group: 'CONTROLS',
  },
  aimAssistDegrees: {
    value: 10,
    type: 'number',
    label: 'Aim Assist Degrees',
    group: 'CONTROLS',
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'System',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'System',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'System',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.18,
    type: 'number',
    label: 'Default Music Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value:
      'https://storage.googleapis.com/assets-gen-playground/musiclibrary/grid_runner.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'Audio',
  },
};

const { playgroundConfig } = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], { value });
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// === Re-export all domain datasets verbatim for 100% backwards compatibility ===
export {
  BIOMES,
  DIFFICULTY_MODS,
  HOME_CITADEL_BIOME,
  MAP_HALF,
  MUTATORS,
  WORLD_SIZE,
} from './data/biomes';
export {
  ATTACHMENTS,
  ELEMENT_COLOR,
  ELEMENT_REACTIONS,
  INFUSION_OPTIONS,
  RARITY_COLOR,
  WEAPONS,
} from './data/weapons';
export { ABILITIES, COMPANIONS, SKILL_TRACKS } from './data/abilities';
export {
  BUILD_GRID,
  BUILD_PIECES,
  BUILD_THEMES,
  FISHING_TABLE,
  MATERIAL_LIST,
  MATERIALS,
  OUTPOST_PREFABS,
  type OutpostPrefabDef,
  RECIPES,
} from './data/crafting';
export {
  AVAILABLE_MUSIC_TRACKS,
  CITADEL_NPCS,
  CONTRACTS,
  DAILY_DEALS,
  FACTIONS,
  INSURE_COST,
  MYSTERY_CRATE_COST,
} from './data/worldMeta';
