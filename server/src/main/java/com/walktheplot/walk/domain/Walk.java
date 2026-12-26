package com.walktheplot.walk.domain;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.AnswerSource;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.shared.domain.WalkId;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * One walk and the root for its answers.
 *
 * <ul>
 *   <li>One client answer ID produces one result, even after retries.</li>
 *   <li>Each question accepts one answer; the first accepted answer wins (a tap that lands first beats late speech).</li>
 *   <li>A finished walk accepts no new answers.</li>
 *   <li>At most {@value #MAX_VOICE_ANSWERS} voice answers per walk; after that, voice gets NEEDS_TAP.</li>
 *   <li>The second UNCLEAR voice answer for a question becomes NEEDS_TAP.</li>
 *   <li>The token stops working {@code 24 h} after the walk ends.</li>
 * </ul>
 */
public final class Walk {
    public static final int MAX_VOICE_ANSWERS = 8;
    public static final Duration TOKEN_LIFETIME_AFTER_END = Duration.ofHours(24);

    private final WalkId id;
    private final TokenHash tokenHash;
    private final String packId;
    private final int packVersion;
    private final Language language;
    private final boolean demo;
    private final Instant startedAt;
    private final long version;
    private final List<Answer> answers;
    private Instant endedAt;
    private StepCount steps;
    private int activeSeconds;

    private Walk(WalkId id, TokenHash tokenHash, String packId, int packVersion, Language language, boolean demo,
                 Instant startedAt, Instant endedAt, StepCount steps, int activeSeconds, long version,
                 List<Answer> answers) {
        this.id = Objects.requireNonNull(id, "walk id");
        this.tokenHash = Objects.requireNonNull(tokenHash, "token hash");
        this.packId = Objects.requireNonNull(packId, "pack id");
        if (packVersion < 1) {
            throw new IllegalArgumentException("pack version starts at 1");
        }
        this.packVersion = packVersion;
        this.language = Objects.requireNonNull(language, "language");
        this.demo = demo;
        this.startedAt = Objects.requireNonNull(startedAt, "started at");
        this.endedAt = endedAt;
        this.steps = Objects.requireNonNull(steps, "steps");
        if (activeSeconds < 0) {
            throw new IllegalArgumentException("active seconds must be zero or more");
        }
        this.activeSeconds = activeSeconds;
        this.version = version;
        this.answers = new ArrayList<>(answers);
    }

    public static Walk start(WalkId id, TokenHash tokenHash, StoryPack pack, boolean demo, Instant now) {
        return new Walk(id, tokenHash, pack.packId(), pack.version(), pack.language(), demo, now, null,
            new StepCount(0), 0, 0, List.of());
    }

    /** Rebuilds a stored walk. */
    public static Walk restore(WalkId id, TokenHash tokenHash, String packId, int packVersion, Language language,
                               boolean demo, Instant startedAt, Instant endedAt, StepCount steps, int activeSeconds,
                               long version, List<Answer> answers) {
        return new Walk(id, tokenHash, packId, packVersion, language, demo, startedAt, endedAt, steps,
            activeSeconds, version, answers);
    }

    // ---------- Access ----------

    public boolean tokenMatches(String rawToken) {
        return tokenHash.matches(rawToken);
    }

    /** True once 24 hours have passed since the walk ended. An unfinished walk is removed by cleanup instead. */
    public boolean tokenExpired(Instant now) {
        return endedAt != null && now.isAfter(endedAt.plus(TOKEN_LIFETIME_AFTER_END));
    }

    // ---------- Answers ----------

    public Optional<Answer> answer(ClientAnswerId clientAnswerId) {
        return answers.stream().filter(a -> a.clientAnswerId().equals(clientAnswerId)).findFirst();
    }

    public Optional<Answer> answer(AnswerId answerId) {
        return answers.stream().filter(a -> a.id().equals(answerId)).findFirst();
    }

    /** Throws when a new answer for this beat cannot be taken: the walk ended, or the question is answered. */
    public void ensureOpenFor(BeatId beatId) {
        if (finished()) {
            throw new WalkRuleViolation(WalkRuleViolation.Reason.WALK_FINISHED);
        }
        if (acceptedAnswer(beatId).isPresent()) {
            throw new WalkRuleViolation(WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED);
        }
    }

    public boolean voiceLimitReached() {
        return answers.stream().filter(a -> a.source() == AnswerSource.VOICE).count() >= MAX_VOICE_ANSWERS;
    }

    /** Which try this is for the question: 1, then one more for each UNCLEAR voice answer so far. */
    public int attemptFor(BeatId beatId) {
        return 1 + (int) unclearCount(beatId);
    }

    /**
     * Records a voice result. Returns the stored answer for a repeated client answer ID. Applies the voice
     * limit and the second-UNCLEAR rule; an echo line is kept only for PROBLEM and CLEAR.
     */
    public Answer recordVoice(AnswerId answerId, ClientAnswerId clientAnswerId, BeatId beatId, Outcome outcome,
                              List<Finding> findings, ClueKey clueKey, Transcript transcript, boolean echoWanted,
                              Instant now) {
        Optional<Answer> existing = answer(clientAnswerId);
        if (existing.isPresent()) {
            return existing.get();
        }
        ensureOpenFor(beatId);
        Answer answer;
        if (voiceLimitReached()) {
            answer = needsTap(answerId, clientAnswerId, beatId, null, now);
        } else if (outcome == Outcome.UNCLEAR && unclearCount(beatId) >= 1) {
            answer = needsTap(answerId, clientAnswerId, beatId, transcript, now);
        } else {
            answer = new Answer(answerId, clientAnswerId, beatId, AnswerSource.VOICE, outcome, transcript, findings,
                clueKey, Map.of(), echoWanted && Answer.playsClue(outcome), now);
        }
        answers.add(answer);
        return answer;
    }

    /** Records a tapped answer: a problem becomes one finding at confidence 1.0; CLEAR is all clear. */
    public Answer recordTap(AnswerId answerId, ClientAnswerId clientAnswerId, BeatId beatId, ClueKey choice,
                            Instant now) {
        Objects.requireNonNull(choice, "choice");
        Optional<Answer> existing = answer(clientAnswerId);
        if (existing.isPresent()) {
            return existing.get();
        }
        ensureOpenFor(beatId);
        Answer answer = choice == ClueKey.CLEAR
            ? new Answer(answerId, clientAnswerId, beatId, AnswerSource.TAP, Outcome.CLEAR, null, List.of(),
                ClueKey.CLEAR, Map.of(), false, now)
            : new Answer(answerId, clientAnswerId, beatId, AnswerSource.TAP, Outcome.PROBLEM, null,
                List.of(new Finding(ProblemType.valueOf(choice.name()), new Confidence(1.0))), choice, Map.of(),
                false, now);
        answers.add(answer);
        return answer;
    }

    /** Replaces a recorded answer with an updated copy, for example once its draft report IDs are known. */
    public void update(Answer updated) {
        for (int i = 0; i < answers.size(); i++) {
            if (answers.get(i).id().equals(updated.id())) {
                answers.set(i, updated);
                return;
            }
        }
        throw new IllegalArgumentException("unknown answer");
    }

    public List<Answer> answers() {
        return List.copyOf(answers);
    }

    public List<Answer> acceptedAnswers() {
        return answers.stream().filter(Answer::accepted).toList();
    }

    private Optional<Answer> acceptedAnswer(BeatId beatId) {
        return answers.stream().filter(a -> a.accepted() && a.beatId().equals(beatId)).findFirst();
    }

    private long unclearCount(BeatId beatId) {
        return answers.stream()
            .filter(a -> a.beatId().equals(beatId) && a.outcome() == Outcome.UNCLEAR)
            .count();
    }

    private static Answer needsTap(AnswerId answerId, ClientAnswerId clientAnswerId, BeatId beatId,
                                   Transcript transcript, Instant now) {
        return new Answer(answerId, clientAnswerId, beatId, AnswerSource.VOICE, Outcome.NEEDS_TAP, transcript,
            List.of(), null, Map.of(), false, now);
    }

    // ---------- Finish ----------

    /** Saves steps and active time once. Returns false when the walk had already ended (nothing changes). */
    public boolean finish(StepCount steps, int activeSeconds, Instant now) {
        Objects.requireNonNull(steps, "steps");
        if (activeSeconds < 0) {
            throw new IllegalArgumentException("active seconds must be zero or more");
        }
        if (finished()) {
            return false;
        }
        this.steps = steps;
        this.activeSeconds = activeSeconds;
        this.endedAt = now;
        return true;
    }

    public boolean finished() {
        return endedAt != null;
    }

    // ---------- State ----------

    public WalkId id() {
        return id;
    }

    public TokenHash tokenHash() {
        return tokenHash;
    }

    public String packId() {
        return packId;
    }

    public int packVersion() {
        return packVersion;
    }

    public Language language() {
        return language;
    }

    public boolean demo() {
        return demo;
    }

    public Instant startedAt() {
        return startedAt;
    }

    public Optional<Instant> endedAt() {
        return Optional.ofNullable(endedAt);
    }

    public StepCount steps() {
        return steps;
    }

    public int activeSeconds() {
        return activeSeconds;
    }

    public long version() {
        return version;
    }
}
