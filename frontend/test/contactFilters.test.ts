import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactFilter,
  emptyContactFilters,
  leadSourceOptions,
  type ContactFilters,
} from "../src/contactFilters.ts";

const children = [
  {
    id: "1",
    contactId: "a",
    name: "Lia",
    interest: "Maternal",
    classroomId: "m",
  },
  {
    id: "2",
    contactId: "a",
    name: "Caio",
    interest: "Pré II",
    classroomId: "p",
  },
  {
    id: "3",
    contactId: "b",
    name: "Davi",
    interest: "Pré II",
    classroomId: "p",
  },
  { id: "4", contactId: "c", name: "Bia", interest: "Pré II", classroomId: "" },
];
const contacts = [
  {
    id: "a",
    source: "Indicação",
    name: "João Silva",
    phone: "+55 (11) 99876-5432",
    kind: "LEAD",
    groups: ["g1", "g2"],
    stageId: "s1",
  },
  {
    id: "b",
    source: "Feira da escola",
    name: "Joana",
    phone: "11923456789",
    kind: "CLIENTE",
    groups: ["g2"],
    stageId: "s1",
  },
  { id: "c", name: "José", phone: "", kind: "LEAD", groups: [], stageId: "" },
];

const messages = [
  {
    id: "1",
    contactId: "a",
    direction: "SAIDA",
    createdAt: "2026-12-28T03:00:00Z",
  },
  {
    id: "2",
    contactId: "a",
    direction: "ENTRADA",
    createdAt: "2026-12-01T03:00:00Z",
  },
  {
    id: "3",
    contactId: "b",
    direction: "ENTRADA",
    createdAt: "2026-12-28T02:59:59Z",
  },
  {
    id: "4",
    contactId: "b",
    direction: "NOTA",
    createdAt: "2026-12-30T12:00:00Z",
  },
  {
    id: "5",
    contactId: "c",
    direction: "NOTA",
    createdAt: "2026-12-30T12:00:00Z",
  },
];

function results(filters: Partial<ContactFilters>, today = "2026-12-30") {
  const { matches } = contactFilter(
    children,
    {
      ...emptyContactFilters,
      ...filters,
    },
    messages,
    today,
  );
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
    interest: "p",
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

test("Filtro usa o vínculo de qualquer filho e ignora texto antigo sem turma", () => {
  assert.deepEqual(results({ interest: "p" }), ["a", "b"]);
  assert.deepEqual(results({ interest: "m" }), ["a"]);
});

test("Origem inclui valores antigos e combina com todos os filtros", () => {
  assert.deepEqual(
    leadSourceOptions(contacts, ["", "Google", "Indicação", "indicacao"]),
    [
      ["feira da escola", "Feira da escola"],
      ["google", "Google"],
      ["indicacao", "Indicação"],
    ],
  );
  assert.deepEqual(results({ source: "—" }), ["c"]);
  const filters = {
    search: "joao",
    source: "indicacao",
    kind: "LEAD",
    stage: "s1",
    group: "g2",
    interest: "p",
    period: "week",
  };
  assert.deepEqual(results(filters), ["a"]);
  assert.deepEqual(results({ ...filters, source: "google" }), []);
  assert.deepEqual(results({ ...filters, period: "today" }), []);
});

test("Último contato usa o horário da escola e ignora notas e mensagens mais antigas", () => {
  assert.deepEqual(results({ period: "today" }, "2026-12-28"), ["a"]);
  assert.deepEqual(results({ period: "week" }), ["a"]);
  assert.deepEqual(results({ period: "week" }, "2027-01-01"), ["a"]);
  assert.deepEqual(results({ period: "month" }, "2027-01-01"), []);
  assert.deepEqual(results({ period: "month" }), ["a", "b"]);
  assert.deepEqual(results({ period: "never" }), ["c"]);
  const { lastContact } = contactFilter(
    children,
    emptyContactFilters,
    messages,
  );
  assert.match(lastContact("b"), /27\/12\/2026.*23:59/);
  assert.equal(lastContact("c"), "—");
});

test("Datas personalizadas incluem os dois extremos e permitem limites abertos", () => {
  const range = { period: "custom", from: "2026-12-27", to: "2026-12-28" };
  assert.deepEqual(results(range), ["a", "b"]);
  assert.deepEqual(results({ ...range, to: range.from }), ["b"]);
  assert.deepEqual(results({ ...range, from: range.to, to: "" }), ["a"]);
  assert.deepEqual(results({ ...range, from: "", to: range.from }), ["b"]);
  const invalid = { ...emptyContactFilters, ...range, from: "2026-12-29" };
  assert.ok(contactFilter(children, invalid, messages).invalidRange);
  assert.deepEqual(results(invalid), []);
});
