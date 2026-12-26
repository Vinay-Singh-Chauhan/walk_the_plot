package com.walktheplot.understanding.adapter.out.fake;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.domain.AudioClip;
import java.time.Duration;
import java.util.List;

/**
 * Offline stand-in for Saaras (wtp.sarvam.mode=fake, or no key). Deterministic: the transcript is
 * picked by the clip's size from a configured list, so the same clip always says the same thing.
 */
public final class FakeSpeechToText implements SpeechToText {

	public static final List<String> DEFAULT_TRANSCRIPTS = List.of(
		"bada gadda hai, light bhi band hai",
		"yahan kachra pada hai",
		"light band hai",
		"sab theek hai");

	private final List<String> transcripts;

	public FakeSpeechToText(List<String> transcripts) {
		this.transcripts = transcripts == null || transcripts.isEmpty() ? DEFAULT_TRANSCRIPTS : List.copyOf(transcripts);
	}

	@Override
	public Transcript transcribe(AudioClip clip, Language language, Duration budget) {
		int size = clip.bytes().length;
		return new Transcript(transcripts.get(size % transcripts.size()));
	}
}
