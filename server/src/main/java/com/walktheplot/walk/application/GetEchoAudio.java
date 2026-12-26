package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.domain.Walk;
import java.util.Optional;

/** The echo line mp3 for one of the walk's answers, if it was made in time. */
public final class GetEchoAudio {
    private final WalkAccess access;
    private final EchoLines echoLines;

    public GetEchoAudio(WalkAccess access, EchoLines echoLines) {
        this.access = access;
        this.echoLines = echoLines;
    }

    /**
     * @return the mp3, or empty when there is no echo line (yet)
     * @throws AnswerNotFoundException when the walk has no such answer
     */
    public Optional<byte[]> handle(WalkId walkId, String rawToken, AnswerId answerId) {
        Walk walk = access.load(walkId, rawToken);
        if (answerId == null || walk.answer(answerId).isEmpty()) {
            throw new AnswerNotFoundException();
        }
        return echoLines.audio(answerId);
    }

    public static final class AnswerNotFoundException extends RuntimeException {
        public AnswerNotFoundException() {
            super("no such answer in this walk");
        }
    }
}
