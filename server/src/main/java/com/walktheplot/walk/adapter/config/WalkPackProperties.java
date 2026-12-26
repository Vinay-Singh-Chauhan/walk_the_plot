package com.walktheplot.walk.adapter.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Where content packs live and which one a new walk plays.
 *
 * @param location        folder searched for {@code <packId>/v<version>/pack.json} (classpath: or file:)
 * @param defaultLanguage language of new walks when the request names none (BCP 47, for example hi-IN)
 * @param preferred       pack IDs to choose first, in order, when a language has several packs
 * @param demoPreferred   pack IDs to choose first for desk demo walks
 * @param urlTemplate     the app-facing pack URL; {packId} and {version} are filled in
 */
@ConfigurationProperties("wtp.packs")
public record WalkPackProperties(
    @DefaultValue("classpath:packs/") String location,
    String defaultLanguage,
    @DefaultValue List<String> preferred,
    @DefaultValue List<String> demoPreferred,
    @DefaultValue("/packs/{packId}/v{version}/pack.json") String urlTemplate) {

    public WalkPackProperties {
        preferred = preferred == null ? List.of() : List.copyOf(preferred);
        demoPreferred = demoPreferred == null ? List.of() : List.copyOf(demoPreferred);
    }
}
