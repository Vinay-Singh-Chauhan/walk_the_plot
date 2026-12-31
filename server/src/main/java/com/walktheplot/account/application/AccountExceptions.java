package com.walktheplot.account.application;

/** Failures of the account use cases. Messages are safe to log: no token, ID or personal data. */
public final class AccountExceptions {

    private AccountExceptions() {
    }

    /** Google did not issue this ID token for us, or it has expired. */
    public static class GoogleTokenInvalid extends RuntimeException {
        public GoogleTokenInvalid() {
            super("Google ID token refused");
        }
    }

    /** Google's keys cannot be loaded, or sign-in is not set up on this server. */
    public static class SignInUnavailable extends RuntimeException {
        public SignInUnavailable() {
            super("Google sign-in is unavailable");
        }
    }

    /** The account token is missing, wrong or expired. */
    public static class AccessDenied extends RuntimeException {
        public AccessDenied() {
            super("account token refused");
        }
    }

    /** This account uploads too often. */
    public static class TooManyUploads extends RuntimeException {

        private final long retryAfterSeconds;

        public TooManyUploads(long retryAfterSeconds) {
            super("too many uploads for one account");
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public long retryAfterSeconds() {
            return retryAfterSeconds;
        }
    }
}
