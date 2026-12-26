package com.walktheplot.handoff.application;

/** Failures of the handoff use cases. Messages are safe to log: no code, token or walk data. */
public final class HandoffExceptions {

    private HandoffExceptions() {
    }

    /** FEATURE_HANDOFF is off: every handoff path answers 404, as if it did not exist. */
    public static class Disabled extends RuntimeException {
        public Disabled() {
            super("handoff is turned off");
        }
    }

    /** Unknown, used, revoked or expired code. */
    public static class NotFound extends RuntimeException {
        public NotFound() {
            super("handoff code not found");
        }
    }

    /** The walk token is missing, wrong or expired. */
    public static class AccessDenied extends RuntimeException {
        public AccessDenied() {
            super("walk token does not own this walk");
        }
    }

    /** Too many live codes for one walk. */
    public static class TooMany extends RuntimeException {
        public TooMany() {
            super("too many live handoff codes for this walk");
        }
    }
}
