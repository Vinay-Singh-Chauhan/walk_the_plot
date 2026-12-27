package com.walktheplot.walk.adapter.in.web;

import com.walktheplot.bootstrap.adapter.in.web.ProblemDetailsHandler;
import com.walktheplot.walk.application.GetEchoAudio;
import com.walktheplot.walk.application.StartWalk;
import com.walktheplot.walk.application.WalkAccess;
import com.walktheplot.walk.domain.WalkRuleViolation;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Maps walk rules and access failures to the contract's status codes, as problem+json. */
@RestControllerAdvice(assignableTypes = WalkController.class)
@Order(Ordered.HIGHEST_PRECEDENCE + 100)
public class WalkWebExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(WalkWebExceptionHandler.class);

    @ExceptionHandler(WalkAccess.WalkAccessDeniedException.class)
    ResponseEntity<ProblemDetailsHandler.Problem> denied(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.UNAUTHORIZED, "WALK_TOKEN_INVALID",
            "The walk token is missing, wrong or expired");
    }

    @ExceptionHandler(WalkRuleViolation.class)
    ResponseEntity<ProblemDetailsHandler.Problem> rule(WalkRuleViolation e, HttpServletRequest request) {
        return switch (e.reason()) {
            case WALK_FINISHED -> ProblemDetailsHandler.problem(request, HttpStatus.CONFLICT, "WALK_FINISHED",
                "This walk has ended");
            case ANSWER_ALREADY_ACCEPTED -> ProblemDetailsHandler.problem(request, HttpStatus.CONFLICT,
                "ANSWER_ALREADY_ACCEPTED", "This question already has an answer");
            case NOT_A_QUESTION -> ProblemDetailsHandler.problem(request, HttpStatus.BAD_REQUEST,
                "BEAT_NOT_A_QUESTION", "This beat is not a question of the walk's story");
        };
    }

    @ExceptionHandler(GetEchoAudio.AnswerNotFoundException.class)
    ResponseEntity<ProblemDetailsHandler.Problem> answerNotFound(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.NOT_FOUND, "ANSWER_NOT_FOUND",
            "This walk has no such answer");
    }

    @ExceptionHandler(WalkRequestException.class)
    ResponseEntity<ProblemDetailsHandler.Problem> badRequest(WalkRequestException e, HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, e.status(), e.code(), e.title());
    }

    @ExceptionHandler(StartWalk.NoPackForCaseException.class)
    ResponseEntity<ProblemDetailsHandler.Problem> noCase(HttpServletRequest request) {
        return ProblemDetailsHandler.problem(request, HttpStatus.BAD_REQUEST, "CASE_NOT_AVAILABLE",
            "This case is not available in this language yet");
    }

    @ExceptionHandler(StartWalk.NoPackForLanguageException.class)
    ResponseEntity<ProblemDetailsHandler.Problem> noPack(StartWalk.NoPackForLanguageException e,
                                                         HttpServletRequest request) {
        if (e.requested()) {
            return ProblemDetailsHandler.problem(request, HttpStatus.BAD_REQUEST, "LANGUAGE_NOT_AVAILABLE",
                "No story is available in this language yet");
        }
        log.error("no content pack installed for the default walk language");
        return ProblemDetailsHandler.problem(request, HttpStatus.SERVICE_UNAVAILABLE, "PACK_UNAVAILABLE",
            "No story is available right now");
    }
}
