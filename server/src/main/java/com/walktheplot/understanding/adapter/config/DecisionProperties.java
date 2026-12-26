package com.walktheplot.understanding.adapter.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Decision thresholds under {@code wtp.decision}: accept at 0.75, ask for a tap from 0.45, and accept
 * a problem the walker never named only from 0.9.
 */
@ConfigurationProperties("wtp.decision")
public record DecisionProperties(Double accept, Double ask, Double unnamedAccept) {

	public DecisionProperties {
		accept = accept == null ? 0.75 : accept;
		ask = ask == null ? 0.45 : ask;
		unnamedAccept = unnamedAccept == null ? Math.max(accept, 0.9) : unnamedAccept;
	}
}
