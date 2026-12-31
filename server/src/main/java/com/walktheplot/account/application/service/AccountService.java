package com.walktheplot.account.application.service;

import com.walktheplot.account.application.AccountExceptions.AccessDenied;
import com.walktheplot.account.application.port.in.ManageAccount;
import com.walktheplot.account.application.port.in.SignInWithGoogle;
import com.walktheplot.account.application.port.out.AccountRepository;
import com.walktheplot.account.application.port.out.GoogleIdentity;
import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.AccountToken;
import com.walktheplot.account.domain.GoogleSubject;
import com.walktheplot.account.domain.Height;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class AccountService implements SignInWithGoogle, ManageAccount {

    static final Duration SESSION = Duration.ofDays(90);
    /** Our tokens have 43 characters; anything much longer is not worth hashing. */
    private static final int MAX_TOKEN_LENGTH = 200;

    private final GoogleIdentity google;
    private final AccountRepository accounts;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public AccountService(GoogleIdentity google, AccountRepository accounts, ObjectProvider<Clock> clock) {
        this.google = google;
        this.accounts = accounts;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Override
    public Session signIn(String idToken) {
        GoogleSubject subject = google.verify(idToken);
        AccountToken token = AccountToken.generate(random);
        Instant now = clock.instant();
        Instant expiresAt = now.plus(SESSION);
        return new Session(token, expiresAt, accounts.openSession(subject, token.hash(), now, expiresAt));
    }

    @Override
    public Account get(String rawToken) {
        if (rawToken == null || rawToken.isBlank() || rawToken.length() > MAX_TOKEN_LENGTH) {
            throw new AccessDenied();
        }
        return accounts.findBySession(AccountToken.hashOf(rawToken), clock.instant()).orElseThrow(AccessDenied::new);
    }

    @Override
    public Account changeHeight(String rawToken, Optional<Height> height) {
        Account account = get(rawToken);
        accounts.changeHeight(account.id(), height);
        return new Account(account.id(), height, account.createdAt());
    }

    @Override
    public void signOut(String rawToken) {
        get(rawToken);
        accounts.closeSession(AccountToken.hashOf(rawToken));
    }

    @Override
    public void delete(String rawToken) {
        accounts.delete(get(rawToken).id());
    }
}
