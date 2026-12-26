package com.walktheplot.walk.adapter.out.persistence;

import com.walktheplot.walk.application.port.out.TransactionRunner;
import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** One short transaction with a timeout, so a stuck lock never holds a walker for long. */
@Component
public class WalkTransactionRunner implements TransactionRunner {
    private static final Duration TIMEOUT = Duration.ofSeconds(5);

    private final TransactionTemplate template;

    public WalkTransactionRunner(PlatformTransactionManager transactionManager) {
        this.template = new TransactionTemplate(transactionManager);
        this.template.setTimeout((int) TIMEOUT.toSeconds());
    }

    @Override
    public <T> T inTransaction(Supplier<T> work) {
        return template.execute(status -> work.get());
    }
}
