package com.walktheplot.account;

import static com.walktheplot.report.contract.OpenApiContract.assertMatches;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.report.ReportTestPorts;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.RestTestClient;

/** /me/days, /me/summary, /me/progress and V7__account_activity.sql against real PostgreSQL. */
@Import({TestcontainersConfiguration.class, ReportTestPorts.class, AccountApiIntegrationTests.FakeGoogle.class})
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "wtp.rate-limit.enabled=false")
@AutoConfigureRestTestClient
class ActivityApiIntegrationTests {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String PHONE = "11111111-1111-4111-8111-111111111111";
    private static final String TABLET = "22222222-2222-4222-8222-222222222222";

    @Autowired
    private RestTestClient client;
    @Autowired
    private JdbcClient jdbc;
    @LocalServerPort
    private int port;

    private String token;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.sql("DELETE FROM account").update();
        token = signIn("100");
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

    private String signIn(String googleId) throws Exception {
        return JSON.readTree(text(call(HttpMethod.POST, "/auth/google", null,
            "{\"idToken\":\"google:" + googleId + "\"}").expectStatus().isOk())).path("token").asText();
    }

    private static String day(String date, long steps, int seconds, int walks, int cases, int longest) {
        return ("{\"date\":\"%s\",\"steps\":%d,\"activeSeconds\":%d,\"walks\":%d,\"casesSolved\":%d,"
            + "\"longestWalkSeconds\":%d}").formatted(date, steps, seconds, walks, cases, longest);
    }

    private static String upload(String device, String... days) {
        return "{\"deviceId\":\"" + device + "\",\"days\":[" + String.join(",", days) + "]}";
    }

    private JsonNode put(String token, String body) throws Exception {
        return checked("WalkDayList", call(HttpMethod.PUT, "/me/days", token, body));
    }

    private JsonNode get(String schema, String path, String token) throws Exception {
        return checked(schema, call(HttpMethod.GET, path, token, null));
    }

    private static JsonNode checked(String schema, RestTestClient.ResponseSpec reply) throws Exception {
        String body = text(reply.expectStatus().isOk().expectHeader().valueEquals("Cache-Control", "no-store"));
        assertMatches(schema, body);
        return JSON.readTree(body);
    }

    private static JsonNode json(String text) throws Exception {
        return JSON.readTree(text);
    }

    private void assertBadRequest(HttpMethod method, String path, String body) {
        assertMatches("Problem", text(call(method, path, token, body).expectStatus().isBadRequest()));
    }

    @Test
    void repeating_an_upload_changes_nothing() throws Exception {
        String body = upload(PHONE, day("2026-12-30", 1000, 700, 1, 1, 700), day("2026-12-31", 500, 300, 1, 0, 300));

        JsonNode first = put(token, body);

        assertThat(put(token, body)).isEqualTo(first);
        assertThat(first).isEqualTo(json("{\"days\":[" + day("2026-12-30", 1000, 700, 1, 1, 700) + ","
            + day("2026-12-31", 500, 300, 1, 0, 300) + "]}"));
    }

    @Test
    void two_devices_on_one_day_add_up_and_the_longest_walk_is_kept() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 1000, 700, 2, 1, 400)));

        JsonNode merged = put(signIn("100"), upload(TABLET, day("2026-12-31", 500, 300, 1, 0, 300)));

        assertThat(merged).isEqualTo(json("{\"days\":[" + day("2026-12-31", 1500, 1000, 3, 1, 400) + "]}"));
    }

    @Test
    void a_late_old_upload_cannot_shrink_a_day() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 1000, 700, 2, 1, 400)));

        JsonNode after = put(token, upload(PHONE, day("2026-12-31", 10, 800, 1, 0, 10)));

        assertThat(after).isEqualTo(json("{\"days\":[" + day("2026-12-31", 1000, 800, 2, 1, 400) + "]}"));
    }

    @Test
    void a_day_never_has_more_than_24_hours() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 1, 80_000, 1, 0, 1)));

        assertThat(put(token, upload(TABLET, day("2026-12-31", 1, 80_000, 1, 0, 1)))
            .path("days").get(0).path("activeSeconds").asInt()).isEqualTo(86_400);
    }

    @Test
    void days_are_listed_in_order_and_only_for_the_dates_asked() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 3, 1, 1, 0, 1), day("2026-12-29", 1, 1, 1, 0, 1),
            day("2026-12-30", 2, 1, 1, 0, 1)));

        assertThat(get("WalkDayList", "/me/days?from=2026-12-30&to=2026-12-31", token).path("days")
            .findValuesAsText("date")).containsExactly("2026-12-30", "2026-12-31");
        assertThat(get("WalkDayList", "/me/days?from=2026-01-01&to=2026-01-31", token).path("days")).isEmpty();
    }

    @Test
    void the_summary_counts_across_devices_from_the_phones_date() throws Exception {
        // Neither device walked ten minutes on the 30th alone.
        put(token, upload(PHONE, day("2026-12-29", 900, 600, 1, 0, 600), day("2026-12-30", 400, 300, 1, 1, 300)));
        put(token, upload(TABLET, day("2026-12-30", 600, 300, 1, 0, 300)));

        JsonNode summary = get("ActivitySummary", "/me/summary?today=2026-12-31", token);

        assertThat(summary).isEqualTo(json("""
            {"today":null,"currentStreak":2,
             "totals":{"steps":1900,"activeSeconds":1200,"walks":3,"casesSolved":1,"walkDays":2},
             "week":{"steps":1900,"activeSeconds":1200,"walks":3,"casesSolved":1,"walkDays":2},
             "bests":{"bestDay":{"date":"2026-12-30","steps":1000},"longestWalkSeconds":600,"bestStreak":2}}"""));
        assertThat(get("ActivitySummary", "/me/summary?today=2026-12-30", token).path("today").path("steps").asInt())
            .isEqualTo(1000);
    }

    @Test
    void a_new_account_has_an_empty_summary() throws Exception {
        assertThat(get("ActivitySummary", "/me/summary?today=2026-12-31", token).path("bests").path("bestDay").isNull())
            .isTrue();
    }

    @Test
    void a_solved_case_is_never_unsolved() throws Exception {
        checked("CaseProgress", call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[\"ulti-ghadi\"]}"));
        checked("CaseProgress", call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[]}"));

        JsonNode all = checked("CaseProgress", call(HttpMethod.PUT, "/me/progress", token,
            "{\"solvedCases\":[\"gayab-ghanti\",\"ulti-ghadi\"]}"));

        assertThat(all).isEqualTo(json("{\"solvedCases\":[\"gayab-ghanti\",\"ulti-ghadi\"]}"));
        assertThat(get("CaseProgress", "/me/progress", token)).isEqualTo(all);
    }

    @Test
    void an_account_holds_at_most_200_cases() throws Exception {
        String many = IntStream.range(0, 200).mapToObj(i -> "\"case-" + i + "\"").collect(Collectors.joining(","));
        checked("CaseProgress", call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[" + many + "]}"));

        assertBadRequest(HttpMethod.PUT, "/me/progress", "{\"solvedCases\":[\"one-more\"]}");
        assertThat(get("CaseProgress", "/me/progress", token).path("solvedCases")).hasSize(200);
    }

    @Test
    void one_walker_never_sees_or_changes_another() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 1000, 700, 1, 0, 700)));
        call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[\"ulti-ghadi\"]}").expectStatus().isOk();
        String other = signIn("200");

        // Even with the same device ID.
        put(other, upload(PHONE, day("2026-12-31", 5, 5, 1, 0, 5)));

        assertThat(get("WalkDayList", "/me/days?from=2026-12-31&to=2026-12-31", other).path("days").get(0)
            .path("steps").asInt()).isEqualTo(5);
        assertThat(get("CaseProgress", "/me/progress", other).path("solvedCases")).isEmpty();
        assertThat(get("WalkDayList", "/me/days?from=2026-12-31&to=2026-12-31", token).path("days").get(0)
            .path("steps").asInt()).isEqualTo(1000);
    }

    @Test
    void every_call_needs_a_token() {
        for (String given : new String[] {null, "nonsense"}) {
            call(HttpMethod.GET, "/me/days?from=2026-12-30&to=2026-12-31", given, null).expectStatus().isUnauthorized();
            call(HttpMethod.PUT, "/me/days", given, upload(PHONE, day("2026-12-31", 1, 1, 1, 0, 1))).expectStatus()
                .isUnauthorized();
            call(HttpMethod.GET, "/me/summary?today=2026-12-31", given, null).expectStatus().isUnauthorized();
            call(HttpMethod.GET, "/me/progress", given, null).expectStatus().isUnauthorized();
            call(HttpMethod.PUT, "/me/progress", given, "{\"solvedCases\":[]}").expectStatus().isUnauthorized();
        }
    }

    @Test
    void deleting_the_account_deletes_its_days_and_cases() throws Exception {
        put(token, upload(PHONE, day("2026-12-31", 1000, 700, 1, 0, 700)));
        call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[\"ulti-ghadi\"]}").expectStatus().isOk();

        call(HttpMethod.DELETE, "/me", token, null).expectStatus().isNoContent();

        assertThat(jdbc.sql("SELECT (SELECT count(*) FROM account_day) + (SELECT count(*) FROM account_case)")
            .query(Long.class).single()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{}",
        "{\"deviceId\":\"phone\",\"days\":[DAY]}",
        "{\"deviceId\":\"1-1-1-1-1\",\"days\":[DAY]}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":[]}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":{}}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":[7]}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":[DAY,DAY]}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":[DAY],\"lat\":12.9}",
        "{\"deviceId\":\"11111111-1111-4111-8111-111111111111\",\"days\":[{\"date\":\"2026-12-31\"}]}"})
    void a_malformed_upload_is_400(String body) {
        assertBadRequest(HttpMethod.PUT, "/me/days", body.replace("DAY", day("2026-12-31", 1, 1, 1, 0, 1)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"2026-02-30", "31-12-2026", "2026-12-31T10:00:00Z", "+12026-12-31", ""})
    void a_date_that_is_not_a_date_is_400(String date) {
        assertBadRequest(HttpMethod.PUT, "/me/days", upload(PHONE, day(date, 1, 1, 1, 0, 1)));
    }

    @Test
    void one_bad_day_saves_nothing() throws Exception {
        assertBadRequest(HttpMethod.PUT, "/me/days",
            upload(PHONE, day("2026-12-30", 1, 1, 1, 0, 1), day("2026-12-31", 345_601, 1, 1, 0, 1)));

        assertThat(get("WalkDayList", "/me/days?from=2026-12-30&to=2026-12-31", token).path("days")).isEmpty();
    }

    @Test
    void tomorrow_is_fine_for_a_phone_ahead_of_utc_but_later_is_400() throws Exception {
        LocalDate tomorrow = LocalDate.now(ZoneOffset.UTC).plusDays(1);
        put(token, upload(PHONE, day(tomorrow.toString(), 1, 1, 1, 0, 1)));

        assertBadRequest(HttpMethod.PUT, "/me/days", upload(PHONE, day(tomorrow.plusDays(2).toString(), 1, 1, 1, 0, 1)));
    }

    @Test
    void a_hundred_days_fit_in_one_upload_but_not_more() throws Exception {
        String[] days = IntStream.range(0, 101).mapToObj(i -> LocalDate.of(2026, 12, 31).minusDays(i).toString())
            .map(date -> day(date, 1, 1, 1, 0, 1)).toArray(String[]::new);

        assertBadRequest(HttpMethod.PUT, "/me/days", upload(PHONE, days));
        assertThat(put(token, upload(PHONE, Arrays.copyOf(days, 100))).path("days")).hasSize(100);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/me/days", "/me/days?from=2026-12-31", "/me/days?from=2026-12-31&to=2026-12-30",
        "/me/days?from=2025-12-29&to=2026-12-31", "/me/days?from=x&to=2026-12-31", "/me/summary",
        "/me/summary?today=today"})
    void a_bad_date_range_is_400(String path) {
        assertBadRequest(HttpMethod.GET, path, null);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"solvedCases\":\"ulti-ghadi\"}", "{\"solvedCases\":[7]}", "{\"solvedCases\":[null]}",
        "{\"solvedCases\":[\"Ulti Ghadi\"]}", "{\"solvedCases\":[\"a\",\"a\"]}", "{\"solvedCases\":[],\"email\":\"x\"}"})
    void bad_progress_is_400(String body) {
        assertBadRequest(HttpMethod.PUT, "/me/progress", body);
    }

    @Test
    void uploads_are_limited_per_account() throws Exception {
        String other = signIn("200");
        for (int i = 0; i < 30; i++) {
            put(token, upload(PHONE, day("2026-12-31", i, 1, 1, 0, 1)));
            checked("CaseProgress", call(HttpMethod.PUT, "/me/progress", token, "{\"solvedCases\":[]}"));
        }

        // The JDK client, because RestTestClient obeys Retry-After: it waits a minute and tries again.
        var refused = HttpClient.newHttpClient().send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/me/progress"))
                .header("X-Account-Token", token).header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString("{\"solvedCases\":[]}")).build(),
            HttpResponse.BodyHandlers.ofString());

        assertThat(refused.statusCode()).isEqualTo(429);
        assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 61L);
        assertMatches("Problem", refused.body());
        assertThat(refused.body()).contains("RATE_LIMITED");
        call(HttpMethod.PUT, "/me/progress", other, "{\"solvedCases\":[]}").expectStatus().isOk();
        get("CaseProgress", "/me/progress", token);
    }
}
