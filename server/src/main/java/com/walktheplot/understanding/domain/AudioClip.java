package com.walktheplot.understanding.domain;

import java.util.Arrays;
import java.util.Objects;

/** A recorded answer held in memory only. Never written to disk or logs. */
public record AudioClip(byte[] bytes, String contentType) {
    public static final int MAX_BYTES = 1024 * 1024;

    public AudioClip {
        Objects.requireNonNull(bytes, "bytes");
        Objects.requireNonNull(contentType, "content type");
        if (bytes.length == 0 || bytes.length > MAX_BYTES) {
            throw new IllegalArgumentException("audio must be 1 byte to 1 MB");
        }
        bytes = bytes.clone();
    }

    @Override
    public byte[] bytes() {
        return bytes.clone();
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof AudioClip other && contentType.equals(other.contentType) && Arrays.equals(bytes, other.bytes);
    }

    @Override
    public int hashCode() {
        return 31 * Arrays.hashCode(bytes) + contentType.hashCode();
    }

    @Override
    public String toString() {
        return "AudioClip[" + bytes.length + " bytes, " + contentType + "]";
    }
}
