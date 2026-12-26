package com.walktheplot.understanding.adapter.out.sarvam;

import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamResilience;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.net.URI;
import java.time.Duration;
import java.util.Base64;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Helpers for tests that call the real Sarvam API. They run only with {@code -Plive} (system property wtp.live=true) and a key in the
 * environment (SARVAM_API_KEY, loaded from the gitignored .env); the key is never printed.
 */
public final class LiveSarvam {

	private LiveSarvam() {
	}

	public static SarvamProperties properties() {
		String base = System.getenv().getOrDefault("SARVAM_BASE_URL", "");
		return SarvamProperties.defaults(base.isBlank() ? null : URI.create(base), System.getenv("SARVAM_API_KEY"));
	}

	public static SarvamClient client() {
		SarvamProperties properties = properties();
		return new SarvamClient(properties, new SarvamResilience(properties));
	}

	/** A client whose Prism calls may take longer than production's 1 s, for accuracy runs. */
	public static SarvamClient clientWithDecisionTimeout(Duration timeout) {
		SarvamProperties base = properties();
		SarvamProperties properties = new SarvamProperties(base.baseUrl(), base.apiKey(), null, null, null, null,
			new SarvamProperties.Product(timeout, null), null, null, null);
		return new SarvamClient(properties, new SarvamResilience(properties));
	}

	/** One short spoken answer, made once with Bulbul (16 kHz WAV), so no recording is committed. */
	public static AudioClip spokenClip(SarvamClient client, String text) {
		JsonMapper json = JsonMapper.builder().build();
		ObjectNode request = json.createObjectNode();
		request.put("text", text);
		request.put("language_code", "hi-IN");
		request.put("model", "bulbul:v4-flash");
		request.put("speech_sample_rate", 16000);
		request.put("output_audio_codec", "wav");
		String reply = client.postJson(SarvamProduct.TEXT_TO_SPEECH, "/text-to-speech", json.writeValueAsString(request),
			Duration.ofSeconds(3));
		String audio = json.readTree(reply).path("audios").path(0).asString();
		return new AudioClip(Base64.getDecoder().decode(audio), "audio/wav");
	}
}
