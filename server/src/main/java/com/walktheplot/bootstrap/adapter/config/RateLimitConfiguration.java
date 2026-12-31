package com.walktheplot.bootstrap.adapter.config;

import com.walktheplot.bootstrap.adapter.in.web.RateLimitClientIp;
import com.walktheplot.bootstrap.adapter.in.web.RateLimitFilter;
import com.walktheplot.bootstrap.adapter.in.web.RateLimitFilter.Rule;
import com.walktheplot.bootstrap.adapter.in.web.RequestIdFilter;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Wires the per-IP limits. Runs after the request ID and CORS filters, so a 429 still carries the
 * request ID and the CORS headers the browser needs to read it.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(RateLimitProperties.class)
public class RateLimitConfiguration {

	public static final int ORDER = RequestIdFilter.ORDER + 20;

	private static final String API = "/api/v1";

	static List<Rule> rules(RateLimitProperties props) {
		return List.of(
				rule("START_WALK", "POST", API + "/walks/?", props.startWalk()),
				rule("VOICE_ANSWER", "POST", API + "/walks/[^/]+/answers/?", props.voiceAnswer()),
				rule("MAP", "GET", API + "/reports/?", props.map()),
				rule("HANDOFF_REDEEM", "POST", API + "/handoffs/redeem/?", props.handoffRedeem()),
				rule("TESTER_SIGNUP", "POST", API + "/testers/?", props.testerSignup()),
				rule("GOOGLE_SIGN_IN", "POST", API + "/auth/google/?", props.googleSignIn()));
	}

	private static Rule rule(String name, String method, String regex, RateLimitProperties.Limit limit) {
		return new Rule(name, method, Pattern.compile(regex), limit.capacity(), limit.period());
	}

	@Bean
	FilterRegistrationBean<RateLimitFilter> rateLimitFilter(RateLimitProperties props) {
		RateLimitFilter filter = new RateLimitFilter(rules(props), new RateLimitClientIp(props.trustedProxies()),
				props.maxTrackedClients());
		FilterRegistrationBean<RateLimitFilter> registration = new FilterRegistrationBean<>(filter);
		registration.setName("rateLimitFilter");
		registration.setOrder(ORDER);
		registration.addUrlPatterns(API + "/*");
		registration.setEnabled(props.enabled());
		return registration;
	}

}
