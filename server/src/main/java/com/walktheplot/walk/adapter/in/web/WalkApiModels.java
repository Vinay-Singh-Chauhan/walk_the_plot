package com.walktheplot.walk.adapter.in.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.walk.application.AnswerResult;
import com.walktheplot.walk.application.StartWalk;
import com.walktheplot.walk.application.WalkSummary;
import java.util.List;

/** Request and response bodies of the walk endpoints, shaped exactly like contracts/openapi.yaml. */
final class WalkApiModels {

    private WalkApiModels() {
    }

    /** WalkStartRequest. Everything is optional: the default language and the first case apply. */
    record StartWalkRequest(Boolean demo, String language, @JsonProperty("case") String caseId) {
    }

    /** TapAnswer. Plain strings, checked by hand so every bad value is a 400 with a clear code. */
    record TapAnswerRequest(String clientAnswerId, String beatId, String choice, Double lat, Double lng,
                            Double accuracyM) {
        @Override
        public String toString() {
            return "TapAnswerRequest[" + beatId + ", " + choice + "]";
        }
    }

    record FinishRequest(Long steps, Long activeSeconds) {
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record WalkStartResponse(String walkId, String token, String packUrl, String packId, int packVersion,
                             @JsonProperty("isDemo") boolean isDemo, String language) {
        static WalkStartResponse of(StartWalk.StartedWalk walk) {
            return new WalkStartResponse(walk.walkId().toString(), walk.token(), walk.packUrl(), walk.packId(),
                walk.packVersion(), walk.demo(), walk.language().tag());
        }

        @Override
        public String toString() {
            return "WalkStartResponse[" + walkId + ", token=redacted]";
        }
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record FindingResponse(ProblemType type, double confidence, String reportId) {
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record AnswerResultResponse(String answerId, String clientAnswerId, String beatId, Outcome outcome,
                                String transcript, List<FindingResponse> findings, ClueKey clueKey,
                                String echoAudioUrl) {
        static AnswerResultResponse of(String walkId, AnswerResult result) {
            List<FindingResponse> findings = result.findings().stream()
                .map(f -> new FindingResponse(f.type(), f.confidence(), f.reportId().toString()))
                .toList();
            String echo = result.echoAvailable()
                ? "/api/v1/walks/" + walkId + "/answers/" + result.answerId() + "/echo"
                : null;
            return new AnswerResultResponse(result.answerId().toString(), result.clientAnswerId().toString(),
                result.beatId().value(), result.outcome(), result.transcript(), findings, result.clueKey(), echo);
        }

        @Override
        public String toString() {
            return "AnswerResultResponse[" + answerId + ", " + outcome + "]";
        }
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record ClueResponse(String beatId, ClueKey clueKey) {
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record ReportResponse(String id, ProblemType type, Double lat, Double lng, Double accuracyM, String note,
                          ReportStatus status, @JsonProperty("isDemo") boolean isDemo, String createdAt,
                          long version) {
        static ReportResponse of(ListWalkReports.ReportView report) {
            var point = report.point();
            return new ReportResponse(report.id().toString(), report.type(), point == null ? null : point.lat(),
                point == null ? null : point.lng(),
                point == null || point.accuracyM() == null ? null : point.accuracyM().doubleValue(), report.note(),
                report.status(), report.demo(), report.createdAt().toString(), report.version());
        }
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    record SummaryResponse(String walkId, int steps, int activeSeconds, List<ClueResponse> clues,
                           List<ReportResponse> reports) {
        static SummaryResponse of(WalkSummary summary) {
            return new SummaryResponse(summary.walkId().toString(), summary.steps(), summary.activeSeconds(),
                summary.clues().stream().map(c -> new ClueResponse(c.beatId().value(), c.clueKey())).toList(),
                summary.reports().stream().map(ReportResponse::of).toList());
        }
    }
}
