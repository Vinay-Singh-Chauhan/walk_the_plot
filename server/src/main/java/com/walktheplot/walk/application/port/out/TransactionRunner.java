package com.walktheplot.walk.application.port.out;

import java.util.function.Supplier;

/** Runs work in one short database transaction. Never call Sarvam inside it. */
public interface TransactionRunner {
    <T> T inTransaction(Supplier<T> work);
}
