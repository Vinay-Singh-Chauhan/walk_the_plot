package com.walktheplot.understanding.adapter.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.understanding.adapter.out.fake.FakeProblemClassifier;
import com.walktheplot.understanding.adapter.out.fake.FakeSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.adapter.out.sarvam.speech.Keyterms;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasSpeechToText;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class UnderstandingConfigurationTests {

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
		.withUserConfiguration(SarvamSupportConfiguration.class, UnderstandingConfiguration.class)
		.withBean(UsageBudget.class, RecordingUsageBudget::new);

	@Test
	void withoutAKeyEverythingRunsOnFakes() {
		runner.withPropertyValues("wtp.sarvam.api-key=").run(context -> {
			assertThat(context.getBean(SpeechToText.class)).isInstanceOf(FakeSpeechToText.class);
			assertThat(context.getBean(ProblemClassifier.class)).isInstanceOf(FakeProblemClassifier.class);

			UnderstandAnswer understand = context.getBean(UnderstandAnswer.class);
			UnderstandAnswer.Result result = understand.understand(new AudioClip(new byte[4], "audio/webm"),
				new QuestionContext(new BeatId("Q1"), "Aage raasta kaisa hai?", new Language("hi-IN"), 1),
				EvaluatorType.STREET, Duration.ofMillis(4500));
			assertThat(result.assessment().outcome()).isEqualTo(Outcome.PROBLEM);
			assertThat(result.assessment().findings()).hasSize(2);
		});
	}

	@Test
	void withAKeyTheSarvamAdaptersAreLive() {
		runner.withPropertyValues("wtp.sarvam.api-key=not-a-real-key").run(context -> {
			assertThat(context.getBean(SpeechToText.class)).isInstanceOf(SaarasSpeechToText.class);
			assertThat(context.getBean(ProblemClassifier.class)).isInstanceOf(PrismProblemClassifier.class);
		});
	}

	@Test
	void fakeModeCanBeForcedAndConfigured() {
		runner.withPropertyValues("wtp.sarvam.api-key=not-a-real-key", "wtp.sarvam.mode=fake",
				"wtp.understanding.fake-transcripts[0]=sab theek hai",
				"wtp.decision.accept=0.8", "wtp.decision.ask=0.5")
			.run(context -> {
				assertThat(context.getBean(SpeechToText.class)).isInstanceOf(FakeSpeechToText.class);
				assertThat(context.getBean(DecisionPolicy.class)).isEqualTo(new DecisionPolicy(0.8, 0.5));
				UnderstandAnswer.Result result = context.getBean(UnderstandAnswer.class).understand(
					new AudioClip(new byte[7], "audio/webm"),
					new QuestionContext(new BeatId("Q1"), "", new Language("hi-IN"), 1), EvaluatorType.STREET, null);
				assertThat(result.assessment().outcome()).isEqualTo(Outcome.CLEAR);
			});
	}

	@Test
	void loadsWordListsForEachShippedLanguage() {
		runner.run(context -> {
			KeywordFallbacks keywords = context.getBean(KeywordFallbacks.class);
			assertThat(keywords.supports(new Language("hi-IN"))).isTrue();
			assertThat(keywords.supports(new Language("en-IN"))).isTrue();
			assertThat(context.getBean(Keyterms.class).forLanguage(new Language("hi-IN"))).contains("gadda", "naali");
		});
	}
}
