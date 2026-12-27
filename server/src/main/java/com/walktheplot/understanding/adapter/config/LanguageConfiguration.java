package com.walktheplot.understanding.adapter.config;

import com.walktheplot.understanding.adapter.out.budget.DailySpendBudget;
import com.walktheplot.understanding.adapter.out.budget.JdbcUsageLedger;
import com.walktheplot.understanding.adapter.out.budget.PerMinuteGuard;
import com.walktheplot.understanding.adapter.out.budget.PerMinuteLimits;
import com.walktheplot.understanding.adapter.out.budget.SarvamPrices;
import com.walktheplot.understanding.adapter.out.sarvam.language.BulbulSpeechSynthesizer;
import com.walktheplot.understanding.adapter.out.sarvam.language.LanguageNames;
import com.walktheplot.understanding.adapter.out.sarvam.language.SarvamLineWriter;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * Wires Sarvam 105B (LineWriter), Bulbul (SpeechSynthesizer) and the daily spending cap
 * (UsageBudget), on the shared {@link SarvamClient}. Keys and URLs come from the environment only;
 * in fake mode or without a key the writer and the voice return empty and never call Sarvam.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties({SarvamPrices.class, PerMinuteLimits.class})
public class LanguageConfiguration {

    @Bean
    DailySpendBudget sarvamUsageBudget(JdbcClient jdbc, SarvamPrices prices, PerMinuteLimits limits,
                                       ObjectProvider<Clock> clock,
                                       @Value("${wtp.sarvam.daily-cap-inr:150}") BigDecimal capInr,
                                       @Value("${wtp.features.echo:true}") boolean echoEnabled) {
        Clock time = clock.getIfAvailable(Clock::systemUTC);
        return new DailySpendBudget(new JdbcUsageLedger(jdbc), prices, capInr, echoEnabled,
            new PerMinuteGuard(limits.asMap(), time), time);
    }

    @Bean
    SarvamLineWriter sarvamLineWriter(DailySpendBudget budget, Environment env, SarvamClient client,
                                      SarvamProperties sarvam,
                                      @Value("${wtp.sarvam.writer.model:sarvam-105b-conversations}") String model,
                                      @Value("${wtp.sarvam.writer.temperature:0.2}") double temperature,
                                      @Value("${wtp.sarvam.writer.echo-max-tokens:400}") int echoMaxTokens,
                                      @Value("${wtp.sarvam.writer.complaint-max-tokens:800}") int complaintMaxTokens,
                                      @Value("${wtp.sarvam.writer.echo-budget:2s}") Duration echoBudget,
                                      @Value("${wtp.sarvam.writer.complaint-budget:3s}") Duration complaintBudget) {
        Map<String, String> names = Binder.get(env)
            .bind("wtp.sarvam.language-names", Bindable.mapOf(String.class, String.class))
            .orElse(Map.of());
        return new SarvamLineWriter(client, sarvam.live(), new LanguageNames(names), budget, budget::recordChat,
            new SarvamLineWriter.Settings(model, temperature, echoMaxTokens, complaintMaxTokens,
                echoBudget, complaintBudget, budget.echoEnabled()));
    }

    @Bean
    BulbulSpeechSynthesizer bulbulSpeechSynthesizer(DailySpendBudget budget, SarvamClient client,
                                                    SarvamProperties sarvam,
                                                    @Value("${wtp.sarvam.voice.model:bulbul:v4-flash}") String model,
                                                    @Value("${wtp.tara.speaker:ishita_enhi_companion}") String speaker,
                                                    @Value("#{${wtp.tara.speakers:{:}}}") Map<String, String> speakers) {
        return new BulbulSpeechSynthesizer(client, sarvam.live(), budget, model, speaker, speakers);
    }
}
