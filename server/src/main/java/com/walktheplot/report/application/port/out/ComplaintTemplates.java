package com.walktheplot.report.application.port.out;

import com.walktheplot.report.domain.ComplaintTemplate;
import com.walktheplot.shared.domain.Language;
import java.util.Optional;

/** Fixed complaint templates, one per language. A new language is one more template file. */
public interface ComplaintTemplates {

    Optional<ComplaintTemplate> forLanguage(Language language);
}
