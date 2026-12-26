package com.walktheplot.report.application.port.in;

import com.walktheplot.report.application.port.in.ListWalkReports.ReportView;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;

/** PATCH /reports/{id}: edit type, move the pin, change the note, confirm or delete. Walker only. */
public interface EditReport {

    ReportView edit(ReportId id, String rawWalkToken, Changes changes);

    /**
     * Requested changes; null means "leave as is". The note is cleared only when {@code noteGiven}
     * is true and {@code note} is null. {@code status} is null, CONFIRMED or DELETED.
     */
    record Changes(long version, ProblemType type, Double lat, Double lng, boolean noteGiven, String note,
                   ReportStatus status) {
        public Changes {
            if (version < 0) {
                throw new IllegalArgumentException("version must be zero or more");
            }
            if ((lat == null) != (lng == null)) {
                throw new IllegalArgumentException("lat and lng go together");
            }
            if (status != null && status != ReportStatus.CONFIRMED && status != ReportStatus.DELETED) {
                throw new IllegalArgumentException("status may only become CONFIRMED or DELETED");
            }
            if (!noteGiven && note != null) {
                throw new IllegalArgumentException("note given without noteGiven");
            }
        }
    }
}
