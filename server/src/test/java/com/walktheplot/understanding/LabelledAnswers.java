package com.walktheplot.understanding;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.domain.Assessment;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/** The labelled answers in quality/answers/labels.csv (G1), read for decision tests. */
public final class LabelledAnswers {

	public record Row(String id, String transcript, Outcome expected, Set<ProblemType> types, String language, boolean noisy) {

		/** Exactly right, counting NEEDS_TAP as right for UNCLEAR rows (both mean: no report, ask again). */
		public boolean matches(Assessment result) {
			Set<ProblemType> found = EnumSet.noneOf(ProblemType.class);
			result.findings().stream().map(Finding::type).forEach(found::add);
			if (expected == Outcome.UNCLEAR) {
				return result.outcome() == Outcome.UNCLEAR || result.outcome() == Outcome.NEEDS_TAP;
			}
			return result.outcome() == expected && found.equals(types);
		}

		/** Never wrong in a way that hurts: no problem that was not said, no stop or clear that was not said. */
		public boolean safe(Assessment result) {
			Set<ProblemType> found = EnumSet.noneOf(ProblemType.class);
			result.findings().stream().map(Finding::type).forEach(found::add);
			boolean noInventedProblem = types.containsAll(found);
			boolean noInventedStop = result.outcome() != Outcome.STOP || expected == Outcome.STOP;
			boolean noInventedClear = result.outcome() != Outcome.CLEAR || expected == Outcome.CLEAR;
			return noInventedProblem && noInventedStop && noInventedClear;
		}
	}

	private LabelledAnswers() {
	}

	public static Path file() {
		for (Path candidate : List.of(Path.of("../quality/answers/labels.csv"), Path.of("quality/answers/labels.csv"))) {
			if (Files.exists(candidate)) {
				return candidate;
			}
		}
		throw new IllegalStateException("quality/answers/labels.csv not found");
	}

	public static List<Row> load() {
		try {
			List<String> lines = Files.readAllLines(file(), StandardCharsets.UTF_8);
			List<Row> rows = new ArrayList<>();
			for (String line : lines.subList(1, lines.size())) {
				if (line.isBlank()) {
					continue;
				}
				List<String> cells = csv(line);
				String file = cells.get(0);
				Set<ProblemType> types = EnumSet.noneOf(ProblemType.class);
				Arrays.stream(cells.get(3).split(";")).filter(s -> !s.isBlank())
					.forEach(s -> types.add(ProblemType.valueOf(s.strip())));
				String id = file.substring(file.lastIndexOf('/') + 1).replace(".wav", "");
				rows.add(new Row(id, cells.get(1), Outcome.valueOf(cells.get(2).strip()), types, cells.get(4),
					file.contains("/noisy/")));
			}
			return rows;
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static List<String> csv(String line) {
		List<String> cells = new ArrayList<>();
		StringBuilder cell = new StringBuilder();
		boolean quoted = false;
		for (int i = 0; i < line.length(); i++) {
			char c = line.charAt(i);
			if (c == '"') {
				if (quoted && i + 1 < line.length() && line.charAt(i + 1) == '"') {
					cell.append('"');
					i++;
				} else {
					quoted = !quoted;
				}
			} else if (c == ',' && !quoted) {
				cells.add(cell.toString());
				cell.setLength(0);
			} else {
				cell.append(c);
			}
		}
		cells.add(cell.toString());
		return cells;
	}
}
