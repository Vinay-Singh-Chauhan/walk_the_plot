package com.walktheplot.understanding.adapter.out.fake;

import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;

/** Offline stand-in for Prism: our key-word reading, expressed as probabilities. */
public final class FakeProblemClassifier implements ProblemClassifier {

	private final KeywordFallbacks keywords;

	public FakeProblemClassifier(KeywordFallbacks keywords) {
		this.keywords = keywords;
	}

	@Override
	public ProblemProbabilities classify(Transcript transcript, QuestionContext context, Duration budget) {
		return keywords.forLanguage(context.language()).read(transcript.text()).toProbabilities();
	}
}
