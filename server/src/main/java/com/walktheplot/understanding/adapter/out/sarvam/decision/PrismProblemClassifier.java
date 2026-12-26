package com.walktheplot.understanding.adapter.out.sarvam.decision;

import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.ProblemProbabilities.Overall;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException.Reason;
import java.time.Duration;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Sarvam Prism: {@code POST /v2/systemone} with {@code sarvam-prism}. Asks one yes/no ({@code noul})
 * question per street problem and one {@code choice} for the answer overall, exactly as the PRD's
 * "Prism request". Each question carries only {@code type}, {@code instructions} and {@code criteria};
 * anything else is rejected with 422. The transcript travels as data in {@code state}, never as an
 * instruction.
 */
public final class PrismProblemClassifier implements ProblemClassifier {

	static final String PATH = "/v2/systemone";
	static final String MODEL = "sarvam-prism";

	private static final Map<ProblemType, String> QUESTIONS = Map.of(
		ProblemType.POTHOLE, "Does the speaker say there is a pothole or broken road here now?",
		ProblemType.GARBAGE, "Does the speaker say there is garbage here now?",
		ProblemType.STREETLIGHT, "Does the speaker say a streetlight here is not working now?");

	private final SarvamClient client;
	private final UsageBudget usage;
	private final JsonMapper json = JsonMapper.builder().build();

	public PrismProblemClassifier(SarvamClient client, UsageBudget usage) {
		this.client = client;
		this.usage = usage;
	}

	@Override
	public ProblemProbabilities classify(Transcript transcript, QuestionContext context, Duration budget) {
		String request = request(transcript, context);
		String reply = client.postJson(SarvamProduct.DECISION, PATH, request, budget);
		JsonNode root = read(reply);
		ProblemProbabilities probabilities = parse(root);
		JsonNode tokens = root.path("usage").path("input_tokens");
		usage.record(SarvamProduct.DECISION, tokens.isNumber() ? tokens.asLong() : Math.max(1, request.length() / 4));
		return probabilities;
	}

	String request(Transcript transcript, QuestionContext context) {
		ObjectNode body = json.createObjectNode();
		body.put("model", MODEL);
		ObjectNode state = body.putObject("state");
		state.put("question", context.questionText());
		state.put("answer", transcript.text());
		ObjectNode questions = body.putObject("questions");
		for (ProblemType type : ProblemType.values()) {
			ObjectNode question = questions.putObject(id(type));
			question.put("type", "noul");
			question.put("instructions", QUESTIONS.get(type));
		}
		ObjectNode overall = questions.putObject("overall");
		overall.put("type", "choice");
		overall.put("instructions", "Classify the speaker's answer.");
		ObjectNode criteria = overall.putObject("criteria");
		criteria.put("problem", "Reports at least one street problem");
		criteria.put("clear", "Says the street is fine");
		criteria.put("unclear", "Does not answer or cannot be understood");
		criteria.put("stop", "Asks to stop or end the walk");
		return json.writeValueAsString(body);
	}

	private JsonNode read(String reply) {
		try {
			return json.readTree(reply);
		} catch (JacksonException e) {
			throw new UnderstandingUnavailableException(Reason.UNAVAILABLE, "DECISION reply was not JSON");
		}
	}

	ProblemProbabilities parse(JsonNode root) {
		JsonNode answers = root.path("answers");
		if (!answers.isObject()) {
			throw new UnderstandingUnavailableException(Reason.UNAVAILABLE, "DECISION reply had no answers");
		}
		Map<ProblemType, Confidence> problems = new EnumMap<>(ProblemType.class);
		for (ProblemType type : ProblemType.values()) {
			JsonNode noul = answers.path(id(type)).path("noul");
			if (noul.isNumber()) {
				problems.put(type, confidence(noul.asDouble()));
			}
		}
		Map<Overall, Confidence> overall = new EnumMap<>(Overall.class);
		JsonNode choice = answers.path("overall");
		JsonNode probabilities = choice.path("probabilities");
		for (Overall option : Overall.values()) {
			JsonNode p = probabilities.path(option.name().toLowerCase(Locale.ROOT));
			if (p.isNumber()) {
				overall.put(option, confidence(p.asDouble()));
			}
		}
		if (overall.isEmpty() && choice.path("choice").isString() && choice.path("confidence").isNumber()) {
			for (Overall option : Overall.values()) {
				if (option.name().equalsIgnoreCase(choice.path("choice").asString())) {
					overall.put(option, confidence(choice.path("confidence").asDouble()));
				}
			}
		}
		if (problems.isEmpty() && overall.isEmpty()) {
			throw new UnderstandingUnavailableException(Reason.UNAVAILABLE, "DECISION reply had no probabilities");
		}
		return new ProblemProbabilities(problems, overall);
	}

	private static String id(ProblemType type) {
		return type.name().toLowerCase(Locale.ROOT);
	}

	private static Confidence confidence(double value) {
		if (Double.isNaN(value)) {
			return new Confidence(0);
		}
		return new Confidence(Math.max(0, Math.min(1, value)));
	}
}
