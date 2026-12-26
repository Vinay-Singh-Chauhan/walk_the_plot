package com.walktheplot.walk.fakes;

import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Supplier;

/** Scripted understanding: counts calls (each one would be a Sarvam call) and remembers the contexts. */
public class FakeUnderstandAnswer implements UnderstandAnswer {
    private volatile Supplier<Result> next = () -> clear("raasta saaf hai");
    private volatile Runnable whileThinking;
    private final List<QuestionContext> contexts = new CopyOnWriteArrayList<>();
    private final List<Duration> budgets = new CopyOnWriteArrayList<>();

    public static Result problem(String said, ProblemType... types) {
        List<Finding> findings = java.util.Arrays.stream(types)
            .map(type -> new Finding(type, new Confidence(0.9)))
            .toList();
        return new Result(new Assessment(Outcome.PROBLEM, findings, ClueKey.of(types[0])), new Transcript(said));
    }

    public static Result clear(String said) {
        return new Result(new Assessment(Outcome.CLEAR, List.of(), ClueKey.CLEAR), new Transcript(said));
    }

    public static Result of(Outcome outcome, String said) {
        return new Result(new Assessment(outcome, List.of(), null), said == null ? null : new Transcript(said));
    }

    public FakeUnderstandAnswer willReturn(Result result) {
        this.next = () -> result;
        return this;
    }

    public FakeUnderstandAnswer willThrow(RuntimeException error) {
        this.next = () -> {
            throw error;
        };
        return this;
    }

    /** Runs once inside the next call, as if something else happened while Sarvam was thinking. */
    public FakeUnderstandAnswer whileThinking(Runnable action) {
        this.whileThinking = action;
        return this;
    }

    @Override
    public Result understand(AudioClip clip, QuestionContext context, EvaluatorType evaluator, Duration budget) {
        contexts.add(context);
        budgets.add(budget);
        Runnable action = whileThinking;
        whileThinking = null;
        if (action != null) {
            action.run();
        }
        return next.get();
    }

    public int calls() {
        return contexts.size();
    }

    public List<QuestionContext> contexts() {
        return List.copyOf(contexts);
    }

    public List<Duration> budgets() {
        return List.copyOf(budgets);
    }
}
