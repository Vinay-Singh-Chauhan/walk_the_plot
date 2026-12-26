package com.walktheplot.walk.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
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
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class AnswerDomainTests {

    static final Instant NOW = Instant.parse("2026-12-26T10:00:00Z");
    static final List<Finding> POTHOLE = List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.9)));

    static Answer answer(Outcome outcome, List<Finding> findings, ClueKey clue, boolean echo) {
        return new Answer(AnswerId.random(), ClientAnswerId.random(), new BeatId("Q1"), AnswerSource.VOICE, outcome,
            null, findings, clue, null, echo, NOW);
    }

    @Test
    void valid_answers_are_built() {
        assertThatCode(() -> answer(Outcome.PROBLEM, POTHOLE, ClueKey.POTHOLE, true)).doesNotThrowAnyException();
        assertThatCode(() -> answer(Outcome.CLEAR, null, ClueKey.CLEAR, true)).doesNotThrowAnyException();
        assertThatCode(() -> answer(Outcome.STOP, List.of(), null, false)).doesNotThrowAnyException();
        assertThatCode(() -> answer(Outcome.UNCLEAR, List.of(), null, false)).doesNotThrowAnyException();
        assertThat(answer(Outcome.NEEDS_TAP, List.of(), null, false).accepted()).isFalse();
        assertThat(answer(Outcome.STOP, List.of(), null, false).accepted()).isTrue();
    }

    @Test
    void a_problem_needs_findings_and_a_problem_clue() {
        assertThatThrownBy(() -> answer(Outcome.PROBLEM, List.of(), ClueKey.POTHOLE, false))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.PROBLEM, POTHOLE, null, false))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.PROBLEM, POTHOLE, ClueKey.CLEAR, false))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void only_a_problem_has_findings_and_only_problem_and_clear_play_a_clue() {
        assertThatThrownBy(() -> answer(Outcome.CLEAR, POTHOLE, ClueKey.CLEAR, false))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.CLEAR, List.of(), ClueKey.POTHOLE, false))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.STOP, List.of(), ClueKey.CLEAR, false))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.NEEDS_TAP, List.of(), ClueKey.POTHOLE, false))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void echo_lines_follow_problem_and_clear_only() {
        assertThatThrownBy(() -> answer(Outcome.STOP, List.of(), null, true))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> answer(Outcome.UNCLEAR, List.of(), null, true))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void a_story_pack_knows_its_questions_and_their_order() {
        var q1 = new StoryPack.Question(new BeatId("Q1"), null);
        var q2 = new StoryPack.Question(new BeatId("Q2"), "Aur?");
        var pack = new StoryPack("sample-hi", 1, new Language("hi-IN"), EvaluatorType.STREET, List.of(q1, q2));

        assertThat(q1.text()).isEmpty();
        assertThat(pack.question(new BeatId("Q2"))).contains(q2);
        assertThat(pack.question(new BeatId("B1"))).isEmpty();
        assertThat(pack.storyOrder(new BeatId("Q1"))).isZero();
        assertThat(pack.storyOrder(new BeatId("Q2"))).isEqualTo(1);
        assertThat(pack.storyOrder(new BeatId("B1"))).isEqualTo(Integer.MAX_VALUE);
    }

    @Test
    void a_story_pack_checks_its_id_and_version() {
        var hindi = new Language("hi-IN");
        assertThatThrownBy(() -> new StoryPack("Bad Id", 1, hindi, EvaluatorType.STREET, List.of()))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new StoryPack("ok", 0, hindi, EvaluatorType.STREET, List.of()))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void a_token_hash_is_32_bytes_compares_in_constant_time_and_never_prints() {
        TokenHash hash = TokenHash.of("abc");

        assertThat(hash.bytes()).hasSize(32);
        assertThat(TokenHash.fromBytes(hash.bytes())).isEqualTo(hash).hasSameHashCodeAs(hash);
        assertThat(hash).isNotEqualTo(TokenHash.of("abd")).isNotEqualTo("abc");
        assertThat(hash.toString()).doesNotContain("abc").contains("redacted");
        assertThatThrownBy(() -> TokenHash.fromBytes(new byte[3])).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void a_rule_violation_names_its_reason() {
        var violation = new WalkRuleViolation(WalkRuleViolation.Reason.NOT_A_QUESTION);

        assertThat(violation.reason()).isEqualTo(WalkRuleViolation.Reason.NOT_A_QUESTION);
        assertThat(violation).hasMessage("NOT_A_QUESTION");
    }
}
