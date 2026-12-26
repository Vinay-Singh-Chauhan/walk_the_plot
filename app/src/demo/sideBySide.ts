import type { AnswerResult, ClueKey, Outcome, ProblemType } from '../api/client.ts';

export interface SideBySideReportDraft {
  readonly reportId: string;
  readonly type: ProblemType;
  readonly confidence: number;
  readonly isDemo: true;
}

export interface SideBySideClue {
  readonly key: ClueKey | null;
  readonly hasClue: boolean;
}

export interface SideBySideComparison {
  readonly outcome: Outcome;
  readonly transcript: string | null;
  readonly transcriptFromFallback: boolean;
  readonly clue: SideBySideClue;
  readonly reports: readonly SideBySideReportDraft[];
  readonly needsTap: boolean;
  readonly isClear: boolean;
  readonly isDemo: true;
}

function normalizeText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Maps an AnswerResult into the structured payload rendered by the D3
 * side-by-side card: transcript + story clue + demo report draft(s).
 */
export function buildSideBySideComparison(
  result: AnswerResult,
  transcriptFallback?: string | null,
): SideBySideComparison {
  const resultTranscript = normalizeText(result.transcript);
  const fallbackTranscript = normalizeText(transcriptFallback);
  const transcriptFromFallback = resultTranscript === null && fallbackTranscript !== null;

  return {
    outcome: result.outcome,
    transcript: resultTranscript ?? fallbackTranscript,
    transcriptFromFallback,
    clue: {
      key: result.clueKey,
      hasClue: result.clueKey !== null,
    },
    reports: result.findings.map((finding) => ({
      reportId: finding.reportId,
      type: finding.type,
      confidence: finding.confidence,
      isDemo: true,
    })),
    needsTap: result.outcome === 'NEEDS_TAP' || result.outcome === 'UNCLEAR',
    isClear: result.outcome === 'CLEAR',
    isDemo: true,
  };
}
