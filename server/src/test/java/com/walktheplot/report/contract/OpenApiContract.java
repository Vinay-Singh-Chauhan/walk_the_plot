package com.walktheplot.report.contract;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.networknt.schema.JsonSchema;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SchemaValidatorsConfig;
import com.networknt.schema.SpecVersion;
import com.networknt.schema.ValidationMessage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.yaml.snakeyaml.Yaml;

/**
 * Validates JSON bodies against a schema in contracts/openapi.yaml (OpenAPI 3.1, so plain JSON
 * Schema 2020-12), with formats such as uuid, date and date-time asserted.
 */
public final class OpenApiContract {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Map<String, JsonSchema> SCHEMAS = new ConcurrentHashMap<>();
    private static volatile JsonNode components;

    private OpenApiContract() {
    }

    /** Throws AssertionError listing every violation when {@code body} does not match the schema. */
    public static void assertMatches(String schemaName, String body) {
        Set<ValidationMessage> errors;
        try {
            errors = schema(schemaName).validate(JSON.readTree(body));
        } catch (IOException e) {
            throw new AssertionError("response is not JSON", e);
        }
        if (!errors.isEmpty()) {
            throw new AssertionError("response does not match " + schemaName + ": "
                + errors.stream().map(ValidationMessage::getMessage).collect(Collectors.joining("; ")));
        }
    }

    private static JsonSchema schema(String name) {
        return SCHEMAS.computeIfAbsent(name, key -> {
            ObjectNode root = JSON.createObjectNode();
            root.put("$schema", "https://json-schema.org/draft/2020-12/schema");
            root.put("$ref", "#/components/schemas/" + key);
            root.set("components", components());
            if (components().path("schemas").path(key).isMissingNode()) {
                throw new IllegalArgumentException("no schema " + key + " in openapi.yaml");
            }
            var config = SchemaValidatorsConfig.builder().formatAssertionsEnabled(true).build();
            return JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V202012).getSchema(root, config);
        });
    }

    private static JsonNode components() {
        if (components == null) {
            Path file = locate();
            try {
                Object yaml = new Yaml().load(Files.readString(file));
                components = JSON.valueToTree(yaml).path("components");
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
        return components;
    }

    private static Path locate() {
        for (Path candidate : new Path[] {Path.of("../contracts/openapi.yaml"), Path.of("contracts/openapi.yaml")}) {
            if (Files.isRegularFile(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("contracts/openapi.yaml not found from " + Path.of("").toAbsolutePath());
    }
}
