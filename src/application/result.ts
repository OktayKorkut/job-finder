import type { z } from "zod";

export type FieldErrors = Record<string, string>;
export type Result<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; message: string; fieldErrors?: FieldErrors };

export const done: Result = { ok: true, value: undefined };
export const succeed = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (message: string, fieldErrors?: FieldErrors) => ({ ok: false, message, fieldErrors }) as const;

/** Keeps the first message per field, addressed by its dotted path. */
export function failValidation(error: z.ZodError) {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
  return fail("Bazı alanları kontrol etmen gerekiyor.", fieldErrors);
}

/** A failure whose message is written for the user. */
export class UserFacingError extends Error {}
