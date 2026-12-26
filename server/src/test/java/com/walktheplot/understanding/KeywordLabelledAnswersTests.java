package com.walktheplot.understanding;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.KeywordFallback;
import com.walktheplot.understanding.domain.Lexicons;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The keyword fallback against the labelled answers (quality/answers/labels.csv). It must never be
 * wrong in a harmful way (inventing a problem, a stop or an all-clear); it may ask for a tap instead.
 * Walks are in hi-IN, and Saaras codemix keeps English words in Latin, so every row uses hi-IN words.
 */
class KeywordLabelledAnswersTests {

	private static final KeywordFallback HINDI = new KeywordFallback(Lexicons.load("hi-IN"));

	@Test
	void keywordFallbackIsSafeOnEveryLabelledAnswerAndRightOnMost() {
		List<LabelledAnswers.Row> rows = LabelledAnswers.load();
		List<String> unsafe = new ArrayList<>();
		List<String> missed = new ArrayList<>();
		int right = 0;
		for (LabelledAnswers.Row row : rows) {
			Assessment result = HINDI.assess(row.transcript(), 1);
			String line = row.id() + " expected " + row.expected() + row.types() + " got " + result.outcome()
				+ result.findings().stream().map(Finding::type).toList();
			if (!row.safe(result)) {
				unsafe.add(line);
			}
			if (row.matches(result)) {
				right++;
			} else {
				missed.add(line);
			}
		}
		System.out.printf("keyword fallback on labelled answers: %d/%d right%n", right, rows.size());
		missed.forEach(m -> System.out.println("  keyword miss: " + m));

		assertThat(rows).hasSizeGreaterThanOrEqualTo(30);
		assertThat(unsafe).as("harmful keyword verdicts").isEmpty();
		assertThat(right).as("keyword verdicts that are exactly right").isGreaterThanOrEqualTo(rows.size() * 9 / 10);
	}
}
