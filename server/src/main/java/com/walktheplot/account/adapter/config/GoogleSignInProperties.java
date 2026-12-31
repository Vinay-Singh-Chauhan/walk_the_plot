package com.walktheplot.account.adapter.config;

import java.net.URI;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param clientId our web client ID, the audience of every ID token (web and Android). Empty turns sign-in off
 * @param keysUrl Google's public keys, the jwks_uri of its OpenID configuration
 */
@ConfigurationProperties("wtp.account.google")
public record GoogleSignInProperties(String clientId, URI keysUrl, Duration connectTimeout, Duration readTimeout) {

    public GoogleSignInProperties {
        clientId = clientId == null ? "" : clientId.strip();
        keysUrl = keysUrl == null ? URI.create("https://www.googleapis.com/oauth2/v3/certs") : keysUrl;
        connectTimeout = connectTimeout == null ? Duration.ofSeconds(1) : connectTimeout;
        readTimeout = readTimeout == null ? Duration.ofSeconds(2) : readTimeout;
    }
}
