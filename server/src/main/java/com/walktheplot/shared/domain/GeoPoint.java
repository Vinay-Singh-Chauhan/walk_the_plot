package com.walktheplot.shared.domain;

/** The point where the walker answered. Never a route. accuracyM may be null when unknown. */
public record GeoPoint(double lat, double lng, Float accuracyM) {
    public GeoPoint {
        if (Double.isNaN(lat) || lat < -90 || lat > 90) {
            throw new IllegalArgumentException("latitude out of range");
        }
        if (Double.isNaN(lng) || lng < -180 || lng > 180) {
            throw new IllegalArgumentException("longitude out of range");
        }
        if (accuracyM != null && (accuracyM.isNaN() || accuracyM < 0)) {
            throw new IllegalArgumentException("accuracy must be zero or more");
        }
    }

    /** BRD rule: worse than 50 m means the walker places the pin during review. */
    public boolean preciseEnough() {
        return accuracyM != null && accuracyM <= 50f;
    }
}
