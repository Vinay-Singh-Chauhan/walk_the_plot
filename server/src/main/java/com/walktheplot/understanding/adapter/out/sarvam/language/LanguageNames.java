package com.walktheplot.understanding.adapter.out.sarvam.language;

import com.walktheplot.shared.domain.Language;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Maps a language tag to the words the prompts use for it. Defaults cover the Indian languages
 * Sarvam serves; configuration (wtp.sarvam.language-names) can add or override entries, so a new
 * language needs no code change. A tag with no entry is not sent to the model at all.
 */
public final class LanguageNames {

    /** How the prompt names a language: the echo style (spoken, code-mixed) and the formal name. */
    public record Names(String echoStyle, String formalName) {
    }

    private static final Map<String, Names> DEFAULTS = Map.ofEntries(
        Map.entry("hi-IN", new Names("Hinglish (everyday Hindi mixed with English words)", "Hindi")),
        Map.entry("en-IN", new Names("simple Indian English", "English")),
        Map.entry("bn-IN", spoken("Bengali")),
        Map.entry("gu-IN", spoken("Gujarati")),
        Map.entry("kn-IN", spoken("Kannada")),
        Map.entry("ml-IN", spoken("Malayalam")),
        Map.entry("mr-IN", spoken("Marathi")),
        Map.entry("od-IN", spoken("Odia")),
        Map.entry("or-IN", spoken("Odia")),
        Map.entry("pa-IN", spoken("Punjabi")),
        Map.entry("ta-IN", spoken("Tamil")),
        Map.entry("te-IN", spoken("Telugu")),
        Map.entry("as-IN", spoken("Assamese")),
        Map.entry("ur-IN", spoken("Urdu")));

    private final Map<String, Names> names;

    public LanguageNames(Map<String, String> formalNameOverrides) {
        Map<String, Names> merged = new HashMap<>(DEFAULTS);
        if (formalNameOverrides != null) {
            formalNameOverrides.forEach((tag, name) -> {
                if (tag != null && name != null && !name.isBlank()) {
                    merged.put(tag.strip(), spoken(name.strip()));
                }
            });
        }
        this.names = Map.copyOf(merged);
    }

    public Optional<Names> of(Language language) {
        return Optional.ofNullable(names.get(language.tag()));
    }

    private static Names spoken(String name) {
        return new Names("everyday spoken " + name + " (English words are fine)", name);
    }
}
