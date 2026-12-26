package com.walktheplot.walk.application;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.application.port.out.TransactionRunner;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.StoryPack;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import java.time.Clock;
import java.util.Objects;
import java.util.Optional;

/** A tapped answer: a problem becomes one finding at confidence 1.0 and a draft; CLEAR is all clear. */
public final class SubmitTapAnswer {
    private final WalkAccess access;
    private final ContentCatalog catalog;
    private final AnswerSaver saver;
    private final Clock clock;

    public SubmitTapAnswer(WalkAccess access, WalkRepository walks, ContentCatalog catalog,
                           CreateDraftReports reports, TransactionRunner transactions, Clock clock) {
        this.access = access;
        this.catalog = catalog;
        this.saver = new AnswerSaver(walks, reports, transactions);
        this.clock = clock;
    }

    /** point is null when the app sent no location. */
    public record Command(WalkId walkId, String rawToken, ClientAnswerId clientAnswerId, BeatId beatId,
                          ClueKey choice, GeoPoint point) {
        public Command {
            Objects.requireNonNull(clientAnswerId, "client answer id");
            Objects.requireNonNull(beatId, "beat");
            Objects.requireNonNull(choice, "choice");
        }

        @Override
        public String toString() {
            return "SubmitTapAnswer.Command[" + walkId + ", " + beatId + ", " + choice + "]";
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
        if (pack.question(command.beatId()).isEmpty()) {
            throw new WalkRuleViolation(WalkRuleViolation.Reason.NOT_A_QUESTION);
        }
        walk.ensureOpenFor(command.beatId());

        AnswerSaver.Saved saved = saver.save(walk.id(), command.clientAnswerId(),
            fresh -> fresh.recordTap(AnswerId.random(), command.clientAnswerId(), command.beatId(), command.choice(),
                clock.instant()),
            command.point());
        return AnswerResult.of(saved.answer());
    }
}
