package com.walktheplot.quality;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.LabelledAnswers;
import com.walktheplot.understanding.adapter.out.sarvam.LiveSarvam;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.adapter.out.sarvam.speech.Keyterms;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasProperties;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.application.StreetAnswerEvaluator;
import com.walktheplot.understanding.application.UnderstandAnswerService;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallback;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.Lexicons;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.ProblemProbabilities.Overall;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * G2: every labelled clip in quality/answers/ through the REAL answer path, exactly as production
 * wires it (Saaras speech-to-text with the shipped key terms and a 2.5 s ceiling, Prism with 1 s,
 * DecisionPolicy at the configured 0.75 / 0.45 / 0.9, keyword fallback, one 4.5 s budget). Writes
 * quality/reports/accuracy-&lt;date&gt;.md with the confusion table, every item and latency p50/p95.
 *
 * <p>Live and by hand only, to control cost (about 50 short clips: roughly ₹1.5 of speech-to-text
 * plus a few paise of Prism):
 * {@code set -a; . ../.env; set +a; ./mvnw -B test -Plive -Dtest='*AccuracyRun*'}
 *
 * <p>It never fails on a low score: the report states the result honestly. It fails only if no clip
 * could be run (audio missing: run quality/answers/make-synthetic.mjs first).
 */
@EnabledIfSystemProperty(named = "wtp.live", matches = "true")
@EnabledIfEnvironmentVariable(named = "SARVAM_API_KEY", matches = ".+")
class AccuracyRunLiveTest {

	private static final Language HINDI = new Language("hi-IN");
	private static final Duration OVERALL = Duration.ofMillis(4500);
	private static final Duration SPEECH = Duration.ofMillis(2500);
	private static final Duration DECISION = Duration.ofSeconds(1);
	private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

	/** Records what the speech step heard and how long it took. */
	static final class TimedSpeech implements SpeechToText {
		private final SpeechToText delegate;
		String transcript;
		long millis;
		String failure;

		TimedSpeech(SpeechToText delegate) {
			this.delegate = delegate;
		}

		void reset() {
			transcript = null;
			millis = 0;
			failure = null;
		}

		@Override
		public Transcript transcribe(AudioClip clip, Language language, Duration budget) {
			long start = System.nanoTime();
			try {
				Transcript t = delegate.transcribe(clip, language, budget);
				transcript = t.text();
				return t;
			} catch (UnderstandingUnavailableException e) {
				failure = e.reason().name();
				throw e;
			} finally {
				millis = Duration.ofNanos(System.nanoTime() - start).toMillis();
			}
		}
	}

	/** Records Prism's probabilities, or why it was not used. */
	static final class TimedPrism implements ProblemClassifier {
		private final ProblemClassifier delegate;
		ProblemProbabilities probabilities;
		long millis;
		String failure;

		TimedPrism(ProblemClassifier delegate) {
			this.delegate = delegate;
		}

		void reset() {
			probabilities = null;
			millis = 0;
			failure = null;
		}

		@Override
		public ProblemProbabilities classify(Transcript transcript, QuestionContext context, Duration budget) {
			long start = System.nanoTime();
			try {
				probabilities = delegate.classify(transcript, context, budget);
				return probabilities;
			} catch (UnderstandingUnavailableException e) {
				failure = e.reason().name();
				throw e;
			} finally {
				millis = Duration.ofNanos(System.nanoTime() - start).toMillis();
			}
		}
	}

	record Item(LabelledAnswers.Row row, String file, Assessment result, boolean ok, boolean safe, String heard,
				long totalMs, long speechMs, long prismMs, String path, ProblemProbabilities p, List<ProblemType> order) {

		Set<ProblemType> found() {
			Set<ProblemType> found = EnumSet.noneOf(ProblemType.class);
			result.findings().stream().map(Finding::type).forEach(found::add);
			return found;
		}
	}

	@Test
	void runTheLabelledSetThroughTheRealPipeline() throws IOException {
		Path labels = LabelledAnswers.file();
		Path answersDir = labels.getParent();
		Path reports = answersDir.getParent().resolve("reports");

		RecordingUsageBudget usage = new RecordingUsageBudget();
		SarvamClient client = LiveSarvam.client();
		KeywordFallbacks keywords = new KeywordFallbacks(Map.of(HINDI, Lexicons.load("hi-IN")));
		KeywordFallback hindiKeywords = keywords.forLanguage(HINDI);
		DecisionPolicy policy = DecisionPolicy.defaults();
		TimedSpeech speech = new TimedSpeech(new SaarasSpeechToText(client, SaarasProperties.defaults(),
			new Keyterms(Map.of(HINDI, shippedKeyterms())), usage));
		TimedPrism prism = new TimedPrism(new PrismProblemClassifier(client, usage));
		UnderstandAnswerService understand = new UnderstandAnswerService(speech,
			List.of(new StreetAnswerEvaluator(prism, keywords, policy, usage, DECISION, Duration.ofMillis(150))),
			usage, OVERALL, SPEECH);
		QuestionContext question = new QuestionContext(new BeatId("Q1"), "Aage raasta kaisa hai?", HINDI, 1);

		List<Item> items = new ArrayList<>();
		List<String> missingAudio = new ArrayList<>();
		for (LabelledAnswers.Row row : LabelledAnswers.load()) {
			String file = (row.noisy() ? "audio/noisy/" : "audio/") + row.id() + ".wav";
			Path audio = answersDir.resolve(file);
			if (!Files.isRegularFile(audio)) {
				missingAudio.add(file);
				continue;
			}
			speech.reset();
			prism.reset();
			AudioClip clip = new AudioClip(Files.readAllBytes(audio), "audio/wav");
			long start = System.nanoTime();
			UnderstandAnswer.Result result = understand.understand(clip, question, EvaluatorType.STREET, OVERALL);
			long total = Duration.ofNanos(System.nanoTime() - start).toMillis();
			Assessment a = result.assessment();
			String path = speech.failure != null ? "no transcript (" + speech.failure + ")"
				: prism.probabilities != null ? "prism"
				: "keywords (" + (prism.failure == null ? "not called" : prism.failure) + ")";
			List<ProblemType> order = speech.transcript == null ? List.of() : hindiKeywords.mentionOrder(speech.transcript);
			items.add(new Item(row, file, a, row.matches(a), row.safe(a), speech.transcript, total, speech.millis,
				prism.millis, path, prism.probabilities, order));
			System.out.printf("accuracy: %-28s %-9s -> %-9s %-5s %5d ms (%s)%n", row.id(), row.expected(), a.outcome(),
				row.matches(a) ? "ok" : "MISS", total, path);
		}

		assertThat(items).as("clips run (missing audio: run quality/answers/make-synthetic.mjs)").isNotEmpty();
		String date = LocalDate.now(IST).toString();
		Path out = reports.resolve("accuracy-" + date + ".md");
		Files.createDirectories(reports);
		Files.writeString(out, report(items, missingAudio, usage, policy), StandardCharsets.UTF_8);
		long right = items.stream().filter(Item::ok).count();
		System.out.printf("accuracy run: %d/%d right, report %s%n", right, items.size(), out.toAbsolutePath().normalize());
	}

	private static List<String> shippedKeyterms() throws IOException {
		try (InputStream in = AccuracyRunLiveTest.class.getResourceAsStream("/understanding/keyterms/hi-IN.txt")) {
			if (in == null) {
				return List.of();
			}
			return Arrays.asList(new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\\R"));
		}
	}

	// ---------- report ----------

	private static String report(List<Item> items, List<String> missingAudio, RecordingUsageBudget usage, DecisionPolicy policy) {
		StringBuilder md = new StringBuilder();
		List<Item> clean = items.stream().filter(i -> !i.row().noisy()).toList();
		List<Item> noisy = items.stream().filter(i -> i.row().noisy()).toList();
		long right = count(items, Item::ok);
		long harmful = items.size() - count(items, Item::safe);

		md.append("# Answer accuracy: ").append(LocalDate.now(IST)).append("\n\n");
		md.append("Card G2. Generated by `server/src/test/java/com/walktheplot/quality/AccuracyRunLiveTest.java` ")
			.append("at ").append(ZonedDateTime.now(IST).format(DateTimeFormatter.ofPattern("HH:mm 'IST'"))).append(". ")
			.append("Every clip went through the real production path: Saaras (`saaras:v4`, codemix, `hi-IN`, shipped key terms, 2.5 s) ")
			.append("then Prism (1 s) then `DecisionPolicy` (accept ").append(policy.accept()).append(", ask ").append(policy.ask())
			.append(", unnamed accept ").append(policy.unnamedAccept()).append("), with the keyword fallback, inside one 4.5 s budget.\n\n");
		md.append("**The clips are synthetic** (Bulbul text-to-speech, 4 voices; 10 with generated street noise). ")
			.append("Real recordings from teammates on a street are still needed before this counts as the BRD S4 result ")
			.append("(see `quality/answers/README.md`). Treat these numbers as an upper bound.\n\n");

		md.append("## Result\n\n");
		md.append("| Set | Right | Share | BRD bar (27 of 30 = 90%) |\n| --- | --- | --- | --- |\n");
		row(md, "All clips", items);
		row(md, "Clean clips", clean);
		row(md, "Street-noise clips", noisy);
		md.append("\n");
		md.append("- Harmful results (an invented problem, or a stop or all-clear nobody said): **").append(harmful).append("**\n");
		md.append("- Answers decided by Prism: ").append(count(items, i -> "prism".equals(i.path())))
			.append("; by the keyword fallback: ").append(count(items, i -> i.path().startsWith("keywords")))
			.append("; no transcript: ").append(count(items, i -> i.path().startsWith("no transcript"))).append("\n");
		md.append("- Sarvam use recorded: speech-to-text ").append(usage.recorded(SarvamProduct.SPEECH_TO_TEXT))
			.append(" units, decision ").append(usage.recorded(SarvamProduct.DECISION)).append(" units\n");
		if (!missingAudio.isEmpty()) {
			md.append("- Skipped, audio file missing: ").append(String.join(", ", missingAudio)).append("\n");
		}
		md.append("\n");

		md.append("## Latency (server side, per answer)\n\n");
		md.append("| Step | p50 | p95 | Max | Over budget |\n| --- | --- | --- | --- | --- |\n");
		latency(md, "Whole answer (budget 4.5 s)", items.stream().mapToLong(Item::totalMs).toArray(), 4500);
		latency(md, "Saaras (ceiling 2.5 s)", items.stream().mapToLong(Item::speechMs).toArray(), 2500);
		latency(md, "Prism (ceiling 1 s)", items.stream().filter(i -> i.prismMs() > 0).mapToLong(Item::prismMs).toArray(), 1000);
		md.append("\nMeasured from this laptop in India over home broadband; the VPS will differ. ")
			.append("The app adds upload time and shows taps after 5 s.\n\n");

		md.append("## Confusion table (outcome)\n\n");
		List<Outcome> cols = List.of(Outcome.PROBLEM, Outcome.CLEAR, Outcome.UNCLEAR, Outcome.NEEDS_TAP, Outcome.STOP);
		md.append("| Expected \\ Got |");
		cols.forEach(c -> md.append(' ').append(c).append(" |"));
		md.append(" Total |\n| --- |");
		cols.forEach(c -> md.append(" --- |"));
		md.append(" --- |\n");
		for (Outcome expected : List.of(Outcome.PROBLEM, Outcome.CLEAR, Outcome.UNCLEAR, Outcome.STOP)) {
			List<Item> group = items.stream().filter(i -> i.row().expected() == expected).toList();
			if (group.isEmpty()) {
				continue;
			}
			md.append("| ").append(expected).append(" |");
			for (Outcome got : cols) {
				md.append(' ').append(count(group, i -> i.result().outcome() == got)).append(" |");
			}
			md.append(' ').append(group.size()).append(" |\n");
		}
		md.append("\nUNCLEAR rows count as right when the result is UNCLEAR or NEEDS_TAP (both mean: no report, ask again).\n\n");

		md.append("## Problem types (PROBLEM rows only)\n\n");
		md.append("| Type | Said | Found | Missed | Invented |\n| --- | --- | --- | --- | --- |\n");
		for (ProblemType type : ProblemType.values()) {
			long said = count(items, i -> i.row().types().contains(type));
			long found = count(items, i -> i.row().types().contains(type) && i.found().contains(type));
			long invented = count(items, i -> !i.row().types().contains(type) && i.found().contains(type));
			md.append("| ").append(type).append(" | ").append(said).append(" | ").append(found).append(" | ")
				.append(said - found).append(" | ").append(invented).append(" |\n");
		}
		md.append("\n");

		md.append("## Every item\n\n");
		md.append("| Clip | Expected | Got | Right | Heard (Saaras) | Path | Total ms |\n| --- | --- | --- | --- | --- | --- | --- |\n");
		for (Item i : items) {
			md.append("| ").append(i.row().id()).append(" | ").append(label(i.row().expected(), i.row().types())).append(" | ")
				.append(label(i.result().outcome(), i.found())).append(" | ").append(i.ok() ? "yes" : (i.safe() ? "**no**" : "**no, harmful**"))
				.append(" | ").append(cell(i.heard())).append(" | ").append(i.path()).append(" | ").append(i.totalMs()).append(" |\n");
		}
		md.append("\n");

		List<Item> misses = items.stream().filter(i -> !i.ok()).toList();
		if (!misses.isEmpty()) {
			md.append("## Misses with Prism's scores\n\n");
			md.append("| Clip | pothole | garbage | light | problem | clear | unclear | stop | Named by keywords |\n")
				.append("| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n");
			for (Item i : misses) {
				ProblemProbabilities p = i.p();
				md.append("| ").append(i.row().id()).append(" | ");
				if (p == null) {
					md.append("n/a | n/a | n/a | n/a | n/a | n/a | n/a | ");
				} else {
					for (ProblemType t : ProblemType.values()) {
						md.append(fmt(p.problem(t).value())).append(" | ");
					}
					for (Overall o : Overall.values()) {
						md.append(fmt(p.overall(o).value())).append(" | ");
					}
				}
				md.append(i.order()).append(" |\n");
			}
			md.append("\n");
		}

		md.append("## Threshold check (offline, on these Prism scores)\n\n");
		List<Item> scored = items.stream().filter(i -> i.p() != null).toList();
		md.append("Re-deciding the ").append(scored.size())
			.append(" answers that Prism scored, with other thresholds. No new Sarvam calls. Sorted by right answers, then fewest harmful.\n\n");
		md.append("| accept | ask | unnamed accept | Right | Harmful |\n| --- | --- | --- | --- | --- |\n");
		Map<String, long[]> grid = new LinkedHashMap<>();
		for (double accept : new double[] {0.6, 0.65, 0.7, 0.75, 0.8, 0.85}) {
			for (double ask : new double[] {0.35, 0.45, 0.55}) {
				for (double unnamed : new double[] {0.85, 0.9, 0.95}) {
					if (!(ask < accept && accept <= unnamed)) {
						continue;
					}
					DecisionPolicy candidate = new DecisionPolicy(accept, ask, unnamed);
					long ok = 0;
					long bad = 0;
					for (Item i : scored) {
						Assessment a = candidate.decide(i.p(), i.order(), 1);
						ok += i.row().matches(a) ? 1 : 0;
						bad += i.row().safe(a) ? 0 : 1;
					}
					grid.put(String.format(Locale.ROOT, "| %.2f | %.2f | %.2f |", accept, ask, unnamed), new long[] {ok, bad});
				}
			}
		}
		grid.entrySet().stream()
			.sorted((x, y) -> x.getValue()[0] != y.getValue()[0] ? Long.compare(y.getValue()[0], x.getValue()[0])
				: Long.compare(x.getValue()[1], y.getValue()[1]))
			.limit(8)
			.forEach(e -> md.append(e.getKey()).append(' ').append(e.getValue()[0]).append(" of ").append(scored.size())
				.append(" | ").append(e.getValue()[1]).append(" |\n"));
		String current = String.format(Locale.ROOT, "| %.2f | %.2f | %.2f |", policy.accept(), policy.ask(), policy.unnamedAccept());
		long[] now = grid.get(current);
		if (now != null) {
			md.append("\nCurrent thresholds on the same answers: ").append(now[0]).append(" of ").append(scored.size())
				.append(" right, ").append(now[1]).append(" harmful.\n");
		}
		md.append("\n");
		return md.toString();
	}

	private static long count(List<Item> items, java.util.function.Predicate<Item> test) {
		return items.stream().filter(test).count();
	}

	private static void row(StringBuilder md, String name, List<Item> items) {
		if (items.isEmpty()) {
			md.append("| ").append(name).append(" | 0 of 0 | n/a | n/a |\n");
			return;
		}
		long ok = count(items, Item::ok);
		double share = 100.0 * ok / items.size();
		md.append("| ").append(name).append(" | ").append(ok).append(" of ").append(items.size()).append(" | ")
			.append(String.format(Locale.ROOT, "%.0f%%", share)).append(" | ").append(share >= 90 ? "meets" : "**below**").append(" |\n");
	}

	private static void latency(StringBuilder md, String name, long[] values, long budget) {
		if (values.length == 0) {
			md.append("| ").append(name).append(" | n/a | n/a | n/a | n/a |\n");
			return;
		}
		long[] sorted = values.clone();
		Arrays.sort(sorted);
		long over = Arrays.stream(sorted).filter(v -> v > budget).count();
		md.append("| ").append(name).append(" | ").append(percentile(sorted, 50)).append(" ms | ").append(percentile(sorted, 95))
			.append(" ms | ").append(sorted[sorted.length - 1]).append(" ms | ").append(over).append(" of ").append(sorted.length).append(" |\n");
	}

	/** Nearest-rank percentile. */
	static long percentile(long[] sorted, int pct) {
		int rank = (int) Math.ceil(pct / 100.0 * sorted.length);
		return sorted[Math.max(0, Math.min(sorted.length - 1, rank - 1))];
	}

	private static String label(Outcome outcome, Set<ProblemType> types) {
		return types.isEmpty() ? outcome.name()
			: outcome.name() + " " + types.stream().map(Enum::name).collect(Collectors.joining("+"));
	}

	private static String cell(String text) {
		if (text == null) {
			return "(none)";
		}
		return text.replace("|", "/").replace("\n", " ");
	}

	private static String fmt(double v) {
		return String.format(Locale.ROOT, "%.2f", v);
	}
}
