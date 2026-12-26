package com.walktheplot.report.fakes;

import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.ReportRuleException;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Same behaviour as JdbcReportRepository, in memory, for use-case tests. */
public class InMemoryReportRepository implements ReportRepository {

    private final Map<ReportId, StreetReport> rows = new LinkedHashMap<>();

    @Override
    public Optional<StreetReport> find(ReportId id) {
        return Optional.ofNullable(rows.get(id)).map(InMemoryReportRepository::copy);
    }

    @Override
    public void insertDraftIfAbsent(StreetReport draft) {
        boolean exists = rows.values().stream().anyMatch(r -> r.answerId().equals(draft.answerId())
            && draft.answerId().isPresent() && r.type() == draft.type());
        if (!exists) {
            rows.put(draft.id(), copy(draft));
        }
    }

    @Override
    public Map<ProblemType, ReportId> idsForAnswer(AnswerId answerId) {
        Map<ProblemType, ReportId> ids = new EnumMap<>(ProblemType.class);
        rows.values().stream().filter(r -> r.answerId().equals(Optional.of(answerId)))
            .forEach(r -> ids.put(r.type(), r.id()));
        return ids;
    }

    @Override
    public StreetReport update(StreetReport report) {
        StreetReport stored = rows.get(report.id());
        if (stored == null || stored.version() != report.version()) {
            throw new ReportRuleException(ReportRuleException.Reason.STALE_VERSION, "stale");
        }
        StreetReport next = StreetReport.restore(report.id(), report.walkId().orElse(null),
            report.answerId().orElse(null), report.demo(), report.type(), report.point(), report.note(),
            report.status(), report.createdAt(), report.version() + 1);
        rows.put(report.id(), next);
        return copy(next);
    }

    @Override
    public List<StreetReport> forWalk(WalkId walkId) {
        return rows.values().stream()
            .filter(r -> r.walkId().equals(Optional.of(walkId)) && r.status() != ReportStatus.DELETED)
            .map(InMemoryReportRepository::copy).toList();
    }

    /** Deliberately leaky: returns every report in the box, so the service's own filter is tested. */
    @Override
    public List<StreetReport> publicWithin(BoundingBox box, int limit) {
        return rows.values().stream()
            .sorted(Comparator.comparing(StreetReport::createdAt).reversed())
            .map(InMemoryReportRepository::copy).limit(limit + 50L).toList();
    }

    @Override
    public int deleteAbandonedDrafts(Instant cutoff) {
        int before = rows.size();
        rows.values().removeIf(r -> r.status() == ReportStatus.DRAFT
            && (r.walkId().isEmpty() || r.createdAt().isBefore(cutoff)));
        return before - rows.size();
    }

    public void put(StreetReport report) {
        rows.put(report.id(), copy(report));
    }

    public int size() {
        return rows.size();
    }

    private static StreetReport copy(StreetReport r) {
        return StreetReport.restore(r.id(), r.walkId().orElse(null), r.answerId().orElse(null), r.demo(), r.type(),
            r.point(), r.note(), r.status(), r.createdAt(), r.version());
    }
}
