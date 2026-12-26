package com.walktheplot.walk.adapter.in.web;

import org.springframework.http.HttpStatus;

/** A walk request the web layer refuses before any use case runs: 400, 413 or 415 with a stable code. */
final class WalkRequestException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final String title;

    private WalkRequestException(HttpStatus status, String code, String title) {
        super(code);
        this.status = status;
        this.code = code;
        this.title = title;
    }

    static WalkRequestException badRequest(String code, String title) {
        return new WalkRequestException(HttpStatus.BAD_REQUEST, code, title);
    }

    static WalkRequestException audioTooLarge() {
        return new WalkRequestException(HttpStatus.CONTENT_TOO_LARGE, "AUDIO_TOO_LARGE",
            "The recording is larger than 1 MB");
    }

    static WalkRequestException unsupportedAudio() {
        return new WalkRequestException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_AUDIO_TYPE",
            "This audio type is not accepted");
    }

    HttpStatus status() {
        return status;
    }

    String code() {
        return code;
    }

    String title() {
        return title;
    }
}
