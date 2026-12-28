package com.walktheplot.tester.adapter.in.web;

import com.walktheplot.bootstrap.adapter.in.web.ProblemDetailsHandler;
import com.walktheplot.tester.application.port.in.SignUpTester;
import com.walktheplot.tester.domain.TesterEmail;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Sign-up for the closed test on Google Play. There is no way to read the list over the web. */
@RestController
public class TesterController {

    private final SignUpTester signUpTester;

    public TesterController(SignUpTester signUpTester) {
        this.signUpTester = signUpTester;
    }

    @PostMapping(path = "/api/v1/testers", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> signUp(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        TesterEmail email;
        try {
            if (body.size() != 1 || !(body.get("email") instanceof String text)) {
                throw new IllegalArgumentException("body must be {\"email\": \"...\"}");
            }
            email = new TesterEmail(text);
        } catch (IllegalArgumentException e) {
            return ProblemDetailsHandler.problem(request, HttpStatus.BAD_REQUEST, "INVALID_EMAIL",
                "Enter a valid email address");
        }
        signUpTester.signUp(email);
        return ResponseEntity.noContent().build();
    }
}
