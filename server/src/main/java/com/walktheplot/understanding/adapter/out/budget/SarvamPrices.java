package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Pay-as-you-go prices before GST, from configuration (wtp.sarvam.prices), because Sarvam can change
 * them. Units follow {@code UsageBudget.record}: seconds of audio for speech to text, characters for
 * text to speech, tokens for Prism and 105B.
 */
@ConfigurationProperties("wtp.sarvam.prices")
public record SarvamPrices(@DefaultValue("0.49") BigDecimal speechToTextPerMinute,
                           @DefaultValue("2.00") BigDecimal textToSpeechPerThousandChars,
                           @DefaultValue("10") BigDecimal chatInputPerMillionTokens,
                           @DefaultValue("25") BigDecimal chatOutputPerMillionTokens,
                           @DefaultValue("4") BigDecimal decisionInputPerMillionTokens) {

    private static final BigDecimal SIXTY = BigDecimal.valueOf(60);
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1_000);
    private static final BigDecimal MILLION = BigDecimal.valueOf(1_000_000);
    static final int SCALE = 6;

    public SarvamPrices {
        Objects.requireNonNull(speechToTextPerMinute, "speech-to-text price");
        Objects.requireNonNull(textToSpeechPerThousandChars, "text-to-speech price");
        Objects.requireNonNull(chatInputPerMillionTokens, "chat input price");
        Objects.requireNonNull(chatOutputPerMillionTokens, "chat output price");
        Objects.requireNonNull(decisionInputPerMillionTokens, "decision price");
    }

    /**
     * Estimated rupees for one call. A single CHAT figure has no input/output split, so it is priced
     * at the higher output rate, an upper bound; {@link #chat} prices the split exactly.
     */
    public BigDecimal cost(SarvamProduct product, long units) {
        BigDecimal u = BigDecimal.valueOf(Math.max(0, units));
        BigDecimal cost = switch (product) {
            case SPEECH_TO_TEXT -> u.multiply(speechToTextPerMinute).divide(SIXTY, SCALE, RoundingMode.UP);
            case TEXT_TO_SPEECH -> u.multiply(textToSpeechPerThousandChars).divide(THOUSAND, SCALE, RoundingMode.UP);
            case DECISION -> u.multiply(decisionInputPerMillionTokens).divide(MILLION, SCALE, RoundingMode.UP);
            case CHAT -> u.multiply(chatOutputPerMillionTokens.max(chatInputPerMillionTokens))
                .divide(MILLION, SCALE, RoundingMode.UP);
        };
        return cost.setScale(SCALE, RoundingMode.UP);
    }

    public BigDecimal chat(long inputTokens, long outputTokens) {
        BigDecimal in = BigDecimal.valueOf(Math.max(0, inputTokens)).multiply(chatInputPerMillionTokens);
        BigDecimal out = BigDecimal.valueOf(Math.max(0, outputTokens)).multiply(chatOutputPerMillionTokens);
        return in.add(out).divide(MILLION, SCALE, RoundingMode.UP);
    }
}
