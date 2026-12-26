package com.walktheplot.walk.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.contract.OpenApiContract;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Walk and report modules together, with no fakes: a tapped problem becomes a real draft, the walk's own
 * token (checked by the walk module's VerifyWalkToken) can edit it, and another walk's token cannot.
 */
@SpringBootTest(properties = {"wtp.rate-limit.enabled=false", "wtp.walk.cleanup-enabled=false"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class WalkReportOwnershipTests {
    static final ObjectMapper JSON = new ObjectMapper();

    @Autowired
    MockMvc mvc;

    JsonNode startWalk() throws Exception {
        MockHttpServletResponse response = mvc.perform(post("/api/v1/walks")).andReturn().getResponse();
        assertThat(response.getStatus()).isEqualTo(201);
        return JSON.readTree(response.getContentAsByteArray());
    }

    @Test
    void a_walks_own_token_can_edit_its_own_draft_and_another_walks_token_cannot() throws Exception {
        JsonNode mine = startWalk();
        JsonNode theirs = startWalk();
        String myToken = mine.get("token").asText();
        MockHttpServletResponse tapped = mvc.perform(post("/api/v1/walks/{id}/answers/tap", mine.get("walkId").asText())
                .header("X-Walk-Token", myToken).contentType(MediaType.APPLICATION_JSON)
                .content("{\"clientAnswerId\":\"" + UUID.randomUUID()
                    + "\",\"beatId\":\"Q1\",\"choice\":\"POTHOLE\",\"lat\":28.6129,\"lng\":77.2295,\"accuracyM\":8}"))
            .andReturn().getResponse();
        assertThat(tapped.getStatus()).isEqualTo(200);
        String reportId = JSON.readTree(tapped.getContentAsByteArray()).get("findings").get(0).get("reportId").asText();
        String patch = "{\"note\":\"Bada gadda, school ke paas\",\"version\":0}";

        MockHttpServletResponse stolen = mvc.perform(patch("/api/v1/reports/{id}", reportId)
                .header("X-Walk-Token", theirs.get("token").asText()).contentType(MediaType.APPLICATION_JSON)
                .content(patch))
            .andReturn().getResponse();
        MockHttpServletResponse own = mvc.perform(patch("/api/v1/reports/{id}", reportId)
                .header("X-Walk-Token", myToken).contentType(MediaType.APPLICATION_JSON).content(patch))
            .andReturn().getResponse();

        assertThat(stolen.getStatus()).isEqualTo(401);
        assertThat(own.getStatus()).isEqualTo(200);
        OpenApiContract.assertResponseMatches("patch", "/reports/{id}", own.getStatus(), own.getContentType(),
            own.getContentAsByteArray());
        assertThat(JSON.readTree(own.getContentAsByteArray()).get("note").asText()).isEqualTo("Bada gadda, school ke paas");

        MockHttpServletResponse summary = mvc.perform(get("/api/v1/walks/{id}/summary", mine.get("walkId").asText())
                .header("X-Walk-Token", myToken))
            .andReturn().getResponse();
        OpenApiContract.assertResponseMatches("get", "/walks/{id}/summary", summary.getStatus(),
            summary.getContentType(), summary.getContentAsByteArray());
        JsonNode report = JSON.readTree(summary.getContentAsByteArray()).get("reports").get(0);
        assertThat(report.get("id").asText()).isEqualTo(reportId);
        assertThat(report.get("lat").asDouble()).isEqualTo(28.6129);
    }
}
