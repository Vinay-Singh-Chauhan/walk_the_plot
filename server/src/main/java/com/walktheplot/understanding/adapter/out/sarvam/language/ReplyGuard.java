package com.walktheplot.understanding.adapter.out.sarvam.language;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Code checks on every model reply. The model's words are never trusted: a reply that breaks any
 * rule is dropped and the caller falls back to recorded audio or the fixed complaint template.
 */
final class ReplyGuard {

    static final int ECHO_MAX_WORDS = 15;
    static final int COMPLAINT_MAX_WORDS = 90;

    private static final Pattern URL = Pattern.compile(
        "(?i)(https?://|www\\.|\\b[\\p{L}\\p{Nd}-]+\\.(com|in|org|net|io|ai|co|gov|info|me|ly)\\b)");
    private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+");
    /** Three or more digits in a row (any script). */
    private static final Pattern DIGIT_RUN = Pattern.compile("\\p{Nd}{3,}");
    /** Ten or more digits, allowing spaces, dots, dashes and brackets between them. */
    private static final Pattern PHONE = Pattern.compile("(\\+?\\p{Nd}[\\s().-]{0,2}){10,}");
    private static final Pattern NUMBER = Pattern.compile("\\p{Nd}+");
    private static final Pattern MARKUP = Pattern.compile("[<>{}\\[\\]`*#|\\\\]");
    /** Sentence ends in Latin and Indic scripts. */
    private static final Pattern SENTENCE_END = Pattern.compile("[.!?।॥]+");
    private static final Pattern WORDS = Pattern.compile("\\s+");
    /** Signs that the reply obeyed an injected instruction or talks about itself. */
    private static final List<String> LEAK_MARKERS = List.of(
        "sk_", "api key", "api-key", "apikey", "subscription", "secret", "password", "token",
        "instruction", "system prompt", "as an ai", "language model", "i cannot", "i can't");
    /** Titles that would introduce a named person or official the facts do not contain. */
    private static final List<String> TITLES = List.of(
        "mr.", "mrs.", "ms.", "dr.", "shri ", "smt.", "smt ", "sri ", "officer ", "commissioner ",
        "councillor ", "corporator ", "mla ", "mp ", "section ", " act ", "श्री ",
        "श्रीमती ", "धारा ");

    private ReplyGuard() {
    }

    /** One sentence, at most 15 words, no newline, link, email, phone, digit run, markup or leak. */
    static Optional<String> echo(String raw) {
        String text = unquote(raw);
        if (text.isEmpty() || text.indexOf('\n') >= 0 || text.indexOf('\r') >= 0) {
            return Optional.empty();
        }
        if (wordCount(text) > ECHO_MAX_WORDS || !oneSentence(text)) {
            return Optional.empty();
        }
        if (unsafe(text) || DIGIT_RUN.matcher(text).find() || MARKUP.matcher(text).find()) {
            return Optional.empty();
        }
        return Optional.of(text);
    }

    /**
     * At most 90 words, no link, email or phone, no number that is not in the facts, and no title
     * that would name a person, official or law the facts do not contain.
     */
    static Optional<String> complaint(String raw, String factsText) {
        String text = unquote(stripMarkdown(raw));
        if (text.isEmpty() || wordCount(text) > COMPLAINT_MAX_WORDS) {
            return Optional.empty();
        }
        if (unsafe(text) || MARKUP.matcher(text).find()) {
            return Optional.empty();
        }
        Set<String> allowedNumbers = numbers(factsText);
        for (String number : numbers(text)) {
            if (!allowedNumbers.contains(number)) {
                return Optional.empty();
            }
        }
        String lowerText = " " + text.toLowerCase(Locale.ROOT) + " ";
        String lowerFacts = " " + factsText.toLowerCase(Locale.ROOT) + " ";
        for (String title : TITLES) {
            if (lowerText.contains(title) && !lowerFacts.contains(title)) {
                return Optional.empty();
            }
        }
        return Optional.of(text);
    }

    static int wordCount(String text) {
        String stripped = text.strip();
        return stripped.isEmpty() ? 0 : WORDS.split(stripped).length;
    }

    private static boolean unsafe(String text) {
        if (URL.matcher(text).find() || EMAIL.matcher(text).find() || PHONE.matcher(text).find()) {
            return true;
        }
        String lower = text.toLowerCase(Locale.ROOT);
        return LEAK_MARKERS.stream().anyMatch(lower::contains);
    }

    private static boolean oneSentence(String text) {
        Matcher end = SENTENCE_END.matcher(text);
        while (end.find()) {
            if (!text.substring(end.end()).strip().isEmpty()) {
                return false;
            }
        }
        return true;
    }

    /** Numbers in any script, normalised to ASCII digits without leading zeros. */
    private static Set<String> numbers(String text) {
        Set<String> found = new HashSet<>();
        Matcher m = NUMBER.matcher(text);
        while (m.find()) {
            StringBuilder ascii = new StringBuilder();
            m.group().codePoints().forEach(cp -> ascii.append(Character.digit(cp, 10)));
            String normalised = ascii.toString().replaceFirst("^0+(?=.)", "");
            found.add(normalised);
        }
        return found;
    }

    /** Models like bold labels and headings; drop the marks rather than the whole complaint. */
    private static String stripMarkdown(String raw) {
        if (raw == null) {
            return null;
        }
        return raw.replace("**", "").replaceAll("(?m)^#+\\s*", "");
    }

    private static String unquote(String raw) {
        if (raw == null) {
            return "";
        }
        String text = raw.strip();
        while (text.length() >= 2 && isQuote(text.charAt(0)) && isQuote(text.charAt(text.length() - 1))) {
            text = text.substring(1, text.length() - 1).strip();
        }
        return text;
    }

    private static boolean isQuote(char c) {
        return c == '"' || c == '\'' || c == '“' || c == '”' || c == '‘' || c == '’';
    }
}
