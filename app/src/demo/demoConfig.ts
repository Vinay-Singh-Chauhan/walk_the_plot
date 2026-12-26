import type { AnswerResult, ClueKey, Outcome, ProblemType } from '../api/client.ts';

export interface DemoStreet {
  readonly lat: number;
  readonly lng: number;
  readonly accuracyM: number;
  readonly labelKey: string;
}

/** Neutral sample street coordinates and i18n label key for desk mode. */
export const DEFAULT_DEMO_STREET: DemoStreet = {
  lat: 28.6139,
  lng: 77.209,
  accuracyM: 12,
  labelKey: 'demo.sampleStreet',
};

export const DEFAULT_DEMO_PACK_SLUG = 'gayab-ghanti-demo';

/** Builds the URL for a versioned demo story pack JSON. */
export function demoPackUrl(packSlug: string = DEFAULT_DEMO_PACK_SLUG, version = 1): string {
  const trimmed = packSlug.trim();
  if (!trimmed) {
    throw new RangeError('packSlug must not be empty');
  }
  if (!Number.isInteger(version) || version < 1) {
    throw new RangeError('version must be a positive integer');
  }
  return `/packs/${encodeURIComponent(trimmed)}/v${version}/pack.json`;
}

export type DemoScenarioId = 'POTHOLE' | 'GARBAGE' | 'STREETLIGHT' | 'CLEAR' | 'MULTI';

export interface DemoScenarioFinding {
  readonly type: ProblemType;
  readonly confidence: number;
}

export interface DemoScenario {
  readonly id: DemoScenarioId;
  readonly labelKey: string;
  readonly transcriptKey: string;
  readonly outcome: Extract<Outcome, 'PROBLEM' | 'CLEAR'>;
  readonly clueKey: ClueKey;
  readonly findings: readonly DemoScenarioFinding[];
}

export type DemoTranscriptMap = Partial<Record<DemoScenarioId, string>>;
export type DemoTranscriptsByLanguage = Readonly<Record<string, DemoTranscriptMap>>;

/**
 * Language-agnostic sample answer scenarios for the desk demo.
 * Display labels and spoken sample transcripts are supplied by the caller
 * via i18n keys or `transcriptsByLanguage`.
 */
export const DEFAULT_DEMO_SCENARIOS: Readonly<Record<DemoScenarioId, DemoScenario>> = {
  POTHOLE: {
    id: 'POTHOLE',
    labelKey: 'demo.scenario.pothole',
    transcriptKey: 'demo.transcript.pothole',
    outcome: 'PROBLEM',
    clueKey: 'POTHOLE',
    findings: [{ type: 'POTHOLE', confidence: 0.94 }],
  },
  GARBAGE: {
    id: 'GARBAGE',
    labelKey: 'demo.scenario.garbage',
    transcriptKey: 'demo.transcript.garbage',
    outcome: 'PROBLEM',
    clueKey: 'GARBAGE',
    findings: [{ type: 'GARBAGE', confidence: 0.92 }],
  },
  STREETLIGHT: {
    id: 'STREETLIGHT',
    labelKey: 'demo.scenario.streetlight',
    transcriptKey: 'demo.transcript.streetlight',
    outcome: 'PROBLEM',
    clueKey: 'STREETLIGHT',
    findings: [{ type: 'STREETLIGHT', confidence: 0.91 }],
  },
  CLEAR: {
    id: 'CLEAR',
    labelKey: 'demo.scenario.clear',
    transcriptKey: 'demo.transcript.clear',
    outcome: 'CLEAR',
    clueKey: 'CLEAR',
    findings: [],
  },
  MULTI: {
    id: 'MULTI',
    labelKey: 'demo.scenario.multi',
    transcriptKey: 'demo.transcript.multi',
    outcome: 'PROBLEM',
    clueKey: 'POTHOLE',
    findings: [
      { type: 'POTHOLE', confidence: 0.94 },
      { type: 'STREETLIGHT', confidence: 0.91 },
    ],
  },
};

export function resolveSampleTranscript(
  scenarioId: DemoScenarioId,
  language: string,
  transcriptsByLanguage?: DemoTranscriptsByLanguage,
): string | null {
  const byLang = transcriptsByLanguage?.[language];
  const transcript = byLang?.[scenarioId];
  return typeof transcript === 'string' && transcript.trim().length > 0 ? transcript : null;
}

export interface BuildDemoAnswerOptions {
  readonly answerId: string;
  readonly clientAnswerId: string;
  readonly beatId: string;
  readonly language?: string;
  readonly transcript?: string | null;
  readonly transcriptsByLanguage?: DemoTranscriptsByLanguage;
  readonly reportIdFactory?: (index: number, type: ProblemType) => string;
}

/** Creates an AnswerResult for a configured desk-demo scenario. */
export function buildDemoAnswerResult(scenarioId: DemoScenarioId, options: BuildDemoAnswerOptions): AnswerResult {
  const scenario = DEFAULT_DEMO_SCENARIOS[scenarioId];
  const reportIdFactory =
    options.reportIdFactory ?? ((index) => `demo-report-${scenarioId.toLowerCase()}-${index + 1}`);

  let transcript: string | null = null;
  if (typeof options.transcript === 'string' && options.transcript.trim().length > 0) {
    transcript = options.transcript;
  } else if (options.language) {
    transcript = resolveSampleTranscript(scenarioId, options.language, options.transcriptsByLanguage);
  }

  return {
    answerId: options.answerId,
    clientAnswerId: options.clientAnswerId,
    beatId: options.beatId,
    outcome: scenario.outcome,
    transcript,
    findings: scenario.findings.map((finding, index) => ({
      type: finding.type,
      confidence: finding.confidence,
      reportId: reportIdFactory(index, finding.type),
    })),
    clueKey: scenario.clueKey,
    echoAudioUrl: null,
  };
}
