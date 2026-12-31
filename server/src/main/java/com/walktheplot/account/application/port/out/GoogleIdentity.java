package com.walktheplot.account.application.port.out;

import com.walktheplot.account.domain.GoogleSubject;

/** Checks an ID token's signature, issuer, audience and expiry. */
@FunctionalInterface
public interface GoogleIdentity {

    /**
     * @throws com.walktheplot.account.application.AccountExceptions.GoogleTokenInvalid if any check fails
     * @throws com.walktheplot.account.application.AccountExceptions.SignInUnavailable if it cannot be checked
     */
    GoogleSubject verify(String idToken);
}
