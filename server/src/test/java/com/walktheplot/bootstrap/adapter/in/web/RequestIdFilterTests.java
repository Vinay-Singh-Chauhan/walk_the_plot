package com.walktheplot.bootstrap.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestIdFilterTests {

	private final RequestIdFilter filter = new RequestIdFilter();

	private String run(String incoming, AtomicReference<String> seenInMdc) throws Exception {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
		if (incoming != null) {
			request.addHeader(RequestIdFilter.HEADER, incoming);
		}
		MockHttpServletResponse response = new MockHttpServletResponse();
		filter.doFilter(request, response, (req, res) -> seenInMdc.set(MDC.get(RequestIdFilter.MDC_KEY)));
		return response.getHeader(RequestIdFilter.HEADER);
	}

	@Test
	void makesAnIdWhenNoneIsSentAndPutsItInTheMdcOnlyDuringTheRequest() throws Exception {
		AtomicReference<String> seen = new AtomicReference<>();
		String id = run(null, seen);
		assertThat(id).matches("req_[0-9a-f]{16}");
		assertThat(seen.get()).isEqualTo(id);
		assertThat(MDC.get(RequestIdFilter.MDC_KEY)).isNull();
	}

	@Test
	void keepsAWellFormedIncomingId() throws Exception {
		assertThat(run("edge-1234abcd", new AtomicReference<>())).isEqualTo("edge-1234abcd");
	}

	@Test
	void replacesAnIdThatCouldInjectIntoLogsOrHeaders() throws Exception {
		assertThat(run("abc\"}{\"lat\":12.9", new AtomicReference<>())).startsWith("req_");
		assertThat(run("x".repeat(200), new AtomicReference<>())).startsWith("req_");
	}

}
