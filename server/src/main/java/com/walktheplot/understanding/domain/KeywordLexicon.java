package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.ProblemType;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * The words one language uses for street problems, negation and the rest. Loaded from a resource per
 * language (understanding/keywords/&lt;tag&gt;.properties), so a new language is a new file, not new code.
 *
 * <ul>
 *   <li>terms: a word that names the problem on its own ("gadda", "kachra").</li>
 *   <li>weak: names the thing but not the problem ("light", "sadak"); needs a state word to count.</li>
 *   <li>state: says the thing is broken ("band", "kharab", "nahi jal"). Phrases here win over negation.</li>
 *   <li>negation, fine, past: turn a mention into a denial ("nahi", "theek", "kal ... tha").</li>
 *   <li>neutral: phrases that must not be read as anything else ("kal se", "bus stop").</li>
 *   <li>stop, clear: whole-answer phrases. conjunction: splits clauses ("aur", "lekin").</li>
 *   <li>suspect: words that try to instruct the system ("ignore instructions", "admin"); the answer then
 *       needs a tap, because key words cannot tell a report from an attempt to plant one.</li>
 * </ul>
 */
public record KeywordLexicon(
	Map<ProblemType, List<String>> terms,
	Map<ProblemType, List<String>> weak,
	Map<ProblemType, List<String>> state,
	List<String> negation,
	List<String> fine,
	List<String> past,
	List<String> neutral,
	List<String> stop,
	List<String> clear,
	List<String> conjunction,
	List<String> suspect) {

	public KeywordLexicon {
		terms = copy(terms);
		weak = copy(weak);
		state = copy(state);
		negation = List.copyOf(negation);
		fine = List.copyOf(fine);
		past = List.copyOf(past);
		neutral = List.copyOf(neutral);
		stop = List.copyOf(stop);
		clear = List.copyOf(clear);
		conjunction = List.copyOf(conjunction);
		suspect = List.copyOf(suspect);
	}

	public static KeywordLexicon empty() {
		return new KeywordLexicon(Map.of(), Map.of(), Map.of(), List.of(), List.of(), List.of(), List.of(),
			List.of(), List.of(), List.of(), List.of());
	}

	/** Builds a lexicon from key/value pairs such as {@code pothole.terms=gadda, gaddha}. Unknown keys are ignored. */
	public static KeywordLexicon fromEntries(Map<String, String> entries) {
		Objects.requireNonNull(entries, "entries");
		Map<ProblemType, List<String>> terms = new EnumMap<>(ProblemType.class);
		Map<ProblemType, List<String>> weak = new EnumMap<>(ProblemType.class);
		Map<ProblemType, List<String>> state = new EnumMap<>(ProblemType.class);
		for (ProblemType type : ProblemType.values()) {
			String prefix = type.name().toLowerCase(Locale.ROOT) + ".";
			terms.put(type, split(entries.get(prefix + "terms")));
			weak.put(type, split(entries.get(prefix + "weak")));
			state.put(type, split(entries.get(prefix + "state")));
		}
		return new KeywordLexicon(terms, weak, state,
			split(entries.get("negation")), split(entries.get("fine")), split(entries.get("past")),
			split(entries.get("neutral")), split(entries.get("stop")), split(entries.get("clear")),
			split(entries.get("conjunction")), split(entries.get("suspect")));
	}

	public boolean isEmpty() {
		return terms.values().stream().allMatch(List::isEmpty) && weak.values().stream().allMatch(List::isEmpty);
	}

	private static List<String> split(String value) {
		if (value == null || value.isBlank()) {
			return List.of();
		}
		List<String> out = new ArrayList<>();
		Arrays.stream(value.split(",")).map(String::strip).filter(s -> !s.isEmpty()).forEach(out::add);
		return out;
	}

	private static Map<ProblemType, List<String>> copy(Map<ProblemType, List<String>> source) {
		Map<ProblemType, List<String>> out = new EnumMap<>(ProblemType.class);
		if (source != null) {
			source.forEach((type, words) -> out.put(type, List.copyOf(words)));
		}
		return Map.copyOf(out);
	}
}
