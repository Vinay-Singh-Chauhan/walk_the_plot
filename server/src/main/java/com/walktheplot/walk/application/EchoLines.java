package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.walk.application.port.out.EchoAudioStore;
import com.walktheplot.walk.domain.Answer;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Optional live echo line after a PROBLEM or CLEAR voice answer (feature flag, budget permitting). Made in the
 * background after the answer is saved; the app never waits for it and plays the recorded clue regardless.
 */
public final class EchoLines {
    static final Duration LINE_BUDGET = Duration.ofMillis(2500);
    static final Duration SPEECH_BUDGET = Duration.ofSeconds(3);
    private static final Logger log = LoggerFactory.getLogger(EchoLines.class);

    private final boolean enabled;
    private final UsageBudget budget;
    private final LineWriter lineWriter;
    private final SpeechSynthesizer synthesizer;
    private final EchoAudioStore store;
    private final Executor executor;

    public EchoLines(boolean enabled, UsageBudget budget, LineWriter lineWriter, SpeechSynthesizer synthesizer,
                     EchoAudioStore store, Executor executor) {
        this.enabled = enabled;
        this.budget = budget;
        this.lineWriter = lineWriter;
        this.synthesizer = synthesizer;
        this.store = store;
        this.executor = executor;
    }

    /** True when an echo line should be made for this voice result. */
    boolean wanted(Outcome outcome, Transcript transcript) {
        return enabled
            && Answer.playsClue(outcome)
            && transcript != null && !transcript.isBlank()
            && budget.allows(SarvamProduct.CHAT)
            && budget.allows(SarvamProduct.TEXT_TO_SPEECH);
    }

    /** Starts making the echo line in the background. Never throws. */
    void start(Answer answer, Language language) {
        if (!answer.echoRequested() || answer.transcript() == null) {
            return;
        }
        try {
            executor.execute(() -> make(answer, language));
        } catch (RejectedExecutionException e) {
            log.warn("echo line skipped: background queue full");
        }
    }

    public Optional<byte[]> audio(AnswerId answerId) {
        return store.get(answerId);
    }

    private void make(Answer answer, Language language) {
        try {
            lineWriter.echoLine(answer.transcript(), answer.findings(), language, LINE_BUDGET)
                .flatMap(line -> synthesizer.synthesize(line, language, SPEECH_BUDGET))
                .filter(mp3 -> mp3.length > 0)
                .ifPresent(mp3 -> store.put(answer.id(), mp3));
        } catch (RuntimeException e) {
            log.warn("echo line failed: {}", e.getClass().getSimpleName());
        }
    }
}
