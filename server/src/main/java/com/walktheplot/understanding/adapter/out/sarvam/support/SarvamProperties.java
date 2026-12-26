package com.walktheplot.understanding.adapter.out.sarvam.support;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.net.URI;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under {@code wtp.sarvam}. The key comes from the environment only (SARVAM_API_KEY) and is
 * never printed: {@link #toString()} hides it.
 *
 * <p>mode: {@code live} calls Sarvam, {@code fake} runs offline. When unset, the server runs live if a
 * key is present and fake otherwise, so local runs and CI need no key.
 */
@ConfigurationProperties("wtp.sarvam")
public record SarvamProperties(
	URI baseUrl,
	String apiKey,
	Mode mode,
	Duration connectTimeout,
	Duration minRetryBudget,
	Product speech,
	Product decision,
	Product chat,
	Product textToSpeech,
	Circuit circuit) {

	public enum Mode { LIVE, FAKE }

	/** Per-product limits: the longest one call may take, and how many may run at once (bulkhead). */
	public record Product(Duration timeout, Integer maxConcurrent) {

		Product withDefaults(Duration defaultTimeout, int defaultConcurrent) {
			return new Product(
				timeout == null ? defaultTimeout : timeout,
				maxConcurrent == null ? defaultConcurrent : maxConcurrent);
		}
	}

	/** Circuit breaker per product: opens after repeated failures and answers at once while open. */
	public record Circuit(Integer slidingWindowSize, Integer minimumCalls, Float failureRatePercent,
						  Duration openFor, Integer halfOpenCalls) {

		Circuit withDefaults() {
			return new Circuit(
				slidingWindowSize == null ? 10 : slidingWindowSize,
				minimumCalls == null ? 5 : minimumCalls,
				failureRatePercent == null ? 50f : failureRatePercent,
				openFor == null ? Duration.ofSeconds(30) : openFor,
				halfOpenCalls == null ? 2 : halfOpenCalls);
		}
	}

	public SarvamProperties {
		baseUrl = baseUrl == null ? URI.create("https://api.sarvam.ai") : baseUrl;
		apiKey = apiKey == null ? "" : apiKey.strip();
		connectTimeout = connectTimeout == null ? Duration.ofSeconds(1) : connectTimeout;
		minRetryBudget = minRetryBudget == null ? Duration.ofMillis(1500) : minRetryBudget;
		speech = (speech == null ? new Product(null, null) : speech).withDefaults(Duration.ofMillis(2500), 16);
		decision = (decision == null ? new Product(null, null) : decision).withDefaults(Duration.ofMillis(1000), 16);
		chat = (chat == null ? new Product(null, null) : chat).withDefaults(Duration.ofMillis(2500), 8);
		textToSpeech = (textToSpeech == null ? new Product(null, null) : textToSpeech).withDefaults(Duration.ofSeconds(3), 8);
		circuit = (circuit == null ? new Circuit(null, null, null, null, null) : circuit).withDefaults();
	}

	/** Defaults for everything; handy in tests. */
	public static SarvamProperties defaults(URI baseUrl, String apiKey) {
		return new SarvamProperties(baseUrl, apiKey, null, null, null, null, null, null, null, null);
	}

	/** The mode in force: the configured one, else live when a key is set. */
	public Mode effectiveMode() {
		if (mode != null) {
			return mode;
		}
		return apiKey.isEmpty() ? Mode.FAKE : Mode.LIVE;
	}

	public boolean live() {
		return effectiveMode() == Mode.LIVE;
	}

	public Product product(SarvamProduct product) {
		return switch (product) {
			case SPEECH_TO_TEXT -> speech;
			case DECISION -> decision;
			case CHAT -> chat;
			case TEXT_TO_SPEECH -> textToSpeech;
		};
	}

	@Override
	public String toString() {
		return "SarvamProperties[baseUrl=" + baseUrl + ", apiKey=" + (apiKey.isEmpty() ? "unset" : "set")
			+ ", mode=" + effectiveMode() + "]";
	}
}
