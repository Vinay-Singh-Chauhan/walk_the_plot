package com.walktheplot;

import org.springframework.boot.SpringApplication;

/** Runs the server locally against a throwaway PostgreSQL container. */
public class TestWalkThePlotApplication {

	public static void main(String[] args) {
		SpringApplication.from(WalkThePlotApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
