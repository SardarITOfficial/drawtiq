import { z } from "zod";

/**
 * Shared zod instance. zod 4 reports a missing field as "Invalid input:
 * expected string, received undefined"; keep zod 3's plain "Required" so the
 * forms show the same messages as before. Schemas that set their own message
 * are unaffected.
 */
z.config({
  customError: (issue) =>
    issue.code === "invalid_type" && issue.input === undefined ? "Required" : undefined,
});

export { z };
export type { ZodError, ZodSchema, ZodType } from "zod";
