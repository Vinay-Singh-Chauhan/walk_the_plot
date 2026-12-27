package com.walktheplot.understanding.adapter.out.sarvam.language;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Bulbul ({@code POST /text-to-speech}) speaks live echo lines in Tara's voice. The model is always
 * named (the API default is bulbul:v3), the speaker comes from configuration, and the reply's
 * base64 mp3 is decoded here. Any failure is empty: the story plays its recorded audio instead.
 */
public final class BulbulSpeechSynthesizer implements SpeechSynthesizer {

    static final String PATH = "/text-to-speech";
    static final int MAX_CHARS = 2_500;
    private static final Pattern SPEAKER = Pattern.compile("^[a-z0-9_]{1,64}$");
    private static final Logger log = LoggerFactory.getLogger(BulbulSpeechSynthesizer.class);

    private final SarvamClient client;
    private final boolean live;
    private final UsageBudget budget;
    private final String model;
    private final String speaker;
    private final Map<String, String> speakers;
    private final JsonMapper json = JsonMapper.builder().build();

    /**
     * @param live false in fake mode or without a key: every call is then empty and Sarvam is never
     *             contacted
     * @param speaker  Tara's voice for a language that speakers does not name
     * @param speakers Tara's voice per language tag
     */
    public BulbulSpeechSynthesizer(SarvamClient client, boolean live, UsageBudget budget, String model,
                                   String speaker, Map<String, String> speakers) {
        this.client = Objects.requireNonNull(client, "client");
        this.live = live;
        this.budget = Objects.requireNonNull(budget, "budget");
        this.model = Objects.requireNonNull(model, "model");
        this.speakers = Map.copyOf(speakers);
        this.speaker = speaker == null ? "" : speaker.strip();
        if (!SPEAKER.matcher(this.speaker).matches()) {
            log.warn("Tara's speaker (wtp.tara.speaker) is missing or not valid; live speech is off");
        }
    }

    @Override
    public Optional<byte[]> synthesize(String text, Language language, Duration budgetLeft) {
        if (text == null || text.isBlank() || language == null) {
            return Optional.empty();
        }
        String voice = speakers.getOrDefault(language.tag(), speaker);
        if (!SPEAKER.matcher(voice).matches()) {
            return Optional.empty();
        }
        String spoken = text.strip();
        if (spoken.length() > MAX_CHARS) {
            return Optional.empty();
        }
        if (!live || (budgetLeft != null && (budgetLeft.isZero() || budgetLeft.isNegative()))) {
            return Optional.empty();
        }
        if (!budget.allows(SarvamProduct.TEXT_TO_SPEECH)) {
            log.info("Bulbul skipped: echo turned off, daily budget or rate guard");
            return Optional.empty();
        }
        ObjectNode body = json.createObjectNode();
        body.put("text", spoken);
        body.put("language_code", language.tag());
        body.put("speaker", voice);
        body.put("model", model);
        body.put("output_audio_codec", "mp3");
        String reply;
        try {
            reply = client.postJson(SarvamProduct.TEXT_TO_SPEECH, PATH, json.writeValueAsString(body), budgetLeft);
        } catch (UnderstandingUnavailableException failed) {
            return Optional.empty();
        }
        budget.record(SarvamProduct.TEXT_TO_SPEECH, spoken.codePointCount(0, spoken.length()));
        return decode(reply);
    }

    private Optional<byte[]> decode(String body) {
        try {
            JsonNode audio = json.readTree(body).path("audios").path(0);
            if (!audio.isString() || audio.asString().isEmpty()) {
                log.warn("Bulbul reply had no audio");
                return Optional.empty();
            }
            byte[] bytes = Base64.getMimeDecoder().decode(audio.asString());
            return bytes.length == 0 ? Optional.empty() : Optional.of(bytes);
        } catch (RuntimeException unreadable) {
            log.warn("Bulbul reply could not be read");
            return Optional.empty();
        }
    }
}
