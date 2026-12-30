import { test } from "node:test";
import assert from "node:assert/strict";
import { ageLabel, schoolDay } from "../src/childAge.ts";

test("Idade considera aniversário, meses completos, data local e idade manual", () => {
  const today = schoolDay(new Date("2026-12-30T01:00:00Z"));
  assert.equal(today, "2026-12-29");
  assert.equal(ageLabel("2022-12-30T00:00:00Z", "8", today), "3 anos");
  assert.equal(ageLabel("2022-12-29", "", today), "4 anos");
  assert.equal(ageLabel("2026-08-30", "", today), "3 meses");
  assert.equal(ageLabel("2026-12-29", "", today), "Menos de 1 mês");
  assert.equal(ageLabel("", "1", today), "1 ano");
  assert.equal(ageLabel("", "0", today), "0 anos");
  assert.equal(ageLabel("", "7", today, "meses"), "7 meses");
  assert.equal(ageLabel("", "1", today, "meses"), "1 mês");
  assert.equal(ageLabel("", "", today), "");
});
