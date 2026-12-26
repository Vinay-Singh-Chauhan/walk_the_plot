package com.walktheplot.report.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.GeoPoint;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ReportValueObjectsDomainTests {

    @Test
    void a_note_is_plain_text_without_control_characters() {
        var note = ReportNote.ofNullable("  bada\u0000 gadda\u0007\n  gate ke paas\t ");

        assertThat(note.text()).isEqualTo("bada gadda\n  gate ke paas");
    }

    @Test
    void a_blank_note_is_no_note() {
        assertThat(ReportNote.ofNullable(null)).isNull();
        assertThat(ReportNote.ofNullable("   \n ")).isNull();
    }

    @Test
    void a_note_holds_at_most_300_characters_counted_like_postgres() {
        assertThat(ReportNote.ofNullable("a".repeat(300)).text()).hasSize(300);
        assertThatThrownBy(() -> ReportNote.ofNullable("a".repeat(301))).isInstanceOf(IllegalArgumentException.class);
        // 300 emoji are 600 UTF-16 units but 300 characters in varchar(300)
        assertThat(ReportNote.ofNullable("😀".repeat(300))).isNotNull();
    }

    @Test
    void a_bounding_box_parses_the_contract_format() {
        var box = BoundingBox.parse("77.20,28.60,77.25,28.65");

        assertThat(box).isEqualTo(new BoundingBox(77.20, 28.60, 77.25, 28.65));
        assertThat(box.contains(new GeoPoint(28.61, 77.22, null))).isTrue();
        assertThat(box.contains(new GeoPoint(28.70, 77.22, null))).isFalse();
        assertThat(box.contains(null)).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "", "1,2,3", "a,b,c,d", "77.25,28.60,77.20,28.65", "77.20,28.65,77.25,28.60",
        "181,0,182,1", "0,91,1,92", "-200,0,1,1", "77.20, 28.60,77.25,28.65", "77.2,28.6,77.3,28.7,1",
        "1e2,0,1,1", "NaN,0,1,1"})
    void a_bad_bounding_box_is_rejected(String text) {
        assertThatThrownBy(() -> BoundingBox.parse(text)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void a_missing_bounding_box_is_rejected() {
        assertThatThrownBy(() -> BoundingBox.parse(null)).isInstanceOf(IllegalArgumentException.class);
    }
}
