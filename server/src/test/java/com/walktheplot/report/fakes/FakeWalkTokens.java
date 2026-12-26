package com.walktheplot.report.fakes;

import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Walk tokens for tests: register a walk with its raw token. */
public class FakeWalkTokens implements VerifyWalkToken {

    private final Map<WalkId, String> tokens = new ConcurrentHashMap<>();
    private final Set<WalkId> demos = ConcurrentHashMap.newKeySet();

    public FakeWalkTokens register(WalkId walk, String token, boolean demo) {
        tokens.put(walk, token);
        if (demo) {
            demos.add(walk);
        }
        return this;
    }

    @Override
    public boolean owns(WalkId walkId, String rawToken) {
        return rawToken != null && rawToken.equals(tokens.get(walkId));
    }

    @Override
    public boolean isDemo(WalkId walkId) {
        return demos.contains(walkId);
    }
}
