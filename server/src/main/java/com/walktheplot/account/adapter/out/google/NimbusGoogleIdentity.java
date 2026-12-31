package com.walktheplot.account.adapter.out.google;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.KeySourceException;
import com.nimbusds.jose.jwk.source.JWKSourceBuilder;
import com.nimbusds.jose.proc.BadJOSEException;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jose.util.DefaultResourceRetriever;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.proc.DefaultJWTClaimsVerifier;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
import com.walktheplot.account.adapter.config.GoogleSignInProperties;
import com.walktheplot.account.application.AccountExceptions.GoogleTokenInvalid;
import com.walktheplot.account.application.AccountExceptions.SignInUnavailable;
import com.walktheplot.account.application.port.out.GoogleIdentity;
import com.walktheplot.account.domain.GoogleSubject;
import java.net.MalformedURLException;
import java.text.ParseException;
import java.time.Duration;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Checks ID tokens the way Google asks: signature with its published keys (RS256 only), issuer, our
 * client ID as audience, and expiry. Keys are cached, and old ones carry us through a short outage.
 * Logs name the failure only, never the token or anything in it.
 */
@Component
public class NimbusGoogleIdentity implements GoogleIdentity {

    private static final Logger log = LoggerFactory.getLogger(NimbusGoogleIdentity.class);
    private static final Set<String> ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");
    private static final int MAX_KEYS_BYTES = 100 * 1024;
    private static final Duration KEEP_KEYS = Duration.ofHours(1);
    private static final Duration KEEP_KEYS_IN_OUTAGE = Duration.ofHours(6);

    /** Null when no client ID is set: sign-in is off. */
    private final DefaultJWTProcessor<SecurityContext> processor;

    public NimbusGoogleIdentity(GoogleSignInProperties settings) {
        this.processor = settings.clientId().isEmpty() ? null : processor(settings);
    }

    private static DefaultJWTProcessor<SecurityContext> processor(GoogleSignInProperties settings) {
        var keys = JWKSourceBuilder.create(keysUrl(settings),
                new DefaultResourceRetriever((int) settings.connectTimeout().toMillis(),
                    (int) settings.readTimeout().toMillis(), MAX_KEYS_BYTES))
            .cache(KEEP_KEYS.toMillis(), settings.connectTimeout().plus(settings.readTimeout()).toMillis() * 2)
            .retrying(true)
            .outageTolerant(KEEP_KEYS_IN_OUTAGE.toMillis())
            .build();
        var processor = new DefaultJWTProcessor<SecurityContext>();
        processor.setJWSKeySelector(new JWSVerificationKeySelector<>(JWSAlgorithm.RS256, keys));
        processor.setJWTClaimsSetVerifier(new DefaultJWTClaimsVerifier<>(settings.clientId(), null,
            Set.of("iss", "sub", "aud", "exp", "iat")));
        return processor;
    }

    private static java.net.URL keysUrl(GoogleSignInProperties settings) {
        try {
            return settings.keysUrl().toURL();
        } catch (MalformedURLException e) {
            throw new IllegalArgumentException("wtp.account.google.keys-url is not a URL", e);
        }
    }

    @Override
    public GoogleSubject verify(String idToken) {
        if (processor == null) {
            throw new SignInUnavailable();
        }
        try {
            JWTClaimsSet claims = processor.process(idToken, null);
            if (!ISSUERS.contains(claims.getIssuer())) {
                throw new GoogleTokenInvalid();
            }
            return new GoogleSubject(claims.getSubject());
        } catch (KeySourceException e) {
            log.warn("google sign-in unavailable: {}", e.getClass().getSimpleName());
            throw new SignInUnavailable();
        } catch (ParseException | BadJOSEException | JOSEException | IllegalArgumentException e) {
            log.info("google sign-in refused: {}", e.getClass().getSimpleName());
            throw new GoogleTokenInvalid();
        }
    }
}
