package com.walktheplot.report.adapter.in.web;

import com.walktheplot.report.application.ReportAccessDeniedException;
import com.walktheplot.report.application.ReportNotFoundException;
import com.walktheplot.report.domain.ReportRuleException;
import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;

/**
 * Problem details (RFC 9457 + code and requestId, see contracts/openapi.yaml Problem) for the
 * report endpoints only. Never returns or logs a stack trace, SQL detail, note, location or token.
 * Kept local until the shared handler in bootstrap lands; the shape is the same.
 */
@RestControllerAdvice(assignableTypes = ReportController.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ReportProblemHandler {

    private static final Logger log = LoggerFactory.getLogger(ReportProblemHandler.class);
    private static final MediaType PROBLEM_JSON = MediaType.APPLICATION_PROBLEM_JSON;
    private static final Pattern SAFE_REQUEST_ID = Pattern.compile("^[A-Za-z0-9_.:-]{1,64}$");
    private static final SecureRandom RANDOM = new SecureRandom();

    /** components.schemas.Problem */
    public record Problem(String type, String title, int status, String code, String requestId) {
    }

    @ExceptionHandler(ReportNotFoundException.class)
    ResponseEntity<Problem> notFound(HttpServletRequest request) {
        return problem(request, HttpStatus.NOT_FOUND, "REPORT_NOT_FOUND", "Report not found");
    }

    @ExceptionHandler(ReportAccessDeniedException.class)
    ResponseEntity<Problem> denied(HttpServletRequest request) {
        return problem(request, HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID", "Missing, wrong or expired walk token");
    }

    @ExceptionHandler(ReportRuleException.class)
    ResponseEntity<Problem> rule(ReportRuleException e, HttpServletRequest request) {
        return switch (e.reason()) {
            case STALE_VERSION -> problem(request, HttpStatus.CONFLICT, "STALE_VERSION",
                "This report changed since you loaded it");
            case NOT_EDITABLE -> problem(request, HttpStatus.CONFLICT, "REPORT_NOT_EDITABLE",
                "This report can no longer be changed");
            case LOCATION_REQUIRED -> problem(request, HttpStatus.CONFLICT, "LOCATION_REQUIRED",
                "Place the pin before confirming");
            case NOT_CONFIRMED -> problem(request, HttpStatus.CONFLICT, "REPORT_NOT_CONFIRMED",
                "Confirm the report first");
            case NOT_PUBLIC, INVALID_TRANSITION -> problem(request, HttpStatus.CONFLICT, "REPORT_STATE_CONFLICT",
                "This change is not allowed now");
        };
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class, ServletRequestBindingException.class,
        HttpMediaTypeNotSupportedException.class})
    ResponseEntity<Problem> badRequest(HttpServletRequest request) {
        return problem(request, HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "The request is malformed or invalid");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<Problem> methodNotAllowed(HttpServletRequest request) {
        return problem(request, HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "Method not allowed");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Problem> unexpected(Exception e, HttpServletRequest request) {
        // Class name only: driver messages can echo row values such as a note or a location.
        log.error("report request failed: {}", e.getClass().getName());
        return problem(request, HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Something went wrong");
    }

    private static ResponseEntity<Problem> problem(HttpServletRequest request, HttpStatus status, String code,
                                                   String title) {
        String type = "https://walktheplot.app/errors/" + code.toLowerCase(java.util.Locale.ROOT).replace('_', '-');
        return ResponseEntity.status(status).contentType(PROBLEM_JSON)
            .body(new Problem(type, title, status.value(), code, requestId(request)));
    }

    /** The id the bootstrap request-id filter put in the logging MDC, so the reply matches a log line. */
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
