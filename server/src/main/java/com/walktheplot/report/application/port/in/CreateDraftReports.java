package com.walktheplot.report.application.port.in;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.WalkId;
import java.util.List;
import java.util.Map;
import com.walktheplot.shared.domain.ProblemType;

/**
 * Called by the walk module when an answer with findings is accepted, inside the same database
 * transaction. One draft per finding; idempotent per (answerId, type). Returns the report id per type.
 */
public interface CreateDraftReports {
    Map<ProblemType, ReportId> createDrafts(WalkId walkId, AnswerId answerId, boolean demo,
                                            List<Finding> findings, GeoPoint point);
}
