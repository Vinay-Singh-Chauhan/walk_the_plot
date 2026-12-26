package com.walktheplot.understanding.application.port.out;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.domain.AudioClip;
import java.time.Duration;

/** Saaras. Throws UnderstandingUnavailableException on any failure or when the budget runs out. */
public interface SpeechToText {
    Transcript transcribe(AudioClip clip, Language language, Duration budget);
}
