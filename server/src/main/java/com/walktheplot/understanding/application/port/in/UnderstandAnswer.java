package com.walktheplot.understanding.application.port.in;

import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;

/**
 * Speech to an Assessment within one budget (4.5 s on the answer path): transcribe, then evaluate.
 * Never throws for Sarvam trouble: the result says NEEDS_TAP. transcript is null when speech failed.
 */
public interface UnderstandAnswer {
    Result understand(AudioClip clip, QuestionContext context, EvaluatorType evaluator, Duration budget);

    record Result(Assessment assessment, Transcript transcript) {
    }
}
