package com.walktheplot.walk.adapter.config;

import com.walktheplot.walk.adapter.in.schedule.WalkRetentionJob;
import com.walktheplot.walk.application.WalkDataRetention;
import com.walktheplot.walk.application.port.out.WalkRepository;
import java.time.Clock;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Walk data retention: transcripts after 7 days, unfinished walks after 24 hours. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class WalkPersistenceConfiguration {

    @Bean
    WalkDataRetention walkDataRetention(WalkRepository walkRepository) {
        return new WalkDataRetention(walkRepository, Clock.systemUTC());
    }

    @Bean
    @ConditionalOnProperty(name = "wtp.walk.cleanup-enabled", havingValue = "true", matchIfMissing = true)
    WalkRetentionJob walkRetentionJob(WalkDataRetention walkDataRetention) {
        return new WalkRetentionJob(walkDataRetention);
    }
}
