package com.walktheplot.walk.adapter.in.web;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Finds the real audio type from the first bytes, ignoring whatever type the client claimed.
 * Accepts WebM/Matroska, Ogg, MP4/M4A, WAV, MP3 and ADTS AAC; anything else is refused.
 */
final class AudioSniffer {

    private AudioSniffer() {
    }

    static Optional<String> sniff(byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            return Optional.empty();
        }
        if (u(bytes[0]) == 0x1A && u(bytes[1]) == 0x45 && u(bytes[2]) == 0xDF && u(bytes[3]) == 0xA3) {
            return Optional.of("audio/webm");
        }
        if (ascii(bytes, 0, "OggS")) {
            return Optional.of("audio/ogg");
        }
        if (bytes.length >= 12 && ascii(bytes, 4, "ftyp")) {
            return Optional.of("audio/mp4");
        }
        if (bytes.length >= 12 && ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WAVE")) {
            return Optional.of("audio/wav");
        }
        if (ascii(bytes, 0, "ID3")) {
            return Optional.of("audio/mpeg");
        }
        if (u(bytes[0]) == 0xFF) {
            int second = u(bytes[1]);
            if ((second & 0xF6) == 0xF0) {
                return Optional.of("audio/aac");
            }
            if ((second & 0xE0) == 0xE0 && (second & 0x06) != 0 && (second & 0x18) != 0x08) {
                return Optional.of("audio/mpeg");
            }
        }
        return Optional.empty();
    }

    private static boolean ascii(byte[] bytes, int offset, String text) {
        byte[] expected = text.getBytes(StandardCharsets.US_ASCII);
        if (bytes.length < offset + expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if (bytes[offset + i] != expected[i]) {
                return false;
            }
        }
        return true;
    }

    private static int u(byte b) {
        return b & 0xFF;
    }
}
