package com.walktheplot.report.application.port.in;

import com.walktheplot.shared.domain.ReportId;

/**
 * POST /reports/{id}/complaint: text the walker reads and edits before sharing. Facts come from
 * the confirmed report only; the model may phrase them, and our fixed template is the fallback.
 */
public interface WriteComplaint {

    /** @param languageCode a ComplaintLanguage code from the contract, for example hi or en */
    Complaint write(ReportId id, String rawWalkToken, String languageCode);

    /** @param languageCode the language the text is actually in (en when no template exists for the request) */
    record Complaint(String text, String languageCode, boolean fromTemplate) {
    }
}
