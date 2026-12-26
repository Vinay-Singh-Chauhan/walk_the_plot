package com.walktheplot.bootstrap.adapter.in.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Every error leaves as RFC 9457 problem+json with a stable {@code code} and the {@code requestId} from
 * {@link RequestIdFilter}, matching contracts/openapi.yaml {@code Problem}. Never a stack trace, SQL detail
 * or Sarvam error: titles are fixed text chosen here, not exception messages.
 *
 * <p>Runs last ({@link Ordered#LOWEST_PRECEDENCE}): module advices (walk, report, ...) map their own exceptions
 * first, using {@link #problem} so the format stays the same.
 */
@RestControllerAdvice
@Order(Ordered.LOWEST_PRECEDENCE)
public class ProblemDetailsHandler extends ResponseEntityExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ProblemDetailsHandler.class);
    private static final String TYPE_BASE = "https://walktheplot.app/errors/";
    private static final SecureRandom RANDOM = new SecureRandom();

    /** The contract's Problem body. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Problem(String type, String title, int status, String code, String requestId) {
    }

    /** Builds a problem+json reply. code is UPPER_SNAKE_CASE; title is fixed, user-safe text. */
    public static ResponseEntity<Problem> problem(HttpServletRequest request, HttpStatusCode status, String code,
                                                  String title) {
        return problem(request, status, code, title, new HttpHeaders());
    }

    private static ResponseEntity<Problem> problem(HttpServletRequest request, HttpStatusCode status, String code,
                                                   String title, HttpHeaders headers) {
        HttpHeaders out = new HttpHeaders();
        out.addAll(headers);
        out.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        String type = TYPE_BASE + code.toLowerCase(Locale.ROOT).replace('_', '-');
        return new ResponseEntity<>(new Problem(type, title, status.value(), code, requestId(request)), out, status);
    }

    static String requestId(HttpServletRequest request) {
        String id = request == null ? null : RequestIdFilter.current(request);
        if (id != null) {
            return id;
        }
        byte[] bytes = new byte[8];
        RANDOM.nextBytes(bytes);
        return "req_" + HexFormat.of().formatHex(bytes);
    }

    /** Spring MVC's own errors (bad body, wrong method, unknown path, upload too large, ...). */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
                                                             HttpStatusCode statusCode, WebRequest request) {
        HttpServletRequest servletRequest = request instanceof NativeWebRequest nwr
            ? nwr.getNativeRequest(HttpServletRequest.class) : null;
        HttpStatus status = HttpStatus.resolve(statusCode.value());
        String code = status == null ? "HTTP_" + statusCode.value() : status.name();
        String title = status == null ? "Request failed" : status.getReasonPhrase();
        if (statusCode.is5xxServerError()) {
            log.error("request failed: {}", ex.getClass().getName(), ex);
        }
        ResponseEntity<Problem> reply = problem(servletRequest, statusCode, code, title, headers);
        return new ResponseEntity<>(reply.getBody(), reply.getHeaders(), reply.getStatusCode());
    }

    /** Anything unexpected: 500 with no detail. The log has the class name and stack, never request data. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Problem> unexpected(Exception ex, HttpServletRequest request) {
        log.error("unexpected error: {}", ex.getClass().getName(), ex);
        return problem(request, HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Something went wrong");
    }
}
