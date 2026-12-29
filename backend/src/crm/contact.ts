import { BadRequestException } from "@nestjs/common";

export const duplicatePhone = "Já existe um contato com esse telefone.";

export function contactPhone(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string") {
    const phone = value.trim();
    const digits = phone.replace(/\D/g, "");
    if (
      phone.length <= 32 &&
      /^\+?[\d ().-]+$/.test(phone) &&
      (phone.startsWith("+")
        ? /^[1-9]\d{6,14}$/
        : /^(?:[1-9]\d{9,10}|55[1-9]\d{9,10})$/
      ).test(digits)
    )
      return phone;
  }
  throw new BadRequestException(
    "Informe o telefone com DDD ou use + e o código do país.",
  );
}
