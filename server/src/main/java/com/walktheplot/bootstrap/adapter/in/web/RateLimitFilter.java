package com.walktheplot.bootstrap.adapter.in.web;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.TimeMeter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-IP limits on the endpoints that spend Sarvam credits or invite guessing. A request over the
 * limit gets 429 with problem+json and {@code Retry-After}. Other paths pass untouched.
 *
 * <p>Buckets live in memory: the hackathon runs one server. Two servers would move them to Redis
 * (technical solution, "Scale"). The log line names the rule only, never the address.
 */
public class RateLimitFilter extends OncePerRequestFilter {

	private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

	static final String PROBLEM_TYPE = "https://walktheplot.app/errors/rate-limited";

	/** One limit for one kind of request. */
	public record Rule(String name, String method, Pattern path, int capacity, Duration period) {

		boolean matches(String requestMethod, String requestPath) {
			return method.equalsIgnoreCase(requestMethod) && path.matcher(requestPath).matches();
		}

		Bandwidth bandwidth() {
			return Bandwidth.builder().capacity(capacity).refillGreedy(capacity, period).build();
		}

	}

	private record Tracked(Bucket bucket, AtomicLong lastSeenNanos) {
	}

	private final List<Rule> rules;

	private final RateLimitClientIp clientIp;

	private final int maxTrackedClients;

	private final long idleEvictNanos;

	private final LongSupplier nanoClock;

	private final TimeMeter timeMeter;

	private final Map<String, Tracked> buckets = new ConcurrentHashMap<>();

	public RateLimitFilter(List<Rule> rules, RateLimitClientIp clientIp, int maxTrackedClients) {
		this(rules, clientIp, maxTrackedClients, System::nanoTime);
	}

	RateLimitFilter(List<Rule> rules, RateLimitClientIp clientIp, int maxTrackedClients, LongSupplier nanoClock) {
		this.rules = List.copyOf(rules);
		this.clientIp = clientIp;
		this.maxTrackedClients = maxTrackedClients;
		this.idleEvictNanos = rules.stream().map(Rule::period).max(Duration::compareTo).orElse(Duration.ofHours(1)).toNanos();
		this.nanoClock = nanoClock;
		this.timeMeter = new TimeMeter() {
			@Override
			public long currentTimeNanos() {
				return nanoClock.getAsLong();
			}

			@Override
			public boolean isWallClockBased() {
				return false;
			}
		};
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		String path = request.getRequestURI().substring(request.getContextPath().length());
		Rule rule = match(request.getMethod(), path);
		if (rule == null) {
			chain.doFilter(request, response);
			return;
		}
		ConsumptionProbe probe = bucketFor(rule, clientIp.resolve(request)).tryConsumeAndReturnRemaining(1);
		if (probe.isConsumed()) {
			response.setHeader("X-RateLimit-Remaining", Long.toString(probe.getRemainingTokens()));
			chain.doFilter(request, response);
			return;
		}
		long retryAfter = Math.max(1, TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill() + 999_999_999L));
		log.warn("rate limit reached rule={} retryAfterSeconds={}", rule.name(), retryAfter);
		writeTooManyRequests(request, response, retryAfter);
	}

	private Rule match(String method, String path) {
		for (Rule rule : rules) {
			if (rule.matches(method, path)) {
				return rule;
			}
		}
		return null;
	}

	private Bucket bucketFor(Rule rule, String client) {
		long now = nanoClock.getAsLong();
		if (buckets.size() >= maxTrackedClients) {
			evictIdle(now);
		}
		Tracked tracked = buckets.computeIfAbsent(rule.name() + '|' + client,
				key -> new Tracked(Bucket.builder().withCustomTimePrecision(timeMeter).addLimit(rule.bandwidth()).build(),
						new AtomicLong(now)));
		tracked.lastSeenNanos().set(now);
		return tracked.bucket();
	}

	/** A bucket idle for a full period is full again, so forgetting it changes nothing. */
	private void evictIdle(long now) {
		buckets.entrySet().removeIf(e -> now - e.getValue().lastSeenNanos().get() > idleEvictNanos);
		if (buckets.size() >= maxTrackedClients) {
			// Still full (a flood of distinct addresses): start over rather than grow without bound.
			buckets.clear();
		}
	}

	int trackedKeys() {
		return buckets.size();
	}

	private static void writeTooManyRequests(HttpServletRequest request, HttpServletResponse response, long retryAfter)
			throws IOException {
		String requestId = RequestIdFilter.current(request);
		response.setStatus(429);
		response.setHeader(HttpHeaders.RETRY_AFTER, Long.toString(retryAfter));
		response.setContentType("application/problem+json");
		response.setCharacterEncoding(StandardCharsets.UTF_8.name());
		String body = "{\"type\":\"" + PROBLEM_TYPE + "\",\"title\":\"Too many requests. Please wait a moment and try again.\""
				+ ",\"status\":429,\"code\":\"RATE_LIMITED\",\"requestId\":\"" + jsonSafe(requestId) + "\"}";
		response.getWriter().write(body);
	}

	/** Request IDs are already restricted to [A-Za-z0-9._:-]; this is belt and braces. */
	private static String jsonSafe(String value) {
		if (value == null) {
			return "unknown";
		}
		return value.replaceAll("[^A-Za-z0-9._:-]", "");
	}

}
