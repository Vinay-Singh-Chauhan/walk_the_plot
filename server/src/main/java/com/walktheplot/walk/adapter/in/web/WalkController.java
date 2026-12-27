package com.walktheplot.walk.adapter.in.web;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.AnswerResultResponse;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.FinishRequest;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.StartWalkRequest;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.SummaryResponse;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.TapAnswerRequest;
import com.walktheplot.walk.adapter.in.web.WalkApiModels.WalkStartResponse;
import com.walktheplot.walk.application.AnswerResult;
import com.walktheplot.walk.application.FinishWalk;
import com.walktheplot.walk.application.GetEchoAudio;
import com.walktheplot.walk.application.GetWalkSummary;
import com.walktheplot.walk.application.StartWalk;
import com.walktheplot.walk.application.SubmitTapAnswer;
import com.walktheplot.walk.application.SubmitVoiceAnswer;
import com.walktheplot.walk.application.WalkAccess;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import com.walktheplot.walk.domain.CaseId;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * The walk endpoints of contracts/openapi.yaml. Translates HTTP only: every private call checks X-Walk-Token
 * first (401 for a missing, wrong or expired token, or an unknown walk), then validates input, then runs a
 * use case. Audio stays in memory; nothing here logs audio, transcripts, locations or tokens.
 */
@RestController
@RequestMapping("/api/v1/walks")
public class WalkController {
    static final String TOKEN_HEADER = "X-Walk-Token";
    private static final CacheControl NO_STORE = CacheControl.noStore();

    private final StartWalk startWalk;
    private final SubmitVoiceAnswer submitVoiceAnswer;
    private final SubmitTapAnswer submitTapAnswer;
    private final FinishWalk finishWalk;
    private final GetWalkSummary getWalkSummary;
    private final GetEchoAudio getEchoAudio;
    private final VerifyWalkToken verifyWalkToken;

    public WalkController(StartWalk startWalk, SubmitVoiceAnswer submitVoiceAnswer, SubmitTapAnswer submitTapAnswer,
                          FinishWalk finishWalk, GetWalkSummary getWalkSummary, GetEchoAudio getEchoAudio,
                          VerifyWalkToken verifyWalkToken) {
        this.startWalk = startWalk;
        this.submitVoiceAnswer = submitVoiceAnswer;
        this.submitTapAnswer = submitTapAnswer;
        this.finishWalk = finishWalk;
        this.getWalkSummary = getWalkSummary;
        this.getEchoAudio = getEchoAudio;
        this.verifyWalkToken = verifyWalkToken;
    }

    @PostMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WalkStartResponse> start(@RequestBody(required = false) StartWalkRequest body) {
        boolean demo = body != null && Boolean.TRUE.equals(body.demo());
        Optional<Language> language = Optional.ofNullable(body == null ? null : body.language())
            .map(WalkController::language);
        Optional<CaseId> caseId = Optional.ofNullable(body == null ? null : body.caseId()).map(WalkController::caseId);
        StartWalk.StartedWalk walk = startWalk.handle(new StartWalk.Command(demo, language, caseId));
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(NO_STORE).body(WalkStartResponse.of(walk));
    }

    @PostMapping(path = "/{id}/answers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AnswerResultResponse> voiceAnswer(
            @PathVariable("id") String id,
            @RequestHeader(value = TOKEN_HEADER, required = false) String token,
            @RequestPart(value = "audio", required = false) MultipartFile audio,
            @RequestParam(value = "clientAnswerId", required = false) String clientAnswerId,
            @RequestParam(value = "beatId", required = false) String beatId,
            @RequestParam(value = "lat", required = false) String lat,
            @RequestParam(value = "lng", required = false) String lng,
            @RequestParam(value = "accuracyM", required = false) String accuracyM) {
        WalkId walkId = authorize(id, token);
        AudioClip clip = audioClip(audio);
        var command = new SubmitVoiceAnswer.Command(walkId, token, clientAnswerId(clientAnswerId), beatId(beatId),
            clip, point(number(lat, "lat"), number(lng, "lng"), number(accuracyM, "accuracyM")));
        AnswerResult result = submitVoiceAnswer.handle(command);
        return answer(walkId.toString(), result);
    }

    @PostMapping(path = "/{id}/answers/tap", consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AnswerResultResponse> tapAnswer(
            @PathVariable("id") String id,
            @RequestHeader(value = TOKEN_HEADER, required = false) String token,
            @RequestBody(required = false) TapAnswerRequest body) {
        WalkId walkId = authorize(id, token);
        if (body == null) {
            throw WalkRequestException.badRequest("BODY_MISSING", "The tapped answer is missing");
        }
        var command = new SubmitTapAnswer.Command(walkId, token, clientAnswerId(body.clientAnswerId()),
            beatId(body.beatId()), choice(body.choice()), point(body.lat(), body.lng(), body.accuracyM()));
        return answer(walkId.toString(), submitTapAnswer.handle(command));
    }

    @GetMapping(path = "/{id}/answers/{answerId}/echo")
    public ResponseEntity<byte[]> echo(@PathVariable("id") String id, @PathVariable("answerId") String answerId,
                                       @RequestHeader(value = TOKEN_HEADER, required = false) String token) {
        WalkId walkId = walkId(id);
        Optional<byte[]> mp3 = getEchoAudio.handle(walkId, token, answerId(answerId));
        return mp3.map(bytes -> ResponseEntity.ok().cacheControl(NO_STORE).contentType(MediaType.valueOf("audio/mpeg"))
                .body(bytes))
            .orElseGet(() -> ResponseEntity.noContent().cacheControl(NO_STORE).build());
    }

    @PostMapping(path = "/{id}/finish", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<SummaryResponse> finish(@PathVariable("id") String id,
                                                  @RequestHeader(value = TOKEN_HEADER, required = false) String token,
                                                  @RequestBody(required = false) FinishRequest body) {
        WalkId walkId = authorize(id, token);
        if (body == null || body.steps() == null || body.activeSeconds() == null) {
            throw WalkRequestException.badRequest("FINISH_FIELDS_MISSING", "Steps and active time are required");
        }
        int steps = count(body.steps(), "STEPS_INVALID");
        int activeSeconds = count(body.activeSeconds(), "ACTIVE_SECONDS_INVALID");
        var summary = finishWalk.handle(new FinishWalk.Command(walkId, token, new StepCount(steps), activeSeconds));
        return ResponseEntity.ok().cacheControl(NO_STORE).body(SummaryResponse.of(summary));
    }

    @GetMapping(path = "/{id}/summary", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<SummaryResponse> summary(@PathVariable("id") String id,
                                                   @RequestHeader(value = TOKEN_HEADER, required = false) String token) {
        var summary = getWalkSummary.handle(walkId(id), token);
        return ResponseEntity.ok().cacheControl(NO_STORE).body(SummaryResponse.of(summary));
    }

    // ---------- Input checks ----------

    private WalkId authorize(String id, String token) {
        WalkId walkId = walkId(id);
        if (!verifyWalkToken.owns(walkId, token)) {
            throw new WalkAccess.WalkAccessDeniedException();
        }
        return walkId;
    }

    /** A malformed walk ID is treated like an unknown walk: 401, so IDs reveal nothing. */
    private static WalkId walkId(String id) {
        UUID uuid = uuid(id);
        if (uuid == null) {
            throw new WalkAccess.WalkAccessDeniedException();
        }
        return new WalkId(uuid);
    }

    /** A malformed answer ID is simply not one of the walk's answers. */
    private static AnswerId answerId(String id) {
        UUID uuid = uuid(id);
        return uuid == null ? null : new AnswerId(uuid);
    }

    private static Language language(String tag) {
        try {
            return new Language(tag);
        } catch (RuntimeException e) {
            throw WalkRequestException.badRequest("LANGUAGE_INVALID", "language must look like hi-IN");
        }
    }

    private static CaseId caseId(String value) {
        try {
            return new CaseId(value);
        } catch (RuntimeException e) {
            throw WalkRequestException.badRequest("CASE_INVALID", "case must look like ulti-ghadi");
        }
    }

    private static ClientAnswerId clientAnswerId(String value) {
        UUID uuid = uuid(value);
        if (uuid == null) {
            throw WalkRequestException.badRequest("CLIENT_ANSWER_ID_INVALID", "clientAnswerId must be a UUID");
        }
        return new ClientAnswerId(uuid);
    }

    private static BeatId beatId(String value) {
        try {
            return new BeatId(value);
        } catch (RuntimeException e) {
            throw WalkRequestException.badRequest("BEAT_ID_INVALID", "beatId is missing or malformed");
        }
    }

    private static ClueKey choice(String value) {
        try {
            return ClueKey.valueOf(value);
        } catch (RuntimeException e) {
            throw WalkRequestException.badRequest("CHOICE_INVALID",
                "choice must be POTHOLE, GARBAGE, STREETLIGHT or CLEAR");
        }
    }

    private static Double number(String value, String field) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            double parsed = Double.parseDouble(value.strip());
            if (!Double.isFinite(parsed)) {
                throw new NumberFormatException();
            }
            return parsed;
        } catch (NumberFormatException e) {
            throw WalkRequestException.badRequest("LOCATION_INVALID", field + " must be a number");
        }
    }

    /** Both lat and lng, or neither. accuracyM alone is ignored. */
    private static GeoPoint point(Double lat, Double lng, Double accuracyM) {
        if (lat == null && lng == null) {
            return null;
        }
        if (lat == null || lng == null) {
            throw WalkRequestException.badRequest("LOCATION_INVALID", "Send both lat and lng, or neither");
        }
        try {
            return new GeoPoint(lat, lng, accuracyM == null ? null : accuracyM.floatValue());
        } catch (IllegalArgumentException e) {
            throw WalkRequestException.badRequest("LOCATION_INVALID", "The location is out of range");
        }
    }

    private static int count(long value, String code) {
        if (value < 0 || value > Integer.MAX_VALUE) {
            throw WalkRequestException.badRequest(code, "Steps and active time must be zero or more");
        }
        return (int) value;
    }

    private static AudioClip audioClip(MultipartFile audio) {
        if (audio == null || audio.isEmpty()) {
            throw WalkRequestException.badRequest("AUDIO_MISSING", "The recording is missing");
        }
        if (audio.getSize() > AudioClip.MAX_BYTES) {
            throw WalkRequestException.audioTooLarge();
        }
        byte[] bytes;
        try {
            bytes = audio.getBytes();
        } catch (IOException e) {
            throw WalkRequestException.badRequest("AUDIO_UNREADABLE", "The recording could not be read");
        }
        if (bytes.length > AudioClip.MAX_BYTES) {
            throw WalkRequestException.audioTooLarge();
        }
        String type = AudioSniffer.sniff(bytes).orElseThrow(WalkRequestException::unsupportedAudio);
        return new AudioClip(bytes, type);
    }

    private static UUID uuid(String value) {
        if (value == null || value.length() != 36) {
            return null;
        }
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static ResponseEntity<AnswerResultResponse> answer(String walkId, AnswerResult result) {
        return ResponseEntity.ok().cacheControl(NO_STORE).body(AnswerResultResponse.of(walkId, result));
    }
}
