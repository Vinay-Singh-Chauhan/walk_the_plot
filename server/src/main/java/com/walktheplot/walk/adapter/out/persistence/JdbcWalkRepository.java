package com.walktheplot.walk.adapter.out.persistence;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.AnswerSource;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.TokenHash;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/**
 * Walks and answers in PostgreSQL through JdbcClient. Every value is a bound parameter. The unique index
 * one_accepted_answer_per_question settles races between two answers for one question.
 */
@Repository
public class JdbcWalkRepository implements WalkRepository {
    static final String ONE_ACCEPTED_ANSWER_INDEX = "one_accepted_answer_per_question";

    private final JdbcClient jdbc;
    private final JsonMapper json = JsonMapper.builder().build();

    public JdbcWalkRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The answer's result as stored in answer.result (jsonb). The transcript has its own column. */
    record StoredResult(List<StoredFinding> findings, String clueKey, boolean echo) {
    }

    record StoredFinding(String type, double confidence, UUID reportId) {
    }

    @Override
    public Optional<Walk> find(WalkId id) {
        List<Answer> answers = jdbc.sql("""
                SELECT id, client_answer_id, beat_id, source, outcome, transcript, result::text AS result, created_at
                FROM answer WHERE walk_id = :walkId ORDER BY created_at, id""")
            .param("walkId", id.value())
            .query((rs, n) -> answer(rs))
            .list();
        return jdbc.sql("""
                SELECT id, token_hash, pack_id, pack_version, language, is_demo, started_at, ended_at, steps,
                       active_seconds, version
                FROM walk WHERE id = :id""")
            .param("id", id.value())
            .query((rs, n) -> Walk.restore(new WalkId(rs.getObject("id", UUID.class)),
                TokenHash.fromBytes(rs.getBytes("token_hash")), rs.getString("pack_id"), rs.getInt("pack_version"),
                new Language(rs.getString("language")), rs.getBoolean("is_demo"), instant(rs, "started_at"),
                instant(rs, "ended_at"), new StepCount(rs.getInt("steps")), rs.getInt("active_seconds"),
                rs.getLong("version"), answers))
            .optional();
    }

    @Override
    public void insert(Walk walk) {
        jdbc.sql("""
                INSERT INTO walk (id, token_hash, pack_id, pack_version, language, is_demo, started_at, ended_at,
                                  steps, active_seconds, version)
                VALUES (:id, :tokenHash, :packId, :packVersion, :language, :demo, :startedAt, :endedAt, :steps,
                        :activeSeconds, :version)""")
            .param("id", walk.id().value())
            .param("tokenHash", walk.tokenHash().bytes())
            .param("packId", walk.packId())
            .param("packVersion", walk.packVersion())
            .param("language", walk.language().tag())
            .param("demo", walk.demo())
            .param("startedAt", timestamp(walk.startedAt()))
            .param("endedAt", walk.endedAt().map(JdbcWalkRepository::timestamp).orElse(null))
            .param("steps", walk.steps().value())
            .param("activeSeconds", walk.activeSeconds())
            .param("version", walk.version())
            .update();
    }

    @Override
    public void update(Walk walk) {
        int changed = jdbc.sql("""
                UPDATE walk SET ended_at = :endedAt, steps = :steps, active_seconds = :activeSeconds,
                                version = version + 1
                WHERE id = :id AND version = :version""")
            .param("endedAt", walk.endedAt().map(JdbcWalkRepository::timestamp).orElse(null))
            .param("steps", walk.steps().value())
            .param("activeSeconds", walk.activeSeconds())
            .param("id", walk.id().value())
            .param("version", walk.version())
            .update();
        if (changed != 1) {
            throw new StaleWalkException();
        }
    }

    @Override
    public void insertAnswer(WalkId walkId, Answer answer) {
        try {
            jdbc.sql("""
                    INSERT INTO answer (id, walk_id, client_answer_id, beat_id, source, outcome, transcript, result,
                                        accepted, created_at)
                    VALUES (:id, :walkId, :clientAnswerId, :beatId, :source, :outcome, :transcript,
                            CAST(:result AS jsonb), :accepted, :createdAt)""")
                .param("id", answer.id().value())
                .param("walkId", walkId.value())
                .param("clientAnswerId", answer.clientAnswerId().value())
                .param("beatId", answer.beatId().value())
                .param("source", answer.source().name())
                .param("outcome", answer.outcome().name())
                .param("transcript", answer.transcript() == null ? null : answer.transcript().text())
                .param("result", result(answer))
                .param("accepted", answer.accepted())
                .param("createdAt", timestamp(answer.createdAt()))
                .update();
        } catch (DuplicateKeyException e) {
            String detail = String.valueOf(e.getMostSpecificCause().getMessage());
            if (detail.contains(ONE_ACCEPTED_ANSWER_INDEX)) {
                throw new WalkRuleViolation(WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED);
            }
            throw new DuplicateClientAnswerException();
        }
    }

    @Override
    public void updateAnswer(WalkId walkId, Answer answer) {
        jdbc.sql("UPDATE answer SET result = CAST(:result AS jsonb) WHERE id = :id AND walk_id = :walkId")
            .param("result", result(answer))
            .param("id", answer.id().value())
            .param("walkId", walkId.value())
            .update();
    }

    @Override
    public int forgetTranscriptsBefore(Instant cutoff) {
        return jdbc.sql("UPDATE answer SET transcript = NULL WHERE transcript IS NOT NULL AND created_at < :cutoff")
            .param("cutoff", timestamp(cutoff))
            .update();
    }

    @Override
    public int deleteUnfinishedStartedBefore(Instant cutoff) {
        return jdbc.sql("DELETE FROM walk WHERE ended_at IS NULL AND started_at < :cutoff")
            .param("cutoff", timestamp(cutoff))
            .update();
    }

    private String result(Answer answer) {
        List<StoredFinding> findings = answer.findings().stream()
            .map(f -> new StoredFinding(f.type().name(), f.confidence().value(),
                Optional.ofNullable(answer.reportIds().get(f.type())).map(ReportId::value).orElse(null)))
            .toList();
        return json.writeValueAsString(new StoredResult(findings,
            answer.clueKey() == null ? null : answer.clueKey().name(), answer.echoRequested()));
    }

    private Answer answer(ResultSet rs) throws SQLException {
        StoredResult stored = json.readValue(rs.getString("result"), StoredResult.class);
        List<Finding> findings = stored.findings() == null ? List.of() : stored.findings().stream()
            .map(f -> new Finding(ProblemType.valueOf(f.type()), new Confidence(f.confidence())))
            .toList();
        Map<ProblemType, ReportId> reportIds = new EnumMap<>(ProblemType.class);
        if (stored.findings() != null) {
            stored.findings().stream()
                .filter(f -> f.reportId() != null)
                .forEach(f -> reportIds.put(ProblemType.valueOf(f.type()), new ReportId(f.reportId())));
        }
        String transcript = rs.getString("transcript");
        return new Answer(new AnswerId(rs.getObject("id", UUID.class)),
            new ClientAnswerId(rs.getObject("client_answer_id", UUID.class)), new BeatId(rs.getString("beat_id")),
            AnswerSource.valueOf(rs.getString("source")), Outcome.valueOf(rs.getString("outcome")),
            transcript == null ? null : new Transcript(transcript), findings,
            stored.clueKey() == null ? null : ClueKey.valueOf(stored.clueKey()), reportIds, stored.echo(),
            instant(rs, "created_at"));
    }

    private static OffsetDateTime timestamp(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
