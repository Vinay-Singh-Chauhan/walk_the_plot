package com.walktheplot.walk.application;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.application.port.out.TransactionRunner;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.StoryPack;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import java.time.Clock;
import java.time.Duration;
import java.util.Objects;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * A spoken answer: check the walk, return a stored result for a retry, understand the audio within 4.5 s
 * (outside any transaction), then save the answer and its drafts in one short transaction.
 * Sarvam trouble becomes NEEDS_TAP, never an error.
 */
public final class SubmitVoiceAnswer {
    static final Duration UNDERSTANDING_BUDGET = Duration.ofMillis(4500);
    private static final Logger log = LoggerFactory.getLogger(SubmitVoiceAnswer.class);

    private final WalkAccess access;
    private final ContentCatalog catalog;
    private final UnderstandAnswer understanding;
    private final AnswerSaver saver;
    private final EchoLines echoLines;
    private final Clock clock;

    public SubmitVoiceAnswer(WalkAccess access, WalkRepository walks, ContentCatalog catalog,
                             UnderstandAnswer understanding, CreateDraftReports reports,
                             TransactionRunner transactions, EchoLines echoLines, Clock clock) {
        this.access = access;
        this.catalog = catalog;
        this.understanding = understanding;
        this.saver = new AnswerSaver(walks, reports, transactions);
        this.echoLines = echoLines;
        this.clock = clock;
    }

    /** point is null when the app sent no location. */
    public record Command(WalkId walkId, String rawToken, ClientAnswerId clientAnswerId, BeatId beatId,
                          AudioClip audio, GeoPoint point) {
        public Command {
            Objects.requireNonNull(clientAnswerId, "client answer id");
            Objects.requireNonNull(beatId, "beat");
            Objects.requireNonNull(audio, "audio");
        }

        @Override
        public String toString() {
            return "SubmitVoiceAnswer.Command[" + walkId + ", " + beatId + "]";
        }
    }

    public AnswerResult handle(Command command) {
        Walk walk = access.load(command.walkId(), command.rawToken());
        Optional<Answer> existing = walk.answer(command.clientAnswerId());
        if (existing.isPresent()) {
            return AnswerResult.of(existing.get());
        }
        StoryPack pack = catalog.find(walk.packId(), walk.packVersion())
            .orElseThrow(() -> new IllegalStateException("pack of this walk is missing"));
        StoryPack.Question question = pack.question(command.beatId())
            .orElseThrow(() -> new WalkRuleViolation(WalkRuleViolation.Reason.NOT_A_QUESTION));
        walk.ensureOpenFor(command.beatId());

        UnderstandAnswer.Result understood = walk.voiceLimitReached()
            ? new UnderstandAnswer.Result(Assessment.needsTap(), null)
            : understand(command.audio(), new QuestionContext(command.beatId(), question.text(), walk.language(),
                walk.attemptFor(command.beatId())), pack);
        Assessment assessment = understood.assessment();
        Transcript transcript = understood.transcript();
        boolean echo = echoLines.wanted(assessment.outcome(), transcript);

        AnswerSaver.Saved saved = saver.save(walk.id(), command.clientAnswerId(),
            fresh -> fresh.recordVoice(AnswerId.random(), command.clientAnswerId(), command.beatId(),
                assessment.outcome(), assessment.findings(), assessment.clueKey(), transcript, echo,
                clock.instant()),
            command.point());
        if (saved.created()) {
            echoLines.start(saved.answer(), walk.language());
        }
        return AnswerResult.of(saved.answer());
    }

    private UnderstandAnswer.Result understand(AudioClip audio, QuestionContext context, StoryPack pack) {
        try {
            UnderstandAnswer.Result result =
                understanding.understand(audio, context, pack.evaluator(), UNDERSTANDING_BUDGET);
            if (result == null || result.assessment() == null) {
                return new UnderstandAnswer.Result(Assessment.needsTap(), null);
            }
            return result;
        } catch (RuntimeException e) {
            log.warn("answer understanding failed, offering taps: {}", e.getClass().getSimpleName());
            return new UnderstandAnswer.Result(Assessment.needsTap(), null);
        }
    }
}
