package com.walktheplot.walk.application.port.out;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.walk.domain.CaseId;
import com.walktheplot.walk.domain.StoryPack;
import java.util.Optional;

/** Content packs the server knows, read from the pack JSON files. */
public interface ContentCatalog {

    /** The pack new walks in this language should play; desk demo walks may get a shorter demo pack. */
    Optional<StoryPack> current(Language language, boolean demo);

    /** The pack of one case in this language; a demo walk gets the case's demo pack when it has one. */
    Optional<StoryPack> ofCase(CaseId caseId, Language language, boolean demo);

    /** A specific published version, for walks that already started on it. */
    Optional<StoryPack> find(String packId, int version);

    /** Where the app downloads the pack JSON (absolute, or relative to the app origin). */
    String publicUrl(StoryPack pack);
}
