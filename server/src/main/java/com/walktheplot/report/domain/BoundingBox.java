package com.walktheplot.report.domain;

import com.walktheplot.shared.domain.GeoPoint;
import java.util.regex.Pattern;

/** The public map's query area, written minLng,minLat,maxLng,maxLat (contracts/openapi.yaml). */
public record BoundingBox(double minLng, double minLat, double maxLng, double maxLat) {

    private static final Pattern FORMAT =
        Pattern.compile("^-?\\d{1,3}(\\.\\d+)?,-?\\d{1,2}(\\.\\d+)?,-?\\d{1,3}(\\.\\d+)?,-?\\d{1,2}(\\.\\d+)?$");

    public BoundingBox {
        checkLng(minLng);
        checkLng(maxLng);
        checkLat(minLat);
        checkLat(maxLat);
        if (minLng > maxLng || minLat > maxLat) {
            throw new IllegalArgumentException("bbox minimum is greater than its maximum");
        }
    }

    public static BoundingBox parse(String text) {
        if (text == null || text.length() > 100 || !FORMAT.matcher(text).matches()) {
            throw new IllegalArgumentException("bbox must be minLng,minLat,maxLng,maxLat");
        }
        String[] parts = text.split(",");
        return new BoundingBox(Double.parseDouble(parts[0]), Double.parseDouble(parts[1]),
            Double.parseDouble(parts[2]), Double.parseDouble(parts[3]));
    }

    public boolean contains(GeoPoint point) {
        return point != null
            && point.lng() >= minLng && point.lng() <= maxLng
            && point.lat() >= minLat && point.lat() <= maxLat;
    }

    private static void checkLng(double lng) {
        if (Double.isNaN(lng) || lng < -180 || lng > 180) {
            throw new IllegalArgumentException("bbox longitude out of range");
        }
    }

    private static void checkLat(double lat) {
        if (Double.isNaN(lat) || lat < -90 || lat > 90) {
            throw new IllegalArgumentException("bbox latitude out of range");
        }
    }
}
