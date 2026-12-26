package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.Language;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

/** One {@link KeywordFallback} per language. A language with no word list always asks for a tap. */
public final class KeywordFallbacks {

	private final Map<Language, KeywordFallback> byLanguage = new HashMap<>();
	private final KeywordFallback none = new KeywordFallback(KeywordLexicon.empty());

	public KeywordFallbacks(Map<Language, KeywordLexicon> lexicons) {
		Objects.requireNonNull(lexicons, "lexicons").forEach((language, lexicon) ->
			byLanguage.put(language, new KeywordFallback(lexicon)));
	}

	public KeywordFallback forLanguage(Language language) {
		return byLanguage.getOrDefault(language, none);
	}

	public boolean supports(Language language) {
		return byLanguage.containsKey(language);
	}
}
