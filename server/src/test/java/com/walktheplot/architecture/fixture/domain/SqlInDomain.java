package com.walktheplot.architecture.fixture.domain;

import java.sql.Connection;

/** Deliberate violation used only to prove the architecture rule fails. */
public class SqlInDomain {

	public boolean isOpen(Connection connection) throws java.sql.SQLException {
		return !connection.isClosed();
	}

}
