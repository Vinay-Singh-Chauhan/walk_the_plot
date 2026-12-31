package com.walktheplot.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Test;

/**
 * Dependencies point inward: domain code imports only Java, and use cases never reach into adapters.
 */
@AnalyzeClasses(packages = "com.walktheplot", importOptions = ImportOption.DoNotIncludeTests.class)
class HexagonalArchitectureTests {

	@ArchTest
	static final ArchRule DOMAIN_IS_PLAIN_JAVA = noClasses()
		.that().resideInAPackage("..domain..")
		.should().dependOnClassesThat()
		.resideInAnyPackage("org.springframework..", "java.sql..", "javax.sql..", "..adapter..")
		.because("domain code imports only Java: no Spring, SQL or adapters (see technical-solution.md)")
		// Modules start empty; the rule bites as soon as the first domain class lands.
		.allowEmptyShould(true);

	@ArchTest
	static final ArchRule APPLICATION_DOES_NOT_USE_ADAPTERS = noClasses()
		.that().resideInAPackage("..application..")
		.should().dependOnClassesThat().resideInAPackage("..adapter..")
		.because("use cases depend on ports, never on adapters")
		.allowEmptyShould(true);

	@ArchTest
	static final ArchRule ACCOUNTS_KNOW_NOTHING_ABOUT_WALKS = noClasses()
		.that().resideInAPackage("com.walktheplot.account..")
		.should().dependOnClassesThat()
		.resideInAnyPackage("com.walktheplot.walk..", "com.walktheplot.report..", "com.walktheplot.handoff..",
			"com.walktheplot.understanding..", "com.walktheplot.tester..")
		.because("walks and reports are never linked to an account");

	@ArchTest
	static final ArchRule NOTHING_ELSE_KNOWS_ABOUT_ACCOUNTS = noClasses()
		.that().resideOutsideOfPackage("com.walktheplot.account..")
		.should().dependOnClassesThat().resideInAPackage("com.walktheplot.account..")
		.because("walks and reports are never linked to an account");

	@ArchTest
	static final ArchRule ONLY_THE_GOOGLE_ADAPTER_READS_ID_TOKENS = noClasses()
		.that().resideOutsideOfPackage("com.walktheplot.account.adapter.out.google..")
		.should().dependOnClassesThat().resideInAPackage("com.nimbusds..")
		.because("the rest of the app sees only the port GoogleIdentity");

	@Test
	void domainRuleCatchesSpringSqlAndAdapterImports() {
		JavaClasses fixture = new ClassFileImporter()
			.importPackages("com.walktheplot.architecture.fixture");

		assertThat(DOMAIN_IS_PLAIN_JAVA.evaluate(fixture).getFailureReport().getDetails())
			.anyMatch(line -> line.contains("SpringInDomain") && line.contains("org.springframework"))
			.anyMatch(line -> line.contains("SqlInDomain") && line.contains("java.sql"))
			.anyMatch(line -> line.contains("AdapterInDomain") && line.contains("FixtureAdapter"))
			.noneMatch(line -> line.contains("PlainDomain"));
	}

}
