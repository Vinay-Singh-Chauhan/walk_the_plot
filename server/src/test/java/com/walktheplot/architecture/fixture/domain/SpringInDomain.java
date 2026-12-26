package com.walktheplot.architecture.fixture.domain;

import org.springframework.util.StringUtils;

/** Deliberate violation used only to prove the architecture rule fails. */
public class SpringInDomain {

	public boolean hasText(String text) {
		return StringUtils.hasText(text);
	}

}
