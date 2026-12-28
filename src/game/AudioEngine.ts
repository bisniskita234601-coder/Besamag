import { DEFAULT_SETTINGS, PlayerSettings } from '../../shared/types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private settings: PlayerSettings = { ...DEFAULT_SETTINGS };
  private isPlayingBgm = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.bgmGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  updateSettings(next: PlayerSettings) {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.masterGain || !this.sfxGain || !this.bgmGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume / 100;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume / 100, now, 0.04);
    this.bgmGain.gain.setTargetAtTime((this.settings.bgmVolume / 100) * 0.22, now, 0.06);
  }

  startBgm() {
    if (this.isPlayingBgm) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.isPlayingBgm = true;

    // Cheerful sunlit pentatonic educational campus melody (C major pentatonic)
    const melody = [523.25, 659.25, 587.33, 783.99, 659.25, 523.25, 440.0, 587.33];
    const bass = [130.81, 130.81, 146.83, 196.0, 164.81, 164.81, 110.0, 146.83];

    const tick = () => {
      if (!this.isPlayingBgm || !this.ctx || !this.bgmGain) return;
      if (this.ctx.state === 'running' && !this.settings.muted) {
        const now = this.ctx.currentTime;
        const note = melody[this.bgmStep % melody.length];
        const bNote = bass[this.bgmStep % bass.length];

        // Soft marimba lead
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.28, now + 0.03);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.45);

        // Warm bass pulse on even steps
        if (this.bgmStep % 2 === 0) {
          const bOsc = this.ctx.createOscillator();
          const bEnv = this.ctx.createGain();
          bOsc.type = 'sine';
          bOsc.frequency.setValueAtTime(bNote, now);
          bEnv.gain.setValueAtTime(0.001, now);
          bEnv.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
          bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
          bOsc.connect(bEnv);
          bEnv.connect(this.bgmGain);
          bOsc.start(now);
          bOsc.stop(now + 0.9);
        }
      }
      this.bgmStep += 1;
      const intervalMs = Math.max(320, Math.round(520 / Math.max(0.75, Math.min(1.25, this.settings.gameSpeed))));
      this.bgmTimer = window.setTimeout(tick, intervalMs);
    };

    tick();
  }

  stopBgm() {
    this.isPlayingBgm = false;
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainPeak = 0.25, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playClick() {
    this.playTone(620, 0.07, 'triangle', 0.16);
  }

  playJump() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playShard() {
    this.playTone(784, 0.11, 'triangle', 0.24, 0);
    this.playTone(1046.5, 0.16, 'triangle', 0.24, 0.07);
  }

  playCorrect() {
    this.playTone(523.25, 0.14, 'triangle', 0.28, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.28, 0.09);
    this.playTone(783.99, 0.26, 'triangle', 0.3, 0.18);
  }

  playWrong() {
    this.playTone(260, 0.16, 'sawtooth', 0.12, 0);
    this.playTone(196, 0.24, 'sawtooth', 0.12, 0.12);
  }

  playPortalUnlock() {
    this.playTone(523.25, 0.18, 'triangle', 0.26, 0);
    this.playTone(659.25, 0.18, 'triangle', 0.26, 0.1);
    this.playTone(783.99, 0.18, 'triangle', 0.26, 0.2);
    this.playTone(1046.5, 0.42, 'sine', 0.32, 0.3);
  }

  playEmote() {
    this.playTone(660, 0.09, 'sine', 0.2, 0);
    this.playTone(880, 0.12, 'sine', 0.2, 0.08);
  }
}

export const audioEngine = new AudioEngine();
