const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
export const dateTime = (value: string) =>
  dateFormatter.format(new Date(value));
export const hasStarted = (value: string) => Date.parse(value) <= Date.now();
export function money(amount: string) {
  return total(amount, 1);
}
export function total(unit: string, count: number) {
  const [whole, cents = ""] = unit.split(".");
  const sum =
    (BigInt(whole) * 100n + BigInt(cents.padEnd(2, "0"))) * BigInt(count);
  const symbol = import.meta.env.VITE_CURRENCY_SYMBOL ?? "₹";
  const wholeFormatted = new Intl.NumberFormat().format(sum / 100n);
  return sum === 0n
    ? "Free"
    : symbol + wholeFormatted + "." + String(sum % 100n).padStart(2, "0");
}
export function integer(value: string, max: number) {
  const number = Number(value);
  return /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(number) &&
    number <= max
    ? number
    : null;
}
