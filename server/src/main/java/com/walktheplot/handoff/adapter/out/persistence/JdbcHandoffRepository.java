package com.walktheplot.handoff.adapter.out.persistence;

import com.walktheplot.handoff.application.port.out.HandoffRepository;
import com.walktheplot.handoff.domain.Handoff;
import com.walktheplot.shared.domain.WalkId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The handoff table (V3__handoff.sql). */
@Repository
public class JdbcHandoffRepository implements HandoffRepository {

    private static final String COLUMNS =
        "id, walk_id, code_hash, created_at, expires_at, redeemed_at, revoked_at, read_token_hash";

    private final JdbcClient jdbc;

    public JdbcHandoffRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(Handoff handoff) {
        jdbc.sql("""
                INSERT INTO handoff (id, walk_id, code_hash, created_at, expires_at)
                VALUES (:id, :walk, :codeHash, :createdAt, :expiresAt)
                """)
            .param("id", handoff.id())
            .param("walk", handoff.walkId().value())
            .param("codeHash", handoff.codeHash())
            .param("createdAt", timestamp(handoff.createdAt()))
            .param("expiresAt", timestamp(handoff.expiresAt()))
            .update();
    }

    @Override
    public Optional<Handoff> findByCodeHash(byte[] codeHash) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM handoff WHERE code_hash = :hash")
            .param("hash", codeHash)
            .query(JdbcHandoffRepository::map)
            .optional();
    }

    @Override
    public Optional<Handoff> findByReadTokenHash(byte[] tokenHash) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM handoff WHERE read_token_hash = :hash")
            .param("hash", tokenHash)
            .query(JdbcHandoffRepository::map)
            .optional();
    }

    @Override
    public boolean saveRedemption(Handoff handoff) {
        Instant redeemedAt = handoff.redeemedAt().orElseThrow();
        return jdbc.sql("""
                UPDATE handoff SET redeemed_at = :redeemedAt, read_token_hash = :tokenHash
                 WHERE id = :id AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > :redeemedAt
                """)
            .param("redeemedAt", timestamp(redeemedAt))
            .param("tokenHash", handoff.readTokenHash().orElseThrow())
            .param("id", handoff.id())
            .update() == 1;
    }

    @Override
    public int revokeAll(WalkId walkId, Instant now) {
        return jdbc.sql("UPDATE handoff SET revoked_at = :now WHERE walk_id = :walk AND revoked_at IS NULL")
            .param("now", timestamp(now))
            .param("walk", walkId.value())
            .update();
    }

    @Override
    public int countUsable(WalkId walkId, Instant now) {
        return jdbc.sql("""
                SELECT count(*) FROM handoff
                 WHERE walk_id = :walk AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > :now
                """)
            .param("walk", walkId.value())
            .param("now", timestamp(now))
            .query(Integer.class)
            .single();
    }

    @Override
    public int deleteExpiredBefore(Instant cutoff) {
        return jdbc.sql("DELETE FROM handoff WHERE expires_at < :cutoff")
            .param("cutoff", timestamp(cutoff))
            .update();
    }

    private static Handoff map(ResultSet rs, int row) throws SQLException {
        return Handoff.restore(
            rs.getObject("id", UUID.class),
            new WalkId(rs.getObject("walk_id", UUID.class)),
            rs.getBytes("code_hash"),
            instant(rs, "created_at"),
            instant(rs, "expires_at"),
            instant(rs, "redeemed_at"),
            instant(rs, "revoked_at"),
            rs.getBytes("read_token_hash"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static OffsetDateTime timestamp(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
