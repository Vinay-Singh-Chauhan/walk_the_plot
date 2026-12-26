package com.walktheplot.understanding.adapter.config;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.understanding.adapter.out.fake.FakeProblemClassifier;
import com.walktheplot.understanding.adapter.out.fake.FakeSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.adapter.out.sarvam.speech.Keyterms;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasProperties;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.application.StreetAnswerEvaluator;
import com.walktheplot.understanding.application.UnderstandAnswerService;
import com.walktheplot.understanding.application.port.in.AnswerEvaluator;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.KeywordLexicon;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

/**
 * Wires answer understanding. Saaras and Prism are live when a Sarvam key is set (or
 * wtp.sarvam.mode=live) and fakes otherwise, so the app runs locally and in CI with no key. Word lists
 * are loaded from understanding/keywords/*.properties and understanding/keyterms/*.txt: one file per
 * language, so adding a language needs no code.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties({UnderstandingProperties.class, DecisionProperties.class, SaarasProperties.class})
public class UnderstandingConfiguration {

	private static final Logger log = LoggerFactory.getLogger(UnderstandingConfiguration.class);

	@Bean
	KeywordFallbacks keywordFallbacks() {
		Map<Language, KeywordLexicon> lexicons = new HashMap<>();
		eachLanguageFile("classpath*:understanding/keywords/*.properties", ".properties", (language, in) -> {
			Properties properties = new Properties();
			properties.load(new InputStreamReader(in, StandardCharsets.UTF_8));
			Map<String, String> entries = new HashMap<>();
			properties.stringPropertyNames().forEach(name -> entries.put(name, properties.getProperty(name)));
			lexicons.put(language, KeywordLexicon.fromEntries(entries));
		});
		log.info("keyword lists loaded languages={}", lexicons.keySet());
		return new KeywordFallbacks(lexicons);
	}

	@Bean
	Keyterms saarasKeyterms() {
		Map<Language, List<String>> terms = new HashMap<>();
		eachLanguageFile("classpath*:understanding/keyterms/*.txt", ".txt", (language, in) ->
			terms.put(language, Arrays.asList(new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\\R"))));
		return new Keyterms(terms);
	}

	@Bean
	DecisionPolicy decisionPolicy(DecisionProperties properties) {
		return new DecisionPolicy(properties.accept(), properties.ask(), properties.unnamedAccept());
	}

	@Bean
	SpeechToText speechToText(SarvamProperties sarvam, SarvamClient client, SaarasProperties saaras, Keyterms keyterms,
							  UsageBudget usage, UnderstandingProperties understanding) {
		if (sarvam.live()) {
			return new SaarasSpeechToText(client, saaras, keyterms, usage);
		}
		return new FakeSpeechToText(understanding.fakeTranscripts());
	}

	@Bean
	ProblemClassifier problemClassifier(SarvamProperties sarvam, SarvamClient client, UsageBudget usage,
										KeywordFallbacks keywords) {
		if (sarvam.live()) {
			return new PrismProblemClassifier(client, usage);
		}
		return new FakeProblemClassifier(keywords);
	}

	@Bean
	StreetAnswerEvaluator streetAnswerEvaluator(ProblemClassifier classifier, KeywordFallbacks keywords,
												DecisionPolicy policy, UsageBudget usage, SarvamProperties sarvam,
												UnderstandingProperties understanding) {
		return new StreetAnswerEvaluator(classifier, keywords, policy, usage, sarvam.decision().timeout(),
			understanding.minDecisionBudget());
	}

	@Bean
	UnderstandAnswerService understandAnswer(SpeechToText speechToText, ObjectProvider<AnswerEvaluator> evaluators,
											 UsageBudget usage, SarvamProperties sarvam,
											 UnderstandingProperties understanding) {
		return new UnderstandAnswerService(speechToText, evaluators.orderedStream().toList(), usage,
			understanding.overallBudget(), sarvam.speech().timeout());
	}

	@FunctionalInterface
	private interface LanguageFileReader {
		void read(Language language, InputStream in) throws IOException;
	}

	private static void eachLanguageFile(String pattern, String suffix, LanguageFileReader reader) {
		try {
			for (Resource resource : new PathMatchingResourcePatternResolver().getResources(pattern)) {
				String name = resource.getFilename();
				if (name == null || !name.endsWith(suffix)) {
					continue;
				}
				Language language;
				try {
					language = new Language(name.substring(0, name.length() - suffix.length()));
				} catch (IllegalArgumentException e) {
					log.warn("skipped language file name={}", name);
					continue;
				}
				try (InputStream in = resource.getInputStream()) {
					reader.read(language, in);
				}
			}
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
