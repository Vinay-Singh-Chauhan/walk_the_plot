package com.walktheplot.report.application.port.out;

import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface ReportRepository {

    Optional<StreetReport> find(ReportId id);

    /** Inserts the draft unless its (answer, type) already has a report. */
    void insertDraftIfAbsent(StreetReport draft);

    Map<ProblemType, ReportId> idsForAnswer(AnswerId answerId);

    /**
     * Saves the report if its stored version still equals {@code report.version()}, and returns it
     * with the next version. Throws ReportRuleException(STALE_VERSION) otherwise.
     */
    StreetReport update(StreetReport report);

    /** The walk's reports that are not DELETED, oldest first. */
    List<StreetReport> forWalk(WalkId walkId);

    /** CONFIRMED or FIXED, non-demo reports with a location inside the box, newest first. */
    List<StreetReport> publicWithin(BoundingBox box, int limit);

    /** Deletes drafts never confirmed: created before the cutoff, or whose walk was erased. */
    int deleteAbandonedDrafts(Instant cutoff);
}
