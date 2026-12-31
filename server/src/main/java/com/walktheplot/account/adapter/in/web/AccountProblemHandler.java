package com.walktheplot.account.adapter.in.web;

import com.walktheplot.account.application.AccountExceptions;
import com.walktheplot.bootstrap.adapter.in.web.ProblemDetailsHandler;
import com.walktheplot.bootstrap.adapter.in.web.ProblemDetailsHandler.Problem;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Problem details for the account endpoints. The rest falls through to {@link ProblemDetailsHandler}. */
@RestControllerAdvice(assignableTypes = {AccountController.class, ActivityController.class})
@Order(Ordered.HIGHEST_PRECEDENCE)
class AccountProblemHandler {

    @ExceptionHandler(AccountExceptions.AccessDenied.class)
    ResponseEntity<Problem> denied(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.UNAUTHORIZED, "ACCOUNT_TOKEN_INVALID", "Sign in again");
    }

    @ExceptionHandler(AccountExceptions.GoogleTokenInvalid.class)
    ResponseEntity<Problem> refused(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.UNAUTHORIZED, "GOOGLE_TOKEN_INVALID",
            "Google sign-in did not work. Try again");
    }

    @ExceptionHandler(AccountExceptions.SignInUnavailable.class)
    ResponseEntity<Problem> unavailable(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.SERVICE_UNAVAILABLE, "SIGN_IN_UNAVAILABLE",
            "Sign-in is not available right now");
    }

    @ExceptionHandler(AccountExceptions.TooManyUploads.class)
    ResponseEntity<Problem> tooMany(AccountExceptions.TooManyUploads e, HttpServletRequest request) {
        var reply = ProblemDetailsHandler.problem(request, HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
            "Too many requests. Please wait a moment and try again.");
        return ResponseEntity.status(reply.getStatusCode()).headers(reply.getHeaders())
            .header(HttpHeaders.RETRY_AFTER, Long.toString(e.retryAfterSeconds())).body(reply.getBody());
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class})
    ResponseEntity<Problem> badRequest(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.BAD_REQUEST, "INVALID_REQUEST",
            "The request is malformed or invalid");
    }
}
