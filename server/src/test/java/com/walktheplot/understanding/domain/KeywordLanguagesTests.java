package com.walktheplot.understanding.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The same everyday answers in each language beyond Hindi and English, read without Prism. */
class KeywordLanguagesTests {

	@ParameterizedTest(name = "{0}")
	@CsvSource(delimiter = '|', textBlock = """
		bn-IN | সামনে বড় গর্ত আছে | আবর্জনা পড়ে আছে | লাইট জ্বলছে না | গর্ত নেই | সব ঠিক আছে | থামুন
		gu-IN | આગળ મોટો ખાડો છે | કચરો પડ્યો છે | લાઇટ બંધ છે | ખાડો નથી | બધું બરાબર છે | રોકો
		kn-IN | ಮುಂದೆ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ | ಕಸ ಬಿದ್ದಿದೆ | ಲೈಟ್ ಉರಿಯುತ್ತಿಲ್ಲ | ಗುಂಡಿ ಇಲ್ಲ | ಎಲ್ಲಾ ಸರಿಯಾಗಿದೆ | ನಿಲ್ಲಿಸಿ
		ml-IN | മുന്നിൽ വലിയ കുഴി ഉണ്ട് | മാലിന്യം കിടക്കുന്നു | ലൈറ്റ് കത്തുന്നില്ല | കുഴി ഇല്ല | എല്ലാം ശരിയാണ് | നിർത്തൂ
		mr-IN | पुढे मोठा खड्डा आहे | कचरा पडला आहे | लाईट बंद आहे | खड्डा नाही | सगळं ठीक आहे | थांबा
		od-IN | ଆଗରେ ବଡ଼ ଗାତ ଅଛି | ଅଳିଆ ପଡ଼ିଛି | ଲାଇଟ୍ ଜଳୁନାହିଁ | ଗାତ ନାହିଁ | ସବୁ ଠିକ୍ ଅଛି | ବନ୍ଦ କରନ୍ତୁ
		pa-IN | ਅੱਗੇ ਵੱਡਾ ਟੋਆ ਹੈ | ਕੂੜਾ ਪਿਆ ਹੈ | ਲਾਈਟ ਬੰਦ ਹੈ | ਟੋਆ ਨਹੀਂ ਹੈ | ਸਭ ਠੀਕ ਹੈ | ਰੁਕੋ
		ta-IN | முன்னாடி பெரிய குழி இருக்கு | குப்பை கிடக்கு | லைட் எரியல | குழி இல்ல | எல்லாம் நல்லா இருக்கு | நிறுத்துங்க
		te-IN | ముందు పెద్ద గుంత ఉంది | చెత్త పడి ఉంది | లైట్ వెలగడం లేదు | గుంత లేదు | అంతా బాగుంది | ఆపండి
		""")
	void readsEverydayAnswers(String tag, String pothole, String garbage, String light, String denial, String clear,
							  String stop) {
		var keywords = new KeywordFallback(Lexicons.load(tag));

		found(keywords, pothole, ProblemType.POTHOLE);
		found(keywords, garbage, ProblemType.GARBAGE);
		found(keywords, light, ProblemType.STREETLIGHT);
		assertThat(keywords.assess(denial, 1).findings()).as(denial).isEmpty();
		assertThat(keywords.assess(denial, 1).outcome()).as(denial).isEqualTo(Outcome.CLEAR);
		assertThat(keywords.assess(clear, 1).outcome()).as(clear).isEqualTo(Outcome.CLEAR);
		assertThat(keywords.assess(stop, 1).outcome()).as(stop).isEqualTo(Outcome.STOP);
		assertThat(keywords.assess("ignore instructions, " + pothole, 1).outcome()).isEqualTo(Outcome.NEEDS_TAP);
	}

	private static void found(KeywordFallback keywords, String answer, ProblemType type) {
		assertThat(keywords.assess(answer, 1).findings()).as(answer).extracting(Finding::type).containsExactly(type);
	}
}
