import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactName,
  contactLabel,
  formatPhone,
  phoneForSave,
  phoneMatches,
} from "../src/phone.ts";

test("Destino do lembrete usa o telefone atual do próprio contato", () => {
  const phone = "11987654321";
  assert.equal(
    contactLabel({ name: "Ana", phone }),
    "Ana · +55 (11) 98765-4321",
  );
  assert.equal(
    contactLabel({ name: "+5511999999999", phone }),
    "+55 (11) 98765-4321",
  );
  assert.equal(contactLabel({ name: "Ana" }), "Ana");
});

test("Telefone brasileiro com DDI, DDD e número de oito ou nove dígitos", () => {
  for (const phone of [
    "11987654321",
    "5511987654321",
    "+5511987654321",
    "(11) 98765-4321",
  ]) {
    assert.equal(formatPhone(phone), "+55 (11) 98765-4321");
    assert.equal(phoneForSave(formatPhone(phone), phone), phone);
  }
  assert.equal(formatPhone("+551187654321"), "+55 (11) 8765-4321");
  assert.equal(formatPhone("55987654321"), "+55 (55) 98765-4321");
  assert.equal(contactName("+5511987654321"), "+55 (11) 98765-4321");
  assert.equal(contactName("Ana Silva"), "Ana Silva");
  assert.equal(formatPhone(""), "");
  assert.equal(formatPhone("+14155552671"), "+14155552671");
});

test("Digitação, colagem, remoção e busca com máscara preservam o número", () => {
  for (const sequence of ["11987654321", "+5511987654321", "5511987654321"]) {
    let input = "";
    for (const digit of sequence) input = formatPhone(input + digit, true);
    assert.equal(formatPhone(input), "+55 (11) 98765-4321");
    assert.equal(phoneForSave(input), "+5511987654321");
  }
  assert.equal(phoneForSave("", "11987654321"), "");
  assert.ok(phoneMatches("11987654321", "+55 (11) 98765-4321"));
  assert.ok(phoneMatches("+5511987654321", "765-43"));
});
