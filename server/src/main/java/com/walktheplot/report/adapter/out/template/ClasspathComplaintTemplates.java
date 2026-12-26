package com.walktheplot.report.adapter.out.template;

import com.walktheplot.report.application.port.out.ComplaintTemplates;
import com.walktheplot.report.domain.ComplaintTemplate;
import com.walktheplot.shared.domain.Language;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** Reads complaint-templates/&lt;language tag&gt;.txt from the classpath once per language. */
@Component
public class ClasspathComplaintTemplates implements ComplaintTemplates {

    static final String FOLDER = "complaint-templates/";

    private final Map<Language, Optional<ComplaintTemplate>> cache = new ConcurrentHashMap<>();

    @Override
    public Optional<ComplaintTemplate> forLanguage(Language language) {
        return cache.computeIfAbsent(language, ClasspathComplaintTemplates::load);
    }

    private static Optional<ComplaintTemplate> load(Language language) {
        // Language already restricts the tag to [a-z]{2,3}-[A-Z]{2}, so it cannot leave the folder.
        var resource = new ClassPathResource(FOLDER + language.tag() + ".txt");
        if (!resource.exists()) {
            return Optional.empty();
        }
        try (InputStream in = resource.getInputStream()) {
            return Optional.of(ComplaintTemplate.parse(language, new String(in.readAllBytes(), StandardCharsets.UTF_8)));
        } catch (IOException e) {
            throw new UncheckedIOException("complaint template unreadable: " + language, e);
        }
    }
}
