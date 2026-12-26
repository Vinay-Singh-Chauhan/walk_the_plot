package com.walktheplot.understanding.domain;

/**
 * Estimates how many seconds a clip lasts, for spend records only. WAV headers give the exact
 * answer; for compressed audio (webm/opus, m4a) we assume about 48 kbit/s, which errs on the side of
 * recording more spend than was used. Always 1 to 30 seconds, the Saaras REST limit.
 */
public final class AudioDuration {

	static final int COMPRESSED_BYTES_PER_SECOND = 6_000;
	static final int MAX_SECONDS = 30;

	private AudioDuration() {
	}

	public static long estimateSeconds(AudioClip clip) {
		byte[] bytes = clip.bytes();
		long seconds;
		int byteRate = wavByteRate(bytes);
		if (byteRate > 0) {
			seconds = ceilDiv(Math.max(0, bytes.length - 44), byteRate);
		} else {
			seconds = ceilDiv(bytes.length, COMPRESSED_BYTES_PER_SECOND);
		}
		return Math.max(1, Math.min(MAX_SECONDS, seconds));
	}

	private static int wavByteRate(byte[] b) {
		if (b.length < 44 || b[0] != 'R' || b[1] != 'I' || b[2] != 'F' || b[3] != 'F'
			|| b[8] != 'W' || b[9] != 'A' || b[10] != 'V' || b[11] != 'E') {
			return 0;
		}
		return (b[28] & 0xff) | (b[29] & 0xff) << 8 | (b[30] & 0xff) << 16 | (b[31] & 0xff) << 24;
	}

	private static long ceilDiv(long a, long b) {
		return (a + b - 1) / b;
	}
}
