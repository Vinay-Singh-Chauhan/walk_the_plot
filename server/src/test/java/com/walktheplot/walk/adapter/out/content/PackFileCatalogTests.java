package com.walktheplot.walk.adapter.out.content;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.walk.domain.CaseId;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

class PackFileCatalogTests {
    static final Language HINDI = new Language("hi-IN");
    static final String TEMPLATE = "/packs/{packId}/v{version}/pack.json";

    final PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();

    @Test
    void loads_the_shipped_packs_from_the_classpath_and_prefers_the_configured_ones() {
        var catalog = new PackFileCatalog(resolver, "classpath:packs", List.of("gayab-ghanti-hi", "sample-hi"),
            List.of("gayab-ghanti-demo-hi"), TEMPLATE);

        var story = catalog.current(HINDI, false).orElseThrow();
        assertThat(story.packId()).isEqualTo("gayab-ghanti-hi");
        assertThat(story.evaluator()).isEqualTo(EvaluatorType.STREET);
        assertThat(story.questions()).extracting(q -> q.beatId().value()).containsExactly("Q1", "Q2", "Q3");
        assertThat(story.question(new BeatId("Q1")).orElseThrow().text()).startsWith("Chor thela");
        assertThat(catalog.current(HINDI, true).orElseThrow().packId()).isEqualTo("gayab-ghanti-demo-hi");
        assertThat(catalog.find("sample-hi", 1)).isPresent();
        assertThat(catalog.find("sample-hi", 2)).isEmpty();
        assertThat(catalog.current(new Language("ur-IN"), false)).isEmpty();
        assertThat(catalog.publicUrl(story)).isEqualTo("/packs/gayab-ghanti-hi/v1/pack.json");
    }

    @Test
    void without_preferences_the_latest_version_of_the_first_pack_id_wins_and_bad_files_are_skipped(
            @TempDir Path dir) throws IOException {
        write(dir, "zeta-ta/v1", pack("zeta-ta", 1, "ta-IN"));
        write(dir, "alpha-ta/v1", pack("alpha-ta", 1, "ta-IN"));
        write(dir, "alpha-ta/v2", pack("alpha-ta", 2, "ta-IN"));
        write(dir, "copy/v2", pack("alpha-ta", 2, "ta-IN"));
        write(dir, "region-less/v1", pack("region-less", 1, "ta"));
        write(dir, "broken/v1", "{not json");
        write(dir, "no-version/v1", "{\"packId\":\"x\",\"language\":\"ta-IN\",\"evaluator\":\"STREET\"}");

        var catalog = new PackFileCatalog(resolver, dir.toUri().toString(), List.of("missing"), List.of(), TEMPLATE);

        assertThat(catalog.packs()).extracting(p -> p.packId() + "@" + p.version())
            .containsExactlyInAnyOrder("zeta-ta@1", "alpha-ta@1", "alpha-ta@2");
        var chosen = catalog.current(new Language("ta-IN"), true).orElseThrow();
        assertThat(chosen.packId()).isEqualTo("alpha-ta");
        assertThat(chosen.version()).isEqualTo(2);
        assertThat(chosen.questions()).isEmpty();
    }

    @Test
    void a_case_is_found_by_its_pack_id_and_a_demo_falls_back_to_the_full_story(@TempDir Path dir) throws IOException {
        write(dir, "a/v1", pack("bell-ta", 1, "ta-IN"));
        write(dir, "a/v2", pack("bell-ta", 2, "ta-IN"));
        write(dir, "b/v1", pack("bell-demo-ta", 1, "ta-IN"));
        write(dir, "c/v1", pack("clock-ta", 1, "ta-IN"));
        var catalog = new PackFileCatalog(resolver, dir.toUri().toString(), List.of(), List.of(), TEMPLATE);
        var tamil = new Language("ta-IN");

        assertThat(catalog.ofCase(new CaseId("bell"), tamil, false).orElseThrow().version()).isEqualTo(2);
        assertThat(catalog.ofCase(new CaseId("bell"), tamil, true).orElseThrow().packId()).isEqualTo("bell-demo-ta");
        assertThat(catalog.ofCase(new CaseId("clock"), tamil, true).orElseThrow().packId()).isEqualTo("clock-ta");
        assertThat(catalog.ofCase(new CaseId("clock"), HINDI, false)).isEmpty();
    }

    @Test
    void a_missing_folder_means_no_packs() {
        var catalog = new PackFileCatalog(resolver, "file:/definitely/not/here/", List.of(), List.of(), TEMPLATE);

        assertThat(catalog.packs()).isEmpty();
        assertThat(catalog.current(HINDI, false)).isEmpty();
    }

    static String pack(String id, int version, String language) {
        return "{\"packId\":\"" + id + "\",\"version\":" + version + ",\"language\":\"" + language
            + "\",\"mode\":\"STREET_STORY\",\"evaluator\":\"STREET\",\"firstBeat\":\"B1\",\"beats\":["
            + "{\"id\":\"B1\",\"type\":\"NARRATION\",\"next\":\"E1\"},{\"id\":\"E1\",\"type\":\"ENDING\"}]}";
    }

    static void write(Path root, String folder, String content) throws IOException {
        Path target = root.resolve(folder);
        Files.createDirectories(target);
        Files.writeString(target.resolve("pack.json"), content);
    }
}
