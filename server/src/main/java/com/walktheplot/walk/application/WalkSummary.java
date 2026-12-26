package com.walktheplot.walk.application;

import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.Walk;
import java.util.Comparator;
import java.util.List;
import java.util.function.ToIntFunction;

/** Steps, clues in story order and the walk's reports that are not deleted. */
public record WalkSummary(WalkId walkId, int steps, int activeSeconds, List<Clue> clues,
                          List<ListWalkReports.ReportView> reports) {

    public record Clue(BeatId beatId, ClueKey clueKey) {
    }

    /** Builds summaries; shared by FinishWalk and GetWalkSummary. */
    public static final class Builder {
        private final ContentCatalog catalog;
        private final ListWalkReports reports;

        public Builder(ContentCatalog catalog, ListWalkReports reports) {
            this.catalog = catalog;
            this.reports = reports;
        }

        public WalkSummary build(Walk walk) {
            ToIntFunction<Answer> order = catalog.find(walk.packId(), walk.packVersion())
                .<ToIntFunction<Answer>>map(pack -> answer -> pack.storyOrder(answer.beatId()))
                .orElse(answer -> 0);
            List<Clue> clues = walk.acceptedAnswers().stream()
                .filter(answer -> answer.clueKey() != null)
                .sorted(Comparator.comparingInt(order).thenComparing(Answer::createdAt))
                .map(answer -> new Clue(answer.beatId(), answer.clueKey()))
                .toList();
            List<ListWalkReports.ReportView> visible = reports.forWalk(walk.id()).stream()
                .filter(report -> report.status() != ReportStatus.DELETED)
                .toList();
            return new WalkSummary(walk.id(), walk.steps().value(), walk.activeSeconds(), clues, visible);
        }
    }
}
