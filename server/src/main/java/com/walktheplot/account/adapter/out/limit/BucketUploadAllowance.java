package com.walktheplot.account.adapter.out.limit;

import com.walktheplot.account.application.AccountExceptions.TooManyUploads;
import com.walktheplot.account.application.port.out.UploadAllowance;
import com.walktheplot.account.domain.AccountId;
import io.github.bucket4j.Bucket;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.springframework.stereotype.Component;

/** 60 uploads an hour for each account, in memory like the per-IP limits: we run one server. */
@Component
class BucketUploadAllowance implements UploadAllowance {

    private static final int UPLOADS = 60;
    private static final Duration PERIOD = Duration.ofHours(1);
    private static final int MAX_TRACKED = 100_000;

    private final Map<AccountId, Bucket> buckets = new ConcurrentHashMap<>();

    @Override
    public void spendOne(AccountId account) {
        if (buckets.size() >= MAX_TRACKED) {
            // A full bucket remembers nothing, so forgetting it changes nothing.
            buckets.values().removeIf(bucket -> bucket.getAvailableTokens() >= UPLOADS);
        }
        var probe = buckets.computeIfAbsent(account, id -> Bucket.builder()
                .addLimit(limit -> limit.capacity(UPLOADS).refillGreedy(UPLOADS, PERIOD)).build())
            .tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            throw new TooManyUploads(Math.max(1, TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill()) + 1));
        }
    }
}
