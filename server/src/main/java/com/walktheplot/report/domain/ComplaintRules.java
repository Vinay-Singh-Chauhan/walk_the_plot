package com.walktheplot.report.domain;

import com.walktheplot.understanding.domain.ComplaintFacts;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Checks complaint text written by the model before the walker sees it. The text may only restate
 * the confirmed facts: at most 90 words, no link, email or markup, and no number that is not part of
 * the type, place, date or note, and no invented cause, injury, duration, law or official (the
 * complaint prompt's forbidden list) unless the walker's own note says it. Anything else falls back
 * to the fixed template.
 */
public final class ComplaintRules {

    public static final int MAX_WORDS = 90;
    private static final int MAX_CHARACTERS = 1200;

    private static final Pattern NUMBER = Pattern.compile("\\p{Nd}+");
    private static final Pattern LINK = Pattern.compile("(?i)(https?:|ftp:|www\\.|://|\\b[a-z0-9-]+\\.(com|in|org|net|gov|io|app|ly)\\b)");
    private static final Pattern EMAIL = Pattern.compile("\\S+@\\S+");
    private static final Pattern MARKUP = Pattern.compile("[<>{}\\[\\]`]");
    private static final Pattern WORDS = Pattern.compile("\\s+");

    /** Stems of invented facts, in English, Hinglish and Hindi. Matched at the start of a word. */
    private static final List<String> INVENTED = List.of(
        // injuries and harm
        "injur", "hurt", "wound", "died", "death", "dead", "kill", "accident", "fatal", "ghayal", "maut",
        "hadsa", "durghatna", "घायल", "चोट", "मौत", "मृत्यु", "दुर्घटना", "हादस",
        // causes and blame
        "because", "caused", "due to", "corrupt", "negligen", "kyunki", "karan", "lapar", "क्योंकि", "कारण",
        "लापरवाह", "भ्रष्ट",
        // duration
        "since", "week", "month", "year", "for days", "hafte", "mahin", "saal", "हफ्त", "हफ़्त", "महीन", "साल",
        "दिनों से",
        // laws and courts
        "law", "legal", "section", "court", "sue", "rti", "kanoon", "kanun", "dhara", "adalat", "कानून", "क़ानून",
        "धारा", "अदालत", "न्यायालय",
        // officials and people
        "police", "officer", "official", "commissioner", "minister", "mla", "mp ", "councillor", "councilor",
        "corporator", "mayor", "contractor", "engineer", "adhikari", "mantri", "parshad", "vidhayak", "neta",
        "thekedar", "पुलिस", "अधिकारी", "मंत्री", "पार्षद", "विधायक", "सांसद", "नेता", "ठेकेदार", "महापौर");

    /**
     * The generic addressee the prompt asks for ("the concerned authority"), as the model writes it. It names
     * no person, so it is blanked before the invented-official check; any other official still fails.
     */
    private static final List<String> ADDRESSEES = List.of(
        "संबंधित अधिकारीगण", "संबंधित अधिकारी", "सम्बन्धित अधिकारी", "संबंधित प्राधिकारी",
        "sambandhit adhikari", "the concerned authority", "concerned authority", "concerned authorities");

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
        return allowedNumbers(facts).containsAll(numbersIn(trimmed)) && !invents(trimmed, facts.note());
    }

    private static boolean invents(String text, String note) {
        String lowerText = " " + withoutAddressee(text.toLowerCase(Locale.ROOT));
        String lowerNote = " " + note.toLowerCase(Locale.ROOT);
        for (String stem : INVENTED) {
            if (startsAWord(lowerText, stem) && !startsAWord(lowerNote, stem)) {
                return true;
            }
        }
        return false;
    }

    private static String withoutAddressee(String lowerText) {
        String result = lowerText;
        for (String addressee : ADDRESSEES) {
            result = result.replace(addressee, " ");
        }
        return result;
    }

    private static boolean startsAWord(String text, String stem) {
        int at = text.indexOf(stem);
        while (at >= 0) {
            if (at == 0 || !Character.isLetterOrDigit(text.codePointBefore(at))) {
                return true;
            }
            at = text.indexOf(stem, at + 1);
        }
        return false;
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
