package com.walktheplot.account.adapter.in.web;

import com.walktheplot.account.application.port.in.ManageAccount;
import com.walktheplot.account.application.port.in.SignInWithGoogle;
import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.Height;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Optional Google sign-in and the walker's own account. The token travels only in X-Account-Token. */
@RestController
@RequestMapping("/api/v1")
public class AccountController {

    static final String TOKEN_HEADER = "X-Account-Token";
    private static final int MAX_ID_TOKEN = 4096;

    private final SignInWithGoogle signInWithGoogle;
    private final ManageAccount manageAccount;

    public AccountController(SignInWithGoogle signInWithGoogle, ManageAccount manageAccount) {
        this.signInWithGoogle = signInWithGoogle;
        this.manageAccount = manageAccount;
    }

    record AccountJson(Integer heightCm, String createdAt) {
        static AccountJson of(Account account) {
            return new AccountJson(account.height().map(Height::cm).orElse(null), account.createdAt().toString());
        }
    }

    record SessionJson(String token, String expiresAt, AccountJson account) {
        /** Keeps the token out of any log line that prints this record. */
        @Override
        public String toString() {
            return "SessionJson[redacted]";
        }
    }

    @PostMapping(path = "/auth/google", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<SessionJson> signIn(@RequestBody Map<String, Object> body) {
        if (body.size() != 1 || !(body.get("idToken") instanceof String idToken) || idToken.isBlank()
            || idToken.length() > MAX_ID_TOKEN) {
            throw new IllegalArgumentException("body must be {\"idToken\": \"...\"}");
        }
        var session = signInWithGoogle.signIn(idToken);
        return priv(new SessionJson(session.token().value(), session.expiresAt().toString(),
            AccountJson.of(session.account())));
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> signOut(@RequestHeader(name = TOKEN_HEADER, required = false) String token) {
        manageAccount.signOut(token);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AccountJson> get(@RequestHeader(name = TOKEN_HEADER, required = false) String token) {
        return priv(AccountJson.of(manageAccount.get(token)));
    }

    @PatchMapping(path = "/me", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AccountJson> update(@RequestHeader(name = TOKEN_HEADER, required = false) String token,
                                              @RequestBody Map<String, Object> body) {
        return priv(AccountJson.of(manageAccount.changeHeight(token, height(body))));
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> delete(@RequestHeader(name = TOKEN_HEADER, required = false) String token) {
        manageAccount.delete(token);
        return ResponseEntity.noContent().build();
    }

    private static Optional<Height> height(Map<String, Object> body) {
        if (body.size() != 1 || !body.containsKey("heightCm")) {
            throw new IllegalArgumentException("body must be {\"heightCm\": number or null}");
        }
        Object value = body.get("heightCm");
        if (value == null) {
            return Optional.empty();
        }
        if (!(value instanceof Integer cm)) {
            throw new IllegalArgumentException("heightCm must be a whole number");
        }
        return Optional.of(new Height(cm));
    }

    private static <T> ResponseEntity<T> priv(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_JSON).body(body);
    }
}
