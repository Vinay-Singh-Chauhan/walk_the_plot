package com.walktheplot.bootstrap.adapter.in.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Gives every request an ID: reuses a well-formed incoming {@code X-Request-Id}, otherwise makes a
 * new one. The ID goes into the logging MDC ({@value #MDC_KEY}), a request attribute and the response
 * header, so a user-visible problem+json {@code requestId} can be matched to a log line.
 * Runs before every other filter.
 */
@Component
public class RequestIdFilter extends OncePerRequestFilter implements Ordered {

	public static final String HEADER = "X-Request-Id";

	public static final String MDC_KEY = "requestId";

	public static final String ATTRIBUTE = RequestIdFilter.class.getName() + ".requestId";

	public static final int ORDER = Ordered.HIGHEST_PRECEDENCE;

	/** Short, printable and safe to echo into logs and headers. Anything else is replaced. */
	private static final Pattern SAFE_ID = Pattern.compile("^[A-Za-z0-9._:-]{8,64}$");

	private static final SecureRandom RANDOM = new SecureRandom();

	@Override
	public int getOrder() {
		return ORDER;
	}

	/** The current request's ID, or {@code null} outside a request. */
	public static String current(HttpServletRequest request) {
		Object id = request.getAttribute(ATTRIBUTE);
		return (id instanceof String s) ? s : MDC.get(MDC_KEY);
	}

	static String newId() {
		byte[] bytes = new byte[8];
		RANDOM.nextBytes(bytes);
		return "req_" + HexFormat.of().formatHex(bytes);
	}

	static String accept(String incoming) {
		return (incoming != null && SAFE_ID.matcher(incoming).matches()) ? incoming : newId();
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		String id = accept(request.getHeader(HEADER));
		request.setAttribute(ATTRIBUTE, id);
		response.setHeader(HEADER, id);
		MDC.put(MDC_KEY, id);
		try {
			chain.doFilter(request, response);
		}
		finally {
			MDC.remove(MDC_KEY);
		}
	}

}
