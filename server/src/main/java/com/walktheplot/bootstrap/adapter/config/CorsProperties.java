package com.walktheplot.bootstrap.adapter.config;

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Browser origins allowed to call the API. Exactly: the public site ({@code PUBLIC_ORIGIN}, comma
 * list), the Vercel production site ({@code VERCEL_ORIGIN}, comma list) and the Android app's own
 * pages at {@code https://localhost} (Capacitor). Wildcards, paths and blank entries are refused
 * at startup.
 */
@ConfigurationProperties("wtp.cors")
public record CorsProperties(List<String> publicOrigins, List<String> vercelOrigins) {

	/** Where Capacitor serves the app's pages on Android ({@code server.androidScheme: https}). */
	public static final String CAPACITOR_ORIGIN = "https://localhost";

	public CorsProperties {
		publicOrigins = (publicOrigins == null) ? List.of() : List.copyOf(publicOrigins);
		vercelOrigins = (vercelOrigins == null) ? List.of() : List.copyOf(vercelOrigins);
	}

	public List<String> allowedOrigins() {
		Set<String> origins = new LinkedHashSet<>();
		for (String origin : publicOrigins) {
			addChecked(origins, origin);
		}
		for (String origin : vercelOrigins) {
			addChecked(origins, origin);
		}
		origins.add(CAPACITOR_ORIGIN);
		return new ArrayList<>(origins);
	}

	private static void addChecked(Set<String> origins, String raw) {
		if (raw == null || raw.isBlank()) {
			return;
		}
		String origin = raw.trim();
		if (origin.endsWith("/")) {
			origin = origin.substring(0, origin.length() - 1);
		}
		if (origin.contains("*")) {
			throw new IllegalArgumentException("CORS origin may not contain a wildcard: " + origin);
		}
		URI uri = URI.create(origin);
		boolean httpScheme = "https".equals(uri.getScheme()) || "http".equals(uri.getScheme());
		boolean bare = (uri.getRawPath() == null || uri.getRawPath().isEmpty()) && uri.getRawQuery() == null
				&& uri.getRawFragment() == null && uri.getRawUserInfo() == null;
		if (!httpScheme || uri.getHost() == null || !bare) {
			throw new IllegalArgumentException("CORS origin must look like https://host[:port]: " + origin);
		}
		origins.add(origin);
	}

}
