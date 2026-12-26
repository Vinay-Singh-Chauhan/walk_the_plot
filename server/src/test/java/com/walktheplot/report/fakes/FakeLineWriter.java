package com.walktheplot.report.fakes;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.domain.ComplaintFacts;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;

/** A scripted model: returns whatever the test sets, and records the facts it was given. */
public class FakeLineWriter implements LineWriter {

    private volatile Function<ComplaintFacts, Optional<String>> reply = facts -> Optional.empty();
    private final AtomicReference<ComplaintFacts> lastFacts = new AtomicReference<>();
    private final AtomicInteger calls = new AtomicInteger();

    public void replyWith(String text) {
        reply = facts -> Optional.ofNullable(text);
    }

    public void reply(Function<ComplaintFacts, Optional<String>> reply) {
        this.reply = reply;
    }

    public void sleepFor(Duration duration, String text) {
        reply = facts -> {
            try {
                Thread.sleep(duration);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return Optional.of(text);
        };
    }

    public void fail() {
        reply = facts -> {
            throw new IllegalStateException("model down");
        };
    }

    public ComplaintFacts lastFacts() {
        return lastFacts.get();
    }

    public int calls() {
        return calls.get();
    }

    @Override
    public Optional<String> echoLine(Transcript transcript, List<Finding> findings, Language language,
                                     Duration budget) {
        return Optional.empty();
    }

    @Override
    public Optional<String> complaint(ComplaintFacts facts, Language language, Duration budget) {
        calls.incrementAndGet();
        lastFacts.set(facts);
        return reply.apply(facts);
    }
}
