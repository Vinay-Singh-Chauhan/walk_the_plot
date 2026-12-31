import { Capacitor, registerPlugin } from '@capacitor/core';
import { config, type AppConfig } from '../config.ts';

export type IdTokenResult =
  | { readonly status: 'token'; readonly idToken: string }
  | { readonly status: 'cancelled' }
  /** No Google account or no Google Play services on this phone. */
  | { readonly status: 'unavailable' };

/** We draw the button and ask for the token when it is tapped. */
export interface GoogleButton {
  readonly kind: 'button';
  getIdToken(): Promise<IdTokenResult>;
  forget(): Promise<void>;
}

export interface WidgetOptions {
  readonly locale: string;
  readonly onIdToken: (idToken: string) => void;
}

/** On the web Google draws its own button. */
export interface GoogleWidget {
  readonly kind: 'widget';
  /** Rejects when Google's script can't be loaded. */
  draw(parent: HTMLElement, options: WidgetOptions): Promise<void>;
  forget(): Promise<void>;
}

export type GoogleSignIn = GoogleButton | GoogleWidget;

interface GoogleSignInNative {
  signIn(options: { clientId: string }): Promise<{ idToken: string }>;
  signOut(): Promise<void>;
}

const Native = registerPlugin<GoogleSignInNative>('GoogleSignIn');

export class AndroidGoogleSignIn implements GoogleButton {
  readonly kind = 'button';
  private readonly clientId: string;
  private readonly plugin: GoogleSignInNative;

  constructor(clientId: string, plugin: GoogleSignInNative = Native) {
    this.clientId = clientId;
    this.plugin = plugin;
  }

  async getIdToken(): Promise<IdTokenResult> {
    try {
      const { idToken } = await this.plugin.signIn({ clientId: this.clientId });
      return { status: 'token', idToken };
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      if (code === 'CANCELLED') return { status: 'cancelled' };
      if (code === 'UNAVAILABLE') return { status: 'unavailable' };
      throw error;
    }
  }

  forget(): Promise<void> {
    return this.plugin.signOut();
  }
}

/** The part of Google Identity Services we use. */
interface GoogleIdentity {
  initialize(options: { client_id: string; callback: (reply: { credential?: string }) => void }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } };
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client';
/** Google draws its button between 200 and 400 px wide. */
const MAX_WIDTH = 400;

export class WebGoogleSignIn implements GoogleWidget {
  readonly kind = 'widget';
  private readonly clientId: string;
  private loading: Promise<GoogleIdentity> | null = null;
  private onIdToken: (idToken: string) => void = () => undefined;

  constructor(clientId: string) {
    this.clientId = clientId;
  }

  async draw(parent: HTMLElement, { locale, onIdToken }: WidgetOptions): Promise<void> {
    this.onIdToken = onIdToken;
    const google = await this.load();
    parent.replaceChildren();
    google.renderButton(parent, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      width: Math.min(MAX_WIDTH, Math.floor(parent.clientWidth) || MAX_WIDTH),
      locale: locale.replace('-', '_'),
    });
  }

  async forget(): Promise<void> {
    window.google?.accounts?.id?.disableAutoSelect();
  }

  /** Fetched only when the button is about to be shown, so other pages never talk to Google. */
  private load(): Promise<GoogleIdentity> {
    this.loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      script.onload = () => {
        const google = window.google?.accounts?.id;
        if (!google) {
          reject(new Error('Google sign-in did not start'));
          return;
        }
        google.initialize({
          client_id: this.clientId,
          callback: ({ credential }) => {
            if (credential) this.onIdToken(credential);
          },
        });
        resolve(google);
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Google sign-in could not be loaded'));
      };
      document.head.append(script);
    }).catch((error: unknown) => {
      this.loading = null;
      throw error;
    });
    return this.loading;
  }
}

/** For mocks and tests: signs in as a made-up walker without asking Google. */
export class FakeGoogleSignIn implements GoogleButton {
  readonly kind = 'button';
  private readonly result: IdTokenResult;

  constructor(email = 'walker@example.com', result?: IdTokenResult) {
    this.result = result ?? { status: 'token', idToken: `mock.${btoa(JSON.stringify({ email }))}.token` };
  }

  async getIdToken(): Promise<IdTokenResult> {
    return this.result;
  }

  async forget(): Promise<void> {}
}

/** Null while accounts are switched off. */
export function createGoogleSignIn({ googleClientId, useMocks }: AppConfig = config): GoogleSignIn | null {
  if (useMocks) return new FakeGoogleSignIn();
  if (!googleClientId) return null;
  if (Capacitor.getPlatform() === 'web') return new WebGoogleSignIn(googleClientId);
  return Capacitor.isPluginAvailable('GoogleSignIn') ? new AndroidGoogleSignIn(googleClientId) : null;
}
