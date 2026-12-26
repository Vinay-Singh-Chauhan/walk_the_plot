package com.walktheplot.report.domain;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.domain.ComplaintFacts;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The fixed complaint used when the model fails or adds facts. One plain-text file per language,
 * with {@code key = value} lines:
 *
 * <pre>
 * type.POTHOLE / type.GARBAGE / type.STREETLIGHT   how to name the problem
 * fix.POTHOLE / fix.GARBAGE / fix.STREETLIGHT      what to ask the city to do
 * date.pattern                                     java.time pattern, e.g. d MMMM yyyy
 * note.line                                        sentence holding {note}; left out when there is no note
 * body                                             uses {date} {type} {place} {fix} {noteLine}
 * </pre>
 *
 * Placeholders are filled in one pass, so text inside the walker's note is never expanded.
 */
public final class ComplaintTemplate {

    private static final Pattern BODY_SLOT = Pattern.compile("\\{(date|type|place|fix|noteLine)}");
    private static final Pattern NOTE_SLOT = Pattern.compile("\\{note}");
    private static final Pattern SPACES = Pattern.compile("[ \\t]{2,}");

    private final Language language;
    private final Map<ProblemType, String> typeNames;
    private final Map<ProblemType, String> fixes;
    private final DateTimeFormatter dateFormat;
    private final String noteLine;
    private final String body;

    private ComplaintTemplate(Language language, Map<ProblemType, String> typeNames, Map<ProblemType, String> fixes,
                              DateTimeFormatter dateFormat, String noteLine, String body) {
        this.language = language;
        this.typeNames = typeNames;
        this.fixes = fixes;
        this.dateFormat = dateFormat;
        this.noteLine = noteLine;
        this.body = body;
    }

    public static ComplaintTemplate parse(Language language, String source) {
        Objects.requireNonNull(language, "language");
        Objects.requireNonNull(source, "source");
        Map<String, String> entries = new HashMap<>();
        for (String line : source.split("\\R")) {
            String trimmed = line.strip();
            if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                continue;
            }
            int eq = trimmed.indexOf('=');
            if (eq <= 0) {
                throw new IllegalArgumentException("template line without key = value");
            }
            entries.put(trimmed.substring(0, eq).strip(), trimmed.substring(eq + 1).strip());
        }
        var typeNames = new EnumMap<ProblemType, String>(ProblemType.class);
        var fixes = new EnumMap<ProblemType, String>(ProblemType.class);
        for (ProblemType type : ProblemType.values()) {
            typeNames.put(type, required(entries, "type." + type.name()));
            fixes.put(type, required(entries, "fix." + type.name()));
        }
        var dateFormat = DateTimeFormatter.ofPattern(required(entries, "date.pattern"),
            Locale.forLanguageTag(language.tag()));
        String noteLine = required(entries, "note.line");
        if (!noteLine.contains("{note}")) {
            throw new IllegalArgumentException("note.line must contain {note}");
        }
        return new ComplaintTemplate(language, typeNames, fixes, dateFormat, noteLine, required(entries, "body"));
    }

    public Language language() {
        return language;
    }

    public String render(ComplaintFacts facts) {
        String note = facts.note().isBlank() ? "" : fill(NOTE_SLOT, noteLine, slot -> facts.note());
        String text = fill(BODY_SLOT, body, slot -> switch (slot) {
            case "date" -> dateFormat.format(facts.date());
            case "type" -> typeNames.get(facts.type());
            case "place" -> facts.place();
            case "fix" -> fixes.get(facts.type());
            case "noteLine" -> note;
            default -> throw new IllegalStateException("unknown slot");
        });
        return SPACES.matcher(text).replaceAll(" ").strip();
    }

    private static String fill(Pattern slots, String text, java.util.function.Function<String, String> value) {
        Matcher matcher = slots.matcher(text);
        var out = new StringBuilder();
        while (matcher.find()) {
            String slot = matcher.groupCount() > 0 ? matcher.group(1) : matcher.group();
            matcher.appendReplacement(out, Matcher.quoteReplacement(value.apply(slot)));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String required(Map<String, String> entries, String key) {
        String value = entries.get(key);
        if (value == null || value.isEmpty()) {
            throw new IllegalArgumentException("template is missing " + key);
        }
        return value;
    }
}
