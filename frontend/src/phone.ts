// Números locais usam o DDI brasileiro. Preserve os dígitos do WhatsApp,
// inclusive identificadores antigos que não têm o nono dígito.
export function formatPhone(value: string, typing = false) {
  const raw = value.trim();
  if (!/^\+?[\d .()-]+$/.test(raw)) return value;
  const digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+");
  const hasCode =
    digits.startsWith("55") && (international || digits.length >= 12);
  if (international && !hasCode) return value;
  const local = hasCode ? digits.slice(2) : digits;
  if (local.length > 11 || (!typing && local.length < 10)) return value;
  const prefix =
    hasCode || !typing || (local.length >= 10 && !digits.startsWith("55"))
      ? "+55 "
      : "";
  if (!local) return prefix.trim();
  const area = local.slice(0, 2);
  const number = local.slice(2);
  const split = number.length > 8 ? 5 : 4;
  const tail = number.length > split ? "-" + number.slice(split) : "";
  return (
    prefix + "(" + area + (number ? ") " + number.slice(0, split) + tail : "")
  );
}

export function contactName(name: string) {
  return formatPhone(name);
}

export function contactLabel(contact: Record<string, string | string[]>) {
  const name = String(contact.name || "").trim();
  const phone = formatPhone(String(contact.phone || ""));
  if (!phone) return contactName(name);
  if (!name || /^\+?[\d .()-]+$/.test(name)) return phone;
  return name + " · " + phone;
}

export function phoneForSave(value: string, original = "") {
  if (value === formatPhone(original)) return original;
  return /^\+?[\d .()-]+$/.test(value)
    ? formatPhone(value).replace(/[ .()-]/g, "")
    : value;
}

export function phoneMatches(phone: string, query: string) {
  const digits = query.replace(/\D/g, "");
  return (
    !!digits &&
    /^[+()\d.\s-]+$/.test(query) &&
    formatPhone(phone).replace(/\D/g, "").includes(digits)
  );
}
