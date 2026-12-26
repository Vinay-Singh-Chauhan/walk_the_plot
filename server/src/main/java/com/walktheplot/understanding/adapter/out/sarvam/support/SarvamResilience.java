package com.walktheplot.understanding.adapter.out.sarvam.support;

import com.walktheplot.understanding.domain.SarvamProduct;
import io.github.resilience4j.bulkhead.Bulkhead;
import io.github.resilience4j.bulkhead.BulkheadConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import java.time.Duration;
import java.util.EnumMap;
import java.util.Map;

/**
 * One circuit breaker and one bulkhead per Sarvam product, so a slow writer (chat) can never take
 * the connections that speech and decisions need. Bulkheads never queue: a full one fails at once.
 */
public final class SarvamResilience {

	private final Map<SarvamProduct, CircuitBreaker> breakers = new EnumMap<>(SarvamProduct.class);
	private final Map<SarvamProduct, Bulkhead> bulkheads = new EnumMap<>(SarvamProduct.class);
	private final Map<SarvamProduct, Duration> timeouts = new EnumMap<>(SarvamProduct.class);

	public SarvamResilience(SarvamProperties properties) {
		SarvamProperties.Circuit circuit = properties.circuit();
		CircuitBreakerConfig breakerConfig = CircuitBreakerConfig.custom()
			.slidingWindowType(CircuitBreakerConfig.SlidingWindowType.COUNT_BASED)
			.slidingWindowSize(circuit.slidingWindowSize())
			.minimumNumberOfCalls(circuit.minimumCalls())
			.failureRateThreshold(circuit.failureRatePercent())
			.waitDurationInOpenState(circuit.openFor())
			.permittedNumberOfCallsInHalfOpenState(circuit.halfOpenCalls())
			.automaticTransitionFromOpenToHalfOpenEnabled(false)
			.build();
		for (SarvamProduct product : SarvamProduct.values()) {
			SarvamProperties.Product settings = properties.product(product);
			String name = "sarvam-" + product.name().toLowerCase().replace('_', '-');
			breakers.put(product, CircuitBreaker.of(name, breakerConfig));
			bulkheads.put(product, Bulkhead.of(name, BulkheadConfig.custom()
				.maxConcurrentCalls(settings.maxConcurrent())
				.maxWaitDuration(Duration.ZERO)
				.build()));
			timeouts.put(product, settings.timeout());
		}
	}

	public CircuitBreaker circuitBreaker(SarvamProduct product) {
		return breakers.get(product);
	}

	public Bulkhead bulkhead(SarvamProduct product) {
		return bulkheads.get(product);
	}

	/** The longest one call to this product may take, before the caller's own budget is applied. */
	public Duration timeout(SarvamProduct product) {
		return timeouts.get(product);
	}

	/** True while calls to this product are refused without trying (circuit open). */
	public boolean isOpen(SarvamProduct product) {
		CircuitBreaker.State state = breakers.get(product).getState();
		return state == CircuitBreaker.State.OPEN || state == CircuitBreaker.State.FORCED_OPEN;
	}
}
