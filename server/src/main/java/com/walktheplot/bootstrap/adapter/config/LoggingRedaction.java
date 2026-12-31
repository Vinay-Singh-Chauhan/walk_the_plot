package com.walktheplot.bootstrap.adapter.config;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Scrubs private data out of log text before it is written. Applied to every JSON log member by
 * {@link LoggingRedactionCustomizer}, including the message and stack trace.
 *
 * <p>Never logged: walk and account tokens, Google ID tokens, Sarvam keys, passwords, email addresses, exact
 * latitude and longitude, transcripts and audio. Two layers: members whose <em>name</em> is sensitive are
 * replaced outright, and free text is scrubbed by pattern. Code should still never log these; this
 * is the safety net.
 */
public final class LoggingRedaction {

	public static final String REDACTED = "[REDACTED]";

	/** Member names (MDC keys, key-value pairs) whose value is always dropped. Lower case, no separators. */
	private static final Set<String> SENSITIVE_NAMES = Set.of("token", "walktoken", "xwalktoken", "accounttoken", "xaccounttoken", "idtoken", "sub", "googlesub", "authorization",
			"apikey", "apisubscriptionkey", "sarvamapikey", "password", "dbpassword", "secret", "key", "lat", "lng",
			"lon", "latitude", "longitude", "accuracym", "location", "geopoint", "transcript", "text", "audio",
			"code", "email", "handoffcode", "keystorepassword");

	private record Rule(Pattern pattern, String replacement) {
	}

	private static final String SEP = "(\"?\\s*[:=]\\s*\"?)";

	private static final List<Rule> RULES = List.of(
			// Sarvam keys and anything that looks like one.
			new Rule(Pattern.compile("sk_[A-Za-z0-9_\\-]{4,}"), "sk_" + REDACTED),
			// Authorization: Bearer <x>
			new Rule(Pattern.compile("(?i)(bearer)\\s+[A-Za-z0-9._~+/=\\-]+"), "$1 " + REDACTED),
			// header or field = value for secrets and tokens.
			new Rule(Pattern.compile("(?i)(x-walk-token|walk[_-]?token|api-subscription-key|api[_-]?key|authorization"
					+ "|password|passwd|secret|token)" + SEP + "[^\\s,;&\"'}\\]]+"), "$1$2" + REDACTED),
			// A signed token such as a Google ID token, wherever it turns up.
			new Rule(Pattern.compile("eyJ[A-Za-z0-9_\\-]+\\.[A-Za-z0-9_\\-]+(\\.[A-Za-z0-9_\\-]*)?"), REDACTED),
			// Email addresses (tester sign-ups), also inside database error text.
			new Rule(Pattern.compile("[A-Za-z0-9._%+\\-]{1,64}@[A-Za-z0-9.\\-]{1,253}\\.[A-Za-z]{2,24}"), REDACTED),
			// Coordinates as named fields.
			new Rule(Pattern.compile("(?i)\\b(lat|lng|lon|latitude|longitude|accuracyM)" + SEP + "-?\\d+(\\.\\d+)?"),
					"$1$2" + REDACTED),
			// A bare "12.97160, 77.59460" style pair (four or more decimals = street-level precision).
			new Rule(Pattern.compile("-?\\d{1,3}\\.\\d{4,}\\s*,\\s*-?\\d{1,3}\\.\\d{4,}"), REDACTED),
			// Transcript as a named field: quoted value, or the rest of the line up to a separator.
			new Rule(Pattern.compile("(?i)(transcript)(\"?\\s*[:=]\\s*)(\"(?:[^\"\\\\]|\\\\.)*\"|'[^']*'|[^,;}\\n]*)"),
					"$1$2" + REDACTED));

	private LoggingRedaction() {
	}

	/** True when a member with this name must never show its value. */
	public static boolean isSensitiveName(String name) {
		if (name == null) {
			return false;
		}
		String normalized = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
		return SENSITIVE_NAMES.contains(normalized);
	}

	/** Free text with secrets, coordinates and transcripts replaced. */
	public static String scrub(String text) {
		if (text == null || text.isEmpty()) {
			return text;
		}
		String result = text;
		for (Rule rule : RULES) {
			Matcher matcher = rule.pattern().matcher(result);
			if (matcher.find()) {
				result = matcher.replaceAll(rule.replacement());
			}
		}
		return result;
	}

}
