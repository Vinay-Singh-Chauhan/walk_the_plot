package com.walktheplot.walk.fakes;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.domain.CaseId;
import com.walktheplot.walk.domain.StoryPack;
import java.util.List;
import java.util.Optional;

/** Two small packs: Hindi (questions Q1, Q2, Q3) and Tamil (Q1). */
public class FixedCatalog implements ContentCatalog {
    public static final StoryPack HINDI = new StoryPack("sample-hi", 1, new Language("hi-IN"), EvaluatorType.STREET,
        List.of(new StoryPack.Question(new BeatId("Q1"), "Aage raasta kaisa hai?"),
            new StoryPack.Question(new BeatId("Q2"), "Kachra dikha?"),
            new StoryPack.Question(new BeatId("Q3"), "Light?")));
    public static final StoryPack TAMIL = new StoryPack("sample-ta", 2, new Language("ta-IN"), EvaluatorType.STREET,
        List.of(new StoryPack.Question(new BeatId("Q1"), "?")));

    private final List<StoryPack> packs = List.of(HINDI, TAMIL);

    @Override
    public Optional<StoryPack> current(Language language, boolean demo) {
        return packs.stream().filter(p -> p.language().equals(language)).findFirst();
    }

    @Override
    public Optional<StoryPack> ofCase(CaseId caseId, Language language, boolean demo) {
        return current(language, demo).filter(p -> p.packId().startsWith(caseId + "-"));
    }

    @Override
    public Optional<StoryPack> find(String packId, int version) {
        return packs.stream().filter(p -> p.packId().equals(packId) && p.version() == version).findFirst();
    }

    @Override
    public String publicUrl(StoryPack pack) {
        return "/packs/" + pack.packId() + "/v" + pack.version() + "/pack.json";
    }
}
