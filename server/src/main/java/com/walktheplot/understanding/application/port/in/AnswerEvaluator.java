package com.walktheplot.understanding.application.port.in;

import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;

/** Turns a transcript into an Assessment. Never throws for Sarvam trouble: returns NEEDS_TAP instead. */
public interface AnswerEvaluator {
    EvaluatorType type();

    Assessment evaluate(Transcript transcript, QuestionContext context, Duration budget);
}
