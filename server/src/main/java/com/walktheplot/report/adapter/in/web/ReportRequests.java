package com.walktheplot.report.adapter.in.web;

import com.walktheplot.report.application.port.in.EditReport.Changes;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Strict reading of request bodies. A JSON object is read as a map so that an absent note
 * ("leave it") differs from "note": null ("clear it"), and unknown fields are rejected
 * (additionalProperties: false in the contract). Every failure is an IllegalArgumentException → 400.
 */
final class ReportRequests {

    private static final Set<String> PATCH_FIELDS = Set.of("type", "lat", "lng", "note", "status", "version");
    private static final Set<String> COMPLAINT_FIELDS = Set.of("language");
    private static final Pattern UUID_TEXT =
        Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    private ReportRequests() {
    }

    static ReportId reportId(String text) {
        if (text == null || !UUID_TEXT.matcher(text).matches()) {
            throw new IllegalArgumentException("report id must be a UUID");
        }
        return new ReportId(UUID.fromString(text));
    }

    static Changes patch(Map<String, Object> body) {
        requireOnly(body, PATCH_FIELDS);
        if (!body.containsKey("version")) {
            throw new IllegalArgumentException("version is required");
        }
        long version = wholeNumber(body.get("version"));
        ProblemType type = body.containsKey("type") ? enumValue(ProblemType.class, body.get("type")) : null;
        Double lat = body.containsKey("lat") ? number(body.get("lat"), 90) : null;
        Double lng = body.containsKey("lng") ? number(body.get("lng"), 180) : null;
        boolean noteGiven = body.containsKey("note");
        String note = null;
        if (noteGiven && body.get("note") != null) {
            if (!(body.get("note") instanceof String text)) {
                throw new IllegalArgumentException("note must be text");
            }
            note = text;
        }
        ReportStatus status = body.containsKey("status") ? enumValue(ReportStatus.class, body.get("status")) : null;
        return new Changes(version, type, lat, lng, noteGiven, note, status);
    }

    static String complaintLanguage(Map<String, Object> body) {
        requireOnly(body, COMPLAINT_FIELDS);
        if (!(body.get("language") instanceof String language)) {
            throw new IllegalArgumentException("language is required");
        }
        return language;
    }

    private static void requireOnly(Map<String, Object> body, Set<String> allowed) {
        if (body == null) {
            throw new IllegalArgumentException("body is required");
        }
        for (String key : body.keySet()) {
            if (!allowed.contains(key)) {
                throw new IllegalArgumentException("unknown field");
            }
        }
    }

    private static long wholeNumber(Object value) {
        if (value instanceof Integer || value instanceof Long || value instanceof Short) {
            long number = ((Number) value).longValue();
            if (number < 0) {
                throw new IllegalArgumentException("version must be zero or more");
            }
            return number;
        }
        throw new IllegalArgumentException("version must be a whole number");
    }

    private static double number(Object value, double limit) {
        if (!(value instanceof Number number) || value instanceof BigInteger) {
            throw new IllegalArgumentException("coordinate must be a number");
        }
        double d = value instanceof BigDecimal big ? big.doubleValue() : number.doubleValue();
        if (Double.isNaN(d) || Double.isInfinite(d) || d < -limit || d > limit) {
            throw new IllegalArgumentException("coordinate out of range");
        }
        return d;
    }

    private static <E extends Enum<E>> E enumValue(Class<E> type, Object value) {
        if (!(value instanceof String text)) {
            throw new IllegalArgumentException("expected text");
        }
        for (E constant : type.getEnumConstants()) {
            if (constant.name().equals(text)) {
                return constant;
            }
        }
        throw new IllegalArgumentException("unknown value");
    }
}
