package com.walktheplot.handoff.adapter.in.web;

import com.walktheplot.handoff.application.port.in.CreateHandoff;
import com.walktheplot.handoff.application.port.in.RedeemHandoff;
import com.walktheplot.handoff.application.port.in.RevokeHandoffs;
import com.walktheplot.shared.domain.WalkId;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * Handoff links (P1). POST create and redeem are in contracts/openapi.yaml; DELETE (revoke) is a
 * proposed addition. With FEATURE_HANDOFF off, every path answers 404.
 */
@RestController
public class HandoffController {

    private static final Pattern UUID_TEXT =
        Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    private final CreateHandoff createHandoff;
    private final RedeemHandoff redeemHandoff;
    private final RevokeHandoffs revokeHandoffs;

    public HandoffController(CreateHandoff createHandoff, RedeemHandoff redeemHandoff, RevokeHandoffs revokeHandoffs) {
        this.createHandoff = createHandoff;
        this.redeemHandoff = redeemHandoff;
        this.revokeHandoffs = revokeHandoffs;
    }

    record HandoffJson(String code, String expiresAt) {
    }

    record RedeemedJson(String walkId, String token) {
    }

    @PostMapping(path = "/api/v1/walks/{id}/handoff", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<HandoffJson> create(@PathVariable("id") String id,
                                              @RequestHeader(name = "X-Walk-Token", required = false) String token) {
        var created = createHandoff.create(walkId(id), token);
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
            .body(new HandoffJson(created.code(), created.expiresAt().toString()));
    }

    @DeleteMapping(path = "/api/v1/walks/{id}/handoff")
    public ResponseEntity<Void> revoke(@PathVariable("id") String id,
                                       @RequestHeader(name = "X-Walk-Token", required = false) String token) {
        revokeHandoffs.revokeAll(walkId(id), token);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(path = "/api/v1/handoffs/redeem", consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<RedeemedJson> redeem(@RequestBody Map<String, Object> body) {
        if (body == null || body.size() != 1 || !(body.get("code") instanceof String code)) {
            throw new IllegalArgumentException("body must be {\"code\": \"...\"}");
        }
        var redeemed = redeemHandoff.redeem(code);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new RedeemedJson(redeemed.walkId().toString(), redeemed.token()));
    }

    /** A malformed id cannot be owned by any token, so it reaches the use case as null (→ 401, or 404 when off). */
    private static WalkId walkId(String text) {
        return text != null && UUID_TEXT.matcher(text).matches() ? new WalkId(UUID.fromString(text)) : null;
    }
}
