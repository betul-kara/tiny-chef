import { IAudioService } from '../core/interfaces/IServices';

/**
 * Lightweight procedural Web Audio synthesizer for instant-load cozy SFX.
 */
export class WebAudioService implements IAudioService {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): void {
    this.muted = !this.muted;
  }

  public playClick(): void {
    this.playTone(540, 0.05, 'triangle', 0.08);
  }

  public playCookStart(): void {
    this.playTone(360, 0.08, 'sine', 0.1);
    this.playTone(480, 0.09, 'sine', 0.09, 0.06);
  }

  public playDishReady(): void {
    this.playTone(660, 0.1, 'triangle', 0.12);
    this.playTone(880, 0.16, 'triangle', 0.12, 0.08);
  }

  public playCash(): void {
    this.playTone(784, 0.08, 'sine', 0.12);
    this.playTone(1046, 0.14, 'sine', 0.12, 0.07);
  }

  public playClean(): void {
    this.playTone(620, 0.06, 'sine', 0.09);
    this.playTone(760, 0.08, 'sine', 0.08, 0.05);
  }

  public playMissionComplete(): void {
    this.playTone(523, 0.1, 'triangle', 0.12, 0);
    this.playTone(659, 0.1, 'triangle', 0.12, 0.09);
    this.playTone(784, 0.18, 'triangle', 0.14, 0.18);
  }

  public playError(): void {
    this.playTone(210, 0.14, 'sawtooth', 0.08);
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }
}
