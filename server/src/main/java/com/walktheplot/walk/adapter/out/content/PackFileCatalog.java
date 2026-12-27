package com.walktheplot.walk.adapter.out.content;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.domain.CaseId;
import com.walktheplot.walk.domain.StoryPack;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourcePatternResolver;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads every {@code pack.json} (content-pack schema) under a folder once at start-up: pack ID, version,
 * language, evaluator and the QUESTION beats with their question text. A pack that cannot be read is
 * skipped with a warning, so one bad file never stops the server.
 */
public class PackFileCatalog implements ContentCatalog {
    private static final Logger log = LoggerFactory.getLogger(PackFileCatalog.class);

    private final List<StoryPack> packs;
    private final List<String> preferred;
    private final List<String> demoPreferred;
    private final String urlTemplate;

    public PackFileCatalog(ResourcePatternResolver resolver, String location, List<String> preferred,
                           List<String> demoPreferred, String urlTemplate) {
        this.preferred = List.copyOf(preferred);
        this.demoPreferred = List.copyOf(demoPreferred);
        this.urlTemplate = Objects.requireNonNull(urlTemplate, "url template");
        this.packs = load(resolver, location);
        log.info("content packs loaded: {}", packs.stream().map(p -> p.packId() + " v" + p.version()).toList());
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record PackFile(String packId, Integer version, String language, String evaluator, List<BeatFile> beats) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record BeatFile(String id, String type, String question) {
    }

    @Override
    public Optional<StoryPack> current(Language language, boolean demo) {
        List<StoryPack> candidates = packs.stream().filter(p -> p.language().equals(language)).toList();
        List<String> order = new ArrayList<>();
        if (demo) {
            order.addAll(demoPreferred);
        }
        order.addAll(preferred);
        for (String packId : order) {
            Optional<StoryPack> match = latest(candidates.stream().filter(p -> p.packId().equals(packId)).toList());
            if (match.isPresent()) {
                return match;
            }
        }
        return candidates.stream()
            .map(StoryPack::packId)
            .sorted()
            .findFirst()
            .flatMap(packId -> latest(candidates.stream().filter(p -> p.packId().equals(packId)).toList()));
    }

    /** Pack IDs are {@code <case>-<language code>}, and {@code <case>-demo-<language code>} for a demo cut. */
    @Override
    public Optional<StoryPack> ofCase(CaseId caseId, Language language, boolean demo) {
        String code = language.tag().substring(0, language.tag().indexOf('-'));
        Optional<StoryPack> demoCut = demo ? latest(named(caseId + "-demo-" + code, language)) : Optional.empty();
        return demoCut.or(() -> latest(named(caseId + "-" + code, language)));
    }

    private List<StoryPack> named(String packId, Language language) {
        return packs.stream().filter(p -> p.packId().equals(packId) && p.language().equals(language)).toList();
    }

    @Override
    public Optional<StoryPack> find(String packId, int version) {
        return packs.stream().filter(p -> p.packId().equals(packId) && p.version() == version).findFirst();
    }

    @Override
    public String publicUrl(StoryPack pack) {
        return urlTemplate.replace("{packId}", pack.packId()).replace("{version}", String.valueOf(pack.version()));
    }

    public List<StoryPack> packs() {
        return packs;
    }

    private static Optional<StoryPack> latest(List<StoryPack> versions) {
        return versions.stream().max(Comparator.comparingInt(StoryPack::version));
    }

    private static List<StoryPack> load(ResourcePatternResolver resolver, String location) {
        String folder = location.endsWith("/") ? location : location + "/";
        if (folder.startsWith("classpath:")) {
            folder = "classpath*:" + folder.substring("classpath:".length());
        }
        Resource[] resources;
        try {
            resources = resolver.getResources(folder + "**/pack.json");
        } catch (IOException e) {
            log.warn("content packs could not be listed: {}", e.getClass().getSimpleName());
            return List.of();
        }
        JsonMapper json = JsonMapper.builder().build();
        List<StoryPack> loaded = new ArrayList<>();
        for (Resource resource : resources) {
            try (InputStream in = resource.getInputStream()) {
                StoryPack pack = toPack(json.readValue(in, PackFile.class));
                boolean duplicate = loaded.stream()
                    .anyMatch(p -> p.packId().equals(pack.packId()) && p.version() == pack.version());
                if (duplicate) {
                    log.warn("content pack {} v{} found twice; keeping the first", pack.packId(), pack.version());
                } else {
                    loaded.add(pack);
                }
            } catch (IOException | RuntimeException e) {
                log.warn("content pack skipped ({}): {}", resource.getFilename(), e.getClass().getSimpleName());
            }
        }
        return List.copyOf(loaded);
    }

    static StoryPack toPack(PackFile file) {
        Objects.requireNonNull(file.version(), "version");
        List<StoryPack.Question> questions = Optional.ofNullable(file.beats()).orElse(List.of()).stream()
            .filter(beat -> "QUESTION".equals(beat.type()))
            .map(beat -> new StoryPack.Question(new BeatId(beat.id()), beat.question()))
            .toList();
        return new StoryPack(file.packId(), file.version(), new Language(file.language()),
            EvaluatorType.valueOf(file.evaluator()), questions);
    }
}
