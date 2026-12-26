package com.walktheplot.walk.domain;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.AnswerSource;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.Transcript;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * One answer the walk received, accepted or not. Its stored result is what every retry with the same
 * client answer ID gets back. transcript is null for taps, failed speech, and after the 7-day purge.
 */
public record Answer(AnswerId id, ClientAnswerId clientAnswerId, BeatId beatId, AnswerSource source,
                     Outcome outcome, Transcript transcript, List<Finding> findings, ClueKey clueKey,
                     Map<ProblemType, ReportId> reportIds, boolean echoRequested, Instant createdAt) {

    public Answer {
        Objects.requireNonNull(id, "answer id");
        Objects.requireNonNull(clientAnswerId, "client answer id");
        Objects.requireNonNull(beatId, "beat");
        Objects.requireNonNull(source, "source");
        Objects.requireNonNull(outcome, "outcome");
        Objects.requireNonNull(createdAt, "created at");
        findings = List.copyOf(findings == null ? List.of() : findings);
        reportIds = Map.copyOf(reportIds == null ? Map.of() : reportIds);
        if (outcome == Outcome.PROBLEM && (findings.isEmpty() || clueKey == null || clueKey == ClueKey.CLEAR)) {
            throw new IllegalArgumentException("PROBLEM needs findings and a problem clue");
        }
        if (outcome != Outcome.PROBLEM && !findings.isEmpty()) {
            throw new IllegalArgumentException("only PROBLEM has findings");
        }
        if (outcome == Outcome.CLEAR && clueKey != ClueKey.CLEAR) {
            throw new IllegalArgumentException("CLEAR plays the CLEAR clue");
        }
        if (!playsClue(outcome) && clueKey != null) {
            throw new IllegalArgumentException("only PROBLEM and CLEAR play a clue");
        }
        if (echoRequested && !playsClue(outcome)) {
            throw new IllegalArgumentException("echo lines follow PROBLEM and CLEAR only");
        }
    }

    /** PROBLEM and CLEAR play a recorded clue (and may get an echo line); the others do not. */
    public static boolean playsClue(Outcome outcome) {
        return outcome == Outcome.PROBLEM || outcome == Outcome.CLEAR;
    }

    public boolean accepted() {
        return outcome.accepted();
    }

    public Answer withReportIds(Map<ProblemType, ReportId> ids) {
        return new Answer(id, clientAnswerId, beatId, source, outcome, transcript, findings, clueKey, ids,
            echoRequested, createdAt);
    }
}
