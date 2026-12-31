package com.walktheplot.bootstrap.adapter.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Per-IP request limits from the technical solution, "Starting limits". The per-walk limit on
 * voice answers (8 a walk) belongs to the walk module, not here. Missing values fall back to the
 * PRD numbers.
 *
 * @param enabled turn every limit off (only for load tests against a fake Sarvam)
 * @param trustedProxies IPs or CIDRs whose {@code X-Forwarded-For} is believed (env {@code TRUSTED_PROXIES})
 * @param maxTrackedClients cap on remembered client keys; idle ones are dropped past this
 * @param startWalk {@code POST /api/v1/walks}: 30 an hour
 * @param voiceAnswer {@code POST /api/v1/walks/{id}/answers}: 30 a minute
 * @param map {@code GET /api/v1/reports}: 60 a minute
 * @param handoffRedeem {@code POST /api/v1/handoffs/redeem}: 10 an hour
 * @param testerSignup {@code POST /api/v1/testers}: 20 an hour
 * @param googleSignIn {@code POST /api/v1/auth/google}: 30 an hour
 */
@ConfigurationProperties("wtp.rate-limit")
public record RateLimitProperties(Boolean enabled, List<String> trustedProxies, Integer maxTrackedClients,
		Limit startWalk, Limit voiceAnswer, Limit map, Limit handoffRedeem,
		Limit testerSignup, Limit googleSignIn) {

	public RateLimitProperties {
		enabled = (enabled == null) ? Boolean.TRUE : enabled;
		trustedProxies = (trustedProxies == null) ? List.of("127.0.0.1/32", "::1/128") : List.copyOf(trustedProxies);
		maxTrackedClients = (maxTrackedClients == null) ? 100_000 : maxTrackedClients;
		startWalk = Limit.orDefault(startWalk, 30, Duration.ofHours(1));
		voiceAnswer = Limit.orDefault(voiceAnswer, 30, Duration.ofMinutes(1));
		map = Limit.orDefault(map, 60, Duration.ofMinutes(1));
		handoffRedeem = Limit.orDefault(handoffRedeem, 10, Duration.ofHours(1));
		testerSignup = Limit.orDefault(testerSignup, 20, Duration.ofHours(1));
		googleSignIn = Limit.orDefault(googleSignIn, 30, Duration.ofHours(1));
	}

	/** {@code capacity} requests per {@code period}, refilled smoothly. */
	public record Limit(Integer capacity, Duration period) {

		public Limit {
			if (capacity != null && capacity < 1) {
				throw new IllegalArgumentException("rate limit capacity must be at least 1");
			}
			if (period != null && (period.isZero() || period.isNegative())) {
				throw new IllegalArgumentException("rate limit period must be positive");
			}
		}

		static Limit orDefault(Limit given, int capacity, Duration period) {
			if (given == null) {
				return new Limit(capacity, period);
			}
			return new Limit((given.capacity() == null) ? capacity : given.capacity(),
					(given.period() == null) ? period : given.period());
		}

	}

}
