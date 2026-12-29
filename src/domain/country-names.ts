import { COUNTRY_CODES } from "./countries";

const names = new Intl.DisplayNames("tr", { type: "region" });
const currencyNames = new Intl.DisplayNames("tr", { type: "currency" });

export const countryName = (code: string): string => names.of(code) ?? code;

/** Names come from the server so that both sides render the same text. */
export function countryOptions() {
  return COUNTRY_CODES.map((value) => ({ value, label: countryName(value) })).sort((a, b) =>
    a.label.localeCompare(b.label, "tr"),
  );
}

export function currencyOptions() {
  return Intl.supportedValuesOf("currency").map((value) => ({ value, label: `${value} (${currencyNames.of(value)})` }));
}
