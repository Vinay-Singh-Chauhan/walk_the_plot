package com.walktheplot.tester;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.walktheplot.tester.domain.TesterEmail;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class TesterEmailTests {

    @Test
    void spaces_and_capitals_do_not_make_a_second_person() {
        assertThat(new TesterEmail("  Asha.Rao+wtp@Example.CO.in "))
            .isEqualTo(new TesterEmail("asha.rao+wtp@example.co.in"));
    }

    @Test
    void it_never_prints_the_address() {
        assertThat(new TesterEmail("asha@example.com").toString()).doesNotContain("asha");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "asha", "asha@", "@example.com", "asha@example", "a b@example.com", "a@b@example.com",
        "asha@example.com,other@example.com", "asha@example.com\nother@example.com", "=cmd@example.com",
        "+cmd@example.com", "-cmd@example.com", "<b>@example.com", "a..b@example.com", "asha@-example.com"})
    void anything_else_is_refused(String text) {
        assertThatIllegalArgumentException().isThrownBy(() -> new TesterEmail(text));
    }

    @Test
    void a_very_long_address_is_refused() {
        assertThatIllegalArgumentException().isThrownBy(() -> new TesterEmail("a".repeat(250) + "@example.com"));
        assertThatIllegalArgumentException().isThrownBy(() -> new TesterEmail("a".repeat(100_000)));
    }
}
