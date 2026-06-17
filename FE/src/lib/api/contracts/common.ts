/** ISO-8601 timestamp string, as emitted by the BE (Prisma `DateTime`). */
export type ISODate = string;

/** A monetary value in QAR. BE field naming: `*ValueQar`. */
export type MoneyQar = number;

export type Page<T> = {
  items: T[];
  total: number;
  cursor?: string | null;
};

export type Locale = "en" | "ar" | "mixed";
