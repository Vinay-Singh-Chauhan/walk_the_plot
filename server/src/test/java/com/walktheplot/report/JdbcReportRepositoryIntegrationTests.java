package com.walktheplot.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.ReportNote;
import com.walktheplot.report.domain.ReportRuleException;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

/** V2__report.sql and JdbcReportRepository against real PostgreSQL (Testcontainers). */
@Import({TestcontainersConfiguration.class, ReportTestPorts.class})
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"wtp.features.handoff=true", "wtp.rate-limit.enabled=false"})
@AutoConfigureRestTestClient
class JdbcReportRepositoryIntegrationTests {

    private static final GeoPoint POINT = new GeoPoint(28.6131, 77.2297, 8f);
    private static final List<Finding> TWO = List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.94)),
        new Finding(ProblemType.STREETLIGHT, new Confidence(0.91)));

    @Autowired
    private JdbcClient jdbc;
    @Autowired
    private CreateDraftReports createDrafts;
    @Autowired
    private ListWalkReports listWalkReports;
    @Autowired
    private ReportRepository repository;
    @Autowired
    private TransactionTemplate transactions;

    private WalkRows rows() {
        return new WalkRows(jdbc);
    }

    private int countFor(com.walktheplot.shared.domain.AnswerId answer) {
        return jdbc.sql("SELECT count(*) FROM report WHERE answer_id = :a").param("a", answer.value())
            .query(Integer.class).single();
    }

    @Test
    void drafts_join_the_callers_transaction_and_roll_back_with_the_answer() {
        var rows = rows();
        var walk = rows.walk(false);
        var answer = transactions.execute(status -> {
            var a = rows.answer(walk);
            createDrafts.createDrafts(walk, a, false, TWO, POINT);
            status.setRollbackOnly();
            return a;
        });

        assertThat(countFor(answer)).isZero();
    }

    @Test
    void a_retry_returns_the_same_ids_and_creates_no_second_report() {
        var rows = rows();
        var walk = rows.walk(false);
        var answer = rows.answer(walk);

        var first = createDrafts.createDrafts(walk, answer, false, TWO, POINT);
        var second = createDrafts.createDrafts(walk, answer, false, TWO, null);

        assertThat(second).isEqualTo(first).containsOnlyKeys(ProblemType.POTHOLE, ProblemType.STREETLIGHT);
        assertThat(countFor(answer)).isEqualTo(2);
    }

    @Test
    void two_concurrent_calls_for_one_answer_create_one_report_per_type() throws Exception {
        var rows = rows();
        var walk = rows.walk(false);
        var answer = rows.answer(walk);
        var start = new CountDownLatch(1);
        Callable<Map<ProblemType, ReportId>> call = () -> {
            start.await();
            return createDrafts.createDrafts(walk, answer, false, TWO, POINT);
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(call);
            var b = pool.submit(call);
            start.countDown();
            assertThat(a.get()).isEqualTo(b.get());
        }
        assertThat(countFor(answer)).isEqualTo(2);
    }

    @Test
    void the_database_refuses_a_confirmed_report_without_a_location() {
        var rows = rows();
        var walk = rows.walk(false);

        assertThatThrownBy(() -> jdbc.sql("""
                INSERT INTO report (id, walk_id, is_demo, type, status, created_at)
                VALUES (gen_random_uuid(), :walk, false, 'POTHOLE', 'CONFIRMED', now())
                """).param("walk", walk.value()).update())
            .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void the_database_refuses_a_second_report_of_one_type_for_one_answer() {
        var rows = rows();
        var walk = rows.walk(false);
        var answer = rows.answer(walk);
        createDrafts.createDrafts(walk, answer, false, TWO, POINT);

        assertThatThrownBy(() -> jdbc.sql("""
                INSERT INTO report (id, walk_id, answer_id, is_demo, type, status, created_at)
                VALUES (gen_random_uuid(), :walk, :answer, false, 'POTHOLE', 'DRAFT', now())
                """).param("walk", walk.value()).param("answer", answer.value()).update())
            .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void a_save_with_an_old_version_is_rejected() {
        var rows = rows();
        var walk = rows.walk(false);
        var id = createDrafts.createDrafts(walk, rows.answer(walk), false, TWO, POINT).get(ProblemType.POTHOLE);
        var loadedTwice = repository.find(id).orElseThrow();
        var loaded = repository.find(id).orElseThrow();
        loaded.changeNote(ReportNote.ofNullable("first"));
        var saved = repository.update(loaded);

        loadedTwice.changeNote(ReportNote.ofNullable("second"));
        assertThatThrownBy(() -> repository.update(loadedTwice))
            .isInstanceOfSatisfying(ReportRuleException.class,
                e -> assertThat(e.reason()).isEqualTo(ReportRuleException.Reason.STALE_VERSION));
        assertThat(saved.version()).isEqualTo(1);
        assertThat(repository.find(id).orElseThrow().note()).isEqualTo("first");
    }

    @Test
    void the_walk_summary_lists_its_reports_without_deleted_ones() {
        var rows = rows();
        var walk = rows.walk(false);
        var ids = createDrafts.createDrafts(walk, rows.answer(walk), false, TWO, POINT);
        var report = repository.find(ids.get(ProblemType.POTHOLE)).orElseThrow();
        report.delete();
        repository.update(report);

        var views = listWalkReports.forWalk(walk);

        assertThat(views).extracting(ListWalkReports.ReportView::id).containsExactly(ids.get(ProblemType.STREETLIGHT));
        assertThat(views.getFirst().point()).isEqualTo(POINT);
        assertThat(views.getFirst().status()).isEqualTo(ReportStatus.DRAFT);
    }

    @Test
    void erasing_a_walk_keeps_its_confirmed_report_and_cleanup_removes_its_drafts() {
        var rows = rows();
        var walk = rows.walk(false);
        var ids = createDrafts.createDrafts(walk, rows.answer(walk), false, TWO, POINT);
        var confirmed = repository.find(ids.get(ProblemType.POTHOLE)).orElseThrow();
        confirmed.confirm();
        repository.update(confirmed);

        rows.deleteWalk(walk);
        repository.deleteAbandonedDrafts(Instant.now().minusSeconds(86_400));

        assertThat(repository.find(ids.get(ProblemType.STREETLIGHT))).isEmpty();
        var kept = repository.find(ids.get(ProblemType.POTHOLE)).orElseThrow();
        assertThat(kept.walkId()).isEmpty();
        assertThat(kept.status()).isEqualTo(ReportStatus.CONFIRMED);
    }

    @Test
    void drafts_older_than_a_day_are_cleaned_up_and_newer_ones_kept() {
        var rows = rows();
        var walk = rows.walk(false);
        var oldIds = createDrafts.createDrafts(walk, rows.answer(walk), false, TWO, POINT);
        jdbc.sql("UPDATE report SET created_at = :t WHERE id = :id")
            .param("t", OffsetDateTime.now(ZoneOffset.UTC).minusHours(25))
            .param("id", oldIds.get(ProblemType.POTHOLE).value()).update();

        repository.deleteAbandonedDrafts(Instant.now().minusSeconds(86_400));

        assertThat(repository.find(oldIds.get(ProblemType.POTHOLE))).isEmpty();
        assertThat(repository.find(oldIds.get(ProblemType.STREETLIGHT))).isPresent();
    }

    @Test
    void the_public_query_returns_only_confirmed_real_reports_in_the_box() {
        var rows = rows();
        var walk = rows.walk(false);
        var inBox = new GeoPoint(10.0005, 20.0005, 3f);
        var ids = createDrafts.createDrafts(walk, rows.answer(walk), false, TWO, inBox);
        var confirmed = repository.find(ids.get(ProblemType.POTHOLE)).orElseThrow();
        confirmed.confirm();
        repository.update(confirmed);
        var demoWalk = rows.walk(true);
        var demo = repository.find(createDrafts.createDrafts(demoWalk, rows.answer(demoWalk), true, TWO, inBox)
            .get(ProblemType.POTHOLE)).orElseThrow();
        demo.confirm();
        repository.update(demo);

        var found = repository.publicWithin(new BoundingBox(20.0, 10.0, 20.001, 10.001), 200);

        assertThat(found).extracting(r -> r.id()).containsExactly(confirmed.id());
    }
}
