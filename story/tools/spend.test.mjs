import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { BudgetError, openLedger } from "./spend.mjs";

const ledgerFile = () => path.join(mkdtempSync(path.join(tmpdir(), "wtp-spend-")), "spend.json");

test("adds up calls and survives a restart", () => {
  const file = ledgerFile();
  openLedger(file, 10).spend("text-to-speech", 4);
  const again = openLedger(file, 10);
  again.spend("text-to-speech", 5);
  assert.equal(again.totalInr, 9);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).byKind["text-to-speech"].calls, 2);
});

test("refuses a call that would pass the cap and records nothing for it", () => {
  const ledger = openLedger(ledgerFile(), 10);
  ledger.spend("text-to-speech", 9);
  assert.throws(() => ledger.spend("chat", 1.01), BudgetError);
  assert.equal(ledger.totalInr, 9);
});

test("a refund never gives back more than was spent", () => {
  const ledger = openLedger(ledgerFile(), 10);
  ledger.spend("chat", 2);
  ledger.refund("chat", 1.5);
  assert.equal(ledger.totalInr, 0.5);
  ledger.refund("chat", 99);
  assert.equal(ledger.totalInr, 0);
});
