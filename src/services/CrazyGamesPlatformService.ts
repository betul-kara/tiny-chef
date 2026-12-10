import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IMusicService } from '../core/interfaces/IThemeAndMusic';
import { IAudioService } from '../core/interfaces/IServices';

interface CrazyGamesSdkV3 {
  init?: () => Promise<void>;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks: { adStarted?: () => void; adFinished?: () => void; adError?: () => void },
    ) => void;
  };
  data?: {
    setItem?: (key: string, value: string) => void;
    getItem?: (key: string) => string | null;
    removeItem?: (key: string) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdkV3 };
  }
}

/**
 * CrazyGames SDK v3 adapter with graceful local fallback for offline/localhost development.
 */
export class CrazyGamesPlatformService implements IPlatformService {
  private readonly audio: IAudioService;
  private readonly music: IMusicService;
  private sdk: CrazyGamesSdkV3 | null = null;
  private _isCrazyGames = false;

  constructor(audio: IAudioService, music: IMusicService) {
    this.audio = audio;
    this.music = music;
  }

  public get isCrazyGames(): boolean {
    return this._isCrazyGames;
  }

  public async init(): Promise<void> {
    const candidate = typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
    if (!candidate) return;
    try {
      if (candidate.init) {
        await candidate.init();
      }
      this.sdk = candidate;
      this._isCrazyGames = true;
    } catch {
      this.sdk = null;
      this._isCrazyGames = false;
    }
  }

  public gameplayStart(): void {
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // Non-fatal on local preview
    }
  }

  public gameplayStop(): void {
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // Non-fatal on local preview
    }
  }

  public happytime(): void {
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // Non-fatal on local preview
    }
  }

  public requestRewardedAd(): Promise<boolean> {
    if (!this.sdk?.ad?.requestAd) {
      // Local preview mock so optional boosters can be tested before CrazyGames upload.
      return new Promise((resolve) => window.setTimeout(() => resolve(true), 450));
    }

    const wasMuted = this.audio.isMuted();
    return new Promise((resolve) => {
      this.sdk?.ad?.requestAd?.('rewarded', {
        adStarted: () => {
          this.gameplayStop();
          this.music.setPausedForAd(true);
          if (!wasMuted) this.audio.toggleMute();
        },
        adFinished: () => {
          if (!wasMuted && this.audio.isMuted()) this.audio.toggleMute();
          this.music.setPausedForAd(false);
          this.gameplayStart();
          resolve(true);
        },
        adError: () => {
          if (!wasMuted && this.audio.isMuted()) this.audio.toggleMute();
          this.music.setPausedForAd(false);
          this.gameplayStart();
          resolve(false);
        },
      });
    });
  }

  public saveData(key: string, json: string): void {
    try {
      if (this.sdk?.data?.setItem) {
        this.sdk.data.setItem(key, json);
      }
      localStorage.setItem(key, json);
    } catch {
      // Ignore private-mode storage errors
    }
  }

  public loadData(key: string): string | null {
    try {
      const cloud = this.sdk?.data?.getItem?.(key);
      if (cloud) return cloud;
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public removeData(key: string): void {
    try {
      this.sdk?.data?.removeItem?.(key);
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }
}
