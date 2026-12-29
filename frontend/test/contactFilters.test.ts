import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactFilter,
  emptyContactFilters,
  type ContactFilters,
} from "../src/contactFilters.ts";

const children = [
  { id: "1", contactId: "a", name: "Lia", interest: "Maternal" },
  { id: "2", contactId: "a", name: "Caio", interest: "Pré II" },
  { id: "3", contactId: "b", name: "Davi", interest: " pré  II " },
  { id: "4", contactId: "c", name: "Bia", interest: "" },
];
const contacts = [
  {
    id: "a",
    name: "João Silva",
    phone: "+55 (11) 99876-5432",
    kind: "LEAD",
    groups: ["g1", "g2"],
    stageId: "s1",
  },
  {
    id: "b",
    name: "Joana",
    phone: "11923456789",
    kind: "CLIENTE",
    groups: ["g2"],
    stageId: "s1",
  },
  { id: "c", name: "José", phone: "", kind: "LEAD", groups: [], stageId: "" },
];

function results(filters: Partial<ContactFilters>) {
  const { matches } = contactFilter(children, {
    ...emptyContactFilters,
    ...filters,
  });
  return contacts
    .filter((person) => matches(person))
    .map((person) => person.id);
}

test("Busca parcial ignora acentos, caixa e máscara do telefone", () => {
  assert.deepEqual(results({ search: " OÃO si " }), ["a"]);
  assert.deepEqual(results({ search: "joa" }), ["a", "b"]);
  assert.deepEqual(results({ search: "987654" }), ["a"]);
  assert.deepEqual(results({ search: "(11) 9234-5" }), ["b"]);
  assert.deepEqual(results({ search: "Caio" }), ["a"]);
});

test("Todos os filtros e a busca devem corresponder ao mesmo responsável", () => {
  const all = {
    search: "joa",
    kind: "LEAD",
    interest: "pre ii",
    group: "g2",
    stage: "s1",
  };
  assert.deepEqual(results(all), ["a"]);
  assert.deepEqual(results({ ...all, kind: "CLIENTE" }), ["b"]);
  for (const field of Object.keys(all)) {
    assert.deepEqual(results({ ...all, [field]: "inexistente" }), []);
  }
  assert.deepEqual(results({ stage: "none" }), ["c"]);
  assert.deepEqual(results({}), ["a", "b", "c"]);
});

test("Turmas equivalentes aparecem uma vez e qualquer filho pode atender ao filtro", () => {
  const { interests } = contactFilter(children, emptyContactFilters);
  assert.deepEqual(interests, [
    ["maternal", "Maternal"],
    ["pre ii", "Pré II"],
  ]);
  assert.deepEqual(results({ interest: "pre ii" }), ["a", "b"]);
});
