package com.walktheplot.report;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.WalkId;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * Inserts walk and answer rows straight into the walk module's tables (PRD "Database" columns), so
 * report tests do not depend on the walk module's use cases.
 */
public final class WalkRows {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcClient jdbc;

    public WalkRows(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public WalkId walk(boolean demo) {
        var id = WalkId.random();
        byte[] hash = new byte[32];
        RANDOM.nextBytes(hash);
        jdbc.sql("""
                INSERT INTO walk (id, token_hash, pack_id, pack_version, language, is_demo, started_at)
                VALUES (:id, :hash, 'gayab-ghanti-hi', 1, 'hi-IN', :demo, :now)
                """)
            .param("id", id.value()).param("hash", hash).param("demo", demo)
            .param("now", OffsetDateTime.now(ZoneOffset.UTC))
            .update();
        return id;
    }

    public AnswerId answer(WalkId walk) {
        var id = AnswerId.random();
        jdbc.sql("""
                INSERT INTO answer (id, walk_id, client_answer_id, beat_id, source, outcome, result, accepted,
                                    created_at)
                VALUES (:id, :walk, :client, :beat, 'TAP', 'PROBLEM', '{}'::jsonb, true, :now)
                """)
            .param("id", id.value()).param("walk", walk.value()).param("client", UUID.randomUUID())
            .param("beat", "Q" + Math.abs(RANDOM.nextInt(1_000_000)))
            .param("now", OffsetDateTime.now(ZoneOffset.UTC))
            .update();
        return id;
    }

    public void deleteWalk(WalkId walk) {
        jdbc.sql("DELETE FROM walk WHERE id = :id").param("id", walk.value()).update();
    }
}
