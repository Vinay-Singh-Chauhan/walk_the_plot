package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.ContentCatalog;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.CaseId;
import com.walktheplot.walk.domain.StoryPack;
import com.walktheplot.walk.domain.TokenHash;
import com.walktheplot.walk.domain.Walk;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.Objects;
import java.util.Optional;

/** Starts a walk: picks the pack for the case and language, makes a 256-bit token, stores only its hash. */
public final class StartWalk {
    private static final int TOKEN_BYTES = 32;

    private final WalkRepository walks;
    private final ContentCatalog catalog;
    private final Language defaultLanguage;
    private final SecureRandom random;
    private final Clock clock;

    public StartWalk(WalkRepository walks, ContentCatalog catalog, Language defaultLanguage, SecureRandom random,
                     Clock clock) {
        this.walks = walks;
        this.catalog = catalog;
        this.defaultLanguage = Objects.requireNonNull(defaultLanguage, "default language");
        this.random = random;
        this.clock = clock;
    }

    public record Command(boolean demo, Optional<Language> language, Optional<CaseId> caseId) {
        public Command {
            language = language == null ? Optional.empty() : language;
            caseId = caseId == null ? Optional.empty() : caseId;
        }
    }

    /** The raw token appears here once and is never stored or logged. */
    public record StartedWalk(WalkId walkId, String token, String packUrl, String packId, int packVersion,
                              boolean demo, Language language) {
        @Override
        public String toString() {
            return "StartedWalk[" + walkId + ", token=redacted, " + packId + " v" + packVersion + "]";
        }
    }

    public StartedWalk handle(Command command) {
        Language language = command.language().orElse(defaultLanguage);
        StoryPack firstCase = catalog.current(language, command.demo())
            .orElseThrow(() -> new NoPackForLanguageException(language, command.language().isPresent()));
        StoryPack pack = command.caseId()
            .map(id -> catalog.ofCase(id, language, command.demo())
                .orElseThrow(() -> new NoPackForCaseException(id, language)))
            .orElse(firstCase);
        String token = newToken();
        Walk walk = Walk.start(WalkId.random(), TokenHash.of(token), pack, command.demo(), clock.instant());
        walks.insert(walk);
        return new StartedWalk(walk.id(), token, catalog.publicUrl(pack), pack.packId(), pack.version(), walk.demo(),
            pack.language());
    }

    private String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** The language has stories, but not the one that was asked for. */
    public static final class NoPackForCaseException extends RuntimeException {
        public NoPackForCaseException(CaseId caseId, Language language) {
            super("no content pack for case " + caseId + " in " + language);
        }
    }

    /**
     * No content pack is installed for the language. requested is true when the caller asked for that
     * language (their mistake), false when the server default has no pack (our configuration).
     */
    public static final class NoPackForLanguageException extends RuntimeException {
        private final boolean requested;

        public NoPackForLanguageException(Language language, boolean requested) {
            super("no content pack for " + language);
            this.requested = requested;
        }

        public boolean requested() {
            return requested;
        }
    }
}
