package com.walktheplot.report.application.port.in;

import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.PublicReport;
import java.util.List;

/** GET /reports?bbox=: confirmed or fixed, non-demo reports in an area. Public, no token. */
public interface ListPublicReports {

    int MAX_REPORTS = 200;

    List<PublicReport> within(BoundingBox box);
}
