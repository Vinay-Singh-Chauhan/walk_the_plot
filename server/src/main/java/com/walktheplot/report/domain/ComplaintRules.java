package com.walktheplot.report.domain;

import com.walktheplot.understanding.domain.ComplaintFacts;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Checks complaint text written by the model before the walker sees it. The text may only restate
 * the confirmed facts: at most 90 words, no link, email or markup, and no number that is not part of
 * the type, place, date or note. Anything else falls back to the fixed template.
 */
public final class ComplaintRules {

    public static final int MAX_WORDS = 90;
    private static final int MAX_CHARACTERS = 1200;

    private static final Pattern NUMBER = Pattern.compile("\\p{Nd}+");
    private static final Pattern LINK = Pattern.compile("(?i)(https?:|ftp:|www\\.|://|\\b[a-z0-9-]+\\.(com|in|org|net|gov|io|app|ly)\\b)");
    private static final Pattern EMAIL = Pattern.compile("\\S+@\\S+");
    private static final Pattern MARKUP = Pattern.compile("[<>{}\\[\\]`]");
    private static final Pattern WORDS = Pattern.compile("\\s+");

    private ComplaintRules() {
    }

    public static boolean acceptable(String text, ComplaintFacts facts) {
        if (text == null) {
            return false;
        }
        String trimmed = text.strip();
        if (trimmed.isEmpty() || trimmed.length() > MAX_CHARACTERS || wordCount(trimmed) > MAX_WORDS) {
            return false;
        }
        if (LINK.matcher(trimmed).find() || EMAIL.matcher(trimmed).find() || MARKUP.matcher(trimmed).find()) {
            return false;
        }
        return allowedNumbers(facts).containsAll(numbersIn(trimmed));
    }

    public static int wordCount(String text) {
        String trimmed = text.strip();
        return trimmed.isEmpty() ? 0 : WORDS.split(trimmed).length;
    }

    private static Set<String> allowedNumbers(ComplaintFacts facts) {
        var allowed = new HashSet<String>();
        allowed.addAll(numbersIn(facts.place()));
        allowed.addAll(numbersIn(facts.note()));
        var date = facts.date();
        allowed.add(Integer.toString(date.getYear()));
        allowed.add(Integer.toString(date.getYear() % 100));
        allowed.add(Integer.toString(date.getMonthValue()));
        allowed.add(Integer.toString(date.getDayOfMonth()));
        return allowed;
    }

    /** Every run of digits in any script, as an ASCII number without leading zeros. */
    private static Set<String> numbersIn(String text) {
        var found = new HashSet<String>();
        Matcher matcher = NUMBER.matcher(text);
        while (matcher.find()) {
            var ascii = new StringBuilder();
            matcher.group().codePoints().forEach(cp -> ascii.append(Character.digit(cp, 10)));
            String normalized = ascii.toString().replaceFirst("^0+(?=\\d)", "");
            found.add(normalized.toLowerCase(Locale.ROOT));
        }
        return found;
    }
}
