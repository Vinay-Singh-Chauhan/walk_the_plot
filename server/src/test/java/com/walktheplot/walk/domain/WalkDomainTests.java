package com.walktheplot.walk.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WalkDomainTests {

    static final Instant NOW = Instant.parse("2026-12-26T10:00:00Z");
    static final BeatId Q1 = new BeatId("Q1");
    static final BeatId Q2 = new BeatId("Q2");
    static final StoryPack PACK = new StoryPack("sample-hi", 1, new Language("hi-IN"), EvaluatorType.STREET,
        List.of(new StoryPack.Question(Q1, "Aage raasta kaisa hai?"), new StoryPack.Question(Q2, "Aur?")));
    static final List<Finding> POTHOLE = List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.9)));

    final Walk walk = Walk.start(WalkId.random(), TokenHash.of("secret-token"), PACK, false, NOW);

    Answer voice(BeatId beat, Outcome outcome, List<Finding> findings, ClueKey clue) {
        return walk.recordVoice(AnswerId.random(), ClientAnswerId.random(), beat, outcome, findings, clue,
            new Transcript("kuch"), true, NOW);
    }

    @Test
    void a_finished_walk_rejects_a_new_answer() {
        walk.finish(new StepCount(10), 60, NOW);

        assertThatThrownBy(() -> voice(Q1, Outcome.CLEAR, List.of(), ClueKey.CLEAR))
            .isInstanceOf(WalkRuleViolation.class)
            .extracting(e -> ((WalkRuleViolation) e).reason())
            .isEqualTo(WalkRuleViolation.Reason.WALK_FINISHED);
        assertThatThrownBy(() -> walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.CLEAR, NOW))
            .isInstanceOf(WalkRuleViolation.class);
    }

    @Test
    void a_finished_walk_still_returns_an_answer_it_already_has() {
        var id = ClientAnswerId.random();
        Answer first = walk.recordTap(AnswerId.random(), id, Q1, ClueKey.GARBAGE, NOW);
        walk.finish(new StepCount(10), 60, NOW);

        assertThat(walk.recordTap(AnswerId.random(), id, Q1, ClueKey.GARBAGE, NOW)).isEqualTo(first);
    }

    @Test
    void the_same_client_answer_id_returns_the_first_result() {
        var id = ClientAnswerId.random();
        Answer first = walk.recordVoice(AnswerId.random(), id, Q1, Outcome.PROBLEM, POTHOLE, ClueKey.POTHOLE,
            new Transcript("gadda"), false, NOW);
        Answer again = walk.recordVoice(AnswerId.random(), id, Q1, Outcome.CLEAR, List.of(), ClueKey.CLEAR,
            new Transcript("saaf"), false, NOW);

        assertThat(again).isEqualTo(first);
        assertThat(walk.answers()).hasSize(1);
    }

    @Test
    void each_question_accepts_one_answer_and_a_tap_first_beats_late_speech() {
        walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.STREETLIGHT, NOW);

        assertThatThrownBy(() -> voice(Q1, Outcome.PROBLEM, POTHOLE, ClueKey.POTHOLE))
            .isInstanceOf(WalkRuleViolation.class)
            .extracting(e -> ((WalkRuleViolation) e).reason())
            .isEqualTo(WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED);
        assertThat(voice(Q2, Outcome.CLEAR, List.of(), ClueKey.CLEAR).accepted()).isTrue();
    }

    @Test
    void unclear_and_needs_tap_leave_the_question_open() {
        assertThat(voice(Q1, Outcome.NEEDS_TAP, List.of(), null).accepted()).isFalse();
        assertThat(voice(Q1, Outcome.UNCLEAR, List.of(), null).accepted()).isFalse();

        assertThat(walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.CLEAR, NOW).accepted())
            .isTrue();
        assertThat(walk.acceptedAnswers()).hasSize(1);
    }

    @Test
    void the_second_unclear_answer_for_a_question_becomes_needs_tap() {
        assertThat(walk.attemptFor(Q1)).isEqualTo(1);
        assertThat(voice(Q1, Outcome.UNCLEAR, List.of(), null).outcome()).isEqualTo(Outcome.UNCLEAR);
        assertThat(walk.attemptFor(Q1)).isEqualTo(2);

        Answer second = voice(Q1, Outcome.UNCLEAR, List.of(), null);

        assertThat(second.outcome()).isEqualTo(Outcome.NEEDS_TAP);
        assertThat(second.transcript()).isNotNull();
        assertThat(walk.attemptFor(Q2)).isEqualTo(1);
        assertThat(voice(Q2, Outcome.UNCLEAR, List.of(), null).outcome()).isEqualTo(Outcome.UNCLEAR);
    }

    @Test
    void after_eight_voice_answers_voice_gets_needs_tap_but_taps_still_work() {
        for (int i = 0; i < Walk.MAX_VOICE_ANSWERS; i++) {
            assertThat(walk.voiceLimitReached()).isFalse();
            voice(Q1, Outcome.NEEDS_TAP, List.of(), null);
        }
        assertThat(walk.voiceLimitReached()).isTrue();

        Answer ninth = voice(Q1, Outcome.PROBLEM, POTHOLE, ClueKey.POTHOLE);

        assertThat(ninth.outcome()).isEqualTo(Outcome.NEEDS_TAP);
        assertThat(ninth.transcript()).isNull();
        assertThat(ninth.echoRequested()).isFalse();
        assertThat(walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.POTHOLE, NOW).outcome())
            .isEqualTo(Outcome.PROBLEM);
    }

    @Test
    void a_tap_on_a_problem_is_one_finding_at_full_confidence() {
        Answer tap = walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.GARBAGE, NOW);

        assertThat(tap.source()).isEqualTo(AnswerSource.TAP);
        assertThat(tap.outcome()).isEqualTo(Outcome.PROBLEM);
        assertThat(tap.findings()).containsExactly(new Finding(ProblemType.GARBAGE, new Confidence(1.0)));
        assertThat(tap.clueKey()).isEqualTo(ClueKey.GARBAGE);
        assertThat(tap.transcript()).isNull();
    }

    @Test
    void a_tap_on_all_clear_is_clear() {
        Answer tap = walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.CLEAR, NOW);

        assertThat(tap.outcome()).isEqualTo(Outcome.CLEAR);
        assertThat(tap.findings()).isEmpty();
        assertThat(tap.clueKey()).isEqualTo(ClueKey.CLEAR);
    }

    @Test
    void echo_lines_are_kept_only_for_problem_and_clear() {
        assertThat(voice(Q1, Outcome.STOP, List.of(), null).echoRequested()).isFalse();
        assertThat(voice(Q2, Outcome.PROBLEM, POTHOLE, ClueKey.POTHOLE).echoRequested()).isTrue();
    }

    @Test
    void finishing_is_saved_once() {
        assertThat(walk.finish(new StepCount(1240), 610, NOW)).isTrue();
        assertThat(walk.finish(new StepCount(5), 5, NOW.plusSeconds(60))).isFalse();

        assertThat(walk.finished()).isTrue();
        assertThat(walk.steps()).isEqualTo(new StepCount(1240));
        assertThat(walk.activeSeconds()).isEqualTo(610);
        assertThat(walk.endedAt()).contains(NOW);
    }

    @Test
    void finishing_rejects_negative_active_time() {
        assertThatThrownBy(() -> walk.finish(new StepCount(1), -1, NOW)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void the_token_matches_only_its_own_raw_value_and_expires_24_hours_after_the_end() {
        assertThat(walk.tokenMatches("secret-token")).isTrue();
        assertThat(walk.tokenMatches("other-token")).isFalse();
        assertThat(walk.tokenMatches(null)).isFalse();
        assertThat(walk.tokenExpired(NOW.plus(Duration.ofDays(3)))).isFalse();

        walk.finish(new StepCount(0), 0, NOW);

        assertThat(walk.tokenExpired(NOW.plus(Duration.ofHours(24)))).isFalse();
        assertThat(walk.tokenExpired(NOW.plus(Duration.ofHours(24)).plusSeconds(1))).isTrue();
    }

    @Test
    void answers_can_be_found_and_updated_with_their_report_ids() {
        Answer tap = walk.recordTap(AnswerId.random(), ClientAnswerId.random(), Q1, ClueKey.POTHOLE, NOW);
        ReportId report = ReportId.random();

        walk.update(tap.withReportIds(Map.of(ProblemType.POTHOLE, report)));

        assertThat(walk.answer(tap.id()).orElseThrow().reportIds()).containsEntry(ProblemType.POTHOLE, report);
        assertThat(walk.answer(AnswerId.random())).isEmpty();
        assertThatThrownBy(() -> walk.update(new Answer(AnswerId.random(), ClientAnswerId.random(), Q2,
            AnswerSource.TAP, Outcome.CLEAR, null, List.of(), ClueKey.CLEAR, Map.of(), false, NOW)))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void a_started_walk_carries_its_pack_and_demo_flag() {
        Walk demo = Walk.start(WalkId.random(), TokenHash.of("t"), PACK, true, NOW);

        assertThat(demo.demo()).isTrue();
        assertThat(demo.packId()).isEqualTo("sample-hi");
        assertThat(demo.packVersion()).isEqualTo(1);
        assertThat(demo.language()).isEqualTo(new Language("hi-IN"));
        assertThat(demo.startedAt()).isEqualTo(NOW);
        assertThat(demo.endedAt()).isEmpty();
        assertThat(demo.version()).isZero();
        assertThat(demo.tokenHash()).isEqualTo(TokenHash.of("t"));
        assertThat(demo.id()).isNotNull();
    }

    @Test
    void a_restored_walk_rejects_impossible_values() {
        assertThatThrownBy(() -> Walk.restore(WalkId.random(), TokenHash.of("t"), "p", 0, new Language("hi-IN"),
            false, NOW, null, new StepCount(0), 0, 0, List.of())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Walk.restore(WalkId.random(), TokenHash.of("t"), "p", 1, new Language("hi-IN"),
            false, NOW, null, new StepCount(0), -1, 0, List.of())).isInstanceOf(IllegalArgumentException.class);

        Walk restored = Walk.restore(WalkId.random(), TokenHash.of("t"), "p", 2, new Language("ta-IN"), false, NOW,
            NOW, new StepCount(3), 4, 7, List.of());
        assertThat(restored.finished()).isTrue();
        assertThat(restored.version()).isEqualTo(7);
    }
}
