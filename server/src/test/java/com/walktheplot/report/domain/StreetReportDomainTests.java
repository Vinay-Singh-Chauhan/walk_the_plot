package com.walktheplot.report.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** StreetReport aggregate rules, plain Java. */
class StreetReportDomainTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final WalkId WALK = WalkId.random();
    private static final Instant CREATED = Instant.parse("2026-12-26T18:42:10Z");
    private static final GeoPoint POINT = new GeoPoint(28.61312345, 77.22971234, 12.5f);

    private static StreetReport draft(boolean demo, GeoPoint point) {
        return StreetReport.draft(ReportId.random(), WALK, AnswerId.random(), demo, ProblemType.POTHOLE, point, CREATED);
    }

    @Nested
    class Publishing {

        @Test
        void an_unconfirmed_report_can_never_become_public() {
            var report = draft(false, POINT);

            assertThat(report.status()).isEqualTo(ReportStatus.DRAFT);
            assertThat(report.isPublic()).isFalse();
            assertThatThrownBy(() -> report.toPublic(IST))
                .isInstanceOfSatisfying(ReportRuleException.class,
                    e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.NOT_PUBLIC));
        }

        @Test
        void a_demo_report_can_never_become_public_even_when_confirmed_or_fixed() {
            var report = draft(true, POINT);
            report.confirm();
            assertThat(report.isPublic()).isFalse();

            report.markFixed();
            assertThat(report.status()).isEqualTo(ReportStatus.FIXED);
            assertThat(report.isPublic()).isFalse();
            assertThatThrownBy(() -> report.toPublic(IST)).isInstanceOf(ReportRuleException.class);
        }

        @Test
        void a_deleted_report_is_never_public() {
            var report = draft(false, POINT);
            report.confirm();
            report.delete();

            assertThat(report.isPublic()).isFalse();
        }

        @Test
        void a_confirmed_real_report_is_public_with_date_only_and_no_walk_details() {
            var report = draft(false, POINT);
            report.confirm();

            var publicReport = report.toPublic(IST);

            assertThat(report.isPublic()).isTrue();
            assertThat(publicReport.id()).isEqualTo(report.id());
            assertThat(publicReport.type()).isEqualTo(ProblemType.POTHOLE);
            assertThat(publicReport.reportedDate()).isEqualTo(LocalDate.of(2026, 12, 27));
            assertThat(publicReport.lat()).isEqualTo(28.6131);
            assertThat(publicReport.lng()).isEqualTo(77.2297);
            assertThat(publicReport.status()).isEqualTo(ReportStatus.CONFIRMED);
            assertThat(PublicReport.class.getRecordComponents())
                .extracting(c -> c.getName())
                .containsExactly("id", "type", "lat", "lng", "status", "reportedDate");
        }

        @Test
        void a_fixed_report_stays_public() {
            var report = draft(false, POINT);
            report.confirm();
            report.markFixed();

            assertThat(report.toPublic(IST).status()).isEqualTo(ReportStatus.FIXED);
        }

        @Test
        void only_a_confirmed_report_can_be_marked_fixed() {
            var report = draft(false, POINT);

            assertThatThrownBy(report::markFixed).isInstanceOf(ReportRuleException.class);
        }
    }

    @Nested
    class Confirmation {

        @Test
        void confirmation_needs_a_location() {
            var report = draft(false, null);

            assertThatThrownBy(report::confirm)
                .isInstanceOfSatisfying(ReportRuleException.class,
                    e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.LOCATION_REQUIRED));
            assertThat(report.status()).isEqualTo(ReportStatus.DRAFT);
        }

        @Test
        void placing_the_pin_then_confirming_works_and_a_hand_placed_pin_has_no_accuracy() {
            var report = draft(false, null);

            report.movePin(28.6, 77.2);
            report.confirm();

            assertThat(report.status()).isEqualTo(ReportStatus.CONFIRMED);
            assertThat(report.point()).isEqualTo(new GeoPoint(28.6, 77.2, null));
        }

        @Test
        void confirming_twice_is_harmless() {
            var report = draft(false, POINT);
            report.confirm();
            report.confirm();

            assertThat(report.status()).isEqualTo(ReportStatus.CONFIRMED);
            assertThat(report.pullEvents()).hasSize(1).first().isInstanceOf(ReportConfirmed.class);
        }

        @Test
        void a_deleted_report_cannot_be_confirmed_or_edited() {
            var report = draft(false, POINT);
            report.delete();

            assertThatThrownBy(report::confirm).isInstanceOf(ReportRuleException.class);
            assertThatThrownBy(() -> report.changeType(ProblemType.GARBAGE)).isInstanceOf(ReportRuleException.class);
            assertThatThrownBy(() -> report.movePin(1, 1)).isInstanceOf(ReportRuleException.class);
            assertThatThrownBy(() -> report.changeNote(ReportNote.ofNullable("x"))).isInstanceOf(ReportRuleException.class);
        }

        @Test
        void a_fixed_report_cannot_be_edited_but_confirming_it_changes_nothing() {
            var report = draft(false, POINT);
            report.confirm();
            report.markFixed();

            report.confirm();
            assertThat(report.status()).isEqualTo(ReportStatus.FIXED);
            assertThatThrownBy(() -> report.changeType(ProblemType.GARBAGE))
                .isInstanceOfSatisfying(ReportRuleException.class,
                    e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.NOT_EDITABLE));
        }

        @Test
        void a_confirmed_report_can_still_be_corrected_by_its_walker() {
            var report = draft(false, POINT);
            report.confirm();

            report.changeType(ProblemType.STREETLIGHT);
            report.changeNote(ReportNote.ofNullable("light band"));

            assertThat(report.type()).isEqualTo(ProblemType.STREETLIGHT);
            assertThat(report.note()).isEqualTo("light band");
        }
    }

    @Nested
    class Deletion {

        @Test
        void deleting_erases_location_accuracy_and_note_at_once() {
            var report = draft(false, POINT);
            report.changeNote(ReportNote.ofNullable("ghar ke saamne"));

            report.delete();

            assertThat(report.status()).isEqualTo(ReportStatus.DELETED);
            assertThat(report.point()).isNull();
            assertThat(report.note()).isNull();
        }

        @Test
        void deleting_twice_is_harmless() {
            var report = draft(false, POINT);
            report.delete();
            report.delete();

            assertThat(report.status()).isEqualTo(ReportStatus.DELETED);
        }
    }

    @Nested
    class OwnershipAndVersion {

        @Test
        void only_its_walk_owns_it() {
            var report = draft(false, POINT);

            assertThat(report.ownedBy(WALK)).isTrue();
            assertThat(report.ownedBy(WalkId.random())).isFalse();
            assertThat(report.ownedBy(null)).isFalse();
        }

        @Test
        void a_report_whose_walk_was_erased_has_no_owner() {
            var report = StreetReport.restore(ReportId.random(), null, null, false, ProblemType.GARBAGE, POINT, null,
                ReportStatus.DRAFT, CREATED, 3);

            assertThat(report.ownedBy(WALK)).isFalse();
            assertThat(report.walkId()).isEmpty();
        }

        @Test
        void a_stale_version_is_rejected() {
            var report = StreetReport.restore(ReportId.random(), WALK, AnswerId.random(), false, ProblemType.GARBAGE,
                POINT, null, ReportStatus.DRAFT, CREATED, 3);

            report.expectVersion(3);
            assertThatThrownBy(() -> report.expectVersion(2))
                .isInstanceOfSatisfying(ReportRuleException.class,
                    e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.STALE_VERSION));
        }

        @Test
        void restore_rejects_a_public_status_without_location() {
            assertThatThrownBy(() -> StreetReport.restore(ReportId.random(), WALK, null, false, ProblemType.GARBAGE,
                null, null, ReportStatus.CONFIRMED, CREATED, 0)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Nested
    class Complaint {

        @Test
        void a_draft_has_no_complaint_facts() {
            var report = draft(false, POINT);

            assertThatThrownBy(() -> report.complaintFacts(IST))
                .isInstanceOfSatisfying(ReportRuleException.class,
                    e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.NOT_CONFIRMED));
        }

        @Test
        void complaint_facts_hold_only_type_place_date_and_note() {
            var report = draft(false, POINT);
            report.changeNote(ReportNote.ofNullable("gate ke saamne"));
            report.confirm();

            assertThat(report.complaintFacts(IST)).isEqualTo(
                new ComplaintFacts(ProblemType.POTHOLE, "28.6131, 77.2297", LocalDate.of(2026, 12, 27), "gate ke saamne"));
        }

        @Test
        void a_demo_report_can_still_produce_a_complaint_for_the_desk_demo() {
            var report = draft(true, POINT);
            report.confirm();

            assertThat(report.complaintFacts(IST).note()).isEmpty();
        }
    }
}
