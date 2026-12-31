import { GameSettings } from './types';

export type SurfaceKind = 'stone' | 'steel' | 'soil';

export function getSurfaceForArena(arenaId: string): SurfaceKind {
  if (arenaId === 'survival_frontier') return 'soil';
  if (arenaId === 'titanium_foundry') return 'steel';
  return 'stone';
}

interface StepTracker {
  accum: number;
  phase: 0 | 1;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: GameSettings | null = null;
  private unlockBound = false;
  private stepTrackers = new Map<string, StepTracker>();

  constructor() {
    this.bindGestureUnlock();
  }

  private bindGestureUnlock() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      try {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch {
        // Ignore
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getVolume(), this.ctx.currentTime, 0.02);
    }
  }

  public resetStepTrackers() {
    this.stepTrackers.clear();
  }

  private getVolume(): number {
    if (!this.settings) return 0.55;
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.settings?.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.14;

        const masterGain = ctx.createGain();
        masterGain.gain.value = this.getVolume();

        compressor.connect(masterGain);
        masterGain.connect(ctx.destination);

        this.ctx = ctx;
        this.compressor = compressor;
        this.masterGain = masterGain;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.compressor) return null;
    return { ctx: this.ctx, out: this.compressor };
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.16,
    delay = 0
  ) {
    const audio = this.ensureContext();
    const vol = this.getVolume();
    if (!audio || vol <= 0.005) return;

    const { ctx, out } = audio;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(24, freq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + Math.max(0.015, duration));

      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private playNoise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q = 1.2,
    gainPeak = 0.12,
    delay = 0
  ) {
    const audio = this.ensureContext();
    const vol = this.getVolume();
    if (!audio || vol <= 0.005) return;

    const { ctx, out } = audio;
    try {
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.ensureNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(now, Math.random() * 0.35, duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  // --- UI & Navigation SFX ---

  public playClick() {
    this.playTone(680, 460, 0.045, 'sine', 0.09);
  }

  public playPageOpen() {
    this.playNoise(0.11, 'bandpass', 1100, 2600, 1.4, 0.06);
    this.playTone(360, 620, 0.11, 'sine', 0.075);
    this.playTone(720, 940, 0.12, 'triangle', 0.055, 0.03);
  }

  public playBack() {
    this.playTone(540, 310, 0.08, 'sine', 0.08);
    this.playNoise(0.07, 'lowpass', 1400, 500, 1.0, 0.04);
  }

  public playConfirm() {
    this.playTone(480, 720, 0.09, 'triangle', 0.1);
    this.playTone(720, 960, 0.13, 'sine', 0.09, 0.055);
  }

  public playUnlock() {
    [523, 659, 784, 1046].forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.18, 'triangle', 0.11, idx * 0.065);
    });
    this.playNoise(0.22, 'highpass', 2400, 4800, 1.0, 0.05, 0.06);
  }

  public playPause(paused: boolean) {
    if (paused) {
      this.playTone(520, 240, 0.11, 'triangle', 0.09);
      this.playTone(260, 180, 0.12, 'sine', 0.07, 0.04);
    } else {
      this.playTone(260, 520, 0.1, 'triangle', 0.09);
      this.playTone(520, 780, 0.11, 'sine', 0.07, 0.04);
    }
  }

  public playError() {
    this.playTone(210, 165, 0.11, 'sawtooth', 0.08);
  }

  // --- Character-Specific Voice / Signature Cues ---

  public playHeroCue(heroId: string) {
    switch (heroId) {
      case 'kuro':
        // Metallic katana unsheathe + calm low resolve
        this.playNoise(0.16, 'bandpass', 2600, 5200, 3.2, 0.09);
        this.playTone(980, 1420, 0.14, 'triangle', 0.06);
        this.playTone(130, 82, 0.18, 'sine', 0.11, 0.02);
        break;
      case 'vesper':
        // Precision rail capacitor charge + optical reticle lock
        this.playTone(420, 1180, 0.14, 'sine', 0.08);
        this.playTone(1560, 1520, 0.07, 'square', 0.04, 0.09);
        break;
      case 'bastion':
        // Heavy shield lock + deep armored bass thump
        this.playTone(145, 58, 0.2, 'triangle', 0.16);
        this.playTone(290, 210, 0.12, 'sawtooth', 0.07, 0.03);
        break;
      case 'nyx':
        // Ethereal astral prism triad
        this.playTone(620, 640, 0.22, 'sine', 0.07);
        this.playTone(930, 960, 0.22, 'sine', 0.06, 0.04);
        this.playTone(1240, 1320, 0.24, 'triangle', 0.05, 0.08);
        break;
      case 'zephyr':
        // Swift twin karambit wind flick
        this.playNoise(0.12, 'bandpass', 1800, 4200, 2.0, 0.085);
        this.playTone(760, 1280, 0.09, 'triangle', 0.07, 0.02);
        this.playTone(980, 1520, 0.09, 'sine', 0.06, 0.07);
        break;
      default:
        this.playConfirm();
    }
  }

  // --- Locomotion & Terrain Footsteps ---

  public tickFootsteps(
    fighterId: string,
    speed: number,
    dt: number,
    isGrounded: boolean,
    isDashing: boolean,
    surface: SurfaceKind
  ) {
    if (!isGrounded || isDashing || speed < 22) {
      const tracker = this.stepTrackers.get(fighterId);
      if (tracker) tracker.accum = 0.22; // prompt first step on next move
      return;
    }

    let tracker = this.stepTrackers.get(fighterId);
    if (!tracker) {
      tracker = { accum: 0.22, phase: 0 };
      this.stepTrackers.set(fighterId, tracker);
    }

    const isRunning = speed > 165;
    const interval = isRunning ? Math.max(0.23, 52 / speed) : Math.max(0.36, 56 / speed);
    tracker.accum += dt;
    if (tracker.accum >= interval) {
      tracker.accum = 0;
      tracker.phase = tracker.phase === 0 ? 1 : 0;
      this.playFootstep(surface, isRunning, tracker.phase);
    }
  }

  public playFootstep(surface: SurfaceKind, isRunning: boolean, phase: 0 | 1 = 0) {
    const pitchBias = phase === 0 ? 1.0 : 1.09;
    const gainScale = isRunning ? 1.0 : 0.65;

    if (surface === 'soil') {
      // Soft natural earth/grass step
      this.playNoise(0.055, 'lowpass', 720 * pitchBias, 240, 0.9, 0.085 * gainScale);
      this.playTone(105 * pitchBias, 52, 0.05, 'sine', 0.06 * gainScale);
    } else if (surface === 'steel') {
      // Metallic industrial deck tap
      this.playNoise(0.04, 'bandpass', 1650 * pitchBias, 850, 2.2, 0.06 * gainScale);
      this.playTone(230 * pitchBias, 95, 0.045, 'triangle', 0.065 * gainScale);
    } else {
      // Crisp stone / tactical courtyard boot step
      this.playNoise(0.045, 'bandpass', 1150 * pitchBias, 420, 1.4, 0.065 * gainScale);
      this.playTone(145 * pitchBias, 64, 0.048, 'triangle', 0.065 * gainScale);
    }
  }

  public playJump() {
    this.playNoise(0.11, 'bandpass', 550, 1850, 1.3, 0.075);
    this.playTone(190, 420, 0.12, 'sine', 0.085);
  }

  public playLand(surface: SurfaceKind = 'stone') {
    if (surface === 'soil') {
      this.playNoise(0.09, 'lowpass', 620, 160, 0.9, 0.12);
      this.playTone(115, 42, 0.1, 'sine', 0.12);
    } else if (surface === 'steel') {
      this.playNoise(0.08, 'bandpass', 1400, 450, 1.8, 0.09);
      this.playTone(185, 62, 0.1, 'triangle', 0.12);
    } else {
      this.playNoise(0.085, 'lowpass', 920, 240, 1.1, 0.1);
      this.playTone(138, 48, 0.1, 'triangle', 0.12);
    }
  }

  // --- Combat, Skill & World SFX ---

  public playAttack(heroId?: string) {
    switch (heroId) {
      case 'kuro':
        this.playNoise(0.11, 'bandpass', 2200, 780, 2.0, 0.1);
        this.playTone(540, 180, 0.1, 'sawtooth', 0.075);
        break;
      case 'vesper':
        this.playNoise(0.08, 'highpass', 1600, 4200, 1.4, 0.07);
        this.playTone(860, 210, 0.09, 'square', 0.075);
        break;
      case 'bastion':
        this.playNoise(0.13, 'lowpass', 950, 220, 1.0, 0.12);
        this.playTone(195, 68, 0.14, 'triangle', 0.14);
        break;
      case 'nyx':
        this.playTone(740, 480, 0.11, 'sine', 0.09);
        this.playTone(1110, 820, 0.09, 'triangle', 0.055, 0.02);
        break;
      case 'zephyr':
        this.playNoise(0.08, 'bandpass', 2800, 1200, 1.9, 0.09);
        this.playTone(720, 310, 0.075, 'triangle', 0.07);
        break;
      default:
        this.playSlash();
    }
  }

  public playSlash() {
    this.playNoise(0.1, 'bandpass', 2100, 750, 1.8, 0.09);
    this.playTone(460, 150, 0.1, 'sawtooth', 0.08);
  }

  public playShoot() {
    this.playNoise(0.07, 'highpass', 1500, 3800, 1.2, 0.06);
    this.playTone(720, 200, 0.09, 'square', 0.08);
  }

  public playHit(isCrit = false) {
    if (isCrit) {
      this.playNoise(0.09, 'bandpass', 1800, 620, 1.5, 0.11);
      this.playTone(240, 72, 0.11, 'sawtooth', 0.14);
      this.playTone(980, 1340, 0.1, 'triangle', 0.08, 0.015);
    } else {
      this.playNoise(0.06, 'lowpass', 1200, 320, 1.0, 0.08);
      this.playTone(175, 65, 0.08, 'triangle', 0.13);
    }
  }

  public playHurt() {
    this.playTone(145, 58, 0.1, 'sawtooth', 0.1);
  }

  public playSkill(heroId?: string) {
    switch (heroId) {
      case 'kuro':
        this.playNoise(0.18, 'bandpass', 2600, 850, 2.2, 0.12);
        this.playTone(420, 920, 0.15, 'sawtooth', 0.09);
        this.playTone(680, 260, 0.16, 'triangle', 0.08, 0.05);
        break;
      case 'vesper':
        this.playTone(340, 960, 0.14, 'sine', 0.1);
        this.playNoise(0.14, 'bandpass', 1400, 3600, 1.8, 0.08, 0.03);
        break;
      case 'bastion':
        this.playTone(165, 62, 0.22, 'triangle', 0.16);
        this.playTone(440, 660, 0.18, 'sine', 0.1, 0.03);
        break;
      case 'nyx':
        this.playTone(540, 980, 0.18, 'sine', 0.1);
        this.playTone(810, 1260, 0.16, 'triangle', 0.07, 0.05);
        break;
      case 'zephyr':
        this.playNoise(0.14, 'bandpass', 2400, 4400, 2.0, 0.09);
        [680, 820, 980].forEach((f, idx) => {
          this.playTone(f, f * 0.65, 0.07, 'triangle', 0.075, idx * 0.035);
        });
        break;
      default:
        this.playTone(320, 740, 0.18, 'sine', 0.13);
    }
  }

  public playUltimate(heroId?: string) {
    switch (heroId) {
      case 'kuro':
        this.playNoise(0.32, 'bandpass', 2800, 700, 2.4, 0.14);
        this.playTone(280, 960, 0.22, 'sawtooth', 0.12);
        this.playTone(720, 190, 0.26, 'triangle', 0.13, 0.09);
        break;
      case 'vesper':
        this.playTone(260, 1480, 0.24, 'sawtooth', 0.11);
        this.playNoise(0.28, 'highpass', 1800, 5200, 1.5, 0.12, 0.08);
        this.playTone(160, 55, 0.25, 'triangle', 0.14, 0.1);
        break;
      case 'bastion':
        this.playTone(140, 42, 0.34, 'triangle', 0.18);
        this.playNoise(0.28, 'lowpass', 1100, 180, 0.9, 0.15, 0.06);
        this.playTone(320, 480, 0.2, 'sawtooth', 0.09, 0.08);
        break;
      case 'nyx':
        this.playTone(360, 180, 0.34, 'sine', 0.12);
        this.playTone(720, 1180, 0.28, 'triangle', 0.09, 0.05);
        this.playNoise(0.3, 'bandpass', 900, 2400, 2.2, 0.08, 0.04);
        break;
      case 'zephyr':
        this.playNoise(0.24, 'bandpass', 3000, 1100, 2.2, 0.12);
        this.playTone(620, 1480, 0.16, 'sawtooth', 0.1);
        this.playTone(1120, 320, 0.18, 'triangle', 0.11, 0.1);
        break;
      default:
        this.playTone(240, 880, 0.28, 'sawtooth', 0.15);
        this.playTone(520, 160, 0.24, 'triangle', 0.13, 0.09);
    }
  }

  public playDash(heroId?: string) {
    const startFreq = heroId === 'zephyr' ? 2600 : heroId === 'bastion' ? 1100 : 1900;
    this.playNoise(0.11, 'bandpass', startFreq, 650, 1.6, 0.085);
    this.playTone(heroId === 'bastion' ? 320 : 540, 210, 0.09, 'sine', 0.085);
  }

  public playPickup(kind: 'heal' | 'power') {
    if (kind === 'heal') {
      this.playTone(523, 659, 0.12, 'sine', 0.11);
      this.playTone(659, 784, 0.16, 'triangle', 0.1, 0.07);
    } else {
      this.playTone(392, 587, 0.12, 'sawtooth', 0.08);
      this.playTone(587, 880, 0.18, 'triangle', 0.11, 0.06);
    }
  }

  public playTurretShoot() {
    this.playTone(340, 115, 0.11, 'sawtooth', 0.07);
    this.playNoise(0.08, 'bandpass', 1200, 420, 1.4, 0.05);
  }

  public playExplosion() {
    this.playNoise(0.28, 'lowpass', 1400, 160, 0.8, 0.16);
    this.playTone(135, 38, 0.26, 'triangle', 0.17);
  }

  public playKill() {
    this.playTone(440, 880, 0.14, 'triangle', 0.14);
    this.playTone(660, 1120, 0.18, 'sine', 0.13, 0.08);
  }

  public playVictory() {
    [440, 554, 659, 880].forEach((n, i) => {
      this.playTone(n, n * 1.02, 0.22, 'triangle', 0.14, i * 0.11);
    });
  }

  public playDefeat() {
    [392, 349, 311, 261].forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.26, 'sawtooth', 0.11, i * 0.13);
    });
  }

  // --- Survival World SFX ---

  public playChopWood() {
    this.playNoise(0.085, 'bandpass', 920, 260, 1.3, 0.11);
    this.playTone(170, 68, 0.08, 'triangle', 0.14);
  }

  public playTreeFall() {
    this.playNoise(0.45, 'lowpass', 720, 120, 0.8, 0.16, 0.05);
    this.playTone(135, 42, 0.36, 'triangle', 0.18, 0.18);
  }

  public playMineRock() {
    this.playNoise(0.06, 'bandpass', 2600, 1100, 2.2, 0.09);
    this.playTone(540, 220, 0.065, 'triangle', 0.11);
  }

  public playDigSoil() {
    this.playNoise(0.14, 'lowpass', 640, 190, 0.9, 0.11);
    this.playTone(110, 64, 0.11, 'sine', 0.09);
  }

  public playGatherGrass() {
    this.playNoise(0.12, 'bandpass', 1800, 3400, 1.1, 0.07);
    this.playTone(320, 480, 0.07, 'sine', 0.05);
  }

  public playWaterSplash() {
    this.playNoise(0.24, 'bandpass', 1100, 2600, 1.2, 0.09);
    this.playTone(420, 660, 0.11, 'sine', 0.06, 0.04);
  }

  public playDrink() {
    this.playTone(340, 520, 0.09, 'sine', 0.07);
    this.playTone(380, 580, 0.09, 'sine', 0.06, 0.12);
    this.playNoise(0.14, 'bandpass', 800, 1400, 1.4, 0.04);
  }

  public playEat() {
    this.playNoise(0.07, 'lowpass', 1100, 360, 1.1, 0.08);
    this.playNoise(0.07, 'lowpass', 950, 320, 1.1, 0.07, 0.11);
  }

  public playCraftComplete() {
    this.playTone(440, 554, 0.1, 'triangle', 0.09);
    this.playTone(659, 880, 0.16, 'sine', 0.09, 0.08);
  }

  public playBuildPlace() {
    this.playNoise(0.09, 'lowpass', 780, 240, 1.0, 0.11);
    this.playTone(155, 82, 0.1, 'triangle', 0.14);
    this.playTone(310, 420, 0.08, 'sine', 0.06, 0.05);
  }

  public playDoorToggle(open: boolean) {
    this.playNoise(0.14, 'bandpass', open ? 620 : 480, open ? 940 : 280, 1.8, 0.07);
    this.playTone(open ? 190 : 240, open ? 280 : 120, 0.12, 'triangle', 0.09);
  }

  public playAnimalSound(species: string) {
    switch (species) {
      case 'cow':
        this.playTone(128, 92, 0.36, 'sawtooth', 0.07);
        break;
      case 'sheep':
        this.playTone(340, 280, 0.2, 'triangle', 0.07);
        this.playTone(320, 270, 0.18, 'triangle', 0.05, 0.14);
        break;
      case 'goat':
        this.playTone(390, 310, 0.22, 'sawtooth', 0.05);
        break;
      case 'chicken':
        this.playTone(680, 820, 0.07, 'triangle', 0.06);
        this.playTone(740, 620, 0.08, 'triangle', 0.05, 0.09);
        break;
      default:
        this.playTone(520, 640, 0.14, 'sine', 0.05);
    }
  }
}

export const soundEngine = new SoundEngine();

export function triggerHaptic(enabled: boolean, ms = 14) {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported devices
    }
  }
}
