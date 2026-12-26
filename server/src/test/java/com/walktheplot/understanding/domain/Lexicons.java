package com.walktheplot.understanding.domain;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Properties;

/** Loads the shipped word lists for tests, the same way the adapter does. */
public final class Lexicons {

	private Lexicons() {
	}

	public static KeywordLexicon load(String tag) {
		String path = "understanding/keywords/" + tag + ".properties";
		try (InputStream in = Lexicons.class.getClassLoader().getResourceAsStream(path)) {
			if (in == null) {
				throw new IllegalStateException("missing " + path);
			}
			Properties properties = new Properties();
			properties.load(new InputStreamReader(in, StandardCharsets.UTF_8));
			Map<String, String> entries = new HashMap<>();
			properties.stringPropertyNames().forEach(name -> entries.put(name, properties.getProperty(name)));
			return KeywordLexicon.fromEntries(entries);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
