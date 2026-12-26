package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.walk.domain.Answer;
import java.util.List;
import java.util.Objects;

/**
 * What the app gets back for an answer; the same every time for one client answer ID.
 * transcript is null for taps and when speech could not be heard. echoAvailable says an echo line is being made.
 */
public record AnswerResult(AnswerId answerId, ClientAnswerId clientAnswerId, BeatId beatId, Outcome outcome,
                           String transcript, List<FindingResult> findings, ClueKey clueKey, boolean echoAvailable) {

    public record FindingResult(ProblemType type, double confidence, ReportId reportId) {
    }

    public static AnswerResult of(Answer answer) {
        List<FindingResult> findings = answer.findings().stream()
            .filter(f -> answer.reportIds().containsKey(f.type()))
            .map(f -> new FindingResult(f.type(), f.confidence().value(), answer.reportIds().get(f.type())))
            .toList();
        String transcript = answer.transcript() == null ? null : answer.transcript().text();
        return new AnswerResult(answer.id(), answer.clientAnswerId(), answer.beatId(), answer.outcome(),
            Objects.requireNonNullElse(transcript, "").isEmpty() ? null : transcript, findings, answer.clueKey(),
            answer.echoRequested());
    }
}
