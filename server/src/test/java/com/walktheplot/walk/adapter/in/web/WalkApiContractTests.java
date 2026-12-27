package com.walktheplot.walk.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.contract.OpenApiContract;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.walk.fakes.FakeReports;
import com.walktheplot.walk.fakes.FakeUnderstandAnswer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

/**
 * Every walk endpoint through the real Spring MVC stack and PostgreSQL, with fakes only for the other
 * modules' ports. Every response is checked against contracts/openapi.yaml, and every private endpoint
 * refuses another walk's token.
 */
@SpringBootTest(properties = {"wtp.features.echo=true", "wtp.rate-limit.enabled=false",
    "wtp.walk.cleanup-enabled=false"})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, WalkApiContractTests.Fakes.class})
class WalkApiContractTests {

    static final byte[] WEBM = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 0x42, (byte) 0x86, (byte) 0x81, 0x01};
    static final byte[] MP3 = {(byte) 0xFF, (byte) 0xFB, (byte) 0x90, 0x64};
    static final ObjectMapper JSON = new ObjectMapper();

    @TestConfiguration(proxyBeanMethods = false)
    static class Fakes {
        @Bean
        @Primary
        FakeUnderstandAnswer fakeUnderstandAnswer() {
            return new FakeUnderstandAnswer();
        }

        @Bean
        @Primary
        FakeReports fakeReports() {
            return new FakeReports();
        }

        @Bean
        @Primary
        UsageBudget fakeUsageBudget() {
            return new UsageBudget() {
                @Override
                public boolean allows(SarvamProduct product) {
                    return true;
                }

                @Override
                public void record(SarvamProduct product, long units) {
                }
            };
        }

        @Bean
        @Primary
        LineWriter fakeLineWriter() {
            return new LineWriter() {
                @Override
                public Optional<String> echoLine(com.walktheplot.shared.domain.Transcript transcript,
                                                 List<com.walktheplot.shared.domain.Finding> findings,
                                                 com.walktheplot.shared.domain.Language language,
                                                 java.time.Duration budget) {
                    return Optional.of("Gadda, haan?");
                }

                @Override
                public Optional<String> complaint(com.walktheplot.understanding.domain.ComplaintFacts facts,
                                                  com.walktheplot.shared.domain.Language language,
                                                  java.time.Duration budget) {
                    return Optional.empty();
                }
            };
        }

        @Bean
        @Primary
        SpeechSynthesizer fakeSpeechSynthesizer() {
            return (text, language, budget) -> Optional.of(MP3);
        }
    }

    record Walk(String id, String token) {
    }

    record Reply(int status, String contentType, byte[] body, MockHttpServletResponse raw) {
        JsonNode json() {
            try {
                return JSON.readTree(body);
            } catch (Exception e) {
                throw new AssertionError(e);
            }
        }

        String text() {
            return new String(body, StandardCharsets.UTF_8);
        }
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    FakeUnderstandAnswer understanding;

    @Autowired
    FakeReports reports;

    @BeforeEach
    void defaults() {
        understanding.willReturn(FakeUnderstandAnswer.clear("raasta saaf hai"));
    }

    // ---------- helpers ----------

    Reply call(String method, String template, RequestBuilder request) throws Exception {
        MockHttpServletResponse response = mvc.perform(request).andReturn().getResponse();
        Reply reply = new Reply(response.getStatus(), response.getContentType(), response.getContentAsByteArray(),
            response);
        OpenApiContract.assertResponseMatches(method, template, reply.status(), reply.contentType(), reply.body());
        return reply;
    }

    Walk startWalk(boolean demo) throws Exception {
        Reply reply = call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"demo\":" + demo + "}"));
        assertThat(reply.status()).isEqualTo(201);
        return new Walk(reply.json().get("walkId").asText(), reply.json().get("token").asText());
    }

    MockMultipartHttpServletRequestBuilder voice(Walk walk, String token, String clientAnswerId, String beatId,
                                                 byte[] audio) {
        MockMultipartHttpServletRequestBuilder builder = multipart("/api/v1/walks/{id}/answers", walk.id());
        if (audio != null) {
            builder.file(new MockMultipartFile("audio", "answer.webm", "audio/webm", audio));
        }
        if (clientAnswerId != null) {
            builder.param("clientAnswerId", clientAnswerId);
        }
        if (beatId != null) {
            builder.param("beatId", beatId);
        }
        if (token != null) {
            builder.header("X-Walk-Token", token);
        }
        return builder;
    }

    Reply voiceAnswer(RequestBuilder request) throws Exception {
        return call("post", "/walks/{id}/answers", request);
    }

    Reply tap(Walk walk, String token, String body) throws Exception {
        MockHttpServletRequestBuilder request = post("/api/v1/walks/{id}/answers/tap", walk.id())
            .contentType(MediaType.APPLICATION_JSON).content(body);
        if (token != null) {
            request.header("X-Walk-Token", token);
        }
        return call("post", "/walks/{id}/answers/tap", request);
    }

    static String tapBody(String beatId, String choice) {
        return "{\"clientAnswerId\":\"" + UUID.randomUUID() + "\",\"beatId\":\"" + beatId + "\",\"choice\":\""
            + choice + "\",\"lat\":28.6129,\"lng\":77.2295,\"accuracyM\":12.5}";
    }

    Reply finish(Walk walk, String token, String body) throws Exception {
        MockHttpServletRequestBuilder request = post("/api/v1/walks/{id}/finish", walk.id())
            .contentType(MediaType.APPLICATION_JSON).content(body);
        if (token != null) {
            request.header("X-Walk-Token", token);
        }
        return call("post", "/walks/{id}/finish", request);
    }

    Reply summary(Walk walk, String token) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/v1/walks/{id}/summary", walk.id());
        if (token != null) {
            request.header("X-Walk-Token", token);
        }
        return call("get", "/walks/{id}/summary", request);
    }

    Reply echo(Walk walk, String token, String answerId) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/v1/walks/{id}/answers/{answerId}/echo", walk.id(),
            answerId);
        if (token != null) {
            request.header("X-Walk-Token", token);
        }
        return call("get", "/walks/{id}/answers/{answerId}/echo", request);
    }

    static void assertProblem(Reply reply, int status, String code) {
        assertThat(reply.status()).isEqualTo(status);
        assertThat(reply.contentType()).startsWith("application/problem+json");
        assertThat(reply.json().get("code").asText()).isEqualTo(code);
        assertThat(reply.json().get("requestId").asText()).isNotBlank();
        assertThat(reply.text()).doesNotContain("Exception").doesNotContain("at com.").doesNotContain("SQL");
    }

    // ---------- POST /walks ----------

    @Test
    void starting_a_walk_returns_the_token_once_and_the_pack_url() throws Exception {
        Reply reply = call("post", "/walks", post("/api/v1/walks"));

        assertThat(reply.status()).isEqualTo(201);
        JsonNode body = reply.json();
        assertThat(body.get("token").asText()).hasSizeGreaterThanOrEqualTo(43);
        assertThat(body.get("packId").asText()).isEqualTo("gayab-ghanti-hi");
        assertThat(body.get("packVersion").asInt()).isEqualTo(1);
        assertThat(body.get("packUrl").asText()).isEqualTo("/packs/gayab-ghanti-hi/v1/pack.json");
        assertThat(body.get("isDemo").asBoolean()).isFalse();
        assertThat(body.get("language").asText()).isEqualTo("hi-IN");
        assertThat(reply.raw().getHeader("Cache-Control")).contains("no-store");
    }

    @Test
    void a_walk_may_name_its_language_and_one_without_a_pack_is_400() throws Exception {
        Reply hindi = call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"language\":\"hi-IN\"}"));
        assertThat(hindi.status()).isEqualTo(201);
        assertThat(hindi.json().get("language").asText()).isEqualTo("hi-IN");

        // The contract lists these 400s, so call() also checks the status against openapi.yaml.
        for (var bad : List.of(new String[] {"ur-IN", "LANGUAGE_NOT_AVAILABLE"},
            new String[] {"hindi", "LANGUAGE_INVALID"})) {
            assertProblem(call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
                .content("{\"language\":\"" + bad[0] + "\"}")), 400, bad[1]);
        }
    }

    @Test
    void a_walk_may_name_its_case_in_any_voiced_language() throws Exception {
        for (String language : List.of("en", "hi", "bn", "gu", "kn", "ml", "mr", "od", "pa", "ta", "te")) {
            for (String story : List.of("gayab-ghanti", "ulti-ghadi", "sookha-fawwara", "laal-chhatri",
                "aakhri-chiraag")) {
                Reply reply = call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"case\":\"" + story + "\",\"language\":\"" + language + "-IN\"}"));
                assertThat(reply.status()).isEqualTo(201);
                assertThat(reply.json().get("packId").asText()).isEqualTo(story + "-" + language);
            }
        }
        for (var bad : List.of(new String[] {"no-such-case", "CASE_NOT_AVAILABLE"},
            new String[] {"../secrets", "CASE_INVALID"})) {
            assertProblem(call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
                .content("{\"case\":\"" + bad[0] + "\"}")), 400, bad[1]);
        }
    }

    @Test
    void demo_walks_get_the_demo_pack() throws Exception {
        Reply reply = call("post", "/walks", post("/api/v1/walks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"demo\":true}"));

        assertThat(reply.status()).isEqualTo(201);
        assertThat(reply.json().get("isDemo").asBoolean()).isTrue();
        assertThat(reply.json().get("packId").asText()).isEqualTo("gayab-ghanti-demo-hi");
    }

    // ---------- POST /walks/{id}/answers ----------

    @Test
    void a_spoken_answer_with_two_problems_makes_two_drafts_and_an_echo_line() throws Exception {
        Walk walk = startWalk(false);
        understanding.willReturn(FakeUnderstandAnswer.problem("bada gadda hai, light bhi band hai",
            ProblemType.POTHOLE, ProblemType.STREETLIGHT));
        String clientAnswerId = UUID.randomUUID().toString();

        Reply reply = voiceAnswer(voice(walk, walk.token(), clientAnswerId, "Q1", WEBM)
            .param("lat", "28.6129").param("lng", "77.2295").param("accuracyM", "12.5"));

        assertThat(reply.status()).isEqualTo(200);
        JsonNode body = reply.json();
        assertThat(body.get("outcome").asText()).isEqualTo("PROBLEM");
        assertThat(body.get("clueKey").asText()).isEqualTo("POTHOLE");
        assertThat(body.get("clientAnswerId").asText()).isEqualTo(clientAnswerId);
        assertThat(body.get("findings")).hasSize(2);
        String answerId = body.get("answerId").asText();
        assertThat(body.get("echoAudioUrl").asText())
            .isEqualTo("/api/v1/walks/" + walk.id() + "/answers/" + answerId + "/echo");
        assertThat(understanding.contexts().getLast().language().tag()).isEqualTo("hi-IN");

        Reply echo = null;
        for (int i = 0; i < 50; i++) {
            echo = echo(walk, walk.token(), answerId);
            if (echo.status() == 200) {
                break;
            }
            Thread.sleep(50);
        }
        assertThat(echo.status()).isEqualTo(200);
        assertThat(echo.contentType()).isEqualTo("audio/mpeg");
        assertThat(echo.body()).isEqualTo(MP3);
    }

    @Test
    void the_same_client_answer_id_returns_the_same_result_with_one_sarvam_call() throws Exception {
        Walk walk = startWalk(false);
        understanding.willReturn(FakeUnderstandAnswer.problem("gadda hai", ProblemType.POTHOLE));
        String clientAnswerId = UUID.randomUUID().toString();
        int before = understanding.calls();

        Reply first = voiceAnswer(voice(walk, walk.token(), clientAnswerId, "Q1", WEBM));
        Reply second = voiceAnswer(voice(walk, walk.token(), clientAnswerId, "Q1", WEBM));

        assertThat(second.json()).isEqualTo(first.json());
        assertThat(understanding.calls() - before).isEqualTo(1);
        assertThat(reports.forWalkDrafts(com.walktheplot.shared.domain.WalkId.parse(walk.id()))).hasSize(1);
    }

    @Test
    void sarvam_trouble_is_200_needs_tap() throws Exception {
        Walk walk = startWalk(false);
        understanding.willThrow(new IllegalStateException("saaras down"));

        Reply reply = voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q1", WEBM));

        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.json().get("outcome").asText()).isEqualTo(Outcome.NEEDS_TAP.name());
        assertThat(reply.json().get("transcript").isNull()).isTrue();
        assertThat(reply.json().get("echoAudioUrl").isNull()).isTrue();
    }

    @Test
    void audio_over_1_mb_is_413_and_unknown_audio_is_415() throws Exception {
        Walk walk = startWalk(false);
        byte[] big = new byte[1024 * 1024 + 1];
        System.arraycopy(WEBM, 0, big, 0, WEBM.length);

        assertProblem(voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q1", big)),
            413, "AUDIO_TOO_LARGE");
        assertProblem(voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q1",
            "#!/bin/sh echo pwned".getBytes(StandardCharsets.UTF_8))), 415, "UNSUPPORTED_AUDIO_TYPE");
        assertProblem(voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q1",
            new byte[] {0x25, 0x50, 0x44, 0x46, 0x2D})), 415, "UNSUPPORTED_AUDIO_TYPE");
    }

    @Test
    void malformed_answers_are_400() throws Exception {
        Walk walk = startWalk(false);
        String id = UUID.randomUUID().toString();

        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "Q1", null)), 400, "AUDIO_MISSING");
        assertProblem(voiceAnswer(voice(walk, walk.token(), "not-a-uuid", "Q1", WEBM)), 400,
            "CLIENT_ANSWER_ID_INVALID");
        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "Q1;DROP", WEBM)), 400, "BEAT_ID_INVALID");
        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "B1", WEBM)), 400, "BEAT_NOT_A_QUESTION");
        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "Q1", WEBM).param("lat", "28.6")), 400,
            "LOCATION_INVALID");
        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "Q1", WEBM).param("lat", "100").param("lng", "77")),
            400, "LOCATION_INVALID");
        assertProblem(voiceAnswer(voice(walk, walk.token(), id, "Q1", WEBM).param("lat", "abc").param("lng", "77")),
            400, "LOCATION_INVALID");
        assertProblem(tap(walk, walk.token(), tapBody("Q1", "FIRE")), 400, "CHOICE_INVALID");
        assertProblem(tap(walk, walk.token(), "{not json"), 400, "BAD_REQUEST");
    }

    @Test
    void a_question_takes_one_answer_and_a_finished_walk_takes_none() throws Exception {
        Walk walk = startWalk(false);

        Reply tapped = tap(walk, walk.token(), tapBody("Q1", "GARBAGE"));
        assertThat(tapped.status()).isEqualTo(200);
        assertThat(tapped.json().get("findings").get(0).get("confidence").asDouble()).isEqualTo(1.0);
        assertThat(tapped.json().get("transcript").isNull()).isTrue();
        assertProblem(voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q1", WEBM)), 409,
            "ANSWER_ALREADY_ACCEPTED");
        assertProblem(tap(walk, walk.token(), tapBody("Q1", "CLEAR")), 409, "ANSWER_ALREADY_ACCEPTED");

        assertThat(finish(walk, walk.token(), "{\"steps\":10,\"activeSeconds\":20}").status()).isEqualTo(200);

        assertProblem(voiceAnswer(voice(walk, walk.token(), UUID.randomUUID().toString(), "Q2", WEBM)), 409,
            "WALK_FINISHED");
        assertProblem(tap(walk, walk.token(), tapBody("Q2", "CLEAR")), 409, "WALK_FINISHED");
    }

    // ---------- echo ----------

    @Test
    void echo_is_204_when_there_is_none_and_404_for_an_unknown_answer() throws Exception {
        Walk walk = startWalk(false);
        Reply tapped = tap(walk, walk.token(), tapBody("Q1", "CLEAR"));

        Reply none = echo(walk, walk.token(), tapped.json().get("answerId").asText());
        assertThat(none.status()).isEqualTo(204);
        assertThat(none.body()).isEmpty();
        assertProblem(echo(walk, walk.token(), UUID.randomUUID().toString()), 404, "ANSWER_NOT_FOUND");
        assertProblem(echo(walk, walk.token(), "nope"), 404, "ANSWER_NOT_FOUND");
    }

    // ---------- finish and summary ----------

    @Test
    void finishing_twice_returns_the_same_summary_with_clues_and_drafts() throws Exception {
        Walk walk = startWalk(false);
        tap(walk, walk.token(), tapBody("Q2", "STREETLIGHT"));
        tap(walk, walk.token(), "{\"clientAnswerId\":\"" + UUID.randomUUID()
            + "\",\"beatId\":\"Q1\",\"choice\":\"POTHOLE\"}");

        Reply first = finish(walk, walk.token(), "{\"steps\":1240,\"activeSeconds\":610}");
        Reply second = finish(walk, walk.token(), "{\"steps\":5,\"activeSeconds\":5}");
        Reply summary = summary(walk, walk.token());

        assertThat(first.status()).isEqualTo(200);
        assertThat(second.json()).isEqualTo(first.json());
        assertThat(summary.json()).isEqualTo(first.json());
        JsonNode body = first.json();
        assertThat(body.get("steps").asInt()).isEqualTo(1240);
        assertThat(body.get("clues").get(0).get("beatId").asText()).isEqualTo("Q1");
        assertThat(body.get("clues").get(1).get("clueKey").asText()).isEqualTo("STREETLIGHT");
        assertThat(body.get("reports")).hasSize(2);
        assertThat(body.get("reports").findValues("lat")).anyMatch(JsonNode::isNull);
    }

    /** The contract lists this 400, so finish() checks the status and body against openapi.yaml. */
    @Test
    void a_finish_without_numbers_is_400() throws Exception {
        Walk walk = startWalk(false);

        for (var bad : List.of(new String[] {"{\"steps\":10}", "FINISH_FIELDS_MISSING"},
            new String[] {"{\"steps\":-1,\"activeSeconds\":3}", "STEPS_INVALID"},
            new String[] {"{\"steps\":10,\"activeSeconds\":-4}", "ACTIVE_SECONDS_INVALID"})) {
            assertProblem(finish(walk, walk.token(), bad[0]), 400, bad[1]);
        }
    }

    // ---------- ownership ----------

    @Test
    void every_private_endpoint_refuses_another_walks_token_a_missing_token_and_a_bad_walk_id() throws Exception {
        Walk mine = startWalk(false);
        Walk theirs = startWalk(false);
        Reply myAnswer = tap(mine, mine.token(), tapBody("Q1", "CLEAR"));
        String answerId = myAnswer.json().get("answerId").asText();
        Walk badId = new Walk("not-a-walk", mine.token());
        int callsBefore = understanding.calls();

        for (String token : new String[] {theirs.token(), null, "", "x".repeat(43)}) {
            assertProblem(voiceAnswer(voice(mine, token, UUID.randomUUID().toString(), "Q2", WEBM)), 401,
                "WALK_TOKEN_INVALID");
            assertProblem(tap(mine, token, tapBody("Q2", "CLEAR")), 401, "WALK_TOKEN_INVALID");
            assertProblem(echo(mine, token, answerId), 401, "WALK_TOKEN_INVALID");
            assertProblem(finish(mine, token, "{\"steps\":1,\"activeSeconds\":1}"), 401, "WALK_TOKEN_INVALID");
            assertProblem(summary(mine, token), 401, "WALK_TOKEN_INVALID");
        }
        assertProblem(summary(badId, mine.token()), 401, "WALK_TOKEN_INVALID");
        assertProblem(voiceAnswer(voice(badId, mine.token(), UUID.randomUUID().toString(), "Q2", WEBM)), 401,
            "WALK_TOKEN_INVALID");

        assertThat(understanding.calls()).isEqualTo(callsBefore);
        assertThat(summary(mine, mine.token()).json().get("steps").asInt()).isZero();
        assertThat(summary(theirs, theirs.token()).json().get("clues")).isEmpty();
    }

    // ---------- shared error format ----------

    @Test
    void framework_errors_are_problem_json_too() throws Exception {
        MockHttpServletResponse unknown = mvc.perform(get("/api/v1/nowhere")).andReturn().getResponse();
        MockHttpServletResponse wrongMethod = mvc.perform(get("/api/v1/walks")).andReturn().getResponse();
        Walk walk = startWalk(false);
        MockHttpServletResponse wrongType = mvc.perform(post("/api/v1/walks/{id}/answers/tap", walk.id())
            .header("X-Walk-Token", walk.token()).contentType(MediaType.TEXT_PLAIN).content("hi"))
            .andReturn().getResponse();

        for (var response : List.of(unknown, wrongMethod, wrongType)) {
            assertThat(response.getContentType()).startsWith("application/problem+json");
            OpenApiContract.assertMatchesSchema("Problem", response.getContentAsByteArray());
        }
        assertThat(unknown.getStatus()).isEqualTo(404);
        assertThat(wrongMethod.getStatus()).isEqualTo(405);
        assertThat(wrongType.getStatus()).isEqualTo(415);
    }
}
