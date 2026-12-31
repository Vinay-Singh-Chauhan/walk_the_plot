package com.walktheplot.bootstrap.adapter.config;

import com.walktheplot.bootstrap.adapter.in.web.RequestIdFilter;
import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/**
 * CORS for {@code /api/**}. Only the configured origins get CORS headers; any other cross-origin
 * request is refused with 403 before it reaches a controller. No cookies are used: private calls
 * carry a token in {@code X-Walk-Token} or {@code X-Account-Token}, so credentials stay off.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(CorsProperties.class)
public class CorsFilterConfiguration {

	public static final int ORDER = RequestIdFilter.ORDER + 10;

	static CorsConfiguration corsConfiguration(CorsProperties props) {
		CorsConfiguration config = new CorsConfiguration();
		config.setAllowedOrigins(props.allowedOrigins());
		config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
		config.setAllowedHeaders(List.of("Content-Type", "Accept", "Accept-Language", "X-Walk-Token",
				"X-Account-Token", RequestIdFilter.HEADER));
		config.setExposedHeaders(List.of(RequestIdFilter.HEADER, "Retry-After", "Location", "X-RateLimit-Remaining"));
		config.setAllowCredentials(false);
		config.setMaxAge(Duration.ofMinutes(10));
		return config;
	}

	@Bean
	FilterRegistrationBean<CorsFilter> corsFilter(CorsProperties props) {
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", corsConfiguration(props));
		FilterRegistrationBean<CorsFilter> registration = new FilterRegistrationBean<>(new CorsFilter(source));
		registration.setName("corsFilter");
		registration.setOrder(ORDER);
		registration.addUrlPatterns("/api/*");
		return registration;
	}

}
