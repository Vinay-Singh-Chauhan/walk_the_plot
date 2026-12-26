package com.walktheplot.walk.fakes;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/** Stands in for the report module: one draft per (answer, type), listed back for summaries. */
public class FakeReports implements CreateDraftReports, ListWalkReports {

    public record Draft(WalkId walkId, AnswerId answerId, boolean demo, ProblemType type, GeoPoint point,
                        ReportId id, ReportStatus status) {
    }

    private final List<Draft> drafts = new CopyOnWriteArrayList<>();

    @Override
    public synchronized Map<ProblemType, ReportId> createDrafts(WalkId walkId, AnswerId answerId, boolean demo,
                                                                List<Finding> findings, GeoPoint point) {
        Map<ProblemType, ReportId> ids = new EnumMap<>(ProblemType.class);
        for (Finding finding : findings) {
            ReportId id = drafts.stream()
                .filter(d -> d.answerId().equals(answerId) && d.type() == finding.type())
                .map(Draft::id)
                .findFirst()
                .orElseGet(() -> {
                    ReportId created = ReportId.random();
                    drafts.add(new Draft(walkId, answerId, demo, finding.type(), point, created, ReportStatus.DRAFT));
                    return created;
                });
            ids.put(finding.type(), id);
        }
        return ids;
    }

    @Override
    public List<ReportView> forWalk(WalkId walkId) {
        return drafts.stream()
            .filter(d -> d.walkId().equals(walkId))
            .map(d -> new ReportView(d.id(), d.type(), d.point(), null, d.status(), d.demo(),
                Instant.parse("2026-12-26T18:42:10Z"), 0))
            .toList();
    }

    public void markDeleted(ReportId id) {
        drafts.replaceAll(d -> d.id().equals(id)
            ? new Draft(d.walkId(), d.answerId(), d.demo(), d.type(), d.point(), d.id(), ReportStatus.DELETED)
            : d);
    }

    public List<Draft> drafts() {
        return List.copyOf(drafts);
    }

    public List<Draft> forWalkDrafts(WalkId walkId) {
        return drafts.stream().filter(d -> d.walkId().equals(walkId)).toList();
    }
}
