package com.walktheplot.walk.application.port.out;

import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.Walk;
import java.time.Instant;
import java.util.Optional;

/** Stores walks and their answers. The database enforces one accepted answer per question. */
public interface WalkRepository {

    /** The walk with all its answers, in the order they arrived. */
    Optional<Walk> find(WalkId id);

    void insert(Walk walk);

    /**
     * Saves the walk's own fields (end time, steps, active time) if nobody changed it since it was loaded.
     *
     * @throws StaleWalkException when the stored version moved on
     */
    void update(Walk walk);

    /**
     * Adds one answer.
     *
     * @throws DuplicateClientAnswerException when the walk already has this client answer ID
     * @throws com.walktheplot.walk.domain.WalkRuleViolation ANSWER_ALREADY_ACCEPTED when another accepted
     *         answer for the same question won the race
     */
    void insertAnswer(WalkId walkId, Answer answer);

    /** Saves the stored result of an answer again, for example with its draft report IDs. */
    void updateAnswer(WalkId walkId, Answer answer);

    /** Erases transcripts of answers created before the cutoff. Returns how many were erased. */
    int forgetTranscriptsBefore(Instant cutoff);

    /** Deletes walks that never finished and started before the cutoff, with their answers. */
    int deleteUnfinishedStartedBefore(Instant cutoff);

    final class StaleWalkException extends RuntimeException {
        public StaleWalkException() {
            super("walk changed since it was loaded");
        }
    }

    final class DuplicateClientAnswerException extends RuntimeException {
        public DuplicateClientAnswerException() {
            super("client answer id already stored");
        }
    }
}
