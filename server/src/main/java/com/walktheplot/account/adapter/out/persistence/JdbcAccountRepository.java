package com.walktheplot.account.adapter.out.persistence;

import com.walktheplot.account.application.port.out.AccountRepository;
import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.AccountId;
import com.walktheplot.account.domain.GoogleSubject;
import com.walktheplot.account.domain.Height;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The account and account_session tables (V6__account.sql). */
@Repository
public class JdbcAccountRepository implements AccountRepository {

    private final JdbcClient jdbc;

    public JdbcAccountRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public Account openSession(GoogleSubject subject, byte[] tokenHash, Instant now, Instant expiresAt) {
        // The harmless update makes RETURNING answer for an account that already exists, and locks its row.
        Account account = jdbc.sql("""
                INSERT INTO account (id, google_sub, created_at) VALUES (:id, :sub, :now)
                ON CONFLICT (google_sub) DO UPDATE SET google_sub = EXCLUDED.google_sub
                RETURNING id, height_cm, created_at""")
            .param("id", AccountId.random().value())
            .param("sub", subject.value())
            .param("now", utc(now))
            .query(JdbcAccountRepository::account).single();
        jdbc.sql("""
                INSERT INTO account_session (token_hash, account_id, created_at, expires_at)
                VALUES (:hash, :account, :now, :expires)""")
            .param("hash", tokenHash)
            .param("account", account.id().value())
            .param("now", utc(now))
            .param("expires", utc(expiresAt))
            .update();
        return account;
    }

    @Override
    public Optional<Account> findBySession(byte[] tokenHash, Instant now) {
        return jdbc.sql("""
                SELECT a.id, a.height_cm, a.created_at FROM account_session s JOIN account a ON a.id = s.account_id
                WHERE s.token_hash = :hash AND s.expires_at > :now""")
            .param("hash", tokenHash)
            .param("now", utc(now))
            .query(JdbcAccountRepository::account).optional();
    }

    @Override
    public void changeHeight(AccountId id, Optional<Height> height) {
        jdbc.sql("UPDATE account SET height_cm = :height WHERE id = :id")
            .param("height", height.map(Height::cm).orElse(null), Types.SMALLINT)
            .param("id", id.value())
            .update();
    }

    @Override
    public void closeSession(byte[] tokenHash) {
        jdbc.sql("DELETE FROM account_session WHERE token_hash = :hash").param("hash", tokenHash).update();
    }

    @Override
    public void delete(AccountId id) {
        jdbc.sql("DELETE FROM account WHERE id = :id").param("id", id.value()).update();
    }

    @Override
    public int deleteSessionsExpiredBefore(Instant cutoff) {
        return jdbc.sql("DELETE FROM account_session WHERE expires_at < :cutoff").param("cutoff", utc(cutoff)).update();
    }

    private static Account account(ResultSet row, int index) throws SQLException {
        Integer height = row.getObject("height_cm", Integer.class);
        return new Account(new AccountId(row.getObject("id", UUID.class)), Optional.ofNullable(height).map(Height::new),
            row.getObject("created_at", OffsetDateTime.class).toInstant());
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
