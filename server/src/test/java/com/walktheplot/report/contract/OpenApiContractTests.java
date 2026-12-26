package com.walktheplot.report.contract;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/** The contract checker itself: it accepts the contract's examples and catches real violations. */
class OpenApiContractTests {

    private static String example(String name) throws Exception {
        Path inServer = Path.of("../contracts/examples", name);
        return Files.readString(Files.isRegularFile(inServer) ? inServer : Path.of("contracts/examples", name));
    }

    @Test
    void the_contract_examples_pass() throws Exception {
        assertThatCode(() -> {
            OpenApiContract.assertMatches("Report", example("report.json"));
            OpenApiContract.assertMatches("Complaint", example("complaint.json"));
            OpenApiContract.assertMatches("PublicReportList", example("map-reports.json"));
            OpenApiContract.assertMatches("Handoff", example("handoff.json"));
            OpenApiContract.assertMatches("HandoffRedeemed", example("handoff-redeemed.json"));
            OpenApiContract.assertMatches("Problem", example("error-409.json"));
        }).doesNotThrowAnyException();
    }

    @Test
    void a_missing_required_field_fails() {
        assertThatThrownBy(() -> OpenApiContract.assertMatches("Complaint", "{\"text\":\"x\"}"))
            .isInstanceOf(AssertionError.class);
    }

    @Test
    void an_extra_field_on_a_public_report_fails() {
        String leaky = """
            {"reports":[{"id":"1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed","type":"POTHOLE","lat":1,"lng":2,
              "status":"CONFIRMED","reportedDate":"2026-12-26","label":"reported by a walker","walkId":"x"}]}
            """;
        assertThatThrownBy(() -> OpenApiContract.assertMatches("PublicReportList", leaky))
            .isInstanceOf(AssertionError.class);
    }

    @Test
    void a_wrong_format_or_enum_fails() {
        String draftOnMap = """
            {"reports":[{"id":"not-a-uuid","type":"POTHOLE","lat":1,"lng":2,
              "status":"DRAFT","reportedDate":"2026-12-26T10:00:00Z","label":"verified"}]}
            """;
        assertThatThrownBy(() -> OpenApiContract.assertMatches("PublicReportList", draftOnMap))
            .isInstanceOf(AssertionError.class)
            .hasMessageContaining("status")
            .hasMessageContaining("reportedDate");
    }
}
