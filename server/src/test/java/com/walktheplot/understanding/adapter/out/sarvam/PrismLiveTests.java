package com.walktheplot.understanding.adapter.out.sarvam;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/** Real Prism call. Run: {@code set -a; . ../.env; set +a; ./mvnw -B test -Plive -Dtest='*PrismLive*'}. */
@EnabledIfSystemProperty(named = "wtp.live", matches = "true")
@EnabledIfEnvironmentVariable(named = "SARVAM_API_KEY", matches = ".+")
class PrismLiveTests {

	@Test
	void prismClassifiesBadaGaddaHaiAsAPothole() {
		RecordingUsageBudget usage = new RecordingUsageBudget();
		PrismProblemClassifier prism = new PrismProblemClassifier(LiveSarvam.client(), usage);
		QuestionContext question = new QuestionContext(new BeatId("Q1"), "Aage raasta kaisa hai?", new Language("hi-IN"), 1);

		long start = System.nanoTime();
		// A generous budget here: this test checks the request shape and the answer, not the 1 s limit.
		ProblemProbabilities result = prism.classify(new Transcript("bada gadda hai"), question, Duration.ofSeconds(5));
		long millis = Duration.ofNanos(System.nanoTime() - start).toMillis();
		Assessment assessment = DecisionPolicy.defaults().decide(result, List.of(ProblemType.POTHOLE), 1);

		System.out.printf("prism live: pothole=%.2f garbage=%.2f streetlight=%.2f outcome=%s latency=%d ms tokens=%d%n",
			result.problem(ProblemType.POTHOLE).value(), result.problem(ProblemType.GARBAGE).value(),
			result.problem(ProblemType.STREETLIGHT).value(), assessment.outcome(), millis,
			usage.recorded(SarvamProduct.DECISION));
		assertThat(assessment.outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(assessment.clueKey()).isEqualTo(ClueKey.POTHOLE);
	}
}
