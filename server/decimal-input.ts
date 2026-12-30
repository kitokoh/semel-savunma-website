import { z } from "zod";

/** Accepts a locale decimal comma without accepting ambiguous thousands separators. */
export function decimalInput(maxWholeDigits: number, maxFractionDigits: number) {
  const pointPattern = new RegExp(`^\\d{1,${maxWholeDigits}}(?:\\.\\d{1,${maxFractionDigits}})?$`);
  const commaPattern = new RegExp(`^\\d{1,${maxWholeDigits}},\\d{1,${maxFractionDigits}}$`);
  return z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return commaPattern.test(trimmed) ? trimmed.replace(",", ".") : trimmed;
  }, z.string().regex(pointPattern).nullish());
}
