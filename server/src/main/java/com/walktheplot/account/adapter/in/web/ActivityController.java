package com.walktheplot.account.adapter.in.web;

import static com.walktheplot.account.adapter.in.web.AccountController.TOKEN_HEADER;

import com.walktheplot.account.application.port.in.ManageActivity;
import com.walktheplot.account.domain.ActivitySummary;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.DeviceId;
import com.walktheplot.account.domain.WalkDay;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Daily records and solved cases. Bodies are read strictly: an unknown field is refused, not ignored. */
@RestController
@RequestMapping("/api/v1/me")
public class ActivityController {

    private static final Pattern DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");
    private static final Pattern UUID_TEXT =
        Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private static final Set<String> DAY_FIELDS =
        Set.of("date", "steps", "activeSeconds", "walks", "casesSolved", "longestWalkSeconds");
    private static final int MAX_CASES = 200;

    private final ManageActivity activity;

    public ActivityController(ManageActivity activity) {
        this.activity = activity;
    }

    record DayJson(String date, long steps, int activeSeconds, int walks, int casesSolved, int longestWalkSeconds) {
        static DayJson of(WalkDay day) {
            return new DayJson(day.date().toString(), day.steps(), day.activeSeconds(), day.walks(), day.casesSolved(),
                day.longestWalkSeconds());
        }
    }

    record DaysJson(List<DayJson> days) {
        static DaysJson of(List<WalkDay> days) {
            return new DaysJson(days.stream().map(DayJson::of).toList());
        }
    }

    record BestDayJson(String date, long steps) {
    }

    record BestsJson(BestDayJson bestDay, int longestWalkSeconds, int bestStreak) {
    }

    record SummaryJson(DayJson today, int currentStreak, ActivitySummary.Totals totals, ActivitySummary.Totals week,
                       BestsJson bests) {
        static SummaryJson of(ActivitySummary summary) {
            return new SummaryJson(summary.today().map(DayJson::of).orElse(null), summary.currentStreak(),
                summary.totals(), summary.week(),
                new BestsJson(summary.bestDay().map(best -> new BestDayJson(best.date().toString(), best.steps()))
                    .orElse(null), summary.longestWalkSeconds(), summary.bestStreak()));
        }
    }

    record ProgressJson(List<String> solvedCases) {
        static ProgressJson of(Set<CaseId> cases) {
            return new ProgressJson(cases.stream().map(CaseId::value).toList());
        }
    }

    @GetMapping("/days")
    public ResponseEntity<DaysJson> days(@RequestHeader(name = TOKEN_HEADER, required = false) String token,
                                         @RequestParam("from") String from, @RequestParam("to") String to) {
        return priv(DaysJson.of(activity.days(token, date(from), date(to))));
    }

    @PutMapping(path = "/days", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<DaysJson> saveDays(@RequestHeader(name = TOKEN_HEADER, required = false) String token,
                                             @RequestBody Map<String, Object> body) {
        if (!body.keySet().equals(Set.of("deviceId", "days")) || !(body.get("deviceId") instanceof String device)
            || !UUID_TEXT.matcher(device).matches() || !(body.get("days") instanceof List<?> days)) {
            throw new IllegalArgumentException("body must hold deviceId and days");
        }
        return priv(DaysJson.of(activity.saveDays(token, new DeviceId(UUID.fromString(device)),
            days.stream().map(ActivityController::day).toList())));
    }

    @GetMapping("/summary")
    public ResponseEntity<SummaryJson> summary(@RequestHeader(name = TOKEN_HEADER, required = false) String token,
                                               @RequestParam("today") String today) {
        return priv(SummaryJson.of(activity.summary(token, date(today))));
    }

    @GetMapping("/progress")
    public ResponseEntity<ProgressJson> progress(@RequestHeader(name = TOKEN_HEADER, required = false) String token) {
        return priv(ProgressJson.of(activity.solvedCases(token)));
    }

    @PutMapping(path = "/progress", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ProgressJson> addProgress(@RequestHeader(name = TOKEN_HEADER, required = false) String token,
                                                    @RequestBody Map<String, Object> body) {
        if (body.size() != 1 || !(body.get("solvedCases") instanceof List<?> given) || given.size() > MAX_CASES) {
            throw new IllegalArgumentException("body must hold solvedCases");
        }
        Set<CaseId> cases = new HashSet<>();
        for (Object id : given) {
            if (!(id instanceof String text) || !cases.add(new CaseId(text))) {
                throw new IllegalArgumentException("solvedCases must be different case IDs");
            }
        }
        return priv(ProgressJson.of(activity.addSolvedCases(token, cases)));
    }

    private static WalkDay day(Object given) {
        if (!(given instanceof Map<?, ?> day) || !day.keySet().equals(DAY_FIELDS)
            || !(day.get("date") instanceof String date)) {
            throw new IllegalArgumentException("a day must hold exactly the fields of the contract");
        }
        return WalkDay.fromDevice(date(date), count(day, "steps"), count(day, "activeSeconds"), count(day, "walks"),
            count(day, "casesSolved"), count(day, "longestWalkSeconds"));
    }

    private static int count(Map<?, ?> day, String field) {
        if (day.get(field) instanceof Integer number) {
            return number;
        }
        throw new IllegalArgumentException("a count must be a whole number");
    }

    private static LocalDate date(String text) {
        if (!DATE.matcher(text).matches()) {
            throw new IllegalArgumentException("a date must be YYYY-MM-DD");
        }
        try {
            return LocalDate.parse(text);
        } catch (DateTimeException e) {
            throw new IllegalArgumentException("no such date", e);
        }
    }

    private static <T> ResponseEntity<T> priv(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_JSON).body(body);
    }
}
