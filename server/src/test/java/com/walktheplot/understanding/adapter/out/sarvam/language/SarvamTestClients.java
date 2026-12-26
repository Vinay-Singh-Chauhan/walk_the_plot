package com.walktheplot.understanding.adapter.out.sarvam.language;

import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamResilience;
import java.net.URI;
import java.time.Duration;

/** A fresh shared Sarvam client (default timeouts, own circuit breakers) pointed at a test server. */
final class SarvamTestClients {

    private SarvamTestClients() {
    }

    static SarvamClient client(String baseUrl, String key) {
        SarvamProperties properties = SarvamProperties.defaults(URI.create(baseUrl), key);
        return new SarvamClient(properties, new SarvamResilience(properties));
    }

    /** As production: one 105B call may take up to the given time (application.yaml says 3 s). */
    static SarvamClient client(String baseUrl, String key, Duration chatTimeout) {
        SarvamProperties properties = new SarvamProperties(URI.create(baseUrl), key, null, null, null, null, null,
            new SarvamProperties.Product(chatTimeout, null), null, null);
        return new SarvamClient(properties, new SarvamResilience(properties));
    }
}
