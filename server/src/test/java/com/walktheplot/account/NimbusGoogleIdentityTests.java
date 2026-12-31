package com.walktheplot.account;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import com.walktheplot.account.adapter.config.GoogleSignInProperties;
import com.walktheplot.account.adapter.out.google.NimbusGoogleIdentity;
import com.walktheplot.account.application.AccountExceptions.GoogleTokenInvalid;
import com.walktheplot.account.application.AccountExceptions.SignInUnavailable;
import com.walktheplot.account.domain.GoogleSubject;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** ID tokens signed with a made-up key set, served the way Google serves its own. */
class NimbusGoogleIdentityTests {

    private static final String CLIENT_ID = "our-web-client.example";
    private static final String SUBJECT = "110169484474386276334";
    private static RSAKey googleKey;
    private static RSAKey otherKey;

    private WireMockServer google;

    @BeforeAll
    static void makeKeys() throws Exception {
        googleKey = new RSAKeyGenerator(2048).keyID("k1").generate();
        // The same key ID, as an attacker would write it.
        otherKey = new RSAKeyGenerator(2048).keyID("k1").generate();
    }

    @BeforeEach
    void start() {
        google = new WireMockServer(options().dynamicPort());
        google.start();
        google.stubFor(get("/certs").willReturn(okJson(new JWKSet(googleKey.toPublicJWK()).toString())));
    }

    @AfterEach
    void stop() {
        google.stop();
    }

    private NimbusGoogleIdentity identity() {
        return identity(CLIENT_ID);
    }

    private NimbusGoogleIdentity identity(String clientId) {
        return new NimbusGoogleIdentity(new GoogleSignInProperties(clientId, URI.create(google.baseUrl() + "/certs"),
            Duration.ofMillis(500), Duration.ofMillis(500)));
    }

    private static JWTClaimsSet.Builder claims() {
        Instant now = Instant.now();
        return new JWTClaimsSet.Builder().issuer("https://accounts.google.com").audience(CLIENT_ID).subject(SUBJECT)
            .issueTime(Date.from(now.minusSeconds(5))).expirationTime(Date.from(now.plusSeconds(3600)));
    }

    private static String signed(JWTClaimsSet claims, RSAKey key) throws Exception {
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims);
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    private void assertRefused(String token) {
        assertThatExceptionOfType(GoogleTokenInvalid.class).isThrownBy(() -> identity().verify(token))
            .withMessageNotContaining(SUBJECT);
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://accounts.google.com", "accounts.google.com"})
    void a_token_google_signed_for_us_gives_the_google_id(String issuer) throws Exception {
        String token = signed(claims().issuer(issuer).claim("email", "asha@example.com").build(), googleKey);

        assertThat(identity().verify(token)).isEqualTo(new GoogleSubject(SUBJECT));
    }

    @Test
    void a_signature_from_another_key_is_refused() throws Exception {
        assertRefused(signed(claims().build(), otherKey));
    }

    @Test
    void a_token_for_another_app_is_refused() throws Exception {
        assertRefused(signed(claims().audience("someone-else.example").build(), googleKey));
        assertRefused(signed(claims().audience(List.of()).build(), googleKey));
    }

    @Test
    void another_issuer_is_refused() throws Exception {
        assertRefused(signed(claims().issuer("https://accounts.google.com.evil.example").build(), googleKey));
        assertRefused(signed(claims().issuer(null).build(), googleKey));
    }

    @Test
    void an_expired_token_or_one_that_never_expires_is_refused() throws Exception {
        assertRefused(signed(claims().expirationTime(Date.from(Instant.now().minusSeconds(120))).build(), googleKey));
        assertRefused(signed(claims().expirationTime(null).build(), googleKey));
    }

    @Test
    void a_token_without_a_google_id_is_refused() throws Exception {
        assertRefused(signed(claims().subject(null).build(), googleKey));
        assertRefused(signed(claims().subject("not a google id").build(), googleKey));
    }

    @Test
    void unsigned_tokens_and_the_public_key_used_as_a_password_are_refused() throws Exception {
        assertRefused(new PlainJWT(claims().build()).serialize());

        SignedJWT hmac = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).keyID("k1").build(), claims().build());
        hmac.sign(new MACSigner(googleKey.toRSAPublicKey().getEncoded()));
        assertRefused(hmac.serialize());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "x", "a.b.c", "eyJhbGciOiJSUzI1NiJ9.e30.AAAA"})
    void text_that_is_not_a_token_is_refused(String text) {
        assertRefused(text);
    }

    @Test
    void googles_keys_are_fetched_once_and_kept() throws Exception {
        NimbusGoogleIdentity identity = identity();
        identity.verify(signed(claims().build(), googleKey));
        identity.verify(signed(claims().build(), googleKey));

        google.verify(1, getRequestedFor(urlEqualTo("/certs")));
    }

    @Test
    void sign_in_is_unavailable_when_the_keys_cannot_be_loaded() throws Exception {
        String token = signed(claims().build(), googleKey);
        google.stubFor(get("/certs").willReturn(aResponse().withStatus(500)));
        assertThatExceptionOfType(SignInUnavailable.class).isThrownBy(() -> identity().verify(token));

        google.stubFor(get("/certs").willReturn(okJson("{\"keys\":[]}").withFixedDelay(3000)));
        assertThatExceptionOfType(SignInUnavailable.class).isThrownBy(() -> identity().verify(token));
    }

    @Test
    void sign_in_is_off_without_a_client_id() throws Exception {
        String token = signed(claims().audience("").build(), googleKey);

        assertThatExceptionOfType(SignInUnavailable.class).isThrownBy(() -> identity("").verify(token));
        google.verify(0, getRequestedFor(urlEqualTo("/certs")));
    }
}
