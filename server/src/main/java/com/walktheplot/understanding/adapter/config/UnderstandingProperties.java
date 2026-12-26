package com.walktheplot.understanding.adapter.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Answer understanding settings under {@code wtp.understanding}.
 *
 * @param overallBudget     the most one voice answer may take on the server (4.5 s)
 * @param minDecisionBudget below this, Prism is skipped and key words decide at once
 * @param fakeTranscripts   what the fake Saaras "hears" in fake mode, chosen by clip size
 */
@ConfigurationProperties("wtp.understanding")
public record UnderstandingProperties(Duration overallBudget, Duration minDecisionBudget, List<String> fakeTranscripts) {

	public UnderstandingProperties {
		overallBudget = overallBudget == null ? Duration.ofMillis(4500) : overallBudget;
		minDecisionBudget = minDecisionBudget == null ? Duration.ofMillis(150) : minDecisionBudget;
		fakeTranscripts = fakeTranscripts == null ? List.of() : List.copyOf(fakeTranscripts);
	}
}
