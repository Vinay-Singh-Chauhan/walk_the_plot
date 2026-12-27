package com.walktheplot.walk.application;

import static com.walktheplot.walk.fakes.WalkModuleFixture.Q1;
import static com.walktheplot.walk.fakes.WalkModuleFixture.Q2;
import static com.walktheplot.walk.fakes.WalkModuleFixture.Q3;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.CaseId;
import com.walktheplot.walk.domain.TokenHash;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.fakes.FakeUnderstandAnswer;
import com.walktheplot.walk.fakes.InMemoryWalkRepository;
import com.walktheplot.walk.fakes.WalkModuleFixture;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** StartWalk, FinishWalk, GetWalkSummary, GetEchoAudio, VerifyWalkToken and the retention job. */
class WalkLifecycleTests {

    final WalkModuleFixture fx = new WalkModuleFixture();

    // ---------- StartWalk ----------

    @Test
    void a_new_walk_gets_a_256_bit_token_of_which_only_the_hash_is_stored() {
        StartWalk.StartedWalk started = fx.start(false);

        assertThat(started.token()).hasSize(43).matches("^[A-Za-z0-9_-]+$");
        assertThat(Base64.getUrlDecoder().decode(started.token())).hasSize(32);
        Walk stored = fx.walks.find(started.walkId()).orElseThrow();
        assertThat(stored.tokenHash()).isEqualTo(TokenHash.of(started.token()));
        assertThat(started.toString()).doesNotContain(started.token());
        assertThat(fx.start(false).token()).isNotEqualTo(started.token());
    }

    @Test
    void a_new_walk_plays_the_default_language_pack_unless_another_language_is_asked_for() {
        StartWalk.StartedWalk hindi = fx.start(false);
        StartWalk.StartedWalk tamil =
            fx.startWalk.handle(new StartWalk.Command(true, Optional.of(new Language("ta-IN")), Optional.empty()));

        assertThat(hindi.packId()).isEqualTo("sample-hi");
        assertThat(hindi.packVersion()).isEqualTo(1);
        assertThat(hindi.packUrl()).isEqualTo("/packs/sample-hi/v1/pack.json");
        assertThat(hindi.demo()).isFalse();
        assertThat(hindi.language()).isEqualTo(new Language("hi-IN"));
        assertThat(tamil.language()).isEqualTo(new Language("ta-IN"));
        assertThat(tamil.packId()).isEqualTo("sample-ta");
        assertThat(tamil.demo()).isTrue();
        assertThat(fx.walks.find(tamil.walkId()).orElseThrow().language()).isEqualTo(new Language("ta-IN"));
        assertThat(new StartWalk.Command(false, null, null).language()).isEmpty();
    }

    @Test
    void a_language_without_a_pack_is_refused() {
        assertThatThrownBy(() -> fx.startWalk.handle(new StartWalk.Command(false, Optional.of(new Language("bn-IN")),
                Optional.empty())))
            .isInstanceOfSatisfying(StartWalk.NoPackForLanguageException.class,
                e -> assertThat(e.requested()).isTrue());
        var noDefault = new StartWalk(fx.walks, fx.catalog, new Language("bn-IN"), new SecureRandom(), fx.clock);
        assertThatThrownBy(() -> noDefault.handle(new StartWalk.Command(false, Optional.empty(), Optional.empty())))
            .isInstanceOfSatisfying(StartWalk.NoPackForLanguageException.class,
                e -> assertThat(e.requested()).isFalse());
        assertThatThrownBy(() -> new StartWalk(fx.walks, fx.catalog, null, new SecureRandom(), fx.clock))
            .isInstanceOf(NullPointerException.class);
    }

    @Test
    void a_walk_plays_the_case_that_was_asked_for_or_refuses_an_unknown_one() {
        var known = fx.startWalk.handle(
            new StartWalk.Command(false, Optional.empty(), Optional.of(new CaseId("sample"))));
        assertThat(known.packId()).isEqualTo("sample-hi");

        assertThatThrownBy(() -> fx.startWalk.handle(
                new StartWalk.Command(false, Optional.empty(), Optional.of(new CaseId("no-such-case")))))
            .isInstanceOf(StartWalk.NoPackForCaseException.class);
        assertThatThrownBy(() -> new CaseId("../etc")).isInstanceOf(IllegalArgumentException.class);
    }

    // ---------- FinishWalk and summary ----------

    @Test
    void finishing_twice_returns_the_same_summary() {
        var walk = fx.start(false);

        WalkSummary first = fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), walk.token(),
            new StepCount(1240), 610));
        fx.clock.advance(Duration.ofMinutes(5));
        WalkSummary second = fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), walk.token(),
            new StepCount(9999), 9999));

        assertThat(second).isEqualTo(first);
        assertThat(first.steps()).isEqualTo(1240);
        assertThat(first.activeSeconds()).isEqualTo(610);
        assertThat(fx.walks.find(walk.walkId()).orElseThrow().endedAt()).contains(WalkModuleFixture.NOW);
    }

    @Test
    void a_finish_that_loses_the_race_returns_the_winning_numbers() {
        var walk = fx.start(false);
        var racing = new InMemoryWalkRepository() {
            @Override
            public void update(Walk w) {
                fx.walks.update(w);
                throw new StaleWalkException();
            }

            @Override
            public Optional<Walk> find(WalkId id) {
                return fx.walks.find(id);
            }
        };
        var finish = new FinishWalk(new WalkAccess(racing, fx.clock), racing, fx.summaries, fx.clock);

        WalkSummary summary = finish.handle(new FinishWalk.Command(walk.walkId(), walk.token(), new StepCount(7), 8));

        assertThat(summary.steps()).isEqualTo(7);
    }

    @Test
    void the_summary_lists_clues_in_story_order_and_reports_that_are_not_deleted() {
        var walk = fx.start(false);
        fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q3, ClueKey.STREETLIGHT));
        fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q1, ClueKey.POTHOLE));
        fx.understanding.willReturn(FakeUnderstandAnswer.of(Outcome.STOP, "bas"));
        fx.submitVoice(false).handle(fx.voice(walk, ClientAnswerId.random(), Q2));
        fx.reports.markDeleted(fx.reports.drafts().getFirst().id());

        WalkSummary summary = fx.getSummary.handle(walk.walkId(), walk.token());

        assertThat(summary.walkId()).isEqualTo(walk.walkId());
        assertThat(summary.clues()).containsExactly(
            new WalkSummary.Clue(Q1, ClueKey.POTHOLE), new WalkSummary.Clue(Q3, ClueKey.STREETLIGHT));
        assertThat(summary.reports()).singleElement().satisfies(r -> assertThat(r.type()).isEqualTo(ProblemType.POTHOLE));
        assertThat(summary.steps()).isZero();
    }

    @Test
    void the_summary_and_finish_refuse_other_walks_tokens() {
        var mine = fx.start(false);
        var theirs = fx.start(false);

        assertThatThrownBy(() -> fx.getSummary.handle(mine.walkId(), theirs.token()))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.finishWalk.handle(new FinishWalk.Command(mine.walkId(), theirs.token(),
            new StepCount(1), 1))).isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.getSummary.handle(null, mine.token()))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.getSummary.handle(mine.walkId(), ""))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
    }

    @Test
    void the_token_expires_24_hours_after_the_walk_ends() {
        var walk = fx.start(false);
        fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), walk.token(), new StepCount(1), 1));

        fx.clock.advance(Duration.ofHours(24));
        assertThat(fx.getSummary.handle(walk.walkId(), walk.token())).isNotNull();
        fx.clock.advance(Duration.ofSeconds(1));
        assertThatThrownBy(() -> fx.getSummary.handle(walk.walkId(), walk.token()))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
    }

    @Test
    void a_read_only_handoff_token_opens_the_summary_but_cannot_finish_the_walk() {
        var walk = fx.start(false);
        fx.handoffReadTokens.add(walk.walkId() + ":read-token");

        assertThat(fx.getSummary.handle(walk.walkId(), "read-token").walkId()).isEqualTo(walk.walkId());
        assertThatThrownBy(() -> fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), "read-token",
            new StepCount(1), 1))).isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.getSummary.handle(walk.walkId(), "other-token"))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        assertThatThrownBy(() -> fx.getSummary.handle(walk.walkId(), null))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
        fx.handoffReadTokens.add(WalkId.random() + ":x");
        assertThatThrownBy(() -> fx.getSummary.handle(WalkId.random(), "x"))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
    }

    // ---------- Echo audio ----------

    @Test
    void echo_audio_is_returned_only_for_the_walks_own_answers() {
        var walk = fx.start(false);
        var echoing = fx.submitVoice(true);
        fx.understanding.willReturn(FakeUnderstandAnswer.problem("gadda", ProblemType.POTHOLE));
        AnswerResult answer = echoing.handle(fx.voice(walk, ClientAnswerId.random(), Q1));
        AnswerResult tapped = fx.submitTap.handle(fx.tap(walk, ClientAnswerId.random(), Q2, ClueKey.CLEAR));

        assertThat(fx.getEcho().handle(walk.walkId(), walk.token(), answer.answerId())).isPresent();
        assertThat(fx.getEcho().handle(walk.walkId(), walk.token(), tapped.answerId())).isEmpty();
        assertThatThrownBy(() -> fx.getEcho().handle(walk.walkId(), walk.token(), AnswerId.random()))
            .isInstanceOf(GetEchoAudio.AnswerNotFoundException.class);
        assertThatThrownBy(() -> fx.getEcho().handle(walk.walkId(), walk.token(), null))
            .isInstanceOf(GetEchoAudio.AnswerNotFoundException.class);
        var other = fx.start(false);
        assertThatThrownBy(() -> fx.getEcho().handle(walk.walkId(), other.token(), answer.answerId()))
            .isInstanceOf(WalkAccess.WalkAccessDeniedException.class);
    }

    // ---------- VerifyWalkToken ----------

    @Test
    void the_token_verifier_checks_ownership_expiry_and_demo() {
        var walk = fx.start(true);
        var other = fx.start(false);
        var verifier = new WalkTokenVerifier(fx.access, fx.walks);

        assertThat(verifier.owns(walk.walkId(), walk.token())).isTrue();
        assertThat(verifier.owns(walk.walkId(), other.token())).isFalse();
        assertThat(verifier.owns(walk.walkId(), null)).isFalse();
        assertThat(verifier.owns(WalkId.random(), walk.token())).isFalse();
        assertThat(verifier.isDemo(walk.walkId())).isTrue();
        assertThat(verifier.isDemo(other.walkId())).isFalse();
        assertThat(verifier.isDemo(WalkId.random())).isFalse();
        assertThat(verifier.isDemo(null)).isFalse();
        assertThat(verifier.isFinished(walk.walkId())).isFalse();
        assertThat(verifier.isFinished(null)).isFalse();
        assertThat(verifier.isFinished(WalkId.random())).isFalse();

        fx.finishWalk.handle(new FinishWalk.Command(walk.walkId(), walk.token(), new StepCount(1), 1));
        assertThat(verifier.isFinished(walk.walkId())).isTrue();
        fx.clock.advance(Duration.ofHours(25));
        assertThat(verifier.owns(walk.walkId(), walk.token())).isFalse();
        com.walktheplot.walk.application.port.in.VerifyWalkToken standIn = new com.walktheplot.walk.application.port.in.VerifyWalkToken() {
            @Override
            public boolean owns(WalkId walkId, String rawToken) {
                return false;
            }

            @Override
            public boolean isDemo(WalkId walkId) {
                return false;
            }
        };
        assertThat(standIn.isFinished(walk.walkId())).isFalse();
    }

    // ---------- Retention ----------

    @Test
    void transcripts_go_after_7_days_and_unfinished_walks_after_24_hours() {
        var finished = fx.start(false);
        var abandoned = fx.start(false);
        fx.understanding.willReturn(FakeUnderstandAnswer.clear("raasta saaf hai"));
        fx.submitVoice(false).handle(fx.voice(finished, ClientAnswerId.random(), Q1));
        fx.finishWalk.handle(new FinishWalk.Command(finished.walkId(), finished.token(), new StepCount(1), 1));
        var retention = new WalkDataRetention(fx.walks, fx.clock);

        fx.clock.advance(Duration.ofHours(23));
        assertThat(retention.run()).isEqualTo(new WalkDataRetention.Result(0, 0));
        fx.clock.advance(Duration.ofHours(2));
        assertThat(retention.run()).isEqualTo(new WalkDataRetention.Result(0, 1));
        assertThat(fx.walks.find(abandoned.walkId())).isEmpty();
        fx.clock.advance(Duration.ofDays(7));
        assertThat(retention.run()).isEqualTo(new WalkDataRetention.Result(1, 0));
        assertThat(fx.walks.find(finished.walkId()).orElseThrow().answers().getFirst().transcript()).isNull();
    }

    @Test
    void the_repository_exceptions_explain_themselves() {
        assertThat(new WalkRepository.StaleWalkException()).hasMessageContaining("changed");
        assertThat(new WalkRepository.DuplicateClientAnswerException()).hasMessageContaining("already");
    }
}
