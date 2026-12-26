package com.walktheplot.walk.domain;

/** An answer or change the walk's rules do not allow. */
public final class WalkRuleViolation extends RuntimeException {
    public enum Reason {
        /** The walk has ended; it takes no new answers. */
        WALK_FINISHED,
        /** This question already has its one accepted answer. */
        ANSWER_ALREADY_ACCEPTED,
        /** The beat is not a question of this walk's pack. */
        NOT_A_QUESTION
    }

    private final Reason reason;

    public WalkRuleViolation(Reason reason) {
        super(reason.name());
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
