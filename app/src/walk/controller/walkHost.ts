import type { SuspectId } from '../../accusation/index.ts';
import type { ClueKey } from '../state/index.ts';
import type { WalkPorts } from './ports.ts';
import type { WalkAccess, WalkActions, WalkEndInfo, WalkView } from './types.ts';
import { INITIAL_VIEW, WalkController, type WalkControllerOptions } from './walkController.ts';

/**
 * Ties a controller's life to its subscribers, so an unmount releases everything
 * and StrictMode's second mount gets a fresh controller.
 */
export class WalkHost {
  readonly walkId: string;
  readonly actions: WalkActions;
  private options: WalkControllerOptions;
  private readonly createPorts: () => WalkPorts;
  private controller: WalkController | null = null;
  private subscribers = 0;

  constructor(options: WalkControllerOptions, createPorts: () => WalkPorts) {
    this.walkId = options.session.walkId;
    this.options = options;
    this.createPorts = createPorts;
    this.actions = {
      start: () => this.controller?.start(),
      pause: () => this.controller?.pause(),
      resume: () => this.controller?.resume(),
      end: () => this.controller?.end(),
      setWalking: (walking: boolean) => this.controller?.setWalking(walking),
      submitTap: (choice: ClueKey) => this.controller?.submitTap(choice),
      finishSpeaking: () => this.controller?.finishSpeaking(),
      useTapInstead: () => this.controller?.useTapInstead(),
      continueAfterClue: () => this.controller?.continueAfterClue(),
      accuse: (suspect: SuspectId) => this.controller?.accuse(suspect),
      retry: () => this.controller?.retry(),
    };
  }

  getView = (): WalkView => this.controller?.getView() ?? INITIAL_VIEW;

  subscribe = (listener: () => void): (() => void) => {
    const controller = this.controller ?? this.open();
    this.subscribers += 1;
    const unsubscribe = controller.subscribe(listener);
    return () => {
      unsubscribe();
      this.subscribers -= 1;
      if (this.subscribers > 0) return;
      this.controller = null;
      controller.dispose();
    };
  };

  update(access: WalkAccess, onEnded: (info: WalkEndInfo) => void): void {
    this.options = { ...this.options, access, onEnded };
    this.controller?.setAccess(access);
  }

  private open(): WalkController {
    const controller = new WalkController(
      {
        ...this.options,
        onEnded: (info) => {
          this.options.onEnded(info);
        },
      },
      this.createPorts(),
    );
    this.controller = controller;
    void controller.load();
    return controller;
  }
}
