package com.walktheplot.understanding.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import org.junit.jupiter.api.Test;

class AudioDurationTests {

	static byte[] wav(int byteRate, int dataBytes) {
		ByteBuffer b = ByteBuffer.allocate(44 + dataBytes).order(ByteOrder.LITTLE_ENDIAN);
		b.put("RIFF".getBytes()).putInt(36 + dataBytes).put("WAVE".getBytes());
		b.put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1).putInt(byteRate / 2)
			.putInt(byteRate).putShort((short) 2).putShort((short) 16);
		b.put("data".getBytes()).putInt(dataBytes);
		return b.array();
	}

	@Test
	void readsWavLengthFromTheHeader() {
		assertThat(AudioDuration.estimateSeconds(new AudioClip(wav(32_000, 32_000 * 4 + 10), "audio/wav"))).isEqualTo(5);
	}

	@Test
	void estimatesCompressedAudioFromItsSize() {
		assertThat(AudioDuration.estimateSeconds(new AudioClip(new byte[12_000], "audio/webm"))).isEqualTo(2);
		assertThat(AudioDuration.estimateSeconds(new AudioClip(new byte[1], "audio/webm"))).isEqualTo(1);
		assertThat(AudioDuration.estimateSeconds(new AudioClip(new byte[AudioClip.MAX_BYTES], "audio/webm"))).isEqualTo(30);
	}

	@Test
	void aBrokenWavHeaderFallsBackToSize() {
		byte[] almost = wav(32_000, 100);
		almost[8] = 'X';
		assertThat(AudioDuration.estimateSeconds(new AudioClip(almost, "audio/wav"))).isEqualTo(1);
		byte[] zeroRate = wav(0, 100);
		assertThat(AudioDuration.estimateSeconds(new AudioClip(zeroRate, "audio/wav"))).isEqualTo(1);
	}
}
