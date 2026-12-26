package com.walktheplot.bootstrap.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.bootstrap.adapter.in.web.RateLimitFilter.Rule;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** Plain unit tests of the filter: keys, rules, trusted proxies and memory bounds. */
class RateLimitFilterTests {

	private static final Rule START = new Rule("START_WALK", "POST", Pattern.compile("/api/v1/walks/?"), 3,
			Duration.ofHours(1));

	private final AtomicLong clock = new AtomicLong(0);

	private RateLimitFilter filter(List<String> trusted, int maxKeys) {
		return new RateLimitFilter(List.of(START), new RateLimitClientIp(trusted), maxKeys, clock::get);
	}

	private static int hit(RateLimitFilter filter, String peer, String forwardedFor) throws Exception {
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/walks");
		request.setRemoteAddr(peer);
		if (forwardedFor != null) {
			request.addHeader("X-Forwarded-For", forwardedFor);
		}
		MockHttpServletResponse response = new MockHttpServletResponse();
		filter.doFilter(request, response, new MockFilterChain());
		return response.getStatus();
	}

	@Test
	void blocksTheFourthRequestFromOneAddressButNotAnotherAddress() throws Exception {
		RateLimitFilter filter = filter(List.of(), 1000);
		for (int i = 0; i < 3; i++) {
			assertThat(hit(filter, "203.0.113.7", null)).isEqualTo(200);
		}
		assertThat(hit(filter, "203.0.113.7", null)).isEqualTo(429);
		assertThat(hit(filter, "203.0.113.8", null)).isEqualTo(200);
	}

	@Test
	void refillsOverTime() throws Exception {
		RateLimitFilter filter = filter(List.of(), 1000);
		for (int i = 0; i < 3; i++) {
			hit(filter, "203.0.113.7", null);
		}
		assertThat(hit(filter, "203.0.113.7", null)).isEqualTo(429);
		clock.addAndGet(Duration.ofHours(1).toNanos());
		assertThat(hit(filter, "203.0.113.7", null)).isEqualTo(200);
	}

	@Test
	void ignoresForwardedForFromAnUntrustedPeer() throws Exception {
		RateLimitFilter filter = filter(List.of("10.0.0.0/8"), 1000);
		// The attacker rotates the header, but the peer address is the key.
		for (int i = 0; i < 3; i++) {
			assertThat(hit(filter, "198.51.100.1", "192.0.2." + i)).isEqualTo(200);
		}
		assertThat(hit(filter, "198.51.100.1", "192.0.2.99")).isEqualTo(429);
	}

	@Test
	void behindTrustedProxiesTheRightMostUntrustedHopIsTheClient() throws Exception {
		RateLimitFilter filter = filter(List.of("172.16.0.0/12", "127.0.0.1/32"), 1000);
		// Forged left-most entries change each time; the real client (appended by our proxy) does not.
		for (int i = 0; i < 3; i++) {
			assertThat(hit(filter, "172.18.0.3", "6.6.6." + i + ", 203.0.113.50, 172.18.0.1")).isEqualTo(200);
		}
		assertThat(hit(filter, "172.18.0.3", "6.6.6.200, 203.0.113.50, 172.18.0.1")).isEqualTo(429);
		// A different real client behind the same proxy is not affected.
		assertThat(hit(filter, "172.18.0.3", "203.0.113.51, 172.18.0.1")).isEqualTo(200);
	}

	@Test
	void garbageInForwardedForFallsBackToTheNearestTrustedHop() {
		RateLimitClientIp ip = new RateLimitClientIp(List.of("172.16.0.0/12"));
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/walks");
		request.setRemoteAddr("172.18.0.3");
		request.addHeader("X-Forwarded-For", "evil.example.com, 172.18.0.1");
		assertThat(ip.resolve(request)).isEqualTo("172.18.0.1");
	}

	@Test
	void otherPathsAreNeverLimited() throws Exception {
		RateLimitFilter filter = filter(List.of(), 1000);
		for (int i = 0; i < 10; i++) {
			MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
			request.setRemoteAddr("203.0.113.7");
			MockHttpServletResponse response = new MockHttpServletResponse();
			filter.doFilter(request, response, new MockFilterChain());
			assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_OK);
		}
	}

	@Test
	void forgetsIdleClientsInsteadOfGrowingWithoutBound() throws Exception {
		RateLimitFilter filter = filter(List.of(), 5);
		for (int i = 0; i < 5; i++) {
			hit(filter, "203.0.113." + i, null);
		}
		clock.addAndGet(Duration.ofHours(2).toNanos());
		hit(filter, "203.0.113.200", null);
		assertThat(filter.trackedKeys()).isEqualTo(1);
	}

	@Test
	void parsesIpv6AndCidrs() {
		RateLimitClientIp ip = new RateLimitClientIp(List.of("::1/128", "fd00::/8"));
		assertThat(ip.isTrusted(RateLimitClientIp.parseLiteral("::1").orElseThrow())).isTrue();
		assertThat(ip.isTrusted(RateLimitClientIp.parseLiteral("fd12:3456::1").orElseThrow())).isTrue();
		assertThat(ip.isTrusted(RateLimitClientIp.parseLiteral("2001:db8::1").orElseThrow())).isFalse();
		assertThat(RateLimitClientIp.parseLiteral("localhost")).isEmpty();
	}

}
