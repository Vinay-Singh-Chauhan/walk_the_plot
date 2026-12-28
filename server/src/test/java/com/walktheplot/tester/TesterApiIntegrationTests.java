package com.walktheplot.tester;

import static com.walktheplot.report.contract.OpenApiContract.assertMatches;
import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.report.ReportTestPorts;
import com.walktheplot.tester.adapter.in.scheduling.TesterRetentionJob;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.RestTestClient;

/** POST /testers and V5__tester.sql against real PostgreSQL. */
@Import({TestcontainersConfiguration.class, ReportTestPorts.class})
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "wtp.rate-limit.enabled=false")
@AutoConfigureRestTestClient
class TesterApiIntegrationTests {

    @Autowired
    private RestTestClient client;
    @Autowired
    private JdbcClient jdbc;
    @Autowired
    private TesterRetentionJob retention;

    @BeforeEach
    void setUp() {
        jdbc.sql("DELETE FROM tester").update();
    }

    private RestTestClient.ResponseSpec post(String body) {
        return client.post().uri("/api/v1/testers").contentType(MediaType.APPLICATION_JSON).body(body).exchange();
    }

    private List<String> saved() {
        return jdbc.sql("SELECT email FROM tester ORDER BY email").query(String.class).list();
    }

    @Test
    void signing_up_twice_keeps_one_row_and_answers_the_same() {
        post("{\"email\":\"Asha@Example.com\"}").expectStatus().isNoContent();
        post("{\"email\":\" asha@example.com\"}").expectStatus().isNoContent();

        assertThat(saved()).containsExactly("asha@example.com");
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"email\":\"asha\"}", "{\"email\":7}", "{\"email\":null}",
        "{\"email\":\"asha@example.com\",\"name\":\"Asha\"}"})
    void a_bad_body_is_400_and_saves_nothing(String body) {
        String reply = post(body).expectStatus().isBadRequest()
            .expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
            .expectBody(String.class).returnResult().getResponseBody();

        assertMatches("Problem", reply);
        assertThat(reply).contains("INVALID_EMAIL").doesNotContain("asha");
        assertThat(saved()).isEmpty();
    }

    @Test
    void the_list_cannot_be_read_over_the_web() {
        client.get().uri("/api/v1/testers").exchange().expectStatus().isEqualTo(405);
    }

    @Test
    void emails_are_deleted_after_90_days() {
        post("{\"email\":\"new@example.com\"}").expectStatus().isNoContent();
        jdbc.sql("INSERT INTO tester (email, created_at) VALUES ('old@example.com', :then), ('kept@example.com', :later)")
            .param("then", OffsetDateTime.now(ZoneOffset.UTC).minusDays(91))
            .param("later", OffsetDateTime.now(ZoneOffset.UTC).minusDays(89)).update();

        retention.deleteOld();

        assertThat(saved()).containsExactly("kept@example.com", "new@example.com");
    }
}
