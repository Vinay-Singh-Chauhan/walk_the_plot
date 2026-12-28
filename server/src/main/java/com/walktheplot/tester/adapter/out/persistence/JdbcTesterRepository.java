package com.walktheplot.tester.adapter.out.persistence;

import com.walktheplot.tester.application.port.out.TesterRepository;
import com.walktheplot.tester.domain.TesterEmail;
import java.time.Instant;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The tester table (V5__tester.sql). */
@Repository
public class JdbcTesterRepository implements TesterRepository {

    private final JdbcClient jdbc;

    public JdbcTesterRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(TesterEmail email, Instant now) {
        jdbc.sql("INSERT INTO tester (email, created_at) VALUES (:email, :now) ON CONFLICT (email) DO NOTHING")
            .param("email", email.value())
            .param("now", now.atOffset(ZoneOffset.UTC))
            .update();
    }

    @Override
    public int deleteCreatedBefore(Instant cutoff) {
        return jdbc.sql("DELETE FROM tester WHERE created_at < :cutoff")
            .param("cutoff", cutoff.atOffset(ZoneOffset.UTC))
            .update();
    }
}
