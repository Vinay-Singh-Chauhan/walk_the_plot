package com.walktheplot.understanding.adapter.out.sarvam;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.LabelledAnswers;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallback;
import com.walktheplot.understanding.domain.Lexicons;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * Every clean labelled transcript (quality/answers/labels.csv) through real Prism and our
 * DecisionPolicy at the configured thresholds. About 40 short calls, a few paise. Prints each miss
 * with Prism's probabilities, so the thresholds can be tuned from evidence (BRD target: 27 of 30).
 */
@EnabledIfSystemProperty(named = "wtp.live", matches = "true")
@EnabledIfEnvironmentVariable(named = "SARVAM_API_KEY", matches = ".+")
class PrismLabelledLiveTests {

	@Test
	void prismAndOurRulesUnderstandTheLabelledAnswers() {
		RecordingUsageBudget usage = new RecordingUsageBudget();
		PrismProblemClassifier prism = new PrismProblemClassifier(LiveSarvam.clientWithDecisionTimeout(Duration.ofSeconds(5)), usage);
		KeywordFallback keywords = new KeywordFallback(Lexicons.load("hi-IN"));
		DecisionPolicy policy = DecisionPolicy.defaults();
		QuestionContext question = new QuestionContext(new BeatId("Q1"), "Aage raasta kaisa hai?", new Language("hi-IN"), 1);

		List<LabelledAnswers.Row> rows = LabelledAnswers.load().stream().filter(row -> !row.noisy()).toList();
		List<String> unsafe = new ArrayList<>();
		int right = 0;
		long slowest = 0;
		int overOneSecond = 0;
		for (LabelledAnswers.Row row : rows) {
			long start = System.nanoTime();
			ProblemProbabilities p = prism.classify(new Transcript(row.transcript()), question, Duration.ofSeconds(5));
			long millis = Duration.ofNanos(System.nanoTime() - start).toMillis();
			slowest = Math.max(slowest, millis);
			overOneSecond += millis > 1000 ? 1 : 0;
			Assessment result = policy.decide(p, keywords.mentionOrder(row.transcript()), 1);
			boolean ok = row.matches(result);
			right += ok ? 1 : 0;
			String line = String.format("%s expected %s%s got %s%s [pothole=%.2f garbage=%.2f light=%.2f problem=%.2f clear=%.2f unclear=%.2f stop=%.2f]",
				row.id(), row.expected(), row.types(), result.outcome(), result.findings().stream().map(Finding::type).toList(),
				p.problem(ProblemType.POTHOLE).value(), p.problem(ProblemType.GARBAGE).value(),
				p.problem(ProblemType.STREETLIGHT).value(),
				p.overall(ProblemProbabilities.Overall.PROBLEM).value(), p.overall(ProblemProbabilities.Overall.CLEAR).value(),
				p.overall(ProblemProbabilities.Overall.UNCLEAR).value(), p.overall(ProblemProbabilities.Overall.STOP).value());
			if (!ok) {
				System.out.println("  prism miss: " + line);
			}
			if (!row.safe(result)) {
				unsafe.add(line);
			}
		}
		System.out.printf("prism labelled live: %d/%d right, harmful=%d, slowest=%d ms, over 1 s=%d, tokens=%d%n",
			right, rows.size(), unsafe.size(), slowest, overOneSecond, usage.recorded(SarvamProduct.DECISION));
		unsafe.forEach(u -> System.out.println("  prism harmful: " + u));

		assertThat(unsafe).as("harmful verdicts: an invented problem, stop or all-clear").isEmpty();
		assertThat(right).as("right answers (BRD S4: 27 of 30)").isGreaterThanOrEqualTo(rows.size() * 9 / 10);
	}
}
