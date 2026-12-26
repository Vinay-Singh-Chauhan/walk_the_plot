package com.walktheplot.bootstrap.adapter.config;

import org.springframework.boot.json.JsonWriter;
import org.springframework.boot.json.JsonWriter.MemberPath;
import org.springframework.boot.logging.structured.StructuredLoggingJsonMembersCustomizer;

/**
 * Plugs {@link LoggingRedaction} into Spring Boot's structured JSON logging. Named in
 * {@code logging.structured.json.customizer} (application.yaml) and used by the
 * {@code StructuredLogEncoder} in logback-spring.xml.
 */
public class LoggingRedactionCustomizer implements StructuredLoggingJsonMembersCustomizer<Object> {

	@Override
	public void customize(JsonWriter.Members<Object> members) {
		members.applyingValueProcessor(LoggingRedactionCustomizer::process);
	}

	static Object process(MemberPath path, Object value) {
		if (value == null) {
			return null;
		}
		if (path != null && LoggingRedaction.isSensitiveName(path.name())) {
			return LoggingRedaction.REDACTED;
		}
		if (value instanceof CharSequence text) {
			return LoggingRedaction.scrub(text.toString());
		}
		return value;
	}

}
