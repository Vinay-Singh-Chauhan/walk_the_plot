package com.walktheplot.handoff;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.handoff.adapter.in.web.HandoffController;
import com.walktheplot.handoff.application.service.HandoffService;
import com.walktheplot.handoff.application.port.out.HandoffRepository;
import com.walktheplot.report.fakes.FakeWalkTokens;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** FEATURE_HANDOFF off (the default): every handoff path is 404, without touching the database. */
@WebMvcTest(controllers = HandoffController.class)
@Import({HandoffService.class, HandoffDisabledIntegrationTests.Ports.class})
class HandoffDisabledIntegrationTests {

    @TestConfiguration(proxyBeanMethods = false)
    static class Ports {
        @Bean
        FakeWalkTokens walkTokens() {
            return new FakeWalkTokens();
        }

        @Bean
        HandoffRepository unusedRepository() {
            return (HandoffRepository) java.lang.reflect.Proxy.newProxyInstance(getClass().getClassLoader(),
                new Class<?>[] {HandoffRepository.class}, (proxy, method, args) -> {
                    throw new AssertionError("the database must not be touched while handoff is off");
                });
        }
    }

    @Autowired
    private MockMvcTester mvc;

    @Test
    void create_redeem_and_revoke_are_404_when_off() {
        String walk = "6f1c2b7e-3a4d-4e5f-9a1b-2c3d4e5f6a7b";

        assertThat(mvc.post().uri("/api/v1/walks/{id}/handoff", walk).header("X-Walk-Token", "t"))
            .hasStatus(HttpStatus.NOT_FOUND).bodyText().contains("HANDOFF_NOT_FOUND");
        assertThat(mvc.delete().uri("/api/v1/walks/{id}/handoff", walk).header("X-Walk-Token", "t"))
            .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.post().uri("/api/v1/handoffs/redeem").contentType(MediaType.APPLICATION_JSON)
            .content("{\"code\":\"0000-0000-0000-0000\"}"))
            .hasStatus(HttpStatus.NOT_FOUND);
    }
}
