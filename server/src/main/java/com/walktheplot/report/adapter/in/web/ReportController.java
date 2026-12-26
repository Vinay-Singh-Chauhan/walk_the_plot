package com.walktheplot.report.adapter.in.web;

import com.walktheplot.report.application.port.in.EditReport;
import com.walktheplot.report.application.port.in.ListPublicReports;
import com.walktheplot.report.application.port.in.WriteComplaint;
import com.walktheplot.report.domain.BoundingBox;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Translates HTTP for the report use cases. The walk token travels only in X-Walk-Token. */
@RestController
@RequestMapping(path = "/api/v1/reports", produces = MediaType.APPLICATION_JSON_VALUE)
public class ReportController {

    static final String WALK_TOKEN = "X-Walk-Token";

    private final EditReport editReport;
    private final WriteComplaint writeComplaint;
    private final ListPublicReports publicReports;

    public ReportController(EditReport editReport, WriteComplaint writeComplaint, ListPublicReports publicReports) {
        this.editReport = editReport;
        this.writeComplaint = writeComplaint;
        this.publicReports = publicReports;
    }

    @PatchMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ReportJson.Report> patch(@PathVariable("id") String id,
                                                   @RequestHeader(name = WALK_TOKEN, required = false) String token,
                                                   @RequestBody Map<String, Object> body) {
        var reportId = ReportRequests.reportId(id);
        var changes = ReportRequests.patch(body);
        var view = editReport.edit(reportId, token, changes);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ReportJson.Report.of(view));
    }

    @PostMapping(path = "/{id}/complaint", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ReportJson.Complaint> complaint(@PathVariable("id") String id,
                                                          @RequestHeader(name = WALK_TOKEN, required = false) String token,
                                                          @RequestBody Map<String, Object> body) {
        var reportId = ReportRequests.reportId(id);
        var language = ReportRequests.complaintLanguage(body);
        var complaint = writeComplaint.write(reportId, token, language);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new ReportJson.Complaint(complaint.text(), complaint.languageCode()));
    }

    @GetMapping
    public ResponseEntity<ReportJson.PublicList> publicMap(@RequestParam(name = "bbox", required = false) String bbox) {
        var box = BoundingBox.parse(bbox);
        var reports = publicReports.within(box).stream().map(ReportJson.Public::of).toList();
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic())
            .body(new ReportJson.PublicList(reports));
    }
}
