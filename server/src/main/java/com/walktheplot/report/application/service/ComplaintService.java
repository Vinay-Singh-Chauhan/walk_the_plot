package com.walktheplot.report.application.service;

import com.walktheplot.report.application.port.in.WriteComplaint;
import com.walktheplot.report.application.port.out.ComplaintTemplates;
import com.walktheplot.report.domain.ComplaintRules;
import com.walktheplot.report.domain.ComplaintTemplate;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.ComplaintFacts;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Complaint text from a confirmed report. The facts are built in code; the model may only phrase
 * them within 3 seconds. Empty, late or fact-adding text falls back to complaint-templates/&lt;tag&gt;.txt,
 * then to en-IN. No database transaction is held while the model runs.
 */
@Service
public class ComplaintService implements WriteComplaint {

    private static final Logger log = LoggerFactory.getLogger(ComplaintService.class);
    private static final Pattern CODE = Pattern.compile("^[a-z]{2,3}$");
    /** ComplaintRules knows invented facts in these only. Other languages always get the fixed template. */
    private static final Set<String> MODEL_LANGUAGES = Set.of("hi", "en");
    static final Language FALLBACK = new Language("en-IN");

    private final ReportAccess access;
    private final LineWriter lineWriter;
    private final UsageBudget budget;
    private final ComplaintTemplates templates;
    private final Set<String> languageCodes;
    private final Duration aiBudget;

    public ComplaintService(ReportAccess access, LineWriter lineWriter, UsageBudget budget, ComplaintTemplates templates,
                            @Value("${wtp.complaint.languages:hi,en,bn,gu,kn,ml,mr,od,pa,ta,te}") String languageCodes,
                            @Value("${wtp.complaint.ai-budget:3s}") Duration aiBudget) {
        this.access = access;
        this.lineWriter = lineWriter;
        this.budget = budget;
        this.templates = templates;
        this.languageCodes = Arrays.stream(languageCodes.split(","))
            .map(String::strip).filter(CODE.asPredicate()).collect(Collectors.toUnmodifiableSet());
        this.aiBudget = aiBudget;
    }

    @Override
    public Complaint write(ReportId id, String rawWalkToken, String languageCode) {
        if (languageCode == null || !languageCodes.contains(languageCode)) {
            throw new IllegalArgumentException("unsupported complaint language");
        }
        ComplaintFacts facts = access.loadOwned(id, rawWalkToken).complaintFacts(ReportAccess.ZONE);
        Language language = new Language(languageCode + "-IN");

        Optional<String> written = MODEL_LANGUAGES.contains(languageCode)
            ? askModel(facts, language) : Optional.empty();
        if (written.isPresent() && ComplaintRules.acceptable(written.get(), facts)) {
            return new Complaint(written.get().strip(), languageCode, false);
        }
        log.info("complaint for report {} uses the fixed template ({})", id,
            written.isPresent() ? "model text rejected" : "no model text");
        ComplaintTemplate template = templates.forLanguage(language)
            .or(() -> templates.forLanguage(FALLBACK))
            .orElseThrow(() -> new IllegalStateException("complaint template en-IN is missing"));
        String usedCode = template.language().tag().substring(0, template.language().tag().indexOf('-'));
        return new Complaint(template.render(facts), usedCode, true);
    }

    private Optional<String> askModel(ComplaintFacts facts, Language language) {
        if (!budget.allows(SarvamProduct.CHAT)) {
            return Optional.empty();
        }
        CompletableFuture<Optional<String>> call = CompletableFuture.supplyAsync(
            () -> lineWriter.complaint(facts, language, aiBudget),
            task -> Thread.ofVirtual().name("complaint-writer").start(task));
        try {
            // A little grace over the adapter's own budget, so the adapter can time out first.
            Optional<String> text = call.get(aiBudget.toMillis() + 250, TimeUnit.MILLISECONDS);
            return text == null ? Optional.empty() : text;
        } catch (TimeoutException e) {
            call.cancel(true);
            log.warn("complaint model call for language {} ran past its budget", language);
            return Optional.empty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception e) {
            log.warn("complaint model call failed: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }
}
