package com.walktheplot.understanding.adapter.out.sarvam.support;

import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException.Reason;
import io.github.resilience4j.bulkhead.Bulkhead;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.timelimiter.TimeLimiter;
import io.github.resilience4j.timelimiter.TimeLimiterConfig;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The one way this server talks to Sarvam. Every call:
 * <ul>
 *   <li>takes the smaller of the product's timeout and the caller's budget (Resilience4j time limiter);</li>
 *   <li>runs inside the product's bulkhead and circuit breaker, failing at once while the circuit is open;</li>
 *   <li>retries once, only after a dropped connection, and only if enough budget remains;</li>
 *   <li>never retries a reply with a status code (4xx or 5xx);</li>
 *   <li>throws {@link UnderstandingUnavailableException} on any failure, with no body, audio, transcript or key
 *       in its message or in the log line.</li>
 * </ul>
 * Shared by every Sarvam adapter (speech, decision, chat, text to speech).
 */
public final class SarvamClient {

	private static final Logger log = LoggerFactory.getLogger(SarvamClient.class);

	private final HttpClient http;
	private final URI baseUrl;
	private final String apiKey;
	private final Duration minRetryBudget;
	private final SarvamResilience resilience;

	public SarvamClient(SarvamProperties properties, SarvamResilience resilience) {
		this(newHttpClient(properties), properties, resilience);
	}

	public SarvamClient(HttpClient http, SarvamProperties properties, SarvamResilience resilience) {
		this.http = http;
		String base = properties.baseUrl().toString();
		this.baseUrl = URI.create(base.endsWith("/") ? base.substring(0, base.length() - 1) : base);
		this.apiKey = properties.apiKey();
		this.minRetryBudget = properties.minRetryBudget();
		this.resilience = resilience;
	}

	public static HttpClient newHttpClient(SarvamProperties properties) {
		boolean tls = "https".equalsIgnoreCase(properties.baseUrl().getScheme());
		return HttpClient.newBuilder()
			.connectTimeout(properties.connectTimeout())
			.version(tls ? HttpClient.Version.HTTP_2 : HttpClient.Version.HTTP_1_1)
			.followRedirects(HttpClient.Redirect.NEVER)
			.build();
	}

	/** POSTs JSON and returns the 2xx body. */
	public String postJson(SarvamProduct product, String path, String json, Duration budget) {
		return post(product, path, "application/json", json.getBytes(StandardCharsets.UTF_8), budget);
	}

	/** POSTs multipart/form-data and returns the 2xx body. */
	public String postMultipart(SarvamProduct product, String path, MultipartBody body, Duration budget) {
		return post(product, path, body.contentType(), body.toBytes(), budget);
	}

	public SarvamResilience resilience() {
		return resilience;
	}

	/** Our reason for a Sarvam status code. */
	public static Reason reasonFor(int status) {
		if (status == 402) {
			return Reason.BUDGET_EXHAUSTED;
		}
		if (status == 429) {
			return Reason.RATE_LIMITED;
		}
		if (status == 408 || status == 504) {
			return Reason.TIMEOUT;
		}
		if (status >= 500) {
			return Reason.UNAVAILABLE;
		}
		return Reason.REJECTED;
	}

	private String post(SarvamProduct product, String path, String contentType, byte[] body, Duration budget) {
		long start = System.nanoTime();
		Duration limit = min(resilience.timeout(product), budget);
		if (limit.isNegative() || limit.isZero()) {
			throw unavailable(Reason.TIMEOUT, product, "no time left");
		}
		long deadline = start + limit.toNanos();

		CircuitBreaker breaker = resilience.circuitBreaker(product);
		if (!breaker.tryAcquirePermission()) {
			log.warn("sarvam call product={} skipped reason=CIRCUIT_OPEN", product);
			throw unavailable(Reason.CIRCUIT_OPEN, product, "circuit open");
		}
		Bulkhead bulkhead = resilience.bulkhead(product);
		if (!bulkhead.tryAcquirePermission()) {
			breaker.releasePermission();
			log.warn("sarvam call product={} skipped reason=BUSY", product);
			throw unavailable(Reason.UNAVAILABLE, product, "too many calls in flight");
		}
		try {
			String result = sendWithOneRetry(product, URI.create(baseUrl + path), contentType, body, deadline);
			long elapsed = System.nanoTime() - start;
			breaker.onSuccess(elapsed, TimeUnit.NANOSECONDS);
			log.info("sarvam call product={} outcome=ok latencyMs={}", product, TimeUnit.NANOSECONDS.toMillis(elapsed));
			return result;
		} catch (UnderstandingUnavailableException failure) {
			long elapsed = System.nanoTime() - start;
			breaker.onError(elapsed, TimeUnit.NANOSECONDS, failure);
			log.warn("sarvam call product={} outcome=failed reason={} detail={} latencyMs={}",
				product, failure.reason(), failure.getMessage(), TimeUnit.NANOSECONDS.toMillis(elapsed));
			throw failure;
		} finally {
			bulkhead.onComplete();
		}
	}

	private String sendWithOneRetry(SarvamProduct product, URI uri, String contentType, byte[] body, long deadline) {
		for (int attempt = 1; ; attempt++) {
			long remaining = deadline - System.nanoTime();
			if (remaining <= 0) {
				throw unavailable(Reason.TIMEOUT, product, "timed out");
			}
			HttpRequest request = HttpRequest.newBuilder(uri)
				.timeout(Duration.ofNanos(remaining))
				.header("api-subscription-key", apiKey)
				.header("Content-Type", contentType)
				.header("Accept", "application/json")
				.POST(HttpRequest.BodyPublishers.ofByteArray(body))
				.build();
			TimeLimiter limiter = TimeLimiter.of("sarvam-" + product, TimeLimiterConfig.custom()
				.timeoutDuration(Duration.ofNanos(remaining))
				.cancelRunningFuture(true)
				.build());
			HttpResponse<String> response;
			try {
				response = limiter.executeFutureSupplier(() -> sendAsync(request));
			} catch (TimeoutException | HttpTimeoutException timeout) {
				throw unavailable(Reason.TIMEOUT, product, "timed out");
			} catch (IOException dropped) {
				Duration left = Duration.ofNanos(deadline - System.nanoTime());
				if (attempt == 1 && left.compareTo(minRetryBudget) >= 0) {
					log.info("sarvam call product={} retry=1 cause=connection", product);
					continue;
				}
				throw unavailable(Reason.UNAVAILABLE, product, "connection failed");
			} catch (InterruptedException interrupted) {
				Thread.currentThread().interrupt();
				throw unavailable(Reason.UNAVAILABLE, product, "interrupted");
			} catch (Exception other) {
				throw unavailable(Reason.UNAVAILABLE, product, "call failed: " + other.getClass().getSimpleName());
			}
			int status = response.statusCode();
			if (status >= 200 && status < 300) {
				return response.body();
			}
			throw unavailable(reasonFor(status), product, "status " + status);
		}
	}

	private CompletableFuture<HttpResponse<String>> sendAsync(HttpRequest request) {
		return http.sendAsync(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
	}

	private static UnderstandingUnavailableException unavailable(Reason reason, SarvamProduct product, String detail) {
		return new UnderstandingUnavailableException(reason, product + " " + detail);
	}

	private static Duration min(Duration a, Duration b) {
		if (b == null) {
			return a;
		}
		return a.compareTo(b) <= 0 ? a : b;
	}
}
