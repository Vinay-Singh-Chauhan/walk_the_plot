package com.walktheplot.architecture.fixture.domain;

import com.walktheplot.architecture.fixture.adapter.FixtureAdapter;

/** Deliberate violation used only to prove the architecture rule fails. */
public class AdapterInDomain {

	public String name(FixtureAdapter adapter) {
		return adapter.name();
	}

}
