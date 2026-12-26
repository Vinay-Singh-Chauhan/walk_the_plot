package com.walktheplot.understanding.adapter.out.sarvam.support;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** A small multipart/form-data body builder for the JDK HttpClient. Holds audio in memory only. */
public final class MultipartBody {

	private final String boundary = "wtp-" + UUID.randomUUID();
	private final ByteArrayOutputStream out = new ByteArrayOutputStream();

	public MultipartBody field(String name, String value) {
		write("--" + boundary + "\r\n");
		write("Content-Disposition: form-data; name=\"" + safe(name) + "\"\r\n");
		write("Content-Type: text/plain; charset=UTF-8\r\n\r\n");
		write(value);
		write("\r\n");
		return this;
	}

	public MultipartBody file(String name, String filename, String contentType, byte[] bytes) {
		write("--" + boundary + "\r\n");
		write("Content-Disposition: form-data; name=\"" + safe(name) + "\"; filename=\"" + safe(filename) + "\"\r\n");
		write("Content-Type: " + safe(contentType) + "\r\n\r\n");
		out.writeBytes(bytes);
		write("\r\n");
		return this;
	}

	public String contentType() {
		return "multipart/form-data; boundary=" + boundary;
	}

	public byte[] toBytes() {
		ByteArrayOutputStream copy = new ByteArrayOutputStream(out.size() + boundary.length() + 8);
		copy.writeBytes(out.toByteArray());
		copy.writeBytes(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		return copy.toByteArray();
	}

	private void write(String text) {
		out.writeBytes(text.getBytes(StandardCharsets.UTF_8));
	}

	private static String safe(String header) {
		return header.replaceAll("[\"\\r\\n]", "_");
	}
}
