package com.walktheplot.report.adapter.out.persistence;

import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.ReportRuleException;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import com.walktheplot.shared.domain.WalkId;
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
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The report table (V2__report.sql). Every value is a bound parameter. */
@Repository
public class JdbcReportRepository implements ReportRepository {

    private static final String COLUMNS =
        "id, walk_id, answer_id, is_demo, type, lat, lng, accuracy_m, note, status, created_at, version";

    private final JdbcClient jdbc;

    public JdbcReportRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<StreetReport> find(ReportId id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM report WHERE id = :id")
            .param("id", id.value())
            .query(JdbcReportRepository::map)
            .optional();
    }

    @Override
    public void insertDraftIfAbsent(StreetReport draft) {
        GeoPoint point = draft.point();
        jdbc.sql("""
                INSERT INTO report (id, walk_id, answer_id, is_demo, type, lat, lng, accuracy_m, note, status,
                                    created_at, version)
                VALUES (:id, :walkId, :answerId, :demo, :type, :lat, :lng, :accuracy, :note, :status, :createdAt,
                        :version)
                ON CONFLICT (answer_id, type) DO NOTHING
                """)
            .param("id", draft.id().value())
            .param("walkId", draft.walkId().map(WalkId::value).orElse(null))
            .param("answerId", draft.answerId().map(AnswerId::value).orElse(null))
            .param("demo", draft.demo())
            .param("type", draft.type().name())
            .param("lat", point == null ? null : point.lat())
            .param("lng", point == null ? null : point.lng())
            .param("accuracy", point == null ? null : point.accuracyM())
            .param("note", draft.note())
            .param("status", draft.status().name())
            .param("createdAt", timestamp(draft.createdAt()))
            .param("version", draft.version())
            .update();
    }

    @Override
    public Map<ProblemType, ReportId> idsForAnswer(AnswerId answerId) {
        Map<ProblemType, ReportId> ids = new EnumMap<>(ProblemType.class);
        jdbc.sql("SELECT id, type FROM report WHERE answer_id = :answerId")
            .param("answerId", answerId.value())
            .query((rs, row) -> Map.entry(ProblemType.valueOf(rs.getString("type")),
                new ReportId(rs.getObject("id", UUID.class))))
            .list()
            .forEach(entry -> ids.put(entry.getKey(), entry.getValue()));
        return ids;
    }

    @Override
    public StreetReport update(StreetReport report) {
        GeoPoint point = report.point();
        int changed = jdbc.sql("""
                UPDATE report
                   SET type = :type, lat = :lat, lng = :lng, accuracy_m = :accuracy, note = :note,
                       status = :status, version = version + 1
                 WHERE id = :id AND version = :version
                """)
            .param("type", report.type().name())
            .param("lat", point == null ? null : point.lat())
            .param("lng", point == null ? null : point.lng())
            .param("accuracy", point == null ? null : point.accuracyM())
            .param("note", report.note())
            .param("status", report.status().name())
            .param("id", report.id().value())
            .param("version", report.version())
            .update();
        if (changed != 1) {
            throw new ReportRuleException(ReportRuleException.Reason.STALE_VERSION, "report version is stale");
        }
        return StreetReport.restore(report.id(), report.walkId().orElse(null), report.answerId().orElse(null),
            report.demo(), report.type(), point, report.note(), report.status(), report.createdAt(),
            report.version() + 1);
    }

    @Override
    public List<StreetReport> forWalk(WalkId walkId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM report WHERE walk_id = :walkId AND status <> 'DELETED' "
                + "ORDER BY created_at, type")
            .param("walkId", walkId.value())
            .query(JdbcReportRepository::map)
            .list();
    }

    @Override
    public List<StreetReport> publicWithin(BoundingBox box, int limit) {
        return jdbc.sql("SELECT " + COLUMNS + """
                 FROM report
                WHERE status IN ('CONFIRMED', 'FIXED') AND NOT is_demo
                  AND lat BETWEEN :minLat AND :maxLat
                  AND lng BETWEEN :minLng AND :maxLng
                ORDER BY created_at DESC, id
                LIMIT :limit
                """)
            .param("minLat", box.minLat())
            .param("maxLat", box.maxLat())
            .param("minLng", box.minLng())
            .param("maxLng", box.maxLng())
            .param("limit", limit)
            .query(JdbcReportRepository::map)
            .list();
    }

    @Override
    public int deleteAbandonedDrafts(Instant cutoff) {
        return jdbc.sql("DELETE FROM report WHERE status = 'DRAFT' AND (walk_id IS NULL OR created_at < :cutoff)")
            .param("cutoff", timestamp(cutoff))
            .update();
    }

    private static StreetReport map(ResultSet rs, int row) throws SQLException {
        UUID walkId = rs.getObject("walk_id", UUID.class);
        UUID answerId = rs.getObject("answer_id", UUID.class);
        double lat = rs.getDouble("lat");
        boolean noLat = rs.wasNull();
        double lng = rs.getDouble("lng");
        boolean noLng = rs.wasNull();
        float accuracy = rs.getFloat("accuracy_m");
        Float accuracyM = rs.wasNull() ? null : accuracy;
        GeoPoint point = noLat || noLng ? null : new GeoPoint(lat, lng, accuracyM);
        return StreetReport.restore(
            new ReportId(rs.getObject("id", UUID.class)),
            walkId == null ? null : new WalkId(walkId),
            answerId == null ? null : new AnswerId(answerId),
            rs.getBoolean("is_demo"),
            ProblemType.valueOf(rs.getString("type")),
            point,
            rs.getString("note"),
            ReportStatus.valueOf(rs.getString("status")),
            rs.getObject("created_at", OffsetDateTime.class).toInstant(),
            rs.getLong("version"));
    }

    private static OffsetDateTime timestamp(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
