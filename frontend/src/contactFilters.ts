import type { Row } from "./data";
import { phoneMatches } from "./phone.ts";
import { schoolDay } from "./childAge.ts";

export const emptyContactFilters = {
  search: "",
  group: "",
  kind: "",
  interest: "",
  stage: "",
  source: "",
  period: "",
  from: "",
  to: "",
};
export type ContactFilters = typeof emptyContactFilters;

function normalize(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function leadSourceOptions(contacts: Row[], defaults: string[]) {
  const options = new Map<string, string>();
  for (const label of [
    ...defaults,
    ...contacts.map((c) => String(c.source || "").trim()),
  ]) {
    const key = normalize(label);
    if (key && !options.has(key)) options.set(key, label);
  }
  return [...options].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
}

const lastContactFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function dateRange(filters: ContactFilters, today: string) {
  switch (filters.period) {
    case "today":
      return [today, today];
    case "week": {
      // A data já representa o dia da escola. Use UTC só para subtrair os dias.
      const monday = new Date(today + "T00:00:00Z");
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      return [monday.toISOString().slice(0, 10), today];
    }
    case "month":
      return [today.slice(0, 7) + "-01", today];
    case "custom":
      return [filters.from, filters.to];
    default:
      return ["", ""];
  }
}

export function contactFilter(
  children: Row[],
  filters: ContactFilters,
  messages: Row[] = [],
  today = schoolDay(),
) {
  const latest = new Map<string, number>();
  for (const message of messages) {
    if (message.direction !== "ENTRADA" && message.direction !== "SAIDA")
      continue;
    const id = String(message.contactId);
    const time = Date.parse(String(message.createdAt));
    if (time > (latest.get(id) ?? -Infinity)) latest.set(id, time);
  }
  const [from, to] = dateRange(filters, today);
  const invalidRange = !!(from && to && from > to);
  const query = normalize(filters.search);
  const phone = /^[+()\d.\s-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const interests = new Map<string, string>();
  const interested = new Set<string>();
  const matchingFamily = new Set<string>();
  for (const child of children) {
    const interest = normalize(child.interest);
    const id = String(child.contactId);
    if (interest && !interests.has(interest))
      interests.set(interest, String(child.interest).trim());
    if (interest && interest === filters.interest) interested.add(id);
    if (
      query &&
      !phone &&
      (normalize(child.name).includes(query) || interest.includes(query))
    )
      matchingFamily.add(id);
  }

  function matches(contact: Row, otherFields?: () => string[]) {
    if (invalidRange) return false;
    if (filters.source && (normalize(contact.source) || "—") !== filters.source)
      return false;
    if (filters.kind && contact.kind !== filters.kind) return false;
    if (filters.group && !contact.groups.includes(filters.group)) return false;
    if (filters.interest && !interested.has(contact.id)) return false;
    const last = latest.get(contact.id);
    if (filters.period === "never" && last !== undefined) return false;
    if (from || to) {
      if (last === undefined) return false;
      const day = schoolDay(new Date(last));
      if ((from && day < from) || (to && day > to)) return false;
    }
    if (
      filters.stage &&
      (filters.stage === "none"
        ? contact.stageId
        : contact.stageId !== filters.stage)
    )
      return false;
    if (!query) return true;
    if (phone) return phoneMatches(String(contact.phone ?? ""), query);
    return (
      normalize(contact.name).includes(query) ||
      matchingFamily.has(contact.id) ||
      !!otherFields?.().some((field) => normalize(field).includes(query))
    );
  }

  return {
    matches,
    invalidRange,
    lastContact(id: string) {
      const time = latest.get(id);
      return time === undefined ? "—" : lastContactFormat.format(time);
    },
    interests: [...interests].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")),
  };
}
