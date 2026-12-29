import { z } from "zod";

export const SALARY_PERIODS = ["month", "year"] as const;
export const SALARY_BASES = ["net", "gross"] as const;

export interface CountryQuestion {
  key: string;
  label: string;
  hint: string;
  options: { value: string; label: string }[];
}

export interface CountryRule {
  currency: string;
  salaryPeriod: (typeof SALARY_PERIODS)[number];
  salaryBasis: (typeof SALARY_BASES)[number];
  questions: CountryQuestion[];
}

const EURO = "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");
const CURRENCIES: Record<string, string> = {
  ...Object.fromEntries(EURO.map((code) => [code, "EUR"])),
  TR: "TRY", US: "USD", GB: "GBP", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK",
  HU: "HUF", RO: "RON", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", JP: "JPY", IN: "INR", AE: "AED",
  SA: "SAR", QA: "QAR", IL: "ILS", BR: "BRL", MX: "MXN", ZA: "ZAR", KR: "KRW", AZ: "AZN",
};

/** Adding a country-specific question is a data change here; the screens read this list. */
const OVERRIDES: Record<string, Partial<CountryRule>> = {
  TR: {
    salaryPeriod: "month",
    salaryBasis: "net",
    questions: [
      {
        key: "military_service",
        label: "Askerlik durumun",
        hint: "Türkiye'deki bazı başvuru formları soruyor. Cevaplamak zorunda değilsin.",
        options: [
          { value: "completed", label: "Yapıldı" },
          { value: "exempt", label: "Muaf" },
          { value: "deferred", label: "Tecilli" },
          { value: "not_completed", label: "Yapılmadı" },
          { value: "not_applicable", label: "Bana uygulanmaz" },
          { value: "prefer_not_to_say", label: "Söylemek istemiyorum" },
        ],
      },
    ],
  },
};

export function countryRule(code: string): CountryRule {
  return {
    currency: CURRENCIES[code] ?? "",
    salaryPeriod: "year",
    salaryBasis: "gross",
    questions: [],
    ...OVERRIDES[code],
  };
}

export const COUNTRY_CODES = (
  "TR DE NL GB US IE FR ES IT PT AT BE BG CH CY CZ DK EE FI GR HR HU IS LI LT LU LV MT NO PL RO SE SI SK " +
  "AL AM AZ BA GE KZ MD ME MK RS UA UZ XK AE BH EG IL JO KW LB MA OM QA SA TN " +
  "AR AU BR CA CL CN CO CR HK ID IN JP KE KR MX MY NG NZ PE PH SG TH TW UY VN ZA"
).split(" ");

export const countryCodeSchema = z.string().refine((c) => COUNTRY_CODES.includes(c), "Bu ülke listede yok.");
