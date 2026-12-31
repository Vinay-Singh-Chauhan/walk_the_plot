package com.walktheplot.account.application.port.in;

import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.AccountToken;
import java.time.Instant;

/** POST /auth/google. The first sign-in creates the account. */
public interface SignInWithGoogle {

    record Session(AccountToken token, Instant expiresAt, Account account) {
    }

    Session signIn(String idToken);
}
