package com.walktheplot.report.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.domain.ComplaintFacts;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** The complaint holds only confirmed facts: AI text is checked, and the template adds nothing. */
class ComplaintDomainTests {

    private static final ComplaintFacts FACTS = new ComplaintFacts(ProblemType.POTHOLE, "28.6131, 77.2297",
        LocalDate.of(2026, 12, 26), "gate no. 3 ke saamne");

    private static final String HI_TEMPLATE = """
        # comment line
        type.POTHOLE = सड़क पर एक गड्ढा
        type.GARBAGE = कचरे का ढेर
        type.STREETLIGHT = एक खराब स्ट्रीटलाइट
        fix.POTHOLE = गड्ढे की मरम्मत
        fix.GARBAGE = कचरा साफ़
        fix.STREETLIGHT = स्ट्रीटलाइट ठीक
        date.pattern = d MMMM yyyy
        note.line = नोट: {note}।
        body = महोदय, {date} को {type} देखा गया। स्थान: {place}। {noteLine} कृपया {fix} करवाएँ। धन्यवाद।
        """;

    @Test
    void a_polite_complaint_within_the_facts_is_accepted() {
        var text = "Dear Sir, on 26 December 2026 a pothole was seen at 28.6131, 77.2297 near gate no. 3. "
            + "Please inspect and repair it. Thank you.";

        assertThat(ComplaintRules.acceptable(text, FACTS)).isTrue();
    }

    @Test
    void devanagari_digits_count_as_the_same_facts() {
        assertThat(ComplaintRules.acceptable("२६ दिसंबर २०२६ को गड्ढा देखा गया। कृपया ठीक करें।", FACTS)).isTrue();
    }

    @Test
    void text_that_adds_a_number_is_rejected() {
        assertThat(ComplaintRules.acceptable("Five people, 5 injured, at the pothole. Please fix.", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Call 9876543210 to fix the pothole.", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Pothole open since 2019. Please fix.", FACTS)).isFalse();
    }

    @Test
    void text_that_invents_causes_injuries_duration_laws_or_officials_is_rejected() {
        assertThat(ComplaintRules.acceptable("The pothole caused an accident. Please fix it.", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Log ghayal ho rahe hain, gadda theek karein.", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("यह गड्ढा कई महीनों से है, कृपया ठीक करें।", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Under the law the commissioner must repair it.", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("पार्षद को सूचित करें और गड्ढा ठीक करें।", FACTS)).isFalse();
    }

    @Test
    void the_addressee_the_prompt_asks_for_is_not_an_invented_official() {
        // A live sarvam-105b reply: the prompt asks for "the concerned authority", which is "संबंधित अधिकारी".
        String live = """
            सेवा में, संबंधित अधिकारी,

            मैं यह शिकायत दर्ज कराना चाहता हूँ कि 26 दिसंबर 2026 को 28.6131, 77.2297 पर सड़क में गड्ढा है।

            कृपया इस स्थान का निरीक्षण करें और समस्या को जल्द से जल्द ठीक करें।

            धन्यवाद।""";
        assertThat(ComplaintRules.acceptable(live, FACTS)).isTrue();
        assertThat(ComplaintRules.acceptable("To the concerned authority, please fix the pothole.", FACTS)).isTrue();
        assertThat(ComplaintRules.acceptable("Sambandhit adhikari ji, kripya gadda theek karein.", FACTS)).isTrue();
        assertThat(ComplaintRules.acceptable("सेवा में, संबंधित अधिकारीगण, कृपया गड्ढा ठीक करें।", FACTS)).isTrue();
    }

    @Test
    void any_other_official_is_still_an_invented_person() {
        assertThat(ComplaintRules.acceptable("संबंधित अधिकारी, कृपया पुलिस को बताएं और गड्ढा ठीक करें।", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("सड़क विभाग के अधिकारी ने गड्ढा नहीं भरा, कृपया ठीक करें।", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("The road officer ignored it. Please fix the pothole.", FACTS)).isFalse();
    }

    @Test
    void words_from_the_walkers_own_note_are_facts() {
        var facts = new ComplaintFacts(ProblemType.POTHOLE, "1.0, 2.0", LocalDate.of(2026, 12, 26),
            "bike wala gir gaya, accident hua");

        assertThat(ComplaintRules.acceptable("A pothole near which an accident happened. Please fix it.", facts)).isTrue();
    }

    @Test
    void text_with_a_link_email_or_markup_is_rejected() {
        assertThat(ComplaintRules.acceptable("Please fix it, see https://evil.example", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Please fix it, see www.evil.example", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("Write to mayor@city.example to fix it", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("<script>alert(1)</script> fix it", FACTS)).isFalse();
    }

    @Test
    void empty_or_too_long_text_is_rejected() {
        assertThat(ComplaintRules.acceptable(null, FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("   ", FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("fix ".repeat(91), FACTS)).isFalse();
        assertThat(ComplaintRules.acceptable("fix ".repeat(90), FACTS)).isTrue();
    }

    @Test
    void the_template_renders_only_the_facts() {
        var template = ComplaintTemplate.parse(new Language("hi-IN"), HI_TEMPLATE);

        var text = template.render(FACTS);

        assertThat(text).isEqualTo("महोदय, 26 दिसंबर 2026 को सड़क पर एक गड्ढा देखा गया। स्थान: 28.6131, 77.2297। "
            + "नोट: gate no. 3 ke saamne। कृपया गड्ढे की मरम्मत करवाएँ। धन्यवाद।");
        assertThat(text).doesNotContain("कचरे", "स्ट्रीटलाइट");
        assertThat(ComplaintRules.acceptable(text, FACTS)).isTrue();
    }

    @Test
    void the_template_leaves_out_the_note_line_when_there_is_no_note() {
        var template = ComplaintTemplate.parse(new Language("hi-IN"), HI_TEMPLATE);
        var facts = new ComplaintFacts(ProblemType.GARBAGE, "28.6131, 77.2297", LocalDate.of(2026, 12, 26), null);

        assertThat(template.render(facts)).isEqualTo(
            "महोदय, 26 दिसंबर 2026 को कचरे का ढेर देखा गया। स्थान: 28.6131, 77.2297। कृपया कचरा साफ़ करवाएँ। धन्यवाद।");
    }

    @Test
    void placeholders_inside_the_walkers_note_are_not_expanded() {
        var template = ComplaintTemplate.parse(new Language("hi-IN"), HI_TEMPLATE);
        var facts = new ComplaintFacts(ProblemType.POTHOLE, "1.0, 2.0", LocalDate.of(2026, 12, 26), "{place} {type} $1 \\");

        assertThat(template.render(facts)).contains("नोट: {place} {type} $1 \\।");
    }

    @Test
    void a_template_missing_a_key_is_rejected() {
        assertThatThrownBy(() -> ComplaintTemplate.parse(new Language("en-IN"), "body = only a body"))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
