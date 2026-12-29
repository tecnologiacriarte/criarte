import type { Row } from "./data";

export const emptyContactFilters = {
  search: "",
  group: "",
  kind: "",
  interest: "",
  stage: "",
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

export function contactFilter(children: Row[], filters: ContactFilters) {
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
    if (filters.kind && contact.kind !== filters.kind) return false;
    if (filters.group && !contact.groups.includes(filters.group)) return false;
    if (filters.interest && !interested.has(contact.id)) return false;
    if (
      filters.stage &&
      (filters.stage === "none"
        ? contact.stageId
        : contact.stageId !== filters.stage)
    )
      return false;
    if (!query) return true;
    if (phone)
      return String(contact.phone ?? "")
        .replace(/\D/g, "")
        .includes(phone);
    return (
      normalize(contact.name).includes(query) ||
      matchingFamily.has(contact.id) ||
      !!otherFields?.().some((field) => normalize(field).includes(query))
    );
  }

  return {
    matches,
    interests: [...interests].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")),
  };
}
