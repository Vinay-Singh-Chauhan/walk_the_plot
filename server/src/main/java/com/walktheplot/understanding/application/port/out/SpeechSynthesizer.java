package com.walktheplot.understanding.application.port.out;

import com.walktheplot.shared.domain.Language;
import java.time.Duration;
import java.util.Optional;

/** Bulbul. Returns mp3 bytes, or empty on any failure. */
public interface SpeechSynthesizer {
    Optional<byte[]> synthesize(String text, Language language, Duration budget);
}
