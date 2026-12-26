package com.walktheplot.walk.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class AudioSnifferTests {

    static byte[] bytes(int... values) {
        byte[] out = new byte[values.length];
        for (int i = 0; i < values.length; i++) {
            out[i] = (byte) values[i];
        }
        return out;
    }

    static byte[] ascii(String text) {
        return text.getBytes(StandardCharsets.US_ASCII);
    }

    @Test
    void recognises_every_accepted_audio_type_by_its_first_bytes() {
        assertThat(AudioSniffer.sniff(bytes(0x1A, 0x45, 0xDF, 0xA3, 0x01))).contains("audio/webm");
        assertThat(AudioSniffer.sniff(ascii("OggS\0\2"))).contains("audio/ogg");
        assertThat(AudioSniffer.sniff(ascii("\0\0\0 ftypM4A "))).contains("audio/mp4");
        assertThat(AudioSniffer.sniff(ascii("\0\0\0\u0018ftypmp42"))).contains("audio/mp4");
        assertThat(AudioSniffer.sniff(ascii("RIFF$\0\0\0WAVEfmt "))).contains("audio/wav");
        assertThat(AudioSniffer.sniff(ascii("ID3\u0004\0\0"))).contains("audio/mpeg");
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0xFB, 0x90, 0x64))).contains("audio/mpeg");
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0xF3, 0x90, 0x64))).contains("audio/mpeg");
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0xF1, 0x50, 0x80))).contains("audio/aac");
    }

    @Test
    void refuses_everything_else_whatever_the_client_claims() {
        assertThat(AudioSniffer.sniff(null)).isEmpty();
        assertThat(AudioSniffer.sniff(bytes(0x1A, 0x45))).isEmpty();
        assertThat(AudioSniffer.sniff(ascii("%PDF-1.7"))).isEmpty();
        assertThat(AudioSniffer.sniff(ascii("<script>alert(1)</script>"))).isEmpty();
        assertThat(AudioSniffer.sniff(ascii("RIFF$\0\0\0AVI LIST"))).isEmpty();
        assertThat(AudioSniffer.sniff(ascii("RIFF\0\0"))).isEmpty();
        assertThat(AudioSniffer.sniff(ascii("\0\0\0\0ftyp"))).isEmpty();
        assertThat(AudioSniffer.sniff(bytes(0x89, 0x50, 0x4E, 0x47))).isEmpty();
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0xD8, 0xFF, 0xE0))).isEmpty();
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0xE9, 0x00, 0x00))).isEmpty();
        assertThat(AudioSniffer.sniff(bytes(0xFF, 0x00, 0x00, 0x00))).isEmpty();
    }
}
