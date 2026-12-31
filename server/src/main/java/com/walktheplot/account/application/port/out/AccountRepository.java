package com.walktheplot.account.application.port.out;

import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.AccountId;
import com.walktheplot.account.domain.GoogleSubject;
import com.walktheplot.account.domain.Height;
import java.time.Instant;
import java.util.Optional;

public interface AccountRepository {

    /** Finds or creates the account and saves the session, both or neither. */
    Account openSession(GoogleSubject subject, byte[] tokenHash, Instant now, Instant expiresAt);

    Optional<Account> findBySession(byte[] tokenHash, Instant now);

    void changeHeight(AccountId id, Optional<Height> height);

    void closeSession(byte[] tokenHash);

    /** Everything that belongs to the account goes with it. */
    void delete(AccountId id);

    int deleteSessionsExpiredBefore(Instant cutoff);
}
