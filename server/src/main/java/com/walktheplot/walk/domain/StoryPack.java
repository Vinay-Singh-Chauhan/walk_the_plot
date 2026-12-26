package com.walktheplot.walk.domain;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Language;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;

/** What the walk needs from a content pack: identity, language, evaluator and question beats in story order. */
public record StoryPack(String packId, int version, Language language, EvaluatorType evaluator,
                        List<Question> questions) {
    private static final Pattern PACK_ID = Pattern.compile("^[a-z0-9][a-z0-9-]{0,79}$");

    public StoryPack {
        Objects.requireNonNull(packId, "pack id");
        if (!PACK_ID.matcher(packId).matches()) {
            throw new IllegalArgumentException("invalid pack id");
        }
        if (version < 1) {
            throw new IllegalArgumentException("pack version starts at 1");
        }
        Objects.requireNonNull(language, "language");
        Objects.requireNonNull(evaluator, "evaluator");
        questions = List.copyOf(questions);
    }

    public record Question(BeatId beatId, String text) {
        public Question {
            Objects.requireNonNull(beatId, "beat");
            text = text == null ? "" : text;
        }
    }

    public Optional<Question> question(BeatId beatId) {
        return questions.stream().filter(q -> q.beatId().equals(beatId)).findFirst();
    }

    /** Position of a question in the story; unknown beats sort last. */
    public int storyOrder(BeatId beatId) {
        for (int i = 0; i < questions.size(); i++) {
            if (questions.get(i).beatId().equals(beatId)) {
                return i;
            }
        }
        return Integer.MAX_VALUE;
    }
}
