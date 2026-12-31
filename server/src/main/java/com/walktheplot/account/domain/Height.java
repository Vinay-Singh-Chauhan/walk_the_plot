package com.walktheplot.account.domain;

/** Used by the app to turn steps into distance. */
public record Height(int cm) {

    public Height {
        if (cm < 100 || cm > 230) {
            throw new IllegalArgumentException("height must be 100 to 230 cm");
        }
    }
}
