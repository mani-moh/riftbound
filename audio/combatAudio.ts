/**
 * Dedicated procedural Web Audio combat & foley engine.
 * Synthesizes distinct weapon-class gunfire, crit metallic pings, kill confirmations,
 * reload clicks + lock-in snap, weapon swap foley, enemy telegraph chirp, mining clinks,
 * slide whoosh, extraction sirens, boss roars, vault unlock chime, low-HP pulse, and build snap thunks.
 */
import type { BossAttackId } from '../systems/bossBehaviors';
import type { WeaponClass } from '../types';
import { gameAudio } from '../utils/helper';

class CombatAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private volume = 0.52;
  private pickupCombo = 0;
  private lastPickupAt = 0;

  private ensure(): AudioContext | null {
    if (gameAudio.getMuteState()) return null;
    if (typeof document !== 'undefined' && document.hidden) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuf && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.45);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  private envOsc(
    ctx: AudioContext,
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    gainPeak: number,
    delay = 0,
  ) {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, f0), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t0 + dur);
    g.gain.setValueAtTime(gainPeak * this.volume, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private envNoise(
    ctx: AudioContext,
    fromFreq: number,
    toFreq: number,
    dur: number,
    gainPeak: number,
    filterType: BiquadFilterType = 'lowpass',
    delay = 0,
  ) {
    if (!this.noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(Math.max(40, fromFreq), t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak * this.volume, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + Math.min(dur, 0.44) + 0.02);
  }

  playWeaponFire(cls: WeaponClass) {
    const ctx = this.ensure();
    if (!ctx) return;
    const j = 0.94 + Math.random() * 0.12;
    if (cls === 'Shotgun') {
      this.envOsc(ctx, 'sawtooth', 150 * j, 30, 0.24, 0.34);
      this.envNoise(ctx, 2600, 180, 0.22, 0.36, 'lowpass');
      this.envOsc(ctx, 'square', 340 * j, 160, 0.06, 0.08, 0.18); // pump snap echo
    } else if (cls === 'Sniper') {
      this.envOsc(ctx, 'sawtooth', 980 * j, 52, 0.28, 0.28);
      this.envOsc(ctx, 'sine', 240 * j, 38, 0.34, 0.32);
      this.envNoise(ctx, 4200, 420, 0.22, 0.25, 'highpass');
    } else if (cls === 'Energy') {
      this.envOsc(ctx, 'sawtooth', 1420 * j, 150, 0.2, 0.22);
      this.envOsc(ctx, 'triangle', 640 * j, 110, 0.22, 0.18);
    } else if (cls === 'Launcher') {
      this.envOsc(ctx, 'triangle', 180 * j, 36, 0.32, 0.38);
      this.envNoise(ctx, 900, 120, 0.3, 0.3, 'lowpass');
    } else if (cls === 'SMG') {
      this.envOsc(ctx, 'square', 280 * j, 95, 0.055, 0.13);
      this.envNoise(ctx, 3400, 900, 0.048, 0.14, 'bandpass');
    } else if (cls === 'Bow') {
      this.envOsc(ctx, 'triangle', 520 * j, 180, 0.14, 0.18);
      this.envNoise(ctx, 2200, 600, 0.08, 0.1, 'highpass');
    } else if (cls === 'Pistol') {
      this.envOsc(ctx, 'triangle', 320 * j, 75, 0.09, 0.2);
      this.envNoise(ctx, 3800, 800, 0.07, 0.18, 'bandpass');
    } else if (cls === 'LMG') {
      this.envOsc(ctx, 'sawtooth', 175 * j, 48, 0.11, 0.22);
      this.envNoise(ctx, 2400, 500, 0.09, 0.22, 'lowpass');
    } else if (cls === 'Melee') {
      this.envNoise(ctx, 1800, 320, 0.12, 0.18, 'bandpass');
      this.envOsc(ctx, 'sine', 240 * j, 70, 0.1, 0.16);
    } else {
      this.envOsc(ctx, 'sawtooth', 220 * j, 62, 0.11, 0.2);
      this.envNoise(ctx, 3200, 680, 0.085, 0.2, 'lowpass');
    }
  }

  playWeaponSwap() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 2200, 750, 0.055, 0.08, 'bandpass');
    this.envOsc(ctx, 'triangle', 420, 640, 0.045, 0.07, 0.03);
  }

  playHitTick(crit: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (crit) {
      this.envOsc(ctx, 'sine', 1680, 2240, 0.08, 0.2);
      this.envOsc(ctx, 'triangle', 2600, 1980, 0.06, 0.12, 0.02);
    } else {
      this.envOsc(ctx, 'triangle', 920, 540, 0.045, 0.11);
    }
  }

  playKillConfirm(streak: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const base = 440 * Math.pow(1.06, Math.min(8, streak));
    this.envOsc(ctx, 'triangle', base, base * 1.5, 0.12, 0.2);
    this.envOsc(ctx, 'sine', base * 1.5, base * 2, 0.16, 0.16, 0.05);
  }

  playReloadClick() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'square', 380, 210, 0.04, 0.09);
    this.envNoise(ctx, 1800, 600, 0.04, 0.06, 'bandpass', 0.05);
  }

  playReloadLock() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'square', 520, 860, 0.045, 0.1);
    this.envOsc(ctx, 'triangle', 980, 1280, 0.05, 0.09, 0.05);
  }

  playEnemyTelegraph() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 820, 1480, 0.08, 0.055);
  }

  playLowHpPulse() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 78, 42, 0.14, 0.14);
    this.envOsc(ctx, 'sine', 68, 38, 0.14, 0.1, 0.18);
  }

  playMiningClink(tier: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const pitch = 900 + tier * 110 + (Math.random() - 0.5) * 80;
    this.envOsc(ctx, 'sine', pitch, pitch * 0.72, 0.09, 0.18);
    this.envNoise(ctx, 3500, 1400, 0.04, 0.08, 'highpass');
  }

  playPickupEscalated() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastPickupAt < 1800) this.pickupCombo = Math.min(10, this.pickupCombo + 1);
    else this.pickupCombo = 0;
    this.lastPickupAt = now;
    const f = 587 * Math.pow(1.07, this.pickupCombo);
    this.envOsc(ctx, 'sine', f, f * 1.33, 0.11, 0.15);
  }

  playBuildSnap() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'triangle', 160, 58, 0.09, 0.24);
    this.envOsc(ctx, 'sine', 780, 1020, 0.06, 0.12, 0.02);
  }

  /** Metallic/crystalline anvil-upgrade synth cue for upgrading, repairing, or repainting structures. */
  playBuildUpgrade(kind: 'upgrade' | 'repair' | 'repaint' = 'upgrade') {
    const ctx = this.ensure();
    if (!ctx) return;
    if (kind === 'repaint') {
      this.envNoise(ctx, 2600, 1100, 0.14, 0.1, 'bandpass');
      this.envOsc(ctx, 'sine', 660, 990, 0.12, 0.11, 0.02);
      return;
    }
    if (kind === 'repair') {
      this.envOsc(ctx, 'triangle', 380, 540, 0.1, 0.15);
      this.envOsc(ctx, 'sine', 880, 1180, 0.16, 0.12, 0.06);
      return;
    }
    // Tier Upgrade: bright forged chime + ascending shimmer
    this.envOsc(ctx, 'square', 280, 120, 0.07, 0.14);
    this.envOsc(ctx, 'triangle', 840, 1260, 0.22, 0.18, 0.02);
    this.envOsc(ctx, 'sine', 1320, 1980, 0.28, 0.14, 0.06);
    this.envNoise(ctx, 4200, 1400, 0.18, 0.09, 'bandpass', 0.04);
  }

  /** Crisp mechanical detach click for Dismantle Mode. */
  playBuildDismantle() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'triangle', 520, 180, 0.11, 0.18);
    this.envNoise(ctx, 2100, 480, 0.12, 0.12, 'bandpass', 0.02);
  }

  /** Heavy hydraulic slide hiss + magnetic lock thud for interactive Blast Doors. */
  playBlastDoorSlide(open: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, open ? 1800 : 2800, open ? 620 : 480, 0.32, 0.16, 'bandpass');
    this.envOsc(ctx, 'sawtooth', open ? 96 : 165, open ? 155 : 88, 0.26, 0.12);
    this.envOsc(ctx, 'square', open ? 480 : 320, open ? 680 : 180, 0.07, 0.1, 0.22);
  }

  /** High-speed metallic cable hum & wind whoosh when riding a powered Zipline. */
  playZiplineWhoosh() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 2400, 920, 0.42, 0.18, 'bandpass');
    this.envOsc(ctx, 'sine', 640, 1180, 0.34, 0.09);
    this.envOsc(ctx, 'triangle', 1280, 880, 0.24, 0.06, 0.14);
  }

  /** Heavy structural rumble when unsupported upper builds cascade-collapse. */
  playCascadeCollapse() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sawtooth', 140, 32, 0.36, 0.28);
    this.envNoise(ctx, 1400, 120, 0.38, 0.3, 'lowpass');
    this.envOsc(ctx, 'square', 240, 62, 0.22, 0.14, 0.08);
  }

  /** Crisp ignition latch & turbine spin-up when mounting/exiting a Dynamic Contraption. */
  playContraptionMount(mount: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (mount) {
      this.envOsc(ctx, 'sawtooth', 110, 290, 0.24, 0.15);
      this.envOsc(ctx, 'triangle', 420, 860, 0.18, 0.12, 0.06);
      this.envNoise(ctx, 900, 2200, 0.16, 0.08, 'bandpass', 0.04);
    } else {
      this.envOsc(ctx, 'triangle', 320, 110, 0.2, 0.14);
      this.envNoise(ctx, 1600, 420, 0.16, 0.08, 'lowpass');
    }
  }

  /** Subtle rocket thruster jet pulse when boosting a Dynamic Contraption. */
  playThrusterJet() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 1400, 360, 0.18, 0.12, 'bandpass');
    this.envOsc(ctx, 'sawtooth', 95, 58, 0.16, 0.08);
  }

  /** Heavy metallic crunch & sub-bass thump for Dynamic Contraption ramming impacts. */
  playContraptionRam(hasBumper: boolean, heavy = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const peak = heavy ? 0.36 : 0.26;
    this.envOsc(ctx, 'sawtooth', hasBumper ? 150 : 118, 28, heavy ? 0.3 : 0.22, peak);
    this.envNoise(ctx, hasBumper ? 2600 : 1800, 140, heavy ? 0.28 : 0.2, peak * 0.9, 'lowpass');
    if (hasBumper) {
      this.envOsc(ctx, 'square', 640, 180, 0.14, 0.14, 0.02);
    }
  }

  /** Crisp relay click for toggling vehicle headlights. */
  playHeadlightClick(on: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'triangle', on ? 680 : 520, on ? 960 : 340, 0.06, 0.12);
    this.envNoise(ctx, 2800, 1200, 0.035, 0.06, 'bandpass');
  }

  /** High-RPM rotary auger hum & gritty stone crunch for the mounted Mining Drill. */
  playRotaryDrill() {
    const ctx = this.ensure();
    if (!ctx) return;
    const j = 0.94 + Math.random() * 0.12;
    this.envOsc(ctx, 'sawtooth', 128 * j, 162 * j, 0.16, 0.1);
    this.envOsc(ctx, 'square', 256 * j, 224 * j, 0.14, 0.06, 0.02);
    this.envNoise(ctx, 2400, 880, 0.16, 0.12, 'bandpass');
  }

  /** Punchy twin plasma pulse cannon blast scaled by mounted turret count. */
  playPulseCannon(turretCount = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const heavy = turretCount >= 2;
    const j = 0.94 + Math.random() * 0.12;
    this.envOsc(ctx, 'sawtooth', (heavy ? 1180 : 1420) * j, 140, heavy ? 0.2 : 0.15, heavy ? 0.24 : 0.18);
    this.envOsc(ctx, 'triangle', (heavy ? 520 : 660) * j, 92, 0.18, 0.16, 0.015);
    this.envNoise(ctx, 3600, 620, 0.12, 0.14, 'bandpass');
  }

  /** Crisp mechanical/teleport cue for Contraption Garage fleet operations. */
  playGarageAction(kind: 'repair' | 'repaint' | 'recall') {
    const ctx = this.ensure();
    if (!ctx) return;
    if (kind === 'recall') {
      this.envOsc(ctx, 'sine', 240, 880, 0.22, 0.18);
      this.envOsc(ctx, 'triangle', 480, 1120, 0.24, 0.12, 0.05);
      this.envNoise(ctx, 2200, 4200, 0.18, 0.09, 'bandpass');
    } else if (kind === 'repaint') {
      this.envNoise(ctx, 3200, 1600, 0.18, 0.12, 'bandpass');
      this.envOsc(ctx, 'triangle', 520, 780, 0.14, 0.11, 0.02);
    } else {
      this.envOsc(ctx, 'square', 320, 640, 0.09, 0.11);
      this.envOsc(ctx, 'triangle', 640, 960, 0.14, 0.12, 0.06);
      this.envNoise(ctx, 2800, 1400, 0.08, 0.08, 'highpass');
    }
  }

  /** Crisp scanner chime when capturing a connected structure into a Blueprint. */
  playBlueprintCapture() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 680, 1020, 0.12, 0.14);
    this.envOsc(ctx, 'triangle', 1020, 1520, 0.16, 0.12, 0.06);
    this.envNoise(ctx, 3200, 1400, 0.12, 0.06, 'bandpass', 0.04);
  }

  /** Satisfying multi-tone construction chord when stamping an entire Blueprint at once. */
  playBlueprintStamp() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'triangle', 140, 52, 0.16, 0.28);
    this.envOsc(ctx, 'triangle', 440, 440, 0.22, 0.14, 0.02);
    this.envOsc(ctx, 'sine', 554.37, 554.37, 0.24, 0.12, 0.05);
    this.envOsc(ctx, 'sine', 659.25, 880, 0.28, 0.14, 0.09);
    this.envNoise(ctx, 2400, 520, 0.18, 0.12, 'lowpass', 0.01);
  }

  playSlideWhoosh() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 900, 220, 0.28, 0.14, 'bandpass');
  }

  playBarrelExplosion() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sawtooth', 120, 24, 0.42, 0.36);
    this.envNoise(ctx, 1800, 80, 0.42, 0.38, 'lowpass');
  }

  playBossRoar() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sawtooth', 135, 42, 0.44, 0.3);
    this.envOsc(ctx, 'square', 92, 34, 0.42, 0.18, 0.04);
    this.envNoise(ctx, 420, 110, 0.4, 0.22, 'lowpass');
  }

  playExtractSiren() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 660, 880, 0.24, 0.14);
    this.envOsc(ctx, 'sine', 880, 660, 0.24, 0.14, 0.25);
  }

  playStealthBackstab() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sawtooth', 880, 140, 0.18, 0.24);
    this.envOsc(ctx, 'sine', 1760, 2340, 0.12, 0.18, 0.04);
  }

  playArmorBreak() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 4200, 600, 0.2, 0.2, 'highpass');
    this.envOsc(ctx, 'sawtooth', 520, 140, 0.18, 0.16);
  }

  /** Distinct crystalline blue shield-break shatter. */
  playShieldBreakShatter() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envNoise(ctx, 5200, 1200, 0.24, 0.22, 'highpass');
    this.envOsc(ctx, 'triangle', 1480, 420, 0.22, 0.18);
    this.envOsc(ctx, 'sine', 2100, 960, 0.16, 0.14, 0.03);
    this.envOsc(ctx, 'sawtooth', 260, 68, 0.18, 0.2);
  }

  /** Distinct golden metallic ping when striking a boss weakpoint core for 2x CRIT! */
  playWeakpointPing() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 1960, 2640, 0.14, 0.22);
    this.envOsc(ctx, 'triangle', 2960, 2480, 0.16, 0.16, 0.025);
    this.envOsc(ctx, 'sine', 1320, 1980, 0.12, 0.1, 0.05);
  }

  /** Distinct subtle telegraph cues for all 12 Apex Boss signature attacks. */
  playBossAttackCue(atk?: BossAttackId) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (atk === 'mortar_salvo' || atk === 'starfall_volley') {
      // Falling mortar whistle
      this.envOsc(ctx, 'sine', 1450, 320, 0.42, 0.16);
      this.envNoise(ctx, 1800, 400, 0.25, 0.08, 'bandpass');
    } else if (atk === 'cyber_laser_sweep' || atk === 'solar_beams' || atk === 'emp_pulse_ring') {
      // Rising laser charge hum
      this.envOsc(ctx, 'sawtooth', 180, 880, 0.36, 0.14);
      this.envOsc(ctx, 'sine', 360, 1760, 0.34, 0.1, 0.02);
    } else if (atk === 'cryo_spike_ring' || atk === 'blizzard_spiral' || atk === 'hydro_geysers') {
      // Crisp cryo / ice crack
      this.envNoise(ctx, 4800, 1400, 0.2, 0.16, 'highpass');
      this.envOsc(ctx, 'triangle', 1640, 540, 0.22, 0.12);
    } else if (atk === 'lava_meteors' || atk === 'flame_breath_cone' || atk === 'boulder_slam' || atk === 'ramming_charge') {
      // Deep magma / seismic rumble
      this.envOsc(ctx, 'sawtooth', 110, 36, 0.4, 0.24);
      this.envNoise(ctx, 460, 95, 0.38, 0.2, 'lowpass');
    } else if (atk === 'steam_vent_blast' || atk === 'sandstorm_blind' || atk === 'toxic_spore_pools') {
      // Pressurized steam vent hiss
      this.envNoise(ctx, 3200, 680, 0.38, 0.17, 'bandpass');
      this.envOsc(ctx, 'triangle', 280, 110, 0.24, 0.09);
    } else if (atk === 'gravity_vortex' || atk === 'rift_sky_pulse') {
      // Sub-harmonic vortex bass drop
      this.envOsc(ctx, 'sine', 240, 34, 0.44, 0.26);
      this.envOsc(ctx, 'triangle', 480, 110, 0.36, 0.14, 0.04);
    } else if (atk === 'saw_gear_wave' || atk === 'flak_shrapnel' || atk === 'shoulder_burst' || atk === 'homing_torpedoes') {
      this.envOsc(ctx, 'square', 680, 180, 0.16, 0.12);
      this.envNoise(ctx, 2800, 900, 0.14, 0.1, 'bandpass');
    } else {
      this.playEnemyTelegraph();
    }
  }

  /** Crisp metallic hammer-on-anvil ring for repairing & tempering gear. */
  playAnvilStrike(isTemper = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const pitch = isTemper ? 1320 : 1080;
    this.envOsc(ctx, 'triangle', pitch, pitch * 0.92, 0.28, 0.22);
    this.envOsc(ctx, 'sine', pitch * 2.02, pitch * 1.94, 0.34, 0.14);
    this.envOsc(ctx, 'square', 220, 95, 0.08, 0.18);
    if (isTemper) {
      this.envNoise(ctx, 4200, 900, 0.26, 0.14, 'bandpass', 0.08);
    }
  }

  /** Crisp glass-clink & subtle bubbling alchemy cue for the Brewing Lab. */
  playBrewingClink(isClaim = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const f = isClaim ? 1480 : 1240;
    this.envOsc(ctx, 'sine', f, f * 1.12, 0.14, 0.14);
    this.envOsc(ctx, 'triangle', 320, 560, 0.11, 0.1, 0.04);
    if (isClaim) {
      this.envOsc(ctx, 'sine', 1860, 2240, 0.16, 0.12, 0.07);
    }
    this.envNoise(ctx, 2400, 620, 0.18, 0.07, 'bandpass', 0.05);
  }

  /** Liquid gulp + crystalline reagent chime when drinking a brewed potion/elixir. */
  playPotionDrink() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.envOsc(ctx, 'sine', 240, 420, 0.09, 0.16);
    this.envOsc(ctx, 'sine', 300, 540, 0.1, 0.14, 0.08);
    this.envOsc(ctx, 'triangle', 980, 1480, 0.18, 0.11, 0.14);
  }

  /** Crystalline arcane chime for enchanting, upgrading, rerolling & disenchanting weapons. */
  playArcaneChime(kind: 'apply' | 'upgrade' | 'reroll' | 'disenchant' = 'apply') {
    const ctx = this.ensure();
    if (!ctx) return;
    if (kind === 'disenchant') {
      this.envOsc(ctx, 'sine', 920, 460, 0.24, 0.14);
      this.envOsc(ctx, 'triangle', 640, 320, 0.22, 0.1, 0.04);
      return;
    }
    if (kind === 'reroll') {
      this.envOsc(ctx, 'triangle', 740, 1180, 0.12, 0.12);
      this.envOsc(ctx, 'sine', 980, 1480, 0.14, 0.1, 0.05);
      return;
    }
    const base = kind === 'upgrade' ? 1046 : 880;
    this.envOsc(ctx, 'sine', base, base * 1.25, 0.22, 0.16);
    this.envOsc(ctx, 'triangle', base * 1.5, base * 2.0, 0.26, 0.12, 0.05);
    this.envOsc(ctx, 'sine', base * 2.0, base * 2.5, 0.28, 0.11, 0.11);
  }

  /** Crisp nano-fabric weave + magnetic lock-in snap for crafting & equipping Exo-Armor. */
  playFabricWeave(kind: 'craft' | 'equip' | 'unequip' = 'craft') {
    const ctx = this.ensure();
    if (!ctx) return;
    if (kind === 'unequip') {
      this.envNoise(ctx, 2200, 620, 0.14, 0.1, 'bandpass');
      this.envOsc(ctx, 'triangle', 520, 320, 0.09, 0.09, 0.03);
      return;
    }
    if (kind === 'equip') {
      this.envNoise(ctx, 2800, 900, 0.12, 0.11, 'bandpass');
      this.envOsc(ctx, 'triangle', 480, 760, 0.09, 0.14, 0.03);
      this.envOsc(ctx, 'sine', 960, 1280, 0.1, 0.1, 0.07);
      return;
    }
    this.envNoise(ctx, 3200, 780, 0.22, 0.13, 'bandpass');
    this.envOsc(ctx, 'sine', 640, 960, 0.18, 0.12, 0.04);
    this.envOsc(ctx, 'triangle', 960, 1440, 0.2, 0.11, 0.1);
  }

  /** Material-specific fracture & shatter cues for Destructible World Salvage Props. */
  playSalvageBreak(kind: 'wood' | 'metal' | 'shock' | 'stone' | 'crystal', isCrack = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const scale = isCrack ? 0.65 : 1.0;
    if (kind === 'wood') {
      this.envNoise(ctx, 1600, 260, isCrack ? 0.12 : 0.24, 0.22 * scale, 'bandpass');
      this.envOsc(ctx, 'triangle', 190, 62, isCrack ? 0.08 : 0.15, 0.18 * scale);
    } else if (kind === 'metal') {
      this.envOsc(ctx, 'sawtooth', 320, 88, isCrack ? 0.1 : 0.22, 0.18 * scale);
      this.envOsc(ctx, 'square', 840, 420, 0.14, 0.12 * scale, 0.02);
      this.envNoise(ctx, 2900, 520, 0.18, 0.16 * scale, 'bandpass');
    } else if (kind === 'shock') {
      this.envOsc(ctx, 'sawtooth', 1240, 140, isCrack ? 0.12 : 0.26, 0.18 * scale);
      this.envNoise(ctx, 4800, 900, isCrack ? 0.12 : 0.28, 0.2 * scale, 'highpass');
      if (!isCrack) this.envOsc(ctx, 'square', 220, 48, 0.2, 0.2, 0.04);
    } else if (kind === 'crystal') {
      this.envOsc(ctx, 'sine', 1680, 2480, isCrack ? 0.1 : 0.22, 0.16 * scale);
      this.envOsc(ctx, 'triangle', 2240, 1320, 0.18, 0.13 * scale, 0.03);
      this.envNoise(ctx, 5600, 1800, 0.16, 0.12 * scale, 'highpass');
    } else {
      this.envNoise(ctx, 1100, 140, isCrack ? 0.14 : 0.28, 0.24 * scale, 'lowpass');
      this.envOsc(ctx, 'triangle', 130, 42, 0.18, 0.2 * scale);
    }
  }

  /** Crisp servo-whir / mining laser-hum SFX for Electronics Bench & Collector Drones. */
  playDroneServo(kind: 'craft' | 'deploy' | 'laser' | 'expire' = 'deploy') {
    const ctx = this.ensure();
    if (!ctx) return;
    if (kind === 'laser') {
      this.envOsc(ctx, 'sawtooth', 880, 1320, 0.08, 0.045);
      this.envOsc(ctx, 'sine', 1760, 1240, 0.09, 0.035, 0.02);
      return;
    }
    if (kind === 'expire') {
      this.envOsc(ctx, 'triangle', 620, 180, 0.24, 0.14);
      this.envNoise(ctx, 1800, 320, 0.18, 0.08, 'lowpass', 0.04);
      return;
    }
    if (kind === 'craft') {
      this.envOsc(ctx, 'square', 460, 740, 0.08, 0.1);
      this.envOsc(ctx, 'sine', 920, 1380, 0.12, 0.12, 0.06);
      this.envNoise(ctx, 2600, 1100, 0.12, 0.08, 'bandpass', 0.02);
      return;
    }
    // Deploy servo spin-up
    this.envOsc(ctx, 'triangle', 220, 680, 0.18, 0.15);
    this.envOsc(ctx, 'sine', 540, 1120, 0.22, 0.12, 0.08);
    this.envNoise(ctx, 1400, 3200, 0.18, 0.08, 'bandpass', 0.03);
  }

  /** Subtle adaptive ambient tension pulse scaled by Heat, Boss encounter & Extract countdown. */
  playTensionPulse(intensity: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const k = Math.max(0, Math.min(1, intensity));
    if (k < 0.08) return;
    const freq = 52 + k * 28;
    this.envOsc(ctx, 'sine', freq, freq * 0.68, 0.22, 0.04 + k * 0.08);
    if (k > 0.55) {
      this.envOsc(ctx, 'triangle', freq * 2, freq * 1.4, 0.14, (k - 0.5) * 0.06, 0.16);
    }
  }
}

export const combatAudio = new CombatAudioEngine();
