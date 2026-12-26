package com.walktheplot.understanding.adapter.out.sarvam.speech;

import com.walktheplot.shared.domain.Language;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Saaras keyterms per language, loaded from understanding/keyterms/&lt;tag&gt;.txt (one phrase per line,
 * # for comments). Saaras v4 accepts at most 50 terms of at most 64 characters: longer ones are dropped,
 * and only the first 50 are kept.
 */
public final class Keyterms {

	public static final int MAX_TERMS = 50;
	public static final int MAX_LENGTH = 64;

	private final Map<Language, List<String>> byLanguage = new HashMap<>();

	public Keyterms(Map<Language, List<String>> lines) {
		lines.forEach((language, raw) -> byLanguage.put(language, clean(raw)));
	}

	public static Keyterms none() {
		return new Keyterms(Map.of());
	}

	public List<String> forLanguage(Language language) {
		return byLanguage.getOrDefault(language, List.of());
	}

	static List<String> clean(List<String> raw) {
		Set<String> out = new LinkedHashSet<>();
		for (String line : raw) {
			String term = line.strip();
			if (term.isEmpty() || term.startsWith("#") || term.length() > MAX_LENGTH) {
				continue;
			}
			if (out.size() == MAX_TERMS) {
				break;
			}
			out.add(term);
		}
		return List.copyOf(new ArrayList<>(out));
	}
}
