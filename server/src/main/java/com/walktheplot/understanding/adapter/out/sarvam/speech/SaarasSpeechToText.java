package com.walktheplot.understanding.adapter.out.sarvam.speech;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.support.MultipartBody;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.AudioDuration;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException.Reason;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Saaras speech to text: {@code POST /speech-to-text}, multipart, {@code saaras:v4} in {@code codemix}
 * mode, with street keyterms for the walk's language. Never logs the audio or the transcript.
 */
public final class SaarasSpeechToText implements SpeechToText {

	static final String PATH = "/speech-to-text";

	/** Language codes Saaras accepts (docs.sarvam.ai, speech-to-text). Anything else is sent as unknown. */
	static final Set<String> SUPPORTED = Set.of(
		"hi-IN", "bn-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN", "en-IN", "gu-IN",
		"as-IN", "ur-IN", "ne-IN", "kok-IN", "ks-IN", "sd-IN", "sa-IN", "sat-IN", "mni-IN", "brx-IN",
		"mai-IN", "doi-IN");

	private final SarvamClient client;
	private final SaarasProperties settings;
	private final Keyterms keyterms;
	private final UsageBudget usage;
	private final JsonMapper json = JsonMapper.builder().build();

	public SaarasSpeechToText(SarvamClient client, SaarasProperties settings, Keyterms keyterms, UsageBudget usage) {
		this.client = client;
		this.settings = settings;
		this.keyterms = keyterms;
		this.usage = usage;
	}

	@Override
	public Transcript transcribe(AudioClip clip, Language language, Duration budget) {
		String reply = client.postMultipart(SarvamProduct.SPEECH_TO_TEXT, PATH, request(clip, language), budget);
		Transcript transcript = parse(reply);
		usage.record(SarvamProduct.SPEECH_TO_TEXT, AudioDuration.estimateSeconds(clip));
		return transcript;
	}

	MultipartBody request(AudioClip clip, Language language) {
		String mediaType = mediaType(clip.contentType());
		MultipartBody body = new MultipartBody()
			.file("file", "answer" + extension(mediaType), mediaType, clip.bytes())
			.field("model", settings.model())
			.field("mode", settings.mode())
			.field("language_code", languageCode(language));
		List<String> terms = keyterms.forLanguage(language);
		if (!terms.isEmpty() && settings.model().startsWith("saaras:v4")) {
			body.field("keyterms", json.writeValueAsString(terms));
		}
		return body;
	}

	String languageCode(Language language) {
		if (settings.language() == SaarasProperties.LanguageChoice.AUTO || !SUPPORTED.contains(language.tag())) {
			return "unknown";
		}
		return language.tag();
	}

	private Transcript parse(String reply) {
		try {
			JsonNode transcript = json.readTree(reply).path("transcript");
			if (!transcript.isString()) {
				throw new UnderstandingUnavailableException(Reason.UNAVAILABLE, "SPEECH_TO_TEXT reply had no transcript");
			}
			return new Transcript(transcript.asString());
		} catch (JacksonException e) {
			throw new UnderstandingUnavailableException(Reason.UNAVAILABLE, "SPEECH_TO_TEXT reply was not JSON");
		}
	}

	static String mediaType(String contentType) {
		String base = contentType.split(";", 2)[0].strip().toLowerCase(Locale.ROOT);
		return base.isEmpty() ? "application/octet-stream" : base;
	}

	static String extension(String mediaType) {
		return switch (mediaType) {
			case "audio/webm", "video/webm" -> ".webm";
			case "audio/ogg", "audio/opus" -> ".ogg";
			case "audio/mp4", "audio/m4a", "audio/x-m4a", "video/mp4" -> ".m4a";
			case "audio/aac" -> ".aac";
			case "audio/mpeg", "audio/mp3" -> ".mp3";
			case "audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave" -> ".wav";
			case "audio/flac", "audio/x-flac" -> ".flac";
			case "audio/amr" -> ".amr";
			default -> "";
		};
	}
}
