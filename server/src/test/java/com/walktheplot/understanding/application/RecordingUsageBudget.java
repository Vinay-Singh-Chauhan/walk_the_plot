package com.walktheplot.understanding.application;

import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/** A UsageBudget for tests: allows everything unless told otherwise, and remembers what was recorded. */
public final class RecordingUsageBudget implements UsageBudget {

	private final Set<SarvamProduct> denied = EnumSet.noneOf(SarvamProduct.class);
	private final Map<SarvamProduct, Long> recorded = new EnumMap<>(SarvamProduct.class);

	public RecordingUsageBudget deny(SarvamProduct product) {
		denied.add(product);
		return this;
	}

	@Override
	public boolean allows(SarvamProduct product) {
		return !denied.contains(product);
	}

	@Override
	public synchronized void record(SarvamProduct product, long units) {
		recorded.merge(product, units, Long::sum);
	}

	public synchronized long recorded(SarvamProduct product) {
		return recorded.getOrDefault(product, 0L);
	}
}
