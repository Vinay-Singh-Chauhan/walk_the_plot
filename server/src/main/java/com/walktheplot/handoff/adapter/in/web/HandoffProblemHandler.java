package com.walktheplot.handoff.adapter.in.web;

import com.walktheplot.handoff.application.HandoffExceptions;
import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Problem details for the handoff endpoints only (same shape as contracts/openapi.yaml Problem).
 * Never returns or logs a code, token, stack trace or SQL detail.
 */
@RestControllerAdvice(assignableTypes = HandoffController.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class HandoffProblemHandler {

    private static final Logger log = LoggerFactory.getLogger(HandoffProblemHandler.class);
    private static final Pattern SAFE_REQUEST_ID = Pattern.compile("^[A-Za-z0-9_.:-]{1,64}$");
    private static final SecureRandom RANDOM = new SecureRandom();

    /** components.schemas.Problem */
    public record Problem(String type, String title, int status, String code, String requestId) {
    }

    @ExceptionHandler({HandoffExceptions.Disabled.class, HandoffExceptions.NotFound.class})
    ResponseEntity<Problem> notFound(HttpServletRequest request) {
        return problem(request, HttpStatus.NOT_FOUND, "HANDOFF_NOT_FOUND", "This link is not valid");
    }

    @ExceptionHandler(HandoffExceptions.AccessDenied.class)
    ResponseEntity<Problem> denied(HttpServletRequest request) {
        return problem(request, HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID", "Missing, wrong or expired walk token");
    }

    @ExceptionHandler(HandoffExceptions.TooMany.class)
    ResponseEntity<Problem> tooMany(HttpServletRequest request) {
        var response = problem(request, HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_HANDOFFS",
            "Too many open links for this walk");
        return ResponseEntity.status(response.getStatusCode()).header("Retry-After", "3600")
            .contentType(MediaType.APPLICATION_PROBLEM_JSON).body(response.getBody());
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class,
        ServletRequestBindingException.class, HttpMediaTypeNotSupportedException.class})
    ResponseEntity<Problem> badRequest(HttpServletRequest request) {
        return problem(request, HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "The request is malformed or invalid");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Problem> unexpected(Exception e, HttpServletRequest request) {
        log.error("handoff request failed: {}", e.getClass().getName());
        return problem(request, HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Something went wrong");
    }

    private static ResponseEntity<Problem> problem(HttpServletRequest request, HttpStatus status, String code,
                                                   String title) {
        String type = "https://walktheplot.app/errors/" + code.toLowerCase(Locale.ROOT).replace('_', '-');
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON)
            .body(new Problem(type, title, status.value(), code, requestId(request)));
    }

    private static String requestId(HttpServletRequest request) {
        String fromFilter = MDC.get("requestId");
        if (fromFilter != null && SAFE_REQUEST_ID.matcher(fromFilter).matches()) {
            return fromFilter;
        }
        String given = request.getHeader("X-Request-Id");
        if (given != null && SAFE_REQUEST_ID.matcher(given).matches()) {
            return given;
        }
        byte[] bytes = new byte[6];
        RANDOM.nextBytes(bytes);
        return "req_" + HexFormat.of().formatHex(bytes);
    }
}
