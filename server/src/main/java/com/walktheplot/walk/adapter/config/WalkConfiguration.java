package com.walktheplot.walk.adapter.config;

import com.walktheplot.handoff.application.port.in.VerifyHandoffToken;
import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.walk.adapter.out.content.PackFileCatalog;
import com.walktheplot.walk.adapter.out.echo.InMemoryEchoAudioStore;
import com.walktheplot.walk.application.EchoLines;
import com.walktheplot.walk.application.FinishWalk;
import com.walktheplot.walk.application.GetEchoAudio;
import com.walktheplot.walk.application.GetWalkSummary;
import com.walktheplot.walk.application.StartWalk;
import com.walktheplot.walk.application.SubmitTapAnswer;
import com.walktheplot.walk.application.SubmitVoiceAnswer;
import com.walktheplot.walk.application.WalkAccess;
import com.walktheplot.walk.application.WalkSummary;
import com.walktheplot.walk.application.WalkTokenVerifier;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.application.port.out.EchoAudioStore;
import com.walktheplot.walk.application.port.out.TransactionRunner;
import com.walktheplot.walk.application.port.out.WalkRepository;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.support.ResourcePatternResolver;

/** Wires the walk use cases to their ports. Cross-module ports come from their modules (or the fail-closed stand-ins). */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(WalkPackProperties.class)
public class WalkConfiguration {
    private static final int ECHO_CACHE_SIZE = 256;
    private final Clock clock = Clock.systemUTC();

    @Bean
    PackFileCatalog walkContentCatalog(ResourcePatternResolver resolver, WalkPackProperties packs) {
        return new PackFileCatalog(resolver, packs.location(), packs.preferred(), packs.demoPreferred(),
            packs.urlTemplate());
    }

    @Bean
    WalkAccess walkAccess(WalkRepository walkRepository) {
        return new WalkAccess(walkRepository, clock);
    }

    @Bean
    VerifyWalkToken walkTokenVerifier(WalkAccess walkAccess, WalkRepository walkRepository) {
        return new WalkTokenVerifier(walkAccess, walkRepository);
    }

    @Bean
    WalkSummary.Builder walkSummaryBuilder(ContentCatalog walkContentCatalog, ListWalkReports listWalkReports) {
        return new WalkSummary.Builder(walkContentCatalog, listWalkReports);
    }

    @Bean
    StartWalk startWalk(WalkRepository walkRepository, ContentCatalog walkContentCatalog, WalkPackProperties packs) {
        if (packs.defaultLanguage() == null || packs.defaultLanguage().isBlank()) {
            throw new IllegalStateException("set wtp.packs.default-language (PACKS_DEFAULT_LANGUAGE)");
        }
        return new StartWalk(walkRepository, walkContentCatalog, new Language(packs.defaultLanguage()),
            new SecureRandom(), clock);
    }

    /**
     * Two background threads and a short queue for echo lines; extra work is dropped, never queued for long.
     * Deliberately not an Executor bean, so Spring Boot's own task executor stays in place for other modules.
     */
    static final class EchoWorkers implements DisposableBean {
        private final ThreadPoolExecutor executor;

        EchoWorkers() {
            AtomicInteger count = new AtomicInteger();
            this.executor = new ThreadPoolExecutor(2, 2, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<>(32), task -> {
                Thread thread = new Thread(task, "walk-echo-" + count.incrementAndGet());
                thread.setDaemon(true);
                return thread;
            }, new ThreadPoolExecutor.AbortPolicy());
            this.executor.allowCoreThreadTimeOut(true);
        }

        void execute(Runnable task) {
            executor.execute(task);
        }

        @Override
        public void destroy() {
            executor.shutdownNow();
        }
    }

    @Bean
    EchoWorkers walkEchoWorkers() {
        return new EchoWorkers();
    }

    @Bean
    EchoAudioStore walkEchoAudioStore() {
        return new InMemoryEchoAudioStore(ECHO_CACHE_SIZE, clock);
    }

    @Bean
    EchoLines walkEchoLines(@Value("${wtp.features.echo:false}") boolean echoEnabled, UsageBudget usageBudget,
                            LineWriter lineWriter, SpeechSynthesizer speechSynthesizer,
                            EchoAudioStore walkEchoAudioStore, EchoWorkers walkEchoWorkers) {
        return new EchoLines(echoEnabled, usageBudget, lineWriter, speechSynthesizer, walkEchoAudioStore,
            walkEchoWorkers::execute);
    }

    @Bean
    SubmitVoiceAnswer submitVoiceAnswer(WalkAccess walkAccess, WalkRepository walkRepository,
                                        ContentCatalog walkContentCatalog, UnderstandAnswer understandAnswer,
                                        CreateDraftReports createDraftReports, TransactionRunner walkTransactionRunner,
                                        EchoLines walkEchoLines) {
        return new SubmitVoiceAnswer(walkAccess, walkRepository, walkContentCatalog, understandAnswer,
            createDraftReports, walkTransactionRunner, walkEchoLines, clock);
    }

    @Bean
    SubmitTapAnswer submitTapAnswer(WalkAccess walkAccess, WalkRepository walkRepository,
                                    ContentCatalog walkContentCatalog, CreateDraftReports createDraftReports,
                                    TransactionRunner walkTransactionRunner) {
        return new SubmitTapAnswer(walkAccess, walkRepository, walkContentCatalog, createDraftReports,
            walkTransactionRunner, clock);
    }

    @Bean
    FinishWalk finishWalk(WalkAccess walkAccess, WalkRepository walkRepository, WalkSummary.Builder walkSummaryBuilder) {
        return new FinishWalk(walkAccess, walkRepository, walkSummaryBuilder, clock);
    }

    /** Read-only handoff tokens open the summary too; with no handoff module, none is accepted. */
    @Bean
    GetWalkSummary getWalkSummary(WalkAccess walkAccess, WalkRepository walkRepository,
                                  ObjectProvider<VerifyHandoffToken> verifyHandoffToken,
                                  WalkSummary.Builder walkSummaryBuilder) {
        VerifyHandoffToken handoffs = verifyHandoffToken.getIfAvailable(() -> (walkId, token) -> false);
        return new GetWalkSummary(walkAccess, walkRepository, handoffs, walkSummaryBuilder);
    }

    @Bean
    GetEchoAudio getEchoAudio(WalkAccess walkAccess, EchoLines walkEchoLines) {
        return new GetEchoAudio(walkAccess, walkEchoLines);
    }
}
