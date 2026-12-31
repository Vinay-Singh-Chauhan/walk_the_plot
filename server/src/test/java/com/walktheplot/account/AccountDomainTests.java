package com.walktheplot.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.walktheplot.account.domain.AccountToken;
import com.walktheplot.account.domain.GoogleSubject;
import com.walktheplot.account.domain.Height;
import java.security.SecureRandom;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class AccountDomainTests {

    @Test
    void a_token_has_256_random_bits_and_is_found_by_its_hash() {
        AccountToken one = AccountToken.generate(new SecureRandom());
        AccountToken two = AccountToken.generate(new SecureRandom());

        assertThat(one.value()).hasSize(43).isNotEqualTo(two.value());
        assertThat(AccountToken.hashOf(one.value())).isEqualTo(one.hash()).hasSize(32);
    }

    @Test
    void neither_the_token_nor_the_google_id_is_ever_printed() {
        AccountToken token = AccountToken.generate(new SecureRandom());

        assertThat(token.toString()).doesNotContain(token.value());
        assertThat(new GoogleSubject("110169484474386276334").toString()).doesNotContain("1101");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", " ", "a b", "abc\n", "é"})
    void a_google_id_is_plain_text(String text) {
        assertThatIllegalArgumentException().isThrownBy(() -> new GoogleSubject(text));
    }

    @Test
    void a_very_long_google_id_is_refused() {
        assertThatIllegalArgumentException().isThrownBy(() -> new GoogleSubject("1".repeat(256)));
    }

    @ParameterizedTest
    @ValueSource(ints = {100, 168, 230})
    void a_height_fits_the_contract(int cm) {
        assertThat(new Height(cm).cm()).isEqualTo(cm);
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 0, 99, 231})
    void other_heights_are_refused(int cm) {
        assertThatIllegalArgumentException().isThrownBy(() -> new Height(cm));
    }
}
