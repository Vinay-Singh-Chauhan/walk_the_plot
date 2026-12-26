package com.walktheplot.walk.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.AnswerSource;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.StoryPack;
import com.walktheplot.walk.domain.TokenHash;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The walk tables and repository against a real PostgreSQL (Testcontainers), migrated by Flyway. */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({TestcontainersConfiguration.class, JdbcWalkRepository.class, WalkTransactionRunner.class})
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class JdbcWalkRepositoryTests {

    static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.MICROS);
    static final BeatId Q1 = new BeatId("Q1");
    static final StoryPack PACK = new StoryPack("sample-hi", 1, new Language("hi-IN"), EvaluatorType.STREET,
        List.of(new StoryPack.Question(Q1, "?")));

    @Autowired
    JdbcWalkRepository walks;

    @Autowired
    WalkTransactionRunner transactions;

    @Autowired
    JdbcClient jdbc;

    Walk newWalk(boolean demo, Instant startedAt) {
        Walk walk = Walk.start(WalkId.random(), TokenHash.of("token-" + Math.random()), PACK, demo, startedAt);
        walks.insert(walk);
        return walk;
    }

    static Answer tap(BeatId beat, ClueKey choice) {
        Walk scratch = Walk.start(WalkId.random(), TokenHash.of("x"), PACK, false, NOW);
        return scratch.recordTap(AnswerId.random(), ClientAnswerId.random(), beat, choice, NOW);
    }

    @Test
    void a_walk_and_its_answers_come_back_as_they_were_saved() {
        Walk walk = newWalk(true, NOW);
        Answer problem = new Answer(AnswerId.random(), ClientAnswerId.random(), Q1, AnswerSource.VOICE,
            Outcome.PROBLEM, new Transcript("bada gadda hai, light bhi band hai"),
            List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.94)),
                new Finding(ProblemType.STREETLIGHT, new Confidence(0.91))),
            ClueKey.POTHOLE, Map.of(), true, NOW);
        Answer unclear = new Answer(AnswerId.random(), ClientAnswerId.random(), new BeatId("Q2"), AnswerSource.VOICE,
            Outcome.UNCLEAR, null, List.of(), null, Map.of(), false, NOW.plusSeconds(1));
        walks.insertAnswer(walk.id(), problem);
        walks.insertAnswer(walk.id(), unclear);
        ReportId pothole = ReportId.random();
        walks.updateAnswer(walk.id(), problem.withReportIds(Map.of(ProblemType.POTHOLE, pothole)));

        Walk loaded = walks.find(walk.id()).orElseThrow();

        assertThat(loaded.tokenHash()).isEqualTo(walk.tokenHash());
        assertThat(loaded.demo()).isTrue();
        assertThat(loaded.packId()).isEqualTo("sample-hi");
        assertThat(loaded.packVersion()).isEqualTo(1);
        assertThat(loaded.language()).isEqualTo(new Language("hi-IN"));
        assertThat(loaded.startedAt()).isEqualTo(NOW);
        assertThat(loaded.endedAt()).isEmpty();
        assertThat(loaded.answers()).hasSize(2);
        Answer stored = loaded.answers().getFirst();
        assertThat(stored).isEqualTo(problem.withReportIds(Map.of(ProblemType.POTHOLE, pothole)));
        assertThat(loaded.answers().get(1)).isEqualTo(unclear);
        assertThat(walks.find(WalkId.random())).isEmpty();
    }

    @Test
    void finishing_uses_the_optimistic_version() {
        Walk walk = newWalk(false, NOW);
        Walk first = walks.find(walk.id()).orElseThrow();
        Walk second = walks.find(walk.id()).orElseThrow();

        first.finish(new StepCount(1240), 610, NOW.plusSeconds(600));
        walks.update(first);
        second.finish(new StepCount(1), 1, NOW.plusSeconds(700));

        assertThatThrownBy(() -> walks.update(second)).isInstanceOf(WalkRepository.StaleWalkException.class);
        Walk loaded = walks.find(walk.id()).orElseThrow();
        assertThat(loaded.steps()).isEqualTo(new StepCount(1240));
        assertThat(loaded.activeSeconds()).isEqualTo(610);
        assertThat(loaded.endedAt()).contains(NOW.plusSeconds(600));
        assertThat(loaded.version()).isEqualTo(1);
    }

    @Test
    void the_same_client_answer_id_is_stored_once() {
        Walk walk = newWalk(false, NOW);
        Answer first = tap(Q1, ClueKey.CLEAR);
        walks.insertAnswer(walk.id(), first);
        Answer retry = new Answer(AnswerId.random(), first.clientAnswerId(), new BeatId("Q2"), AnswerSource.TAP,
            Outcome.CLEAR, null, List.of(), ClueKey.CLEAR, Map.of(), false, NOW);

        assertThatThrownBy(() -> walks.insertAnswer(walk.id(), retry))
            .isInstanceOf(WalkRepository.DuplicateClientAnswerException.class);
    }

    @Test
    void two_concurrent_accepted_answers_for_one_question_one_wins() throws Exception {
        Walk walk = newWalk(false, NOW);
        CountDownLatch go = new CountDownLatch(1);
        List<Callable<String>> racers = new ArrayList<>();
        for (ClueKey choice : List.of(ClueKey.POTHOLE, ClueKey.CLEAR, ClueKey.GARBAGE, ClueKey.STREETLIGHT)) {
            racers.add(() -> {
                go.await();
                try {
                    return transactions.inTransaction(() -> {
                        walks.insertAnswer(walk.id(), tap(Q1, choice));
                        return "won";
                    });
                } catch (WalkRuleViolation e) {
                    return e.reason().name();
                }
            });
        }
        ExecutorService pool = Executors.newFixedThreadPool(racers.size());
        try {
            List<Future<String>> results = new ArrayList<>();
            for (Callable<String> racer : racers) {
                results.add(pool.submit(racer));
            }
            go.countDown();
            List<String> outcomes = new ArrayList<>();
            for (Future<String> result : results) {
                outcomes.add(result.get());
            }

            assertThat(outcomes).containsOnlyOnce("won")
                .containsOnly("won", WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED.name());
        } finally {
            pool.shutdownNow();
        }
        assertThat(walks.find(walk.id()).orElseThrow().acceptedAnswers()).hasSize(1);
    }

    @Test
    void answers_that_are_not_accepted_leave_the_question_open() {
        Walk walk = newWalk(false, NOW);
        Answer needsTap = new Answer(AnswerId.random(), ClientAnswerId.random(), Q1, AnswerSource.VOICE,
            Outcome.NEEDS_TAP, null, List.of(), null, Map.of(), false, NOW);
        walks.insertAnswer(walk.id(), needsTap);
        walks.insertAnswer(walk.id(), tap(Q1, ClueKey.GARBAGE));

        assertThatThrownBy(() -> walks.insertAnswer(walk.id(), tap(Q1, ClueKey.CLEAR)))
            .isInstanceOf(WalkRuleViolation.class);
        assertThat(walks.find(walk.id()).orElseThrow().answers()).hasSize(2);
    }

    @Test
    void a_failed_transaction_leaves_nothing_behind() {
        Walk walk = newWalk(false, NOW);

        assertThatThrownBy(() -> transactions.inTransaction(() -> {
            walks.insertAnswer(walk.id(), tap(Q1, ClueKey.POTHOLE));
            throw new IllegalStateException("drafts failed");
        })).isInstanceOf(IllegalStateException.class);

        assertThat(walks.find(walk.id()).orElseThrow().answers()).isEmpty();
    }

    @Test
    void retention_erases_old_transcripts_and_deletes_old_unfinished_walks_only() {
        Instant old = NOW.minus(Duration.ofDays(8));
        Walk abandoned = newWalk(false, old);
        Walk finished = newWalk(false, old);
        finished.finish(new StepCount(5), 5, old.plusSeconds(60));
        walks.update(finished);
        Walk recent = newWalk(false, NOW);
        Answer oldVoice = new Answer(AnswerId.random(), ClientAnswerId.random(), Q1, AnswerSource.VOICE,
            Outcome.CLEAR, new Transcript("raasta saaf"), List.of(), ClueKey.CLEAR, Map.of(), false, old);
        Answer newVoice = new Answer(AnswerId.random(), ClientAnswerId.random(), Q1, AnswerSource.VOICE,
            Outcome.CLEAR, new Transcript("saaf"), List.of(), ClueKey.CLEAR, Map.of(), false, NOW);
        walks.insertAnswer(finished.id(), oldVoice);
        walks.insertAnswer(recent.id(), newVoice);
        walks.insertAnswer(abandoned.id(), tap(Q1, ClueKey.CLEAR));

        assertThat(walks.forgetTranscriptsBefore(NOW.minus(Duration.ofDays(7)))).isGreaterThanOrEqualTo(1);
        assertThat(walks.deleteUnfinishedStartedBefore(NOW.minus(Duration.ofHours(24)))).isGreaterThanOrEqualTo(1);

        assertThat(walks.find(abandoned.id())).isEmpty();
        assertThat(jdbc.sql("SELECT count(*) FROM answer WHERE walk_id = :id").param("id", abandoned.id().value())
            .query(Integer.class).single()).isZero();
        assertThat(walks.find(finished.id()).orElseThrow().answers().getFirst().transcript()).isNull();
        assertThat(walks.find(recent.id()).orElseThrow().answers().getFirst().transcript())
            .isEqualTo(new Transcript("saaf"));
    }

    @Test
    void the_database_itself_refuses_impossible_values() {
        Walk walk = newWalk(false, NOW);

        assertThatThrownBy(() -> jdbc.sql("UPDATE walk SET steps = -1 WHERE id = :id")
            .param("id", walk.id().value()).update()).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> jdbc.sql("""
                INSERT INTO answer (id, walk_id, client_answer_id, beat_id, source, outcome, result, accepted, created_at)
                VALUES (gen_random_uuid(), :walkId, gen_random_uuid(), 'Q9', 'EMAIL', 'CLEAR', '{}', true, now())""")
            .param("walkId", walk.id().value()).update()).isInstanceOf(RuntimeException.class);
    }
}
