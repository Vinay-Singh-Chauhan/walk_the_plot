package com.walktheplot.understanding.adapter.config;

import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamResilience;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The shared Sarvam HTTP client, with one circuit breaker and bulkhead per product. Every Sarvam
 * adapter (speech, decision, chat, text to speech) injects {@link SarvamClient}; check
 * {@link SarvamProperties#live()} to choose between the live adapter and its fake.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(SarvamProperties.class)
public class SarvamSupportConfiguration {

	private static final Logger log = LoggerFactory.getLogger(SarvamSupportConfiguration.class);

	@Bean
	SarvamResilience sarvamResilience(SarvamProperties properties) {
		log.info("sarvam mode={}", properties.effectiveMode());
		return new SarvamResilience(properties);
	}

	@Bean
	SarvamClient sarvamClient(SarvamProperties properties, SarvamResilience resilience) {
		return new SarvamClient(properties, resilience);
	}
}
