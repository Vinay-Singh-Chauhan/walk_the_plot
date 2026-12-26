package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Understands an answer from key words alone, for when Prism is unavailable. Cautious by design: it
 * reports a problem only when the words leave no doubt, and asks for a tap otherwise.
 *
 * <p>"gadda nahi hai" denies a pothole; "light theek hai" denies a streetlight problem; "kal kachra
 * tha" is about yesterday, so it reports nothing; "light nahi jal rahi" is a broken light because the
 * state phrase "nahi jal" wins over the bare "nahi".
 */
public final class KeywordFallback {

	/** The confidence we attach to a keyword finding: above the accept line, below Prism's best. */
	public static final double KEYWORD_CONFIDENCE = 0.8;

	private static final Pattern CLAUSE_BREAK = Pattern.compile("[,.;:!?\\n\\u0964\\u0965]+");
	private static final Pattern NON_WORD = Pattern.compile("[^\\p{L}\\p{M}\\p{N}]+");
	private static final Pattern IGNORED_MARKS = Pattern.compile("[\\u093C\\u200C\\u200D]");

	private enum Kind { SUSPECT, STOP, CLEAR, NEUTRAL, STATE, TERM, WEAK, NEGATION, FINE, PAST, CONJUNCTION }

	private record Entry(List<String> tokens, Kind kind, ProblemType type) {
	}

	private record Match(Kind kind, ProblemType type, int position) {
	}

	/** How a problem was spoken of in the answer. */
	public enum Mention { ASSERTED, AMBIGUOUS, DENIED }

	/**
	 * What the words say. certain: problems in order of first mention. doubtful: mentioned in a way we
	 * cannot be sure of. cleared: the walker said something is fine (not only that it was bad yesterday).
	 */
	public record Reading(List<ProblemType> certain, Set<ProblemType> doubtful, boolean stop, boolean cleared,
						  List<ProblemType> mentionOrder, boolean suspect) {

		public Reading {
			certain = List.copyOf(certain);
			doubtful = doubtful.isEmpty() ? Set.of() : Set.copyOf(doubtful);
			mentionOrder = List.copyOf(mentionOrder);
		}

		/** The same reading in the classifier's terms, so a fake Prism can stand on it. */
		public ProblemProbabilities toProbabilities() {
			Map<ProblemType, Confidence> problems = new EnumMap<>(ProblemType.class);
			for (ProblemType type : ProblemType.values()) {
				double p = certain.contains(type) ? 0.9 : doubtful.contains(type) ? 0.6 : 0.05;
				problems.put(type, new Confidence(p));
			}
			if (suspect) {
				return new ProblemProbabilities(Map.of(), Map.of(ProblemProbabilities.Overall.UNCLEAR, new Confidence(0.85)));
			}
			ProblemProbabilities.Overall top = stop ? ProblemProbabilities.Overall.STOP
				: !certain.isEmpty() || !doubtful.isEmpty() ? ProblemProbabilities.Overall.PROBLEM
				: cleared ? ProblemProbabilities.Overall.CLEAR
				: ProblemProbabilities.Overall.UNCLEAR;
			Map<ProblemProbabilities.Overall, Confidence> overall = new EnumMap<>(ProblemProbabilities.Overall.class);
			for (ProblemProbabilities.Overall choice : ProblemProbabilities.Overall.values()) {
				overall.put(choice, new Confidence(choice == top ? 0.85 : 0.05));
			}
			return new ProblemProbabilities(problems, overall);
		}
	}

	private final List<Entry> entries;
	private final boolean empty;

	public KeywordFallback(KeywordLexicon lexicon) {
		this.empty = lexicon.isEmpty();
		List<Entry> all = new ArrayList<>();
		add(all, lexicon.suspect(), Kind.SUSPECT, null);
		add(all, lexicon.stop(), Kind.STOP, null);
		add(all, lexicon.clear(), Kind.CLEAR, null);
		add(all, lexicon.neutral(), Kind.NEUTRAL, null);
		for (ProblemType type : ProblemType.values()) {
			add(all, lexicon.state().getOrDefault(type, List.of()), Kind.STATE, type);
			add(all, lexicon.terms().getOrDefault(type, List.of()), Kind.TERM, type);
			add(all, lexicon.weak().getOrDefault(type, List.of()), Kind.WEAK, type);
		}
		add(all, lexicon.negation(), Kind.NEGATION, null);
		add(all, lexicon.fine(), Kind.FINE, null);
		add(all, lexicon.past(), Kind.PAST, null);
		add(all, lexicon.conjunction(), Kind.CONJUNCTION, null);
		// Longest phrase first; on equal length the order above decides (a stable sort keeps it).
		all.sort(Comparator.comparingInt((Entry e) -> e.tokens().size()).reversed());
		this.entries = List.copyOf(all);
	}

	/** Our verdict from key words. attempt starts at 1; a second answer we cannot read becomes NEEDS_TAP. */
	public Assessment assess(String text, int attempt) {
		if (empty) {
			return Assessment.needsTap();
		}
		Reading reading = read(text);
		if (reading.suspect()) {
			return Assessment.needsTap();
		}
		if (reading.stop()) {
			return new Assessment(Outcome.STOP, List.of(), null);
		}
		if (!reading.certain().isEmpty()) {
			List<Finding> findings = reading.certain().stream()
				.map(type -> new Finding(type, new Confidence(KEYWORD_CONFIDENCE)))
				.toList();
			return new Assessment(Outcome.PROBLEM, findings, ClueKey.of(reading.certain().getFirst()));
		}
		if (!reading.doubtful().isEmpty()) {
			return Assessment.needsTap();
		}
		if (reading.cleared()) {
			return new Assessment(Outcome.CLEAR, List.of(), ClueKey.CLEAR);
		}
		return attempt >= 2 ? Assessment.needsTap() : new Assessment(Outcome.UNCLEAR, List.of(), null);
	}

	/** Problems in the order the walker first names them, whether asserted or not. */
	public List<ProblemType> mentionOrder(String text) {
		return read(text).mentionOrder();
	}

	public Reading read(String text) {
		Map<ProblemType, EnumSet<Mention>> mentions = new EnumMap<>(ProblemType.class);
		Map<ProblemType, Integer> firstSeen = new EnumMap<>(ProblemType.class);
		boolean stop = false;
		boolean cleared = false;
		boolean suspect = false;
		int offset = 0;
		for (List<String> clause : clauses(normalize(text))) {
			List<Match> matches = match(clause, offset);
			offset += clause.size();
			ClauseCues cues = ClauseCues.of(matches);
			stop |= cues.stop;
			suspect |= cues.suspect;
			// "sab saaf hai" or a bare "theek hai": fine, with no problem named in that clause
			cleared |= cues.clear || cues.fine && cues.term.isEmpty() && cues.weak.isEmpty();
			for (Match m : matches) {
				if (m.type() != null && (m.kind() == Kind.TERM || m.kind() == Kind.WEAK)) {
					firstSeen.putIfAbsent(m.type(), m.position());
				}
			}
			for (ProblemType type : ProblemType.values()) {
				Mention mention = cues.mentionOf(type);
				if (mention != null) {
					mentions.computeIfAbsent(type, t -> EnumSet.noneOf(Mention.class)).add(mention);
					if (mention == Mention.DENIED && (cues.negation || cues.fine)) {
						cleared = true;
					}
				}
			}
		}
		List<ProblemType> certain = new ArrayList<>();
		Set<ProblemType> doubtful = EnumSet.noneOf(ProblemType.class);
		mentions.forEach((type, kinds) -> {
			if (kinds.contains(Mention.AMBIGUOUS) || kinds.contains(Mention.ASSERTED) && kinds.contains(Mention.DENIED)) {
				doubtful.add(type);
			} else if (kinds.contains(Mention.ASSERTED)) {
				certain.add(type);
			}
		});
		List<ProblemType> order = new ArrayList<>(firstSeen.keySet());
		order.sort(Comparator.comparingInt(firstSeen::get));
		certain.sort(Comparator.comparingInt(type -> firstSeen.getOrDefault(type, Integer.MAX_VALUE)));
		return new Reading(certain, doubtful, stop, cleared && certain.isEmpty() && doubtful.isEmpty(), order,
			suspect);
	}

	/** Cues found in one clause. */
	private static final class ClauseCues {
		boolean suspect;
		boolean stop;
		boolean clear;
		boolean negation;
		boolean fine;
		boolean past;
		final Set<ProblemType> term = EnumSet.noneOf(ProblemType.class);
		final Set<ProblemType> weak = EnumSet.noneOf(ProblemType.class);
		final Set<ProblemType> state = EnumSet.noneOf(ProblemType.class);

		static ClauseCues of(List<Match> matches) {
			ClauseCues cues = new ClauseCues();
			for (Match m : matches) {
				switch (m.kind()) {
					case SUSPECT -> cues.suspect = true;
					case STOP -> cues.stop = true;
					case CLEAR -> cues.clear = true;
					case NEGATION -> cues.negation = true;
					case FINE -> cues.fine = true;
					case PAST -> cues.past = true;
					case TERM -> cues.term.add(m.type());
					case WEAK -> cues.weak.add(m.type());
					case STATE -> cues.state.add(m.type());
					case NEUTRAL, CONJUNCTION -> {
						// matched only so its words mean nothing else
					}
				}
			}
			return cues;
		}

		Mention mentionOf(ProblemType type) {
			boolean denying = negation || fine || past;
			boolean broken = state.contains(type);
			if (term.contains(type) || weak.contains(type) && broken) {
				if (!denying) {
					return Mention.ASSERTED;
				}
				// "pehle light kharab thi": a broken state in the past only is a denial; with a
				// negation or a fine word next to the state we cannot tell, so we ask.
				return broken && (negation || fine) ? Mention.AMBIGUOUS : Mention.DENIED;
			}
			if (weak.contains(type)) {
				if (fine) {
					return Mention.DENIED;
				}
				return negation ? Mention.AMBIGUOUS : null;
			}
			return null;
		}
	}

	private List<Match> match(List<String> tokens, int offset) {
		List<Match> out = new ArrayList<>();
		int i = 0;
		while (i < tokens.size()) {
			Entry hit = null;
			for (Entry entry : entries) {
				if (matchesAt(tokens, i, entry.tokens())) {
					hit = entry;
					break;
				}
			}
			if (hit == null) {
				i++;
				continue;
			}
			// The same phrase may be a state word for several problems ("kharab" road, "kharab" light).
			for (Entry entry : entries) {
				if (entry.kind() == hit.kind() && entry.tokens().equals(hit.tokens())) {
					out.add(new Match(entry.kind(), entry.type(), offset + i));
				}
			}
			i += hit.tokens().size();
		}
		return out;
	}

	private List<List<String>> clauses(String text) {
		List<List<String>> out = new ArrayList<>();
		for (String part : CLAUSE_BREAK.split(text)) {
			List<String> current = new ArrayList<>();
			List<String> tokens = tokens(part);
			for (int i = 0; i < tokens.size(); i++) {
				Entry conjunction = conjunctionAt(tokens, i);
				if (conjunction != null) {
					if (!current.isEmpty()) {
						out.add(current);
					}
					current = new ArrayList<>();
					i += conjunction.tokens().size() - 1;
				} else {
					current.add(tokens.get(i));
				}
			}
			if (!current.isEmpty()) {
				out.add(current);
			}
		}
		return out;
	}

	private Entry conjunctionAt(List<String> tokens, int i) {
		for (Entry entry : entries) {
			if (matchesAt(tokens, i, entry.tokens())) {
				return entry.kind() == Kind.CONJUNCTION ? entry : null;
			}
		}
		return null;
	}

	private static boolean matchesAt(List<String> tokens, int at, List<String> phrase) {
		if (at + phrase.size() > tokens.size()) {
			return false;
		}
		for (int k = 0; k < phrase.size(); k++) {
			if (!tokens.get(at + k).equals(phrase.get(k))) {
				return false;
			}
		}
		return true;
	}

	private static void add(List<Entry> into, List<String> phrases, Kind kind, ProblemType type) {
		for (String phrase : phrases) {
			List<String> tokens = tokens(normalize(phrase));
			if (!tokens.isEmpty()) {
				into.add(new Entry(tokens, kind, type));
			}
		}
	}

	private static List<String> tokens(String text) {
		List<String> out = new ArrayList<>();
		for (String token : NON_WORD.split(text)) {
			if (!token.isEmpty()) {
				out.add(token);
			}
		}
		return out;
	}

	/** Lower case, composed Unicode, and no nukta or zero-width joiners, so spelling variants meet. */
	static String normalize(String text) {
		String composed = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD);
		return Normalizer.normalize(IGNORED_MARKS.matcher(composed).replaceAll(""), Normalizer.Form.NFC)
			.toLowerCase(Locale.ROOT);
	}
}
