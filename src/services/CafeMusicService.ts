import { IMusicService } from '../core/interfaces/IThemeAndMusic';

/**
 * Gentle procedural French-bistro café background music loop using Web Audio API.
 * Starts softly after first user gesture (browser autoplay compliant) and pauses during ads.
 */
export class CafeMusicService implements IMusicService {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private pausedForAd = false;
  private intervalId: number | null = null;
  private step = 0;

  // Warm jazz-bistro chord progression (Cmaj7 -> Am7 -> Dm7 -> G7)
  private readonly chords: readonly (readonly number[])[] = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [293.66, 349.23, 440.0, 523.25],
    [196.0, 246.94, 293.66, 349.23],
  ];

  // Cozy playful café melody notes (Hz, 0 = gentle rest)
  private readonly melody: readonly number[] = [
    523.25, 0, 659.25, 587.33, 523.25, 0, 440.0, 493.88,
    523.25, 0, 659.25, 783.99, 659.25, 587.33, 523.25, 0,
  ];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): void {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.startIfAllowed();
    } else {
      this.stopLoop();
    }
  }

  public setPausedForAd(paused: boolean): void {
    this.pausedForAd = paused;
  }

  public startIfAllowed(): void {
    if (!this.enabled || this.intervalId !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.intervalId = window.setInterval(() => this.playBeat(), 460);
  }

  private stopLoop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private playBeat(): void {
    if (!this.enabled || this.pausedForAd) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Play soft warm chord on every 4th beat
    if (this.step % 4 === 0) {
      const chord = this.chords[Math.floor(this.step / 4) % this.chords.length];
      for (const freq of chord) {
        this.playSoftNote(ctx, freq * 0.5, now, 1.55, 0.014, 'triangle');
      }
    }

    // Play gentle marimba/rhodes melody note
    const note = this.melody[this.step % this.melody.length];
    if (note > 0) {
      this.playSoftNote(ctx, note, now, 0.42, 0.022, 'sine');
    }

    this.step = (this.step + 1) % 64;
  }

  private playSoftNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakVolume: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakVolume, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx && window.AudioContext) {
      this.ctx = new window.AudioContext();
    }
    return this.ctx;
  }
}
