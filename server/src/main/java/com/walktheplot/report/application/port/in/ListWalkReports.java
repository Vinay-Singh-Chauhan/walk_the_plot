package com.walktheplot.report.application.port.in;

import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.util.List;

/** Reports of one walk for its summary (excluding DELETED). */
public interface ListWalkReports {
    List<ReportView> forWalk(WalkId walkId);

    record ReportView(ReportId id, ProblemType type, GeoPoint point, String note, ReportStatus status,
                      boolean demo, Instant createdAt, long version) {
    }
}
