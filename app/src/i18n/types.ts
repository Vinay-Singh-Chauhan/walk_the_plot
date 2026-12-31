import type { components } from '../api/schema.d.ts';
import type { CaseId } from '../cases/cases.ts';
import type { HabitsCopy } from './locales/habits.en.ts';

export type ProblemType = components['schemas']['ProblemType'];
export type ClueKey = components['schemas']['ClueKey'];
export type Outcome = components['schemas']['Outcome'];
export type ReportStatus = components['schemas']['ReportStatus'];
export type ComplaintLanguage = components['schemas']['ComplaintLanguage'];

/** The languages Tara speaks. Codes are Sarvam's, so Odia is `od`. */
export type SupportedLocale = 'en' | 'hi' | 'bn' | 'gu' | 'kn' | 'ml' | 'mr' | 'od' | 'pa' | 'ta' | 'te';

export type TextDirection = 'ltr' | 'rtl';

export interface LocaleMeta<TCode extends string = SupportedLocale> {
  readonly code: TCode;
  readonly bcp47: string;
  readonly nativeName: string;
  readonly englishName: string;
  /** True until a native speaker has approved the text and the clips. */
  readonly beta: boolean;
  readonly packSlug: string;
  readonly direction: TextDirection;
}

export interface LocalePack<TCode extends string = string> {
  readonly meta: LocaleMeta<TCode>;
  readonly catalog: MessageCatalog;
}

export interface PermissionItemCopy {
  readonly title: string;
  readonly reason: string;
  readonly allow: string;
  readonly fallback: string;
}

export interface TapChoiceCopy {
  readonly label: string;
  readonly shortLabel: string;
  readonly hint: string;
}

export interface CaseCopy {
  readonly title: string;
  readonly hook: string;
  /** Shown only after the case is solved. */
  readonly reveal: string;
  readonly closing: string;
}

export interface MessageCatalog {
  readonly common: {
    readonly appName: string;
    readonly tagline: string;
    readonly brandSubtitle: string;
    readonly ok: string;
    readonly cancel: string;
    readonly close: string;
    readonly back: string;
    readonly next: string;
    readonly retry: string;
    readonly done: string;
    readonly continue: string;
    readonly save: string;
    readonly delete: string;
    readonly edit: string;
    readonly confirm: string;
    readonly copy: string;
    readonly copied: string;
    readonly share: string;
    readonly loading: string;
    readonly optional: string;
    readonly required: string;
    readonly or: string;
    readonly stepCount: string;
    readonly distanceMeters: string;
    readonly durationMinutes: string;
    readonly reportedByWalker: string;
    readonly caseLabel: string;
    readonly languageLabel: string;
    readonly switchLanguage: string;
  };
  readonly theme: {
    readonly label: string;
    readonly title: string;
    readonly open: string;
    readonly morning: string;
    readonly morningHint: string;
    readonly dusk: string;
    readonly duskHint: string;
    readonly predawn: string;
    readonly predawnHint: string;
    readonly comic: string;
    readonly comicHint: string;
  };
  readonly caseList: {
    readonly title: string;
    readonly open: string;
    readonly number: string;
    readonly solved: string;
    readonly locked: string;
    readonly nextOpen: string;
    readonly startNext: string;
    readonly allSolved: string;
  };
  readonly languages: {
    readonly title: string;
    readonly subtitle: string;
    readonly open: string;
    readonly beta: string;
    readonly betaHint: string;
  };
  readonly cases: Readonly<Record<CaseId, CaseCopy>>;
  readonly welcome: {
    readonly eyebrow: string;
    readonly title: string;
    readonly subtitle: string;
    readonly promise: string;
    readonly startWalking: string;
    readonly tryAtDesk: string;
    readonly resumeTitle: string;
    readonly resumeBody: string;
    readonly resumeAction: string;
    readonly startFresh: string;
    readonly installHint: string;
    readonly webNote: string;
    readonly privacyNote: string;
    readonly safetyPreview: string;
    readonly consent: string;
  };
  readonly permissions: {
    readonly title: string;
    readonly subtitle: string;
    readonly allowAll: string;
    readonly continueWithout: string;
    readonly granted: string;
    readonly denied: string;
    readonly pending: string;
    readonly askAction: string;
    readonly skipAction: string;
    readonly motion: PermissionItemCopy;
    readonly microphone: PermissionItemCopy;
    readonly location: PermissionItemCopy;
    readonly iosMotionHint: string;
    readonly settingsHint: string;
    readonly readyToWalk: string;
  };
  readonly safety: {
    readonly eyebrow: string;
    readonly title: string;
    readonly motto: string;
    readonly checklist: {
      readonly earbuds: string;
      readonly eyesUp: string;
      readonly familiarRoute: string;
      readonly noEmergency: string;
      readonly noSensitive: string;
    };
    readonly acknowledgement: string;
    readonly confirmAction: string;
    readonly backAction: string;
    readonly stopReminder: string;
  };
  readonly walk: {
    readonly title: string;
    readonly subtitle: string;
    readonly statusReady: string;
    readonly statusPlaying: string;
    readonly statusAsking: string;
    readonly statusListening: string;
    readonly statusThinking: string;
    readonly statusTap: string;
    readonly statusStopped: string;
    readonly statusPaused: string;
    readonly statusEnding: string;
    readonly captionsLabel: string;
    readonly beatProgress: string;
    readonly stepsLabel: string;
    readonly stepsValue: string;
    readonly activeTimeLabel: string;
    readonly activeTimeValue: string;
    readonly cluesFound: string;
    readonly draftsCount: string;
    readonly controls: {
      readonly pause: string;
      readonly resume: string;
      readonly end: string;
      readonly mute: string;
      readonly unmute: string;
      readonly walkSwitch: string;
      readonly stopSwitch: string;
      readonly replay: string;
    };
    readonly wakeLockActive: string;
    readonly screenOffWorks: string;
    readonly wakeLockUnavailable: string;
    readonly endConfirmTitle: string;
    readonly endConfirmBody: string;
    readonly endConfirmAction: string;
    readonly keepWalking: string;
    readonly standingAllowed: string;
    readonly taraLabel: string;
    readonly switchHint: string;
  };
  readonly listening: {
    readonly title: string;
    readonly speakNow: string;
    readonly hint: string;
    readonly timerRemaining: string;
    readonly maxDuration: string;
    readonly tapToFinish: string;
    readonly cancelToTap: string;
    readonly micActive: string;
    readonly sampleStatus: string;
    readonly sampleHint: string;
    readonly noSpeechYet: string;
    readonly retryTitle: string;
    readonly retryHint: string;
    readonly voiceLimitReached: string;
    readonly scriptGlyphsLabel: string;
  };
  readonly thinking: {
    readonly title: string;
    readonly subtitle: string;
    readonly savingReport: string;
    readonly pickingClue: string;
    readonly slowNotice: string;
    readonly switchToTap: string;
    readonly filler1: string;
    readonly filler2: string;
    readonly filler3: string;
    readonly filler4: string;
  };
  readonly tapAnswer: {
    readonly title: string;
    readonly subtitle: string;
    readonly fallbackReasonUnclear: string;
    readonly fallbackReasonTimeout: string;
    readonly fallbackReasonDenied: string;
    readonly fallbackReasonOffline: string;
    readonly fallbackReasonCap: string;
    readonly skipVoiceHint: string;
    readonly confirmHint: string;
    readonly choices: Readonly<Record<ClueKey, TapChoiceCopy>>;
  };
  readonly clueFound: {
    readonly eyebrow: string;
    readonly title: string;
    readonly addedToNotebook: string;
    readonly problemLabel: string;
    readonly typeValue: string;
    readonly multipleSaved: string;
    readonly noReportCreated: string;
    readonly savedLocally: string;
    readonly nextBeatHint: string;
    readonly continueAction: string;
    readonly notebookLabel: string;
  };
  readonly stopped: {
    readonly eyebrow: string;
    readonly title: string;
    readonly prompt: string;
    readonly subtitle: string;
    readonly resumeHint: string;
    readonly resumeAction: string;
    readonly pauseAction: string;
    readonly keepWaiting: string;
    readonly noRushNote: string;
  };
  readonly paused: {
    readonly title: string;
    readonly subtitle: string;
    readonly interruptedByCall: string;
    readonly resumeAction: string;
    readonly endAction: string;
    readonly progressSaved: string;
    readonly stepsSoFar: string;
  };
  readonly caseClosed: {
    readonly eyebrow: string;
    readonly stats: {
      readonly steps: string;
      readonly activeTime: string;
      readonly clues: string;
      readonly drafts: string;
    };
    readonly nextCaseTitle: string;
    readonly reviewReportsAction: string;
    readonly openMapAction: string;
    readonly walkAgainAction: string;
    readonly shareWalkAction: string;
    readonly handoffTitle: string;
    readonly handoffSubtitle: string;
    readonly handoffCreate: string;
    readonly handoffExpiry: string;
    readonly travelledStreetLabel: string;
  };
  readonly review: {
    readonly title: string;
    readonly subtitle: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly privateNotice: string;
    readonly confirmAllNotice: string;
    readonly cardTitle: string;
    readonly confirmedCardTitle: string;
    readonly confirmBeforeComplaint: string;
    readonly typeLabel: string;
    readonly locationLabel: string;
    readonly accuracyValue: string;
    readonly lowAccuracyWarning: string;
    readonly missingLocationWarning: string;
    readonly movePinAction: string;
    readonly movePinDone: string;
    readonly movePinHint: string;
    readonly noteLabel: string;
    readonly notePlaceholder: string;
    readonly editAction: string;
    readonly confirmAction: string;
    readonly confirmedBadge: string;
    readonly deleteAction: string;
    readonly deleteConfirmTitle: string;
    readonly deleteConfirmBody: string;
    readonly deleteConfirmAction: string;
    readonly keepDraft: string;
    readonly demoBadge: string;
    readonly openComplaintAction: string;
    readonly openMapAction: string;
    readonly saving: string;
    readonly saveError: string;
    readonly conflictError: string;
    readonly confirmedCount: string;
    readonly draftCount: string;
    readonly reportedOn: string;
  };
  readonly complaint: {
    readonly title: string;
    readonly subtitle: string;
    readonly languageLabel: string;
    readonly generateAction: string;
    readonly generating: string;
    readonly regenerateAction: string;
    readonly copyAction: string;
    readonly copiedMessage: string;
    readonly shareAction: string;
    readonly shareTitle: string;
    readonly shareFailed: string;
    readonly editHint: string;
    readonly factsOnlyNotice: string;
    readonly templateFallbackNotice: string;
    readonly emptyState: string;
    readonly errorState: string;
    readonly inspectRequestNote: string;
    readonly closeAction: string;
  };
  readonly map: {
    readonly title: string;
    readonly subtitle: string;
    readonly loading: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly errorTitle: string;
    readonly errorBody: string;
    readonly retryAction: string;
    readonly legendConfirmed: string;
    readonly legendFixed: string;
    readonly reportedByWalker: string;
    readonly reportedDate: string;
    readonly reportType: string;
    readonly shareReportAction: string;
    readonly demoExcludedNote: string;
    readonly locateMeAction: string;
    readonly zoomIn: string;
    readonly zoomOut: string;
    readonly privacyNotice: string;
    readonly countLabel: string;
    readonly backToWalk: string;
    readonly filterAll: string;
  };
  readonly demo: {
    readonly eyebrow: string;
    readonly title: string;
    readonly subtitle: string;
    readonly banner: string;
    readonly durationNote: string;
    readonly walkSwitchLabel: string;
    readonly stopSwitchLabel: string;
    readonly switchHint: string;
    readonly walkingState: string;
    readonly stoppedState: string;
    readonly sampleStreetLabel: string;
    readonly sampleStreetName: string;
    readonly sampleVoiceAction: string;
    readonly sampleVoiceLabel: string;
    readonly sampleTranscriptLabel: string;
    readonly sideBySideTitle: string;
    readonly transcriptColumn: string;
    readonly clueColumn: string;
    readonly reportColumn: string;
    readonly noReportValue: string;
    readonly demoReportLabel: string;
    readonly notOnPublicMap: string;
    readonly startDemoAction: string;
    readonly restartDemoAction: string;
    readonly exitDemoAction: string;
    readonly qrTitle: string;
    readonly qrSubtitle: string;
    readonly qrAlt: string;
    readonly qrCopyLink: string;
  };
  readonly download: {
    readonly title: string;
    readonly subtitle: string;
    readonly androidHeading: string;
    readonly androidBody: string;
    readonly androidAction: string;
    readonly androidMeta: string;
    readonly webHeading: string;
    readonly webBody: string;
    readonly iosHeading: string;
    readonly iosBody: string;
    readonly addToHomeHint: string;
    readonly checksumHint: string;
    readonly backAction: string;
    readonly unavailable: string;
  };
  readonly testers: {
    readonly heading: string;
    readonly body: string;
    readonly joinStep: string;
    readonly joinLink: string;
    readonly testStep: string;
    readonly testLink: string;
    readonly installStep: string;
    readonly installLink: string;
    readonly note: string;
    readonly privacyLink: string;
  };
  readonly errors: {
    readonly generic: string;
    readonly network: string;
    readonly timeout: string;
    readonly speechUnclear: string;
    readonly speechTimeout: string;
    readonly speechFailed: string;
    readonly micDenied: string;
    readonly motionDenied: string;
    readonly locationDenied: string;
    readonly locationUnavailable: string;
    readonly locationInaccurate: string;
    readonly rateLimited: string;
    readonly storyLanguageUnavailable: string;
    readonly dailyCapReached: string;
    readonly packLoadFailed: string;
    readonly audioLoadFailed: string;
    readonly walkNotFound: string;
    readonly walkExpired: string;
    readonly conflict: string;
    readonly caseUnavailable: string;
    readonly unauthorized: string;
    readonly payloadTooLarge: string;
    readonly unsupportedAudio: string;
    readonly storageFull: string;
    readonly clipboardFailed: string;
    readonly handoffExpired: string;
    readonly handoffFailed: string;
    readonly wakeLockDenied: string;
  };
  readonly offline: {
    readonly bannerTitle: string;
    readonly bannerBody: string;
    readonly playingCached: string;
    readonly usingTapsOnly: string;
    readonly queuedCount: string;
    readonly syncing: string;
    readonly syncedAll: string;
    readonly syncFailed: string;
    readonly retrySync: string;
    readonly backOnline: string;
    readonly resumeAvailable: string;
    readonly packCached: string;
    readonly packNotCached: string;
  };
  readonly clues: {
    readonly eyebrow: string;
    readonly label: Readonly<Record<ClueKey, string>>;
    readonly lines: Readonly<Record<ClueKey, string>>;
    readonly outcomeLabel: Readonly<Record<Outcome, string>>;
    readonly problemTypeLabel: Readonly<Record<ProblemType, string>>;
    readonly notebookEmpty: string;
    readonly multipleIntro: string;
  };
  readonly reportStatus: Readonly<Record<ReportStatus, string>>;
  readonly habits: HabitsCopy;
}

type DotJoin<K extends string, P extends string> = `${K}.${P}`;

type NestedStringPath<T> = {
  [K in keyof T & string]: T[K] extends string ? K : T[K] extends object ? DotJoin<K, NestedStringPath<T[K]>> : never;
}[keyof T & string];

/** Strict dot-path union of every translatable string inside MessageCatalog. */
export type MessageKey = NestedStringPath<MessageCatalog>;

export type TranslationParamValue = string | number;
export type TranslationParams = Readonly<Record<string, TranslationParamValue>>;

export type Translator = {
  (key: MessageKey, params?: TranslationParams): string;
  readonly locale: string;
  readonly meta: LocaleMeta<string>;
  readonly catalog: MessageCatalog;
};
