import { sharedActivityLog, type ActivitySink } from '../../activity/index.ts';
import { api as sharedApi, type ApiClient } from '../../api/client.ts';
import type { ContentPack } from '../../api/contentPack.ts';
import { DemoMotionSource, SampleAnswerRecorder } from '../../demo/index.ts';
import { createOfflineStore, type OfflineStore } from '../../offline/index.ts';
import {
  WebAudioPlayer,
  WebChimePlayer,
  WebRecorder,
  type AudioPlayer,
  type ChimePlayer,
  type Recorder,
} from '../../platform/audio/index.ts';
import { WebMotionSource, type MotionSource } from '../../platform/motion/index.ts';
import { createWalkWakeLock, onPhoneCall } from '../../platform/pocket/index.ts';
import { type GeoFix, type RngFn, type WakeLockDocumentLike, type WakeLockManager } from '../../story/index.ts';
import type { ReadFix } from './answerLocator.ts';
import type { NetworkStatus } from './answerSync.ts';
import { SharedAudioOutput } from './sharedAudioOutput.ts';
import { fetchPack } from './storyPack.ts';

const FIX_TIMEOUT_MS = 6000;

export interface WalkRecorder extends Recorder {
  unlockAudio?(): Promise<void>;
  dispose?(): void;
}

export interface SwitchMotion extends Pick<MotionSource, 'start'> {
  setWalking(walking: boolean): void;
  isWalking(): boolean;
  getCadenceSpm(): number;
  dispose(): void;
}

export interface WalkAudio {
  readonly player: AudioPlayer;
  readonly chime: ChimePlayer;
  /** Called synchronously from the walker's tap. */
  unlock(): void;
  dispose(): void;
}

/** Everything the controller touches outside its own rules. */
export interface WalkPorts {
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly network: NetworkStatus;
  readonly fetchPack: (url: string, signal: AbortSignal) => Promise<ContentPack>;
  readonly createAudio: () => WalkAudio;
  readonly createRecorder: () => WalkRecorder;
  readonly createDemoRecorder: () => WalkRecorder;
  readonly createSensorMotion: () => Pick<MotionSource, 'start'>;
  readonly createSwitchMotion: () => SwitchMotion;
  readonly createWakeLock: () => WakeLockManager;
  /** Calls back when a phone call interrupts the walk; returns the unsubscribe. */
  readonly onPhoneCall?: (listener: () => void) => () => void;
  readonly readFix: ReadFix;
  readonly now: () => number;
  readonly createId: () => string;
  readonly document?: WakeLockDocumentLike;
  readonly rng?: RngFn;
  /** Receives errors the walk recovered from. Never pass details on to a log. */
  readonly onError?: (error: unknown) => void;
  /** This device's daily walking record. Demo walks never write to it. */
  readonly activity?: ActivitySink;
}

/** `crypto.randomUUID` is missing on plain-http pages, such as a phone on the local network. */
export function createUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function readBrowserFix(): Promise<GeoFix | undefined> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve(undefined);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resolve({ lat: coords.latitude, lng: coords.longitude, accuracyM: coords.accuracy });
      },
      () => {
        resolve(undefined);
      },
      { enableHighAccuracy: true, timeout: FIX_TIMEOUT_MS, maximumAge: 0 },
    );
  });
}

const browserNetwork: NetworkStatus = {
  isOnline: () => navigator.onLine,
  subscribe(listener) {
    const online = (): void => {
      listener(true);
    };
    const offline = (): void => {
      listener(false);
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  },
};

function createBrowserAudio(): WalkAudio {
  const output = new SharedAudioOutput();
  const player = new WebAudioPlayer({ createAudioElement: output.createClip });
  const chime = new WebChimePlayer({ createAudioElement: output.createClip });
  return {
    player,
    chime,
    unlock() {
      output.unlock();
      void player.unlock();
      void chime.unlock();
    },
    dispose() {
      player.dispose();
      chime.dispose();
      output.dispose();
    },
  };
}

let sharedStore: OfflineStore | null = null;

export function createBrowserPorts(api: ApiClient = sharedApi): WalkPorts {
  sharedStore ??= createOfflineStore();
  return {
    api,
    store: sharedStore,
    network: browserNetwork,
    fetchPack,
    createAudio: createBrowserAudio,
    createRecorder: () => new WebRecorder(),
    createDemoRecorder: () => new SampleAnswerRecorder(),
    createSensorMotion: () => new WebMotionSource(),
    createSwitchMotion: () => new DemoMotionSource(),
    createWakeLock: createWalkWakeLock,
    onPhoneCall,
    readFix: readBrowserFix,
    now: () => Date.now(),
    createId: createUuid,
    activity: sharedActivityLog(),
  };
}
