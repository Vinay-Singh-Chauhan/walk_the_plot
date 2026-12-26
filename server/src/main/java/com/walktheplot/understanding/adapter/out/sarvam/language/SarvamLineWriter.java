package com.walktheplot.understanding.adapter.out.sarvam.language;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.ComplaintFacts;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Sarvam 105B ({@code POST /v2/chat/completions}) writes Tara's echo line and the civic complaint.
 * Every reply goes through {@link ReplyGuard}; anything late, failed, empty or off-rule is empty,
 * and the caller uses the recorded clue or the fixed complaint template.
 */
public final class SarvamLineWriter implements LineWriter {

    static final String PATH = "/v2/chat/completions";
    private static final Logger log = LoggerFactory.getLogger(SarvamLineWriter.class);

    /** Model settings, all from configuration. */
    public record Settings(String model, double temperature, int echoMaxTokens, int complaintMaxTokens,
                           Duration echoMaxBudget, Duration complaintMaxBudget, boolean echoEnabled) {
        public Settings {
            Objects.requireNonNull(model, "model");
            Objects.requireNonNull(echoMaxBudget, "echo budget");
            Objects.requireNonNull(complaintMaxBudget, "complaint budget");
            if (echoMaxTokens < 1 || complaintMaxTokens < 1) {
                throw new IllegalArgumentException("max tokens must be positive");
            }
        }
    }

    /** Records the spend of one chat call; input and output tokens have different prices. */
    @FunctionalInterface
    public interface ChatSpend {
        void record(long inputTokens, long outputTokens);
    }

    private final SarvamClient client;
    private final boolean live;
    private final LanguageNames languages;
    private final UsageBudget budget;
    private final ChatSpend spend;
    private final Settings settings;
    private final JsonMapper json = JsonMapper.builder().build();

    /**
     * @param live false in fake mode or without a key: every call is then empty and Sarvam is never
     *             contacted
     */
    public SarvamLineWriter(SarvamClient client, boolean live, LanguageNames languages, UsageBudget budget,
                            ChatSpend spend, Settings settings) {
        this.client = Objects.requireNonNull(client, "client");
        this.live = live;
        this.languages = Objects.requireNonNull(languages, "languages");
        this.budget = Objects.requireNonNull(budget, "budget");
        this.spend = Objects.requireNonNull(spend, "spend");
        this.settings = Objects.requireNonNull(settings, "settings");
    }

    @Override
    public Optional<String> echoLine(Transcript transcript, List<Finding> findings, Language language,
                                     Duration budgetLeft) {
        if (!settings.echoEnabled() || transcript == null || transcript.isBlank() || language == null) {
            return Optional.empty();
        }
        Optional<LanguageNames.Names> names = languages.of(language);
        if (names.isEmpty()) {
            log.info("Echo line skipped: no prompt name for language {}", language.tag());
            return Optional.empty();
        }
        LinePrompts.Messages messages = LinePrompts.echo(transcript, findings, names.get().echoStyle());
        return ask(messages, settings.echoMaxTokens(), cap(budgetLeft, settings.echoMaxBudget()), "echo")
            .flatMap(reply -> rejectIfOffRule("echo", ReplyGuard.echo(reply)));
    }

    @Override
    public Optional<String> complaint(ComplaintFacts facts, Language language, Duration budgetLeft) {
        if (facts == null || language == null) {
            return Optional.empty();
        }
        Optional<LanguageNames.Names> names = languages.of(language);
        if (names.isEmpty()) {
            log.info("Complaint skipped: no prompt name for language {}", language.tag());
            return Optional.empty();
        }
        LinePrompts.Messages messages = LinePrompts.complaint(facts, names.get().formalName());
        String factsText = LinePrompts.factsText(facts);
        return ask(messages, settings.complaintMaxTokens(), cap(budgetLeft, settings.complaintMaxBudget()), "complaint")
            .flatMap(reply -> rejectIfOffRule("complaint", ReplyGuard.complaint(reply, factsText)));
    }

    private Optional<String> ask(LinePrompts.Messages messages, int maxTokens, Duration timeLeft, String kind) {
        if (!live || timeLeft.isZero() || timeLeft.isNegative()) {
            return Optional.empty();
        }
        if (!budget.allows(SarvamProduct.CHAT)) {
            log.info("Sarvam 105B {} skipped: daily budget or rate guard", kind);
            return Optional.empty();
        }
        String body;
        try {
            body = client.postJson(SarvamProduct.CHAT, PATH, requestBody(messages, maxTokens), timeLeft);
        } catch (UnderstandingUnavailableException failed) {
            return Optional.empty();
        }
        return parse(body)
            .flatMap(reply -> {
                spend.record(reply.inputTokens(), reply.outputTokens());
                if (!"stop".equals(reply.finishReason())) {
                    log.info("Sarvam 105B {} dropped: finish reason {}", kind, reply.finishReason());
                    return Optional.empty();
                }
                return Optional.ofNullable(reply.content());
            });
    }

    private String requestBody(LinePrompts.Messages messages, int maxTokens) {
        ObjectNode body = json.createObjectNode();
        body.put("model", settings.model());
        body.put("max_tokens", maxTokens);
        body.put("temperature", settings.temperature());
        body.put("n", 1);
        body.put("stream", false);
        ArrayNode list = body.putArray("messages");
        list.addObject().put("role", "system").put("content", messages.system());
        list.addObject().put("role", "user").put("content", messages.user());
        return json.writeValueAsString(body);
    }

    private record ChatReply(String content, String finishReason, long inputTokens, long outputTokens) {
    }

    private Optional<ChatReply> parse(String body) {
        try {
            JsonNode root = json.readTree(body);
            JsonNode choice = root.path("choices").path(0);
            JsonNode content = choice.path("message").path("content");
            JsonNode usage = root.path("usage");
            return Optional.of(new ChatReply(
                content.isString() ? content.asString() : null,
                choice.path("finish_reason").asString(""),
                usage.path("prompt_tokens").asLong(0),
                usage.path("completion_tokens").asLong(0)));
        } catch (RuntimeException unreadable) {
            log.warn("Sarvam 105B reply could not be read");
            return Optional.empty();
        }
    }

    private static Optional<String> rejectIfOffRule(String kind, Optional<String> checked) {
        if (checked.isEmpty()) {
            log.info("Sarvam 105B {} dropped by the output rules", kind);
        }
        return checked;
    }

    private static Duration cap(Duration given, Duration max) {
        if (given == null) {
            return max;
        }
        return given.compareTo(max) > 0 ? max : given;
    }
}
