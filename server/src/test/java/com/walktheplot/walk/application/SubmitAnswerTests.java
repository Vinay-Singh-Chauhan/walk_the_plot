package com.walktheplot.walk.application;

import static com.walktheplot.walk.fakes.WalkModuleFixture.HERE;
import static com.walktheplot.walk.fakes.WalkModuleFixture.Q1;
import static com.walktheplot.walk.fakes.WalkModuleFixture.Q2;
import static com.walktheplot.walk.fakes.WalkModuleFixture.Q3;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import com.walktheplot.walk.fakes.FakeReports;
import com.walktheplot.walk.fakes.FakeUnderstandAnswer;
import com.walktheplot.walk.fakes.WalkModuleFixture;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.RejectedExecutionException;
import org.junit.jupiter.api.Test;

/** SubmitVoiceAnswer and SubmitTapAnswer against fakes: every outcome, retries, races and limits. */
class SubmitAnswerTests {

    final WalkModuleFixture fx = new WalkModuleFixture();
    final SubmitVoiceAnswer submitVoice = fx.submitVoice(false);
    final StartWalk.StartedWalk walk = fx.start(false);

    @Test
    void repeated_answer_returns_the_first_result() {
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("bada gadda hai", ProblemType.POTHOLE));
        var command = fx.voice(walk, ClientAnswerId.random(), Q1);

        AnswerResult first = submitVoice.handle(command);
        AnswerResult second = submitVoice.handle(command);

        assertThat(second).isEqualTo(first);
        assertThat(fx.reports.forWalk(walk.walkId())).hasSize(1);
        assertThat(fx.understanding.calls()).isEqualTo(1);
        assertThat(fx.walks.answerCount(walk.walkId())).isEqualTo(1);
    }

    @Test
    void a_tap_accepted_first_beats_a_late_voice_result() {
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("gadda hai", ProblemType.POTHOLE))
            .whileThinking(() -> fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.GARBAGE)));

        assertThatThrownBy(() -> submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1)))
            .isInstanceOf(WalkRuleViolation.class)
            .extracting(e -> ((WalkRuleViolation) e).reason())
            .isEqualTo(WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED);
        assertThat(fx.reports.drafts()).singleElement()
            .extracting(FakeReports.Draft::type)
            .isEqualTo(ProblemType.GARBAGE);
    }

    @Test
    void a_voice_answer_after_a_tap_is_refused_without_calling_sarvam() {
        fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.CLEAR));

        assertThatThrownBy(() -> submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1)))
            .isInstanceOf(WalkRuleViolation.class);
        assertThat(fx.understanding.calls()).isZero();
    }

    @Test
    void the_ninth_voice_answer_needs_a_tap_without_calling_sarvam() {
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.NEEDS_TAP, null));
        for (int i = 0; i < Walk.MAX_VOICE_ANSWERS; i++) {
            submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        }
        assertThat(fx.understanding.calls()).isEqualTo(8);
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("gadda", ProblemType.POTHOLE));

        AnswerResult ninth = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q2));

        assertThat(ninth.outcome()).isEqualTo(Outcome.NEEDS_TAP);
        assertThat(ninth.transcript()).isNull();
        assertThat(fx.understanding.calls()).isEqualTo(8);
        assertThat(fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q2, ClueKey.POTHOLE)).outcome())
            .isEqualTo(Outcome.PROBLEM);
    }

    @Test
    void a_finished_walk_rejects_an_answer_without_calling_sarvam() {
        fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), walk.token(), new StepCount(10), 60));

        assertThatThrownBy(() -> submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1)))
            .isInstanceOf(WalkRuleViolation.class)
            .extracting(e -> ((WalkRuleViolation) e).reason())
            .isEqualTo(WalkRuleViolation.Reason.WALK_FINISHED);
        assertThatThrownBy(() -> fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.CLEAR)))
            .isInstanceOf(WalkRuleViolation.class);
        assertThat(fx.understanding.calls()).isZero();
    }

    @Test
    void another_walks_token_is_refused_before_anything_happens() {
        var other = fx.start(false);
        var stolen = new SubmitVoiceAnswer.Command(walk.walkId(), other.token(), ClientAnswerId.random(), Q1,
            WalkModuleFixture.AUDIO, null);

        assertThatThrownBy(() -> submitVoice.handle(stolen)).isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.submitTap.handle(new SubmitTapAnswer.Command(walk.walkId(), null,
            ClientAnswerId.random(), Q1, ClueKey.CLEAR, null))).isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.submitTap.handle(new SubmitTapAnswer.Command(WalkId.random(), walk.token(),
            ClientAnswerId.random(), Q1, ClueKey.CLEAR, null))).isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThat(fx.understanding.calls()).isZero();
    }

    @Test
    void a_beat_that_is_not_a_question_of_the_pack_is_refused() {
        assertThatThrownBy(() -> submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), new BeatId("B1"))))
            .isInstanceOf(WalkRuleViolation.class)
            .extracting(e -> ((WalkRuleViolation) e).reason())
            .isEqualTo(WalkRuleViolation.Reason.NOT_A_QUESTION);
        assertThatThrownBy(() -> fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), new BeatId("B1"),
            ClueKey.CLEAR))).isInstanceOf(WalkRuleViolation.class);
    }

    @Test
    void two_problems_in_one_answer_make_two_drafts_at_the_answer_point() {
        fx.understanding.willReturn(
            FakeUnderstandAnswer.problem("bada gadda hai, light bhi band hai", ProblemType.POTHOLE,
                ProblemType.STREETLIGHT));

        AnswerResult result = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));

        assertThat(result.outcome()).isEqualTo(Outcome.PROBLEM);
        assertThat(result.clueKey()).isEqualTo(ClueKey.POTHOLE);
        assertThat(result.transcript()).isEqualTo("bada gadda hai, light bhi band hai");
        assertThat(result.findings()).extracting(AnswerResult.FindingResult::type)
            .containsExactly(ProblemType.POTHOLE, ProblemType.STREETLIGHT);
        assertThat(fx.reports.drafts()).hasSize(2).allSatisfy(d -> {
            assertThat(d.point()).isEqualTo(HERE);
            assertThat(d.demo()).isFalse();
            assertThat(d.answerId()).isEqualTo(result.answerId());
        });
        assertThat(result.findings()).extracting(AnswerResult.FindingResult::reportId)
            .containsExactlyInAnyOrderElementsOf(fx.reports.drafts().stream().map(d -> d.id()).toList());
        assertThat(fx.understanding.budgets()).containsExactly(Duration.ofMillis(4500));
        assertThat(fx.understanding.contexts().getFirst().questionText()).isEqualTo("Aage raasta kaisa hai?");
        assertThat(fx.transactions.get()).isEqualTo(1);
    }

    @Test
    void an_answer_without_a_location_still_makes_drafts_with_no_point() {
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("kachra", ProblemType.GARBAGE));
        var command = new SubmitVoiceAnswer.Command(walk.walkId(), walk.token(), ClientAnswerId.random(), Q1,
            WalkModuleFixture.AUDIO, null);

        submitVoice.handle(command);

        assertThat(fx.reports.drafts()).singleElement().satisfies(d -> assertThat(d.point()).isNull());
    }

    @Test
    void a_demo_walk_makes_demo_drafts() {
        var demo = fx.start(true);

        fx.submitTap.handle(fx.tap(demo, ClientAnswerId.random(), Q1, ClueKey.STREETLIGHT));

        assertThat(fx.reports.drafts()).singleElement().satisfies(d -> assertThat(d.demo()).isTrue());
    }

    @Test
    void clear_and_stop_are_accepted_and_make_no_drafts() {
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("raasta saaf hai"));
        AnswerResult clear = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.STOP, "bas karo"));
        AnswerResult stop = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q2));

        assertThat(clear.outcome()).isEqualTo(Outcome.CLEAR);
        assertThat(clear.clueKey()).isEqualTo(ClueKey.CLEAR);
        assertThat(clear.findings()).isEmpty();
        assertThat(stop.outcome()).isEqualTo(Outcome.STOP);
        assertThat(stop.clueKey()).isNull();
        assertThat(fx.reports.drafts()).isEmpty();
        assertThatThrownBy(() -> submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1)))
            .isInstanceOf(WalkRuleViolation.class);
    }

    @Test
    void unclear_asks_again_once_then_needs_a_tap() {
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.UNCLEAR, "hmm"));

        AnswerResult first = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        AnswerResult second = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));

        assertThat(first.outcome()).isEqualTo(Outcome.UNCLEAR);
        assertThat(second.outcome()).isEqualTo(Outcome.NEEDS_TAP);
        assertThat(fx.understanding.contexts()).extracting(c -> c.attempt()).containsExactly(1, 2);
        assertThat(fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.CLEAR)).outcome())
            .isEqualTo(Outcome.CLEAR);
    }

    @Test
    void sarvam_trouble_becomes_needs_tap() {
        fx.understanding.willThrow(new IllegalStateException("boom"));
        AnswerResult thrown = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        fx.understanding.willReturn(null);
        AnswerResult empty = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.NEEDS_TAP, null));
        AnswerResult needsTap = submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1));

        assertThat(List.of(thrown, empty, needsTap)).allSatisfy(r -> {
            assertThat(r.outcome()).isEqualTo(Outcome.NEEDS_TAP);
            assertThat(r.transcript()).isNull();
            assertThat(r.clueKey()).isNull();
            assertThat(r.echoAvailable()).isFalse();
        });
    }

    @Test
    void a_retry_that_lands_at_the_same_moment_gets_the_stored_result() {
        var id = ClientAnswerId.random();
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("saaf"));
        var command = fx.voice(walk, id, Q1);
        AnswerResult[] racing = new AnswerResult[1];
        fx.walks.beforeNextInsertAnswer(() -> racing[0] = fx.submitVoice(false).handle(command));

        AnswerResult result = submitVoice.handle(command);

        assertThat(result).isEqualTo(racing[0]);
        assertThat(fx.walks.answerCount(walk.walkId())).isEqualTo(1);
    }

    @Test
    void a_tap_on_a_problem_is_one_finding_at_full_confidence_with_a_draft() {
        AnswerResult tap = fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q3, ClueKey.STREETLIGHT));

        assertThat(tap.outcome()).isEqualTo(Outcome.PROBLEM);
        assertThat(tap.transcript()).isNull();
        assertThat(tap.clueKey()).isEqualTo(ClueKey.STREETLIGHT);
        assertThat(tap.findings()).singleElement().satisfies(f -> {
            assertThat(f.type()).isEqualTo(ProblemType.STREETLIGHT);
            assertThat(f.confidence()).isEqualTo(1.0);
            assertThat(f.reportId()).isEqualTo(fx.reports.drafts().getFirst().id());
        });
    }

    @Test
    void the_same_tap_twice_returns_the_first_result_and_one_draft() {
        var command = fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.POTHOLE);

        AnswerResult first = fx.submitTap.handle(command);
        AnswerResult second = fx.submitTap.handle(command);

        assertThat(second).isEqualTo(first);
        assertThat(fx.reports.drafts()).hasSize(1);
    }

    @Test
    void a_second_accepted_tap_for_a_question_conflicts() {
        fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.CLEAR));

        assertThatThrownBy(() -> fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.GARBAGE)))
            .isInstanceOf(WalkRuleViolation.class);
    }

    @Test
    void an_echo_line_is_made_after_a_problem_or_clear_when_the_flag_and_budget_allow() {
        var echoing = fx.submitVoice(true);
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("gadda hai", ProblemType.POTHOLE));

        AnswerResult result = echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q1));

        assertThat(result.echoAvailable()).isTrue();
        assertThat(fx.getEcho().handle(walk.walkId(), walk.token(), result.answerId())).isPresent();
        assertThat(echoing.handle(fx.voice(walk, result.clientAnswerId(), Q1))).isEqualTo(result);
    }

    @Test
    void no_echo_line_when_the_flag_is_off_the_budget_says_no_or_the_outcome_is_stop() {
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("saaf"));
        assertThat(submitVoice.handle(fx.voice(walk, ClientAnswerId.random(), Q1)).echoAvailable()).isFalse();

        var echoing = fx.submitVoice(true);
        fx.budgetAllows.remove(SarvamProduct.TEXT_TO_SPEECH);
        assertThat(echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q2)).echoAvailable()).isFalse();
        fx.budgetAllows.add(SarvamProduct.TEXT_TO_SPEECH);
        fx.budgetAllows.remove(SarvamProduct.CHAT);
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("gadda", ProblemType.POTHOLE));
        assertThat(echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q3)).echoAvailable()).isFalse();

        var fresh = fx.start(false);
        fx.budgetAllows.add(SarvamProduct.CHAT);
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.STOP, "bas"));
        assertThat(echoing.handle(fx.voice(fresh, ClientAnswerId.random(), Q1)).echoAvailable()).isFalse();
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("   "));
        assertThat(echoing.handle(fx.voice(fresh, ClientAnswerId.random(), Q2)).echoAvailable()).isFalse();
    }

    @Test
    void a_failed_or_skipped_echo_line_leaves_the_echo_empty() {
        var echoing = fx.submitVoice(true);
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("saaf hai"));
        fx.echoLine = java.util.Optional.empty();
        AnswerResult noLine = echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q1));

        fx.executor = task -> {
            throw new RejectedExecutionException("full");
        };
        AnswerResult rejected = echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q2));

        fx.executor = Runnable::run;
        fx.echoLine = java.util.Optional.of("line");
        var failing = new EchoLines(true, fx.budget, fx.lineWriter, (text, language, budget) -> {
            throw new IllegalStateException("tts down");
        }, fx.echoStore, Runnable::run);
        var withFailingSpeech = new SubmitVoiceAnswer(fx.access, fx.walks, fx.catalog, fx.understanding, fx.reports,
            fx.transactionRunner, failing, fx.clock);
        AnswerResult failed = withFailingSpeech.handle(fx.voice(walk, ClientAnswerId.random(), Q3));

        assertThat(List.of(noLine, rejected, failed)).allSatisfy(r -> {
            assertThat(r.echoAvailable()).isTrue();
            assertThat(fx.getEcho().handle(walk.walkId(), walk.token(), r.answerId())).isEmpty();
        });
    }
}
