package com.walktheplot.contract;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.networknt.schema.JsonSchema;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SpecVersion;
import com.networknt.schema.ValidationMessage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

/**
 * Checks a real response against contracts/openapi.yaml: the status is declared for the operation, the
 * media type is declared for that status, and a JSON body validates against its schema (JSON Schema 2020-12,
 * as OpenAPI 3.1 uses). Shared by every module's contract tests.
 */
public final class OpenApiContract {
    private static final Path SPEC = locate();
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final JsonNode OPENAPI = read();
    private static final JsonSchemaFactory SCHEMAS = JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V202012);

    private OpenApiContract() {
    }

    /**
     * @param method       HTTP method, for example "post"
     * @param pathTemplate path as written in the contract, without the /api/v1 server prefix, e.g. /walks/{id}
     * @param status       the response status
     * @param contentType  the response Content-Type (may be null for an empty body)
     * @param body         the response body (may be empty)
     */
    public static void assertResponseMatches(String method, String pathTemplate, int status, String contentType,
                                             byte[] body) {
        JsonNode operation = OPENAPI.path("paths").path(pathTemplate).path(method.toLowerCase(Locale.ROOT));
        assertThat(operation.isMissingNode())
            .as("operation %s %s is in the contract", method, pathTemplate).isFalse();
        JsonNode response = resolve(operation.path("responses").path(String.valueOf(status)));
        assertThat(response.isMissingNode())
            .as("status %d is declared for %s %s", status, method, pathTemplate).isFalse();
        JsonNode content = response.path("content");
        if (content.isMissingNode() || content.isEmpty()) {
            assertThat(body == null ? 0 : body.length).as("%d has no body in the contract", status).isZero();
            return;
        }
        assertThat(contentType).as("Content-Type of %d %s %s", status, method, pathTemplate).isNotNull();
        String mediaType = contentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        JsonNode media = content.path(mediaType);
        assertThat(media.isMissingNode())
            .as("media type %s is declared for %d %s %s (declared: %s)", mediaType, status, method, pathTemplate,
                fieldNames(content))
            .isFalse();
        if (mediaType.endsWith("json")) {
            assertBodyMatches(media.path("schema"), body);
        }
    }

    /** Validates a JSON body against a named schema in components/schemas. */
    public static void assertMatchesSchema(String schemaName, byte[] body) {
        ObjectNode ref = JSON.createObjectNode().put("$ref", "#/components/schemas/" + schemaName);
        assertBodyMatches(ref, body);
    }

    private static void assertBodyMatches(JsonNode schemaNode, byte[] body) {
        ObjectNode document = JSON.createObjectNode();
        document.put("$schema", "https://json-schema.org/draft/2020-12/schema");
        document.setAll((ObjectNode) schemaNode.deepCopy());
        document.set("components", OPENAPI.path("components"));
        JsonSchema schema = SCHEMAS.getSchema(document);
        JsonNode value;
        try {
            value = JSON.readTree(body);
        } catch (IOException e) {
            throw new AssertionError("response body is not JSON", e);
        }
        Set<ValidationMessage> errors = schema.validate(value);
        assertThat(errors).as("body %s against %s", value, schemaNode).isEmpty();
    }

    private static JsonNode resolve(JsonNode node) {
        JsonNode current = node;
        while (current.has("$ref")) {
            String pointer = current.get("$ref").asText().substring(1);
            current = OPENAPI.at(pointer);
        }
        return current;
    }

    private static String fieldNames(JsonNode node) {
        StringBuilder names = new StringBuilder();
        for (Iterator<String> it = node.fieldNames(); it.hasNext(); ) {
            names.append(it.next()).append(' ');
        }
        return names.toString().trim();
    }

    private static Path locate() {
        for (Path candidate : new Path[] {Path.of("../contracts/openapi.yaml"), Path.of("contracts/openapi.yaml")}) {
            if (Files.isRegularFile(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("contracts/openapi.yaml not found from " + Path.of("").toAbsolutePath());
    }

    private static JsonNode read() {
        try {
            return new ObjectMapper(new YAMLFactory()).readTree(SPEC.toFile());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
