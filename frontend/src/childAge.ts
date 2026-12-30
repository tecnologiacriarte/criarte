const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});
export function schoolDay(now = new Date()) {
  return calendar.format(now);
}

export function ageLabel(
  birth: string,
  age: string,
  today = schoolDay(),
  unit = "anos",
) {
  if (!birth) {
    if (age === "") return "";
    if (unit === "meses") return age + (age === "1" ? " mês" : " meses");
    return age + (age === "1" ? " ano" : " anos");
  }
  const date = birth.slice(0, 10);
  if (date > today) return "";
  const [year, month, day] = date.split("-").map(Number);
  const [y, m, d] = today.split("-").map(Number);
  const months = (y - year) * 12 + m - month - Number(d < day);
  if (!months) return "Menos de 1 mês";
  if (months < 12) return months + (months === 1 ? " mês" : " meses");
  const years = Math.floor(months / 12);
  return years + (years === 1 ? " ano" : " anos");
}
