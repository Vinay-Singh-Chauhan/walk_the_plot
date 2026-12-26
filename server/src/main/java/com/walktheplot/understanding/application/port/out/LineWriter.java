package com.walktheplot.understanding.application.port.out;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.domain.ComplaintFacts;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Sarvam 105B. Returns empty when the model fails, is late, or its reply breaks our rules;
 * callers then use the recorded clue or the fixed complaint template.
 */
public interface LineWriter {
    Optional<String> echoLine(Transcript transcript, List<Finding> findings, Language language, Duration budget);

    Optional<String> complaint(ComplaintFacts facts, Language language, Duration budget);
}
