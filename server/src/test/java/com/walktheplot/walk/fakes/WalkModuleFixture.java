package com.walktheplot.walk.fakes;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.walk.application.EchoLines;
import com.walktheplot.walk.application.FinishWalk;
import com.walktheplot.walk.application.GetEchoAudio;
import com.walktheplot.walk.application.GetWalkSummary;
import com.walktheplot.walk.application.StartWalk;
import com.walktheplot.walk.application.SubmitTapAnswer;
import com.walktheplot.walk.application.SubmitVoiceAnswer;
import com.walktheplot.walk.application.WalkAccess;
import com.walktheplot.walk.application.WalkSummary;
import com.walktheplot.walk.application.port.out.EchoAudioStore;
import com.walktheplot.walk.application.port.out.TransactionRunner;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.EnumSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicInteger;

/** The walk module's use cases wired to fakes, the way the Spring configuration wires the real adapters. */
public class WalkModuleFixture {
    public static final Instant NOW = Instant.parse("2026-12-26T10:00:00Z");
    public static final BeatId Q1 = new BeatId("Q1");
    public static final BeatId Q2 = new BeatId("Q2");
    public static final BeatId Q3 = new BeatId("Q3");
    public static final GeoPoint HERE = new GeoPoint(28.6129, 77.2295, 12.5f);
    public static final AudioClip AUDIO = new AudioClip(new byte[] {1, 2, 3}, "audio/webm");

    public final MutableClock clock = new MutableClock(NOW);
    public final InMemoryWalkRepository walks = new InMemoryWalkRepository();
    public final FixedCatalog catalog = new FixedCatalog();
    public final FakeUnderstandAnswer understanding = new FakeUnderstandAnswer();
    public final FakeReports reports = new FakeReports();
    public final AtomicInteger transactions = new AtomicInteger();
    public final TransactionRunner transactionRunner = new TransactionRunner() {
        @Override
        public <T> T inTransaction(java.util.function.Supplier<T> work) {
            transactions.incrementAndGet();
            return work.get();
        }
    };
    public final Map<AnswerId, byte[]> echoAudio = new ConcurrentHashMap<>();
    public final EchoAudioStore echoStore = new EchoAudioStore() {
        @Override
        public void put(AnswerId answerId, byte[] mp3) {
            echoAudio.put(answerId, mp3);
        }

        @Override
        public Optional<byte[]> get(AnswerId answerId) {
            return Optional.ofNullable(echoAudio.get(answerId));
        }
    };
    public final Set<SarvamProduct> budgetAllows = EnumSet.allOf(SarvamProduct.class);
    public final UsageBudget budget = new UsageBudget() {
        @Override
        public boolean allows(SarvamProduct product) {
            return budgetAllows.contains(product);
        }

        @Override
        public void record(SarvamProduct product, long units) {
        }
    };
    public volatile Optional<String> echoLine = Optional.of("Gadda, haan? Thela wahin atka.");
    public final LineWriter lineWriter = new LineWriter() {
        @Override
        public Optional<String> echoLine(com.walktheplot.shared.domain.Transcript transcript,
                                         java.util.List<com.walktheplot.shared.domain.Finding> findings,
                                         Language language, java.time.Duration budget) {
            return echoLine;
        }

        @Override
        public Optional<String> complaint(com.walktheplot.understanding.domain.ComplaintFacts facts,
                                          Language language, java.time.Duration budget) {
            return Optional.empty();
        }
    };
    public final SpeechSynthesizer synthesizer = (text, language, budget) -> Optional.of(new byte[] {(byte) 0xFF, (byte) 0xFB, 0x10});
    public Executor executor = Runnable::run;

    public final WalkAccess access = new WalkAccess(walks, clock);
    public final WalkSummary.Builder summaries = new WalkSummary.Builder(catalog, reports);
    public final StartWalk startWalk =
        new StartWalk(walks, catalog, new Language("hi-IN"), new SecureRandom(), clock);
    public final SubmitTapAnswer submitTap =
        new SubmitTapAnswer(access, walks, catalog, reports, transactionRunner, clock);
    public final FinishWalk finishWalk = new FinishWalk(access, walks, summaries, clock);
    /** Read-only handoff tokens this fake accepts, as "walkId:token". */
    public final Set<String> handoffReadTokens = ConcurrentHashMap.newKeySet();
    public final GetWalkSummary getSummary = new GetWalkSummary(access, walks,
        (walkId, token) -> handoffReadTokens.contains(walkId + ":" + token), summaries);

    public EchoLines echoLines(boolean enabled) {
        return new EchoLines(enabled, budget, lineWriter, synthesizer, echoStore, task -> executor.execute(task));
    }

    public SubmitVoiceAnswer submitVoice(boolean echoEnabled) {
        return new SubmitVoiceAnswer(access, walks, catalog, understanding, reports, transactionRunner,
            echoLines(echoEnabled), clock);
    }

    public GetEchoAudio getEcho() {
        return new GetEchoAudio(access, echoLines(true));
    }

    public StartWalk.StartedWalk start(boolean demo) {
        return startWalk.handle(new StartWalk.Command(demo, Optional.empty(), Optional.empty()));
    }

    public SubmitVoiceAnswer.Command voice(StartWalk.StartedWalk walk, ClientAnswerId id, BeatId beat) {
        return new SubmitVoiceAnswer.Command(walk.walkId(), walk.token(), id, beat, AUDIO, HERE);
    }

    public SubmitTapAnswer.Command tap(StartWalk.StartedWalk walk, ClientAnswerId id, BeatId beat, ClueKey choice) {
        return new SubmitTapAnswer.Command(walk.walkId(), walk.token(), id, beat, choice, HERE);
    }

    /** A clock tests can move. */
    public static final class MutableClock extends Clock {
        private volatile Instant now;

        public MutableClock(Instant now) {
            this.now = now;
        }

        public void advance(java.time.Duration by) {
            now = now.plus(by);
        }

        @Override
        public java.time.ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
