package com.walktheplot.understanding.adapter.out.sarvam.speech;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Saaras settings under {@code wtp.sarvam.saaras}. language: {@code walk} sends the walk's language,
 * {@code auto} sends {@code unknown} and lets Saaras detect it.
 */
@ConfigurationProperties("wtp.sarvam.saaras")
public record SaarasProperties(String model, String mode, LanguageChoice language) {

	public enum LanguageChoice { WALK, AUTO }

	public SaarasProperties {
		model = model == null || model.isBlank() ? "saaras:v4" : model;
		mode = mode == null || mode.isBlank() ? "codemix" : mode;
		language = language == null ? LanguageChoice.WALK : language;
	}

	public static SaarasProperties defaults() {
		return new SaarasProperties(null, null, null);
	}
}
