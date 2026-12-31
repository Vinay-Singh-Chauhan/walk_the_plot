package com.walktheplot.account;

import static com.walktheplot.report.contract.OpenApiContract.assertMatches;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.account.adapter.in.scheduling.AccountSessionRetentionJob;
import com.walktheplot.account.application.AccountExceptions.GoogleTokenInvalid;
import com.walktheplot.account.application.AccountExceptions.SignInUnavailable;
import com.walktheplot.account.application.port.out.GoogleIdentity;
import com.walktheplot.account.domain.GoogleSubject;
import com.walktheplot.report.ReportTestPorts;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Sign-in, /me and V6__account.sql against real PostgreSQL. Google is a fake: "google:<id>" is a good token. */
@Import({TestcontainersConfiguration.class, ReportTestPorts.class, AccountApiIntegrationTests.FakeGoogle.class})
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "wtp.rate-limit.enabled=false")
@AutoConfigureRestTestClient
class AccountApiIntegrationTests {

    private static final ObjectMapper JSON = new ObjectMapper();

    @TestConfiguration(proxyBeanMethods = false)
    static class FakeGoogle {
        @Bean
        @Primary
        GoogleIdentity fakeGoogleIdentity() {
            return idToken -> {
                if (idToken.equals("google-is-down")) {
                    throw new SignInUnavailable();
                }
                if (!idToken.startsWith("google:")) {
                    throw new GoogleTokenInvalid();
                }
                return new GoogleSubject(idToken.substring("google:".length()));
            };
        }
    }

    @Autowired
    private RestTestClient client;
    @Autowired
    private JdbcClient jdbc;
    @Autowired
    private AccountSessionRetentionJob retention;

    @BeforeEach
    void setUp() {
        jdbc.sql("DELETE FROM account").update();
    }

    private RestTestClient.ResponseSpec call(HttpMethod method, String path, String token, String body) {
        var request = client.method(method).uri("/api/v1" + path);
        if (token != null) {
            request.header("X-Account-Token", token);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).body(body);
        }
        return request.exchange();
    }

    private static String text(RestTestClient.ResponseSpec reply) {
        return reply.expectBody(String.class).returnResult().getResponseBody();
    }

    private JsonNode signIn(String googleId) throws Exception {
        String body = text(call(HttpMethod.POST, "/auth/google", null, "{\"idToken\":\"google:" + googleId + "\"}")
            .expectStatus().isOk().expectHeader().valueEquals("Cache-Control", "no-store"));
        assertMatches("AccountSession", body);
        return JSON.readTree(body);
    }

    private String token(String googleId) throws Exception {
        return signIn(googleId).path("token").asText();
    }

    private String me(String token) {
        String body = text(call(HttpMethod.GET, "/me", token, null).expectStatus().isOk());
        assertMatches("Account", body);
        return body;
    }

    private void assertSignedOut(HttpMethod method, String path, String token, String body) {
        String reply = text(call(method, path, token, body).expectStatus().isUnauthorized());
        assertMatches("Problem", reply);
        assertThat(reply).contains("ACCOUNT_TOKEN_INVALID");
    }

    private long rows(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }

    @Test
    void signing_in_twice_is_one_account_with_two_sessions() throws Exception {
        String phone = token("100");
        String tablet = token("100");

        assertThat(phone).isNotEqualTo(tablet);
        assertThat(rows("account")).isEqualTo(1);
        call(HttpMethod.PATCH, "/me", phone, "{\"heightCm\":168}").expectStatus().isOk();
        assertThat(me(tablet)).contains("\"heightCm\":168");
    }

    @Test
    void a_session_lasts_90_days_and_only_its_hash_is_saved() throws Exception {
        JsonNode session = signIn("100");

        assertThat(Instant.parse(session.path("expiresAt").asText()))
            .isBetween(Instant.now().plus(90, ChronoUnit.DAYS).minusSeconds(60),
                Instant.now().plus(90, ChronoUnit.DAYS).plusSeconds(60));
        assertThat(jdbc.sql("SELECT encode(token_hash, 'escape') || encode(token_hash, 'hex') FROM account_session")
            .query(String.class).single()).doesNotContain(session.path("token").asText());
    }

    @Test
    void the_account_table_has_no_place_for_a_name_email_or_photo() {
        assertThat(jdbc.sql("SELECT column_name FROM information_schema.columns WHERE table_name = 'account'")
            .query(String.class).list()).containsExactlyInAnyOrder("id", "google_sub", "height_cm", "created_at");
    }

    @Test
    void a_bad_google_token_is_401_and_creates_nothing() {
        String reply = text(call(HttpMethod.POST, "/auth/google", null, "{\"idToken\":\"forged\"}")
            .expectStatus().isUnauthorized());

        assertMatches("Problem", reply);
        assertThat(reply).contains("GOOGLE_TOKEN_INVALID").doesNotContain("forged");
        assertThat(rows("account")).isZero();
    }

    @Test
    void google_being_down_is_503() {
        String reply = text(call(HttpMethod.POST, "/auth/google", null, "{\"idToken\":\"google-is-down\"}")
            .expectStatus().isEqualTo(503));

        assertMatches("Problem", reply);
        assertThat(reply).contains("SIGN_IN_UNAVAILABLE");
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "[]", "nonsense", "{\"idToken\":7}", "{\"idToken\":null}", "{\"idToken\":\"\"}",
        "{\"idToken\":\"google:1\",\"sub\":\"2\"}"})
    void a_malformed_sign_in_is_400(String body) {
        assertMatches("Problem", text(call(HttpMethod.POST, "/auth/google", null, body).expectStatus().isBadRequest()));
        assertThat(rows("account")).isZero();
    }

    @Test
    void an_oversized_token_is_400() {
        call(HttpMethod.POST, "/auth/google", null, "{\"idToken\":\"google:" + "1".repeat(4097) + "\"}")
            .expectStatus().isBadRequest();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "nonsense", "mock-account-token-000000000000000000000000"})
    void every_account_call_needs_a_real_token(String token) {
        for (String given : new String[] {null, token, "x".repeat(5000)}) {
            assertSignedOut(HttpMethod.GET, "/me", given, null);
            assertSignedOut(HttpMethod.PATCH, "/me", given, "{\"heightCm\":168}");
            assertSignedOut(HttpMethod.DELETE, "/me", given, null);
            assertSignedOut(HttpMethod.POST, "/auth/logout", given, null);
        }
    }

    @Test
    void one_walker_never_sees_or_changes_another() throws Exception {
        String asha = token("100");
        String ravi = token("200");
        call(HttpMethod.PATCH, "/me", asha, "{\"heightCm\":168}").expectStatus().isOk();

        assertThat(me(ravi)).contains("\"heightCm\":null");
        call(HttpMethod.DELETE, "/me", ravi, null).expectStatus().isNoContent();
        assertThat(me(asha)).contains("\"heightCm\":168");
    }

    @Test
    void the_height_can_be_removed() throws Exception {
        String token = token("100");
        call(HttpMethod.PATCH, "/me", token, "{\"heightCm\":168}").expectStatus().isOk();

        assertMatches("Account", text(call(HttpMethod.PATCH, "/me", token, "{\"heightCm\":null}").expectStatus().isOk()));
        assertThat(me(token)).contains("\"heightCm\":null");
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"heightCm\":99}", "{\"heightCm\":231}", "{\"heightCm\":168.5}",
        "{\"heightCm\":\"168\"}", "{\"heightCm\":99999999999}", "{\"heightCm\":168,\"email\":\"a@example.com\"}"})
    void a_bad_height_is_400_and_changes_nothing(String body) throws Exception {
        String token = token("100");

        assertMatches("Problem", text(call(HttpMethod.PATCH, "/me", token, body).expectStatus().isBadRequest()));
        assertThat(me(token)).contains("\"heightCm\":null");
    }

    @Test
    void signing_out_ends_only_this_session() throws Exception {
        String phone = token("100");
        String tablet = token("100");

        call(HttpMethod.POST, "/auth/logout", phone, null).expectStatus().isNoContent();

        assertSignedOut(HttpMethod.GET, "/me", phone, null);
        me(tablet);
    }

    @Test
    void deleting_the_account_removes_everything_and_ends_every_session() throws Exception {
        String phone = token("100");
        String tablet = token("100");
        call(HttpMethod.PATCH, "/me", phone, "{\"heightCm\":168}").expectStatus().isOk();

        call(HttpMethod.DELETE, "/me", phone, null).expectStatus().isNoContent();

        assertSignedOut(HttpMethod.GET, "/me", phone, null);
        assertSignedOut(HttpMethod.GET, "/me", tablet, null);
        assertThat(rows("account")).isZero();
        assertThat(rows("account_session")).isZero();
        assertThat(me(token("100"))).contains("\"heightCm\":null");
    }

    @Test
    void an_expired_session_is_refused_and_later_deleted() throws Exception {
        String old = token("100");
        jdbc.sql("UPDATE account_session SET created_at = :then, expires_at = :then")
            .param("then", OffsetDateTime.now().minusSeconds(1)).update();
        String fresh = token("100");

        assertSignedOut(HttpMethod.GET, "/me", old, null);
        retention.deleteExpired();

        assertThat(rows("account_session")).isEqualTo(1);
        me(fresh);
    }
}
