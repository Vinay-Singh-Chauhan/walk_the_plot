package com.walktheplot.report.domain;

import com.walktheplot.report.domain.ReportRuleException.Reason;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.understanding.domain.ComplaintFacts;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

/**
 * A street problem found on a walk. Its own aggregate root, because it outlives the walk.
 *
 * <ul>
 *   <li>It starts as DRAFT and is private until its walker confirms it.</li>
 *   <li>Only its walk's token may edit, confirm or delete it (checked by {@link #ownedBy}).</li>
 *   <li>Confirmation needs a type and a location.</li>
 *   <li>It keeps the point of the answer, never the route.</li>
 *   <li>Only CONFIRMED and FIXED, non-demo reports can be public.</li>
 *   <li>Deleting erases location, accuracy and note at once.</li>
 * </ul>
 */
public final class StreetReport {

    /** Public coordinates are rounded to 4 decimals (about 11 m). */
    private static final double PUBLIC_PRECISION = 10_000d;

    private final ReportId id;
    private final WalkId walkId;
    private final AnswerId answerId;
    private final boolean demo;
    private final Instant createdAt;
    private final long version;
    private ProblemType type;
    private GeoPoint point;
    private ReportNote note;
    private ReportStatus status;
    private final List<Object> events = new ArrayList<>();

    private StreetReport(ReportId id, WalkId walkId, AnswerId answerId, boolean demo, ProblemType type,
                         GeoPoint point, ReportNote note, ReportStatus status, Instant createdAt, long version) {
        this.id = Objects.requireNonNull(id, "id");
        this.walkId = walkId;
        this.answerId = answerId;
        this.demo = demo;
        this.type = Objects.requireNonNull(type, "type");
        this.point = point;
        this.note = note;
        this.status = Objects.requireNonNull(status, "status");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
        if (version < 0) {
            throw new IllegalArgumentException("version must be zero or more");
        }
        this.version = version;
        if (status.isPublic() && point == null) {
            throw new IllegalArgumentException("a confirmed or fixed report needs a location");
        }
    }

    /** A new draft for one finding. The point may be null; the walker then places the pin in review. */
    public static StreetReport draft(ReportId id, WalkId walkId, AnswerId answerId, boolean demo, ProblemType type,
                                     GeoPoint point, Instant createdAt) {
        Objects.requireNonNull(walkId, "walkId");
        return new StreetReport(id, walkId, answerId, demo, type, point, null, ReportStatus.DRAFT, createdAt, 0);
    }

    /** Rebuilds a stored report. walkId and answerId are null once the walk has been erased. */
    public static StreetReport restore(ReportId id, WalkId walkId, AnswerId answerId, boolean demo, ProblemType type,
                                       GeoPoint point, String note, ReportStatus status, Instant createdAt,
                                       long version) {
        return new StreetReport(id, walkId, answerId, demo, type, point, ReportNote.ofNullable(note), status,
            createdAt, version);
    }

    public boolean ownedBy(WalkId caller) {
        return walkId != null && walkId.equals(caller);
    }

    public void expectVersion(long expected) {
        if (expected != version) {
            throw new ReportRuleException(Reason.STALE_VERSION, "report version is stale");
        }
    }

    public void changeType(ProblemType newType) {
        requireEditable();
        type = Objects.requireNonNull(newType, "type");
    }

    /** The walker places or moves the pin by hand, so it has no GPS accuracy. */
    public void movePin(double lat, double lng) {
        requireEditable();
        point = new GeoPoint(lat, lng, null);
    }

    /** Null clears the note. */
    public void changeNote(ReportNote newNote) {
        requireEditable();
        note = newNote;
    }

    public void confirm() {
        if (status.isPublic()) {
            return;
        }
        requireEditable();
        if (point == null) {
            throw new ReportRuleException(Reason.LOCATION_REQUIRED, "confirmation needs a location");
        }
        status = ReportStatus.CONFIRMED;
        events.add(new ReportConfirmed(id, demo));
    }

    /** Set later by neighbour confirmations (R7/R8). */
    public void markFixed() {
        if (status != ReportStatus.CONFIRMED) {
            throw new ReportRuleException(Reason.INVALID_TRANSITION, "only a confirmed report can be fixed");
        }
        status = ReportStatus.FIXED;
    }

    public void delete() {
        status = ReportStatus.DELETED;
        point = null;
        note = null;
    }

    public boolean isPublic() {
        return status.isPublic() && !demo && point != null;
    }

    public PublicReport toPublic(ZoneId zone) {
        if (!isPublic()) {
            throw new ReportRuleException(Reason.NOT_PUBLIC, "report is not public");
        }
        return new PublicReport(id, type, round(point.lat()), round(point.lng()), status,
            LocalDate.ofInstant(createdAt, zone));
    }

    /** The only facts a complaint may hold: type, place, date and the walker's note. */
    public ComplaintFacts complaintFacts(ZoneId zone) {
        if (!status.isPublic()) {
            throw new ReportRuleException(Reason.NOT_CONFIRMED, "complaint needs a confirmed report");
        }
        String place = String.format(Locale.ROOT, "%.4f, %.4f", point.lat(), point.lng());
        return new ComplaintFacts(type, place, LocalDate.ofInstant(createdAt, zone), note == null ? null : note.text());
    }

    /** Opens the complaint's place in Google Maps, no more exactly than the complaint says it. */
    public String mapLink() {
        return String.format(Locale.ROOT, "https://www.google.com/maps/search/?api=1&query=%.4f,%.4f",
            point.lat(), point.lng());
    }

    /** Domain events since the last call, for example {@link ReportConfirmed}. */
    public List<Object> pullEvents() {
        var out = List.copyOf(events);
        events.clear();
        return out;
    }

    private void requireEditable() {
        if (status == ReportStatus.DELETED || status == ReportStatus.FIXED) {
            throw new ReportRuleException(Reason.NOT_EDITABLE, "report can no longer be edited");
        }
    }

    private static double round(double value) {
        return Math.round(value * PUBLIC_PRECISION) / PUBLIC_PRECISION;
    }

    public ReportId id() {
        return id;
    }

    public Optional<WalkId> walkId() {
        return Optional.ofNullable(walkId);
    }

    public Optional<AnswerId> answerId() {
        return Optional.ofNullable(answerId);
    }

    public boolean demo() {
        return demo;
    }

    public ProblemType type() {
        return type;
    }

    public GeoPoint point() {
        return point;
    }

    public String note() {
        return note == null ? null : note.text();
    }

    public ReportStatus status() {
        return status;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public long version() {
        return version;
    }

    @Override
    public String toString() {
        return "StreetReport[" + id + ", " + type + ", " + status + "]";
    }
}
