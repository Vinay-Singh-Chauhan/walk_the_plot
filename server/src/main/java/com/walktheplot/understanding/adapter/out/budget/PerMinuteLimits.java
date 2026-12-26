package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Our own per-minute request ceilings, set a little below Sarvam's pay-as-you-go account limits
 * (speech to text 150, Prism 120, 105B 60, Bulbul 150 a minute) so we stop before a 429.
 */
@ConfigurationProperties("wtp.sarvam.per-minute-limits")
public record PerMinuteLimits(@DefaultValue("140") int speechToText,
                              @DefaultValue("110") int decision,
                              @DefaultValue("55") int chat,
                              @DefaultValue("140") int textToSpeech) {

    public Map<SarvamProduct, Integer> asMap() {
        return Map.of(
            SarvamProduct.SPEECH_TO_TEXT, speechToText,
            SarvamProduct.DECISION, decision,
            SarvamProduct.CHAT, chat,
            SarvamProduct.TEXT_TO_SPEECH, textToSpeech);
    }
}
