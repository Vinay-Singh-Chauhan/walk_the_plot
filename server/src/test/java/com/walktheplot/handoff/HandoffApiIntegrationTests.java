package com.walktheplot.handoff;

import static com.walktheplot.report.contract.OpenApiContract.assertMatches;
import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.handoff.application.port.in.VerifyHandoffToken;
import com.walktheplot.report.ReportTestPorts;
import com.walktheplot.report.WalkRows;
import com.walktheplot.report.fakes.FakeWalkTokens;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Handoff endpoints and V3__handoff.sql against real PostgreSQL, bodies checked against the contract. */
@Import({TestcontainersConfiguration.class, ReportTestPorts.class})
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"wtp.features.handoff=true", "wtp.rate-limit.enabled=false"})
@AutoConfigureRestTestClient
class HandoffApiIntegrationTests {

    private static final Pattern CODE = Pattern.compile("\"code\":\"([^\"]+)\"");
    private static final Pattern TOKEN_FIELD = Pattern.compile("\"token\":\"([^\"]+)\"");

    @Autowired
    private RestTestClient client;
    @Autowired
    private JdbcClient jdbc;
    @Autowired
    private FakeWalkTokens tokens;
    @Autowired
    private VerifyHandoffToken verifyHandoffToken;

    private WalkId walk;
    private String walkToken;

    @BeforeEach
    void setUp() {
        walk = new WalkRows(jdbc).walk(false);
        walkToken = "walk-token-" + walk.value().toString().replace("-", "");
        tokens.register(walk, walkToken, false);
    }

    private String create(String token) {
        String body = client.post().uri("/api/v1/walks/{id}/handoff", walk.toString()).header("X-Walk-Token", token)
            .exchange().expectStatus().isCreated().expectBody(String.class).returnResult().getResponseBody();
        assertMatches("Handoff", body);
        Matcher matcher = CODE.matcher(body);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }

    private RestTestClient.ResponseSpec redeem(String code) {
        return client.post().uri("/api/v1/handoffs/redeem").contentType(MediaType.APPLICATION_JSON)
            .body("{\"code\":\"" + code + "\"}").exchange();
    }

    private void problem(RestTestClient.ResponseSpec response, HttpStatus status, String code) {
        String body = response.expectStatus().isEqualTo(status)
            .expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
            .expectBody(String.class).returnResult().getResponseBody();
        assertMatches("Problem", body);
        assertThat(body).contains("\"code\":\"" + code + "\"");
    }

    @Test
    void a_code_is_redeemed_once_for_a_read_token_limited_to_that_walk() {
        String code = create(walkToken);

        String body = redeem(code).expectStatus().isOk().expectBody(String.class).returnResult().getResponseBody();

        assertMatches("HandoffRedeemed", body);
        assertThat(body).contains(walk.toString()).doesNotContain(walkToken);
        Matcher token = TOKEN_FIELD.matcher(body);
        assertThat(token.find()).isTrue();
        assertThat(verifyHandoffToken.grantsRead(walk, token.group(1))).isTrue();
        assertThat(verifyHandoffToken.grantsRead(WalkId.random(), token.group(1))).isFalse();
        problem(redeem(code), HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND");
    }

    @Test
    void only_hashes_are_stored() {
        String code = create(walkToken);

        var stored = jdbc.sql("SELECT code_hash FROM handoff WHERE walk_id = :w").param("w", walk.value())
            .query(byte[].class).single();
        assertThat(stored).hasSize(32);
        assertThat(new String(stored, java.nio.charset.StandardCharsets.ISO_8859_1)).doesNotContain(code);
    }

    @Test
    void an_expired_code_is_404() {
        String code = create(walkToken);
        jdbc.sql("UPDATE handoff SET created_at = :c, expires_at = :e WHERE walk_id = :w")
            .param("c", OffsetDateTime.now(ZoneOffset.UTC).minusHours(29))
            .param("e", OffsetDateTime.now(ZoneOffset.UTC).minusHours(6))
            .param("w", walk.value()).update();

        problem(redeem(code), HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND");
    }

    @Test
    void a_revoked_code_is_404_and_its_token_stops_working() {
        String used = create(walkToken);
        String token = TOKEN_FIELD.matcher(redeem(used).expectStatus().isOk().expectBody(String.class)
            .returnResult().getResponseBody()).results().findFirst().orElseThrow().group(1);
        String unused = create(walkToken);

        client.delete().uri("/api/v1/walks/{id}/handoff", walk.toString()).header("X-Walk-Token", walkToken)
            .exchange().expectStatus().isNoContent();

        problem(redeem(unused), HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND");
        assertThat(verifyHandoffToken.grantsRead(walk, token)).isFalse();
    }

    @Test
    void another_walks_token_cannot_create_or_revoke() {
        problem(client.post().uri("/api/v1/walks/{id}/handoff", walk.toString()).header("X-Walk-Token", "nope")
            .exchange(), HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID");
        problem(client.post().uri("/api/v1/walks/{id}/handoff", walk.toString()).exchange(),
            HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID");
        problem(client.delete().uri("/api/v1/walks/{id}/handoff", walk.toString()).header("X-Walk-Token", "nope")
            .exchange(), HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID");
        problem(client.post().uri("/api/v1/walks/not-a-uuid/handoff").header("X-Walk-Token", walkToken)
            .exchange(), HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID");
    }

    @Test
    void unknown_or_malformed_codes_are_404_and_bad_bodies_400() {
        problem(redeem("0000-0000-0000-0000"), HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND");
        problem(redeem("x"), HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND");
        problem(client.post().uri("/api/v1/handoffs/redeem").contentType(MediaType.APPLICATION_JSON)
            .body("{\"code\":\"x\",\"walkId\":\"y\"}").exchange(), HttpStatus.BAD_REQUEST, "INVALID_REQUEST");
    }

    @Test
    void the_database_refuses_a_code_longer_than_24_hours() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql("""
                INSERT INTO handoff (id, walk_id, code_hash, created_at, expires_at)
                VALUES (gen_random_uuid(), :w, decode(repeat('ab', 32), 'hex'), :c, :e)
                """).param("w", walk.value())
                .param("c", OffsetDateTime.ofInstant(Instant.now(), ZoneOffset.UTC))
                .param("e", OffsetDateTime.ofInstant(Instant.now(), ZoneOffset.UTC).plusHours(48)).update())
            .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }
}
