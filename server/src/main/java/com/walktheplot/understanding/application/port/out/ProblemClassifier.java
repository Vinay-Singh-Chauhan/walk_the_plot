package com.walktheplot.understanding.application.port.out;

import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;

/** Sarvam Prism. Throws UnderstandingUnavailableException on any failure. */
public interface ProblemClassifier {
    ProblemProbabilities classify(Transcript transcript, QuestionContext context, Duration budget);
}
